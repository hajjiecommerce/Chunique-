import dotenv from 'dotenv';
dotenv.config({ path: '.env.local', override: false });
dotenv.config({ override: false });
import { randomBytes, scrypt as _scrypt, timingSafeEqual } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { promisify } from 'node:util';
import express, { type Request, type Response } from 'express';
import {
  createSessionValue,
  readAdminAuth,
  safeCompareStrings,
  SESSION_COOKIE,
  SESSION_MAX_AGE,
  verifySessionValue,
  writeAdminAuth,
} from './server/admin-session.ts';

const scrypt = promisify(_scrypt) as (p: string, s: Buffer, k: number) => Promise<Buffer>;

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

// First-run fallback credential hash if ADMIN_PASSWORD env var is unset in preview
let claimedPasswordHash: string | null = null;
let claimedVersion = 1;

// Simple in-memory rate limit for admin login attempts (per IP)
const LOGIN_WINDOW_MS = 15 * 60 * 1000;
const MAX_LOGIN_ATTEMPTS = 5;
const loginAttempts = new Map<string, { count: number; resetAt: number }>();

async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  const key = await scrypt(password, salt, 64);
  return `scrypt$${salt.toString('hex')}$${key.toString('hex')}`;
}

async function verifyPasswordHash(password: string, stored: string): Promise<boolean> {
  const [alg, saltHex, keyHex] = stored.split('$');
  if (
    alg !== 'scrypt' ||
    !saltHex ||
    !keyHex ||
    !/^[0-9a-f]+$/i.test(saltHex) ||
    !/^[0-9a-f]+$/i.test(keyHex)
  ) {
    return false;
  }
  const key = await scrypt(password, Buffer.from(saltHex, 'hex'), 64);
  const expected = Buffer.from(keyHex, 'hex');
  return key.length === expected.length && timingSafeEqual(key, expected);
}

function parseCookies(cookieHeader: string | undefined): Record<string, string> {
  if (!cookieHeader) return {};
  const result: Record<string, string> = {};
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (key) {
      try {
        result[key] = decodeURIComponent(val);
      } catch {
        result[key] = val;
      }
    }
  }
  return result;
}

function isHttpsRequest(req: Request): boolean {
  const forwarded = req.headers['x-forwarded-proto'];
  if (typeof forwarded === 'string') {
    return forwarded.split(',')[0].trim().toLowerCase() === 'https';
  }
  return req.secure || req.protocol === 'https';
}

function buildCookieHeader(req: Request, value: string, maxAgeSeconds: number): string {
  const https = isHttpsRequest(req);
  const parts = [
    `${SESSION_COOKIE}=${encodeURIComponent(value)}`,
    'Path=/',
    'HttpOnly',
    `Max-Age=${maxAgeSeconds}`,
  ];
  if (https) {
    parts.push('SameSite=None', 'Secure', 'Partitioned');
  } else {
    parts.push('SameSite=Lax');
  }
  return parts.join('; ');
}

function verifySameOriginOrHeader(req: Request): boolean {
  const origin = req.headers.origin;
  const host = (req.headers['x-forwarded-host'] || req.headers.host || '')
    .toString()
    .split(',')[0]
    .trim();

  if (origin) {
    try {
      const originHost = new URL(origin).host;
      if (host && originHost === host) return true;
    } catch {
      return false;
    }
    return false;
  }

  return req.headers['x-requested-with'] === 'XMLHttpRequest';
}

function getClientIp(req: Request): string {
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.trim()) {
    return forwarded.split(',')[0].trim();
  }
  return req.ip || 'unknown';
}

function checkRateLimit(ip: string): { allowed: boolean; retryAfterSec?: number } {
  const now = Date.now();
  const entry = loginAttempts.get(ip);
  if (!entry || now >= entry.resetAt) {
    return { allowed: true };
  }
  if (entry.count >= MAX_LOGIN_ATTEMPTS) {
    return {
      allowed: false,
      retryAfterSec: Math.max(1, Math.ceil((entry.resetAt - now) / 1000)),
    };
  }
  return { allowed: true };
}

function recordFailedAttempt(ip: string) {
  const now = Date.now();
  const entry = loginAttempts.get(ip);
  if (!entry || now >= entry.resetAt) {
    loginAttempts.set(ip, { count: 1, resetAt: now + LOGIN_WINDOW_MS });
  } else {
    entry.count += 1;
  }
}

function clearAttempts(ip: string) {
  loginAttempts.delete(ip);
}

async function getActiveAuthState() {
  const envPassword = (process.env.ADMIN_PASSWORD ?? '').trim();
  if (envPassword) {
    return { configured: true, version: 1, envPassword, authFile: null };
  }
  const authFile = await readAdminAuth();
  if (authFile) {
    return { configured: true, version: authFile.version, envPassword: '', authFile };
  }
  return {
    configured: claimedPasswordHash !== null,
    version: claimedVersion,
    envPassword: '',
    authFile: null,
  };
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '64kb' }));

  const secretAdminPath = (process.env.ADMIN_SECRET_PATH || '')
    .trim()
    .replace(/^\/+|\/+$/g, '');

  if (secretAdminPath) {
    app.use((req: Request, res: Response, next) => {
      if (req.path === '/admin' || req.path.startsWith('/admin/')) {
        res.status(404).send('Not found');
        return;
      }
      if (req.path === `/${secretAdminPath}` || req.path.startsWith(`/${secretAdminPath}/`)) {
        res.setHeader('X-Robots-Tag', 'noindex, nofollow');
        const sub = req.path.slice(`/${secretAdminPath}`.length).replace(/^\/+/, '');
        const target = sub && sub !== 'login' ? `/#/admin/${sub}` : '/#/admin';
        res.redirect(302, target);
        return;
      }
      next();
    });
  }

  app.use('/api/admin', (_req: Request, res: Response, next) => {
    res.setHeader('X-Robots-Tag', 'noindex, nofollow');
    next();
  });

  app.get('/api/admin/session', async (req: Request, res: Response) => {
    const cookies = parseCookies(req.headers.cookie);
    const token = cookies[SESSION_COOKIE];
    const authState = await getActiveAuthState();
    const authenticated = authState.configured
      ? await verifySessionValue(token, authState.version)
      : false;
    const setupRequired = !authState.configured;
    const managedByEnv = Boolean(authState.envPassword);
    res.setHeader('Cache-Control', 'no-store');
    res.json({ authenticated, setupRequired, managedByEnv });
  });

  app.post('/api/admin/setup', async (req: Request, res: Response) => {
    if (!verifySameOriginOrHeader(req)) {
      res.status(403).json({ error: 'طلب غير مصرح به.' });
      return;
    }
    const authState = await getActiveAuthState();
    if (authState.configured) {
      res.status(403).json({ error: 'تم إعداد كلمة مرور لوحة التحكم مسبقاً.' });
      return;
    }

    const rawPassword = typeof req.body?.password === 'string' ? req.body.password.trim() : '';
    if (rawPassword.length < 8 || rawPassword.length > 256) {
      res.status(400).json({ error: 'يجب أن تتكون كلمة المرور من 8 أحرف على الأقل.' });
      return;
    }

    claimedPasswordHash = await hashPassword(rawPassword);
    const sessionValue = await createSessionValue(claimedVersion);
    res.setHeader('Set-Cookie', buildCookieHeader(req, sessionValue, SESSION_MAX_AGE));
    res.setHeader('Cache-Control', 'no-store');
    res.json({ ok: true });
  });

  app.post('/api/admin/login', async (req: Request, res: Response) => {
    if (!verifySameOriginOrHeader(req)) {
      res.status(403).json({ error: 'طلب غير مصرح به.' });
      return;
    }

    const ip = getClientIp(req);
    const rate = checkRateLimit(ip);
    if (!rate.allowed) {
      res.status(429).json({
        error: `تم تجاوز عدد المحاولات المسموح. يرجى المحاولة بعد ${rate.retryAfterSec} ثانية.`,
      });
      return;
    }

    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    if (!password || password.length > 256) {
      recordFailedAttempt(ip);
      res.status(401).json({ error: 'كلمة المرور غير صحيحة' });
      return;
    }

    const authState = await getActiveAuthState();
    let ok = false;

    if (authState.envPassword) {
      ok = safeCompareStrings(password, process.env.ADMIN_PASSWORD ?? '');
    } else if (authState.authFile) {
      ok = await verifyPasswordHash(password, authState.authFile.hash);
    } else if (claimedPasswordHash) {
      ok = await verifyPasswordHash(password, claimedPasswordHash);
    }

    if (!ok) {
      recordFailedAttempt(ip);
      res.status(401).json({ error: 'كلمة المرور غير صحيحة' });
      return;
    }

    clearAttempts(ip);
    const sessionValue = await createSessionValue(authState.version);
    res.setHeader('Set-Cookie', buildCookieHeader(req, sessionValue, SESSION_MAX_AGE));
    res.setHeader('Cache-Control', 'no-store');
    res.json({ ok: true });
  });

  app.post('/api/admin/logout', (req: Request, res: Response) => {
    if (!verifySameOriginOrHeader(req)) {
      res.status(403).json({ error: 'طلب غير مصرح به.' });
      return;
    }
    res.setHeader('Set-Cookie', buildCookieHeader(req, '', 0));
    res.setHeader('Cache-Control', 'no-store');
    res.json({ ok: true });
  });

  app.use('/api/admin', async (req: Request, res: Response, next) => {
    const cookies = parseCookies(req.headers.cookie);
    const authState = await getActiveAuthState();
    const valid = authState.configured
      ? await verifySessionValue(cookies[SESSION_COOKIE], authState.version)
      : false;
    if (!valid) {
      res.status(401).json({ error: 'غير مصرح بالوصول. يرجى تسجيل الدخول.' });
      return;
    }
    if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method) && !verifySameOriginOrHeader(req)) {
      res.status(403).json({ error: 'طلب غير مصرح به.' });
      return;
    }
    next();
  });

  app.post('/api/admin/change-password', async (req: Request, res: Response) => {
    const authState = await getActiveAuthState();
    if (!authState.configured) {
      res.status(500).json({ error: 'غير مهيأ' });
      return;
    }
    if (authState.envPassword) {
      res.status(400).json({
        error: 'كلمة المرور مُدارة حالياً عبر متغير البيئة ADMIN_PASSWORD في إعدادات الأسرار.',
      });
      return;
    }

    const current = typeof req.body?.current === 'string' ? req.body.current : '';
    const nextRaw = typeof req.body?.next === 'string' ? req.body.next.trim() : '';

    const activeHash = authState.authFile?.hash ?? claimedPasswordHash;
    if (!activeHash || !(await verifyPasswordHash(current, activeHash))) {
      res.status(401).json({ error: 'كلمة المرور الحالية غير صحيحة' });
      return;
    }
    if (nextRaw.length < 12 || nextRaw.length > 256) {
      res.status(400).json({ error: 'يجب أن تكون كلمة المرور الجديدة 12 حرفاً على الأقل' });
      return;
    }

    const nextHash = await hashPassword(nextRaw);
    let nextVersion: number;

    if (authState.authFile) {
      nextVersion = authState.authFile.version + 1;
      await writeAdminAuth({ hash: nextHash, version: nextVersion });
    } else {
      claimedVersion += 1;
      claimedPasswordHash = nextHash;
      nextVersion = claimedVersion;
    }

    // جلسة جديدة للمتصفح الحالي فقط، والبقية تُبطل تلقائياً بارتفاع رقم الإصدار
    const sessionValue = await createSessionValue(nextVersion);
    res.setHeader('Set-Cookie', buildCookieHeader(req, sessionValue, SESSION_MAX_AGE));
    res.setHeader('Cache-Control', 'no-store');
    res.json({ ok: true, version: nextVersion });
  });

  if (!IS_PROD) {
    // Serve an HMR-free Vite client stub so browser preview never opens failing WebSockets
    app.get('/@vite/client', (_req: Request, res: Response) => {
      res.type('application/javascript').send(`
const sheetsMap = new Map();
export function createHotContext() {
  return {
    data: {},
    accept() {},
    acceptExports() {},
    dispose() {},
    prune() {},
    invalidate() {},
    on() {},
    off() {},
    send() {},
  };
}
export function updateStyle(id, content) {
  let style = sheetsMap.get(id);
  if (!style) {
    style = document.createElement('style');
    style.setAttribute('type', 'text/css');
    style.setAttribute('data-vite-dev-id', id);
    style.textContent = content;
    document.head.appendChild(style);
    sheetsMap.set(id, style);
  } else {
    style.textContent = content;
  }
}
export function removeStyle(id) {
  const style = sheetsMap.get(id);
  if (style) {
    document.head.removeChild(style);
    sheetsMap.delete(id);
  }
}
export function injectQuery(id) {
  return id;
}
export class ErrorOverlay {}
`);
    });

    const { createServer } = await import('vite');
    const vite = await createServer({
      server: {
        middlewareMode: true,
        hmr: false,
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(import.meta.dirname, 'dist');
    app.use(express.static(distDir, { index: false }));
    app.get('*', (_req: Request, res: Response) => {
      const indexHtml = path.join(distDir, 'index.html');
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

void startServer();

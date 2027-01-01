import { randomBytes, randomUUID, timingSafeEqual, webcrypto } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';

const enc = new TextEncoder();
const subtle = webcrypto.subtle;

export const SESSION_COOKIE = 'admin_session';
export const SESSION_MAX_AGE = 60 * 60 * 12; // 12 ساعة

export interface AdminAuthRecord {
  hash: string;
  version: number;
}

// Ephemeral fallback secret for local preview when ADMIN_SESSION_SECRET is unset
let ephemeralSecret: string | null = null;

function getSessionSecret(): string {
  const configured = process.env.ADMIN_SESSION_SECRET?.trim() ?? '';
  if (configured.length >= 32) {
    return configured;
  }
  if (!ephemeralSecret) {
    ephemeralSecret = randomBytes(32).toString('hex');
  }
  return ephemeralSecret;
}

async function getKey() {
  const secret = getSessionSecret();
  return subtle.importKey(
    'raw',
    enc.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign', 'verify']
  );
}

const toHex = (buf: ArrayBuffer) =>
  [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');

const fromHex = (hex: string): Uint8Array<ArrayBuffer> => {
  const pairs = hex.match(/.{1,2}/g) ?? [];
  const bytes = new Uint8Array(pairs.length);
  for (let i = 0; i < pairs.length; i += 1) {
    bytes[i] = parseInt(pairs[i], 16);
  }
  return bytes;
};

const ADMIN_AUTH_PATH = path.resolve(import.meta.dirname, '..', 'admin-auth.json');

export async function readAdminAuth(): Promise<AdminAuthRecord | null> {
  try {
    const content = await readFile(ADMIN_AUTH_PATH, 'utf8');
    const raw = JSON.parse(content) as { hash?: unknown; version?: unknown };
    if (
      typeof raw.hash === 'string' &&
      raw.hash.startsWith('scrypt$') &&
      typeof raw.version === 'number' &&
      Number.isInteger(raw.version) &&
      raw.version >= 1
    ) {
      return { hash: raw.hash, version: raw.version };
    }
    return null;
  } catch {
    return null;
  }
}

export async function writeAdminAuth(record: AdminAuthRecord): Promise<void> {
  await writeFile(ADMIN_AUTH_PATH, JSON.stringify(record, null, 2) + '\n', {
    encoding: 'utf8',
    mode: 0o600,
  });
}

// الجلسة تحمل رقم الإصدار، فتغيير كلمة السر يُبطل كل الجلسات القديمة
export async function createSessionValue(version: number): Promise<string> {
  const exp = Date.now() + SESSION_MAX_AGE * 1000;
  const payload = `${randomUUID()}.${exp}.${version}`;
  const sig = await subtle.sign('HMAC', await getKey(), enc.encode(payload));
  return `${payload}.${toHex(sig)}`;
}

export async function verifySessionValue(
  value: string | undefined,
  expectedVersion: number
): Promise<boolean> {
  if (!value || typeof value !== 'string') return false;
  const parts = value.split('.');
  if (parts.length !== 4) return false;
  const [nonce, exp, ver, sigHex] = parts;
  if (
    !nonce ||
    !/^\d+$/.test(exp) ||
    !/^\d+$/.test(ver) ||
    !/^[0-9a-f]{64}$/i.test(sigHex)
  ) {
    return false;
  }
  const expMs = Number(exp);
  if (!Number.isFinite(expMs) || Date.now() > expMs) return false;
  if (Number(ver) !== expectedVersion) return false;

  try {
    // التحقق بمقارنة ثابتة الزمن عبر crypto.subtle.verify
    return await subtle.verify(
      'HMAC',
      await getKey(),
      fromHex(sigHex),
      enc.encode(`${nonce}.${exp}.${ver}`)
    );
  } catch {
    return false;
  }
}

export function safeCompareStrings(input: string, expected: string): boolean {
  if (!expected) return false;
  const a = Buffer.from(input, 'utf8');
  const b = Buffer.from(expected, 'utf8');
  return a.length === b.length && timingSafeEqual(a, b);
}

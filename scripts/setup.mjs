import { randomBytes, scrypt as _scrypt } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import readline from 'node:readline';
import { promisify } from 'node:util';

const scrypt = promisify(_scrypt);
const ROOT_DIR = path.resolve(import.meta.dirname, '..');
const ENV_LOCAL_PATH = path.join(ROOT_DIR, '.env.local');
const AUTH_FILE_PATH = path.join(ROOT_DIR, 'admin-auth.json');

const ask = (q, hidden = false) =>
  new Promise((resolve) => {
    const rl = readline.createInterface({
      input: process.stdin,
      output: process.stdout,
    });
    if (hidden) {
      rl._writeToOutput = (s) => {
        if (s.includes(q)) rl.output.write(s);
      };
    }
    rl.question(q, (answer) => {
      rl.close();
      if (hidden) process.stdout.write('\n');
      resolve(answer.trim());
    });
  });

function readNextVersion() {
  if (!existsSync(AUTH_FILE_PATH)) return 1;
  try {
    const prev = JSON.parse(readFileSync(AUTH_FILE_PATH, 'utf8'));
    if (typeof prev?.version === 'number' && Number.isInteger(prev.version) && prev.version >= 1) {
      return prev.version + 1;
    }
  } catch {
    return 1;
  }
  return 1;
}

function parseEnvFile(content) {
  const map = new Map();
  for (const line of content.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eq = trimmed.indexOf('=');
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    const val = trimmed.slice(eq + 1).trim();
    if (key) map.set(key, val);
  }
  return map;
}

async function main() {
  console.log('\n=== إعداد لوحة التحكم ===\n');

  if (existsSync(AUTH_FILE_PATH)) {
    const again = await ask('اللوحة معدّة مسبقاً. هل تريد إعادة الإعداد؟ (اكتب نعم): ');
    if (again !== 'نعم') {
      console.log('تم الإلغاء، لم يتغير شيء.');
      return;
    }
  }

  let pw1 = '';
  do {
    pw1 = await ask('اكتب كلمة السر (12 حرفاً على الأقل): ', true);
    if (pw1.length < 12) {
      console.log('كلمة السر قصيرة جداً، حاول مرة أخرى.\n');
    }
  } while (pw1.length < 12);

  const pw2 = await ask('أعد كتابة كلمة السر: ', true);
  if (pw1 !== pw2) {
    console.log('\nكلمتا السر غير متطابقتين. أعد التشغيل.');
    process.exit(1);
  }

  // كلمة السر مخزّنة كـ scrypt hash فقط مع تزايد رقم الإصدار لإبطال الجلسات القديمة
  const salt = randomBytes(16);
  const key = await scrypt(pw1, salt, 64);
  const version = readNextVersion();

  writeFileSync(
    AUTH_FILE_PATH,
    JSON.stringify(
      {
        hash: `scrypt$${salt.toString('hex')}$${key.toString('hex')}`,
        version,
      },
      null,
      2
    ) + '\n',
    { mode: 0o600 }
  );

  // الحفاظ على STORE_PATH إن وُجد في .env.local
  const existingEnv = existsSync(ENV_LOCAL_PATH)
    ? parseEnvFile(readFileSync(ENV_LOCAL_PATH, 'utf8'))
    : new Map();

  const storePath = existingEnv.get('STORE_PATH');
  const secretPath = randomBytes(12).toString('hex');

  existingEnv.set('ADMIN_SESSION_SECRET', randomBytes(32).toString('hex'));
  existingEnv.set('ADMIN_SECRET_PATH', secretPath);
  existingEnv.delete('VITE_ADMIN_SECRET_PATH');
  if (storePath) {
    existingEnv.set('STORE_PATH', storePath);
  }

  const lines = Array.from(existingEnv.entries()).map(([k, v]) => `${k}=${v}`);
  writeFileSync(ENV_LOCAL_PATH, lines.join('\n') + '\n', { mode: 0o600 });

  console.log('\n✔ تم الإعداد بنجاح.');
  console.log('\nاحفظ هذا الرابط في مكان آمن (لا تشاركه مع أحد):');
  console.log(`http://localhost:3000/${secretPath}/login\n`);
  console.log('الآن يمكنك تشغيل المتجر عبر: ./start.sh أو npm run dev');
}

main().catch((err) => {
  console.error('✖ فشل الإعداد:', err instanceof Error ? err.message : err);
  process.exit(1);
});

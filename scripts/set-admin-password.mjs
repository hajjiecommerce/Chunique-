import { randomBytes, scrypt as _scrypt } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { promisify } from 'node:util';

const scrypt = promisify(_scrypt);

const pw = process.argv[2];
if (!pw || pw.length < 12) {
  console.error('الاستخدام: npm run admin:set-password -- كلمة_السر (12 حرفاً على الأقل)');
  process.exit(1);
}

const outFile = path.resolve(import.meta.dirname, '..', 'admin-auth.json');

let nextVersion = 1;
if (existsSync(outFile)) {
  try {
    const prev = JSON.parse(readFileSync(outFile, 'utf8'));
    if (typeof prev?.version === 'number' && Number.isFinite(prev.version) && prev.version >= 1) {
      nextVersion = Math.floor(prev.version) + 1;
    }
  } catch {
    nextVersion = 1;
  }
}

const salt = randomBytes(16);
const key = await scrypt(pw, salt, 64);

writeFileSync(
  outFile,
  JSON.stringify(
    {
      hash: `scrypt$${salt.toString('hex')}$${key.toString('hex')}`,
      version: nextVersion,
    },
    null,
    2
  ) + '\n',
  { mode: 0o600 }
);

console.log(`✔ تم حفظ كلمة السر مشفّرة في admin-auth.json (الإصدار ${nextVersion})`);

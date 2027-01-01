import { existsSync } from 'node:fs';
import { readdir, readFile, stat } from 'node:fs/promises';
import path from 'node:path';

const OUT_DIR = process.env.BUILD_OUT_DIR || (existsSync('dist') ? 'dist' : 'out');

// أنماط تدل على تسريب محتمل في المخرجات المبنية
const PATTERNS = [
  {
    name: 'متغير كلمة مرور أو سر مكشوف',
    re: /\b(ADMIN_PASSWORD|ADMIN_PASSCODE|ADMIN_TOKEN|ADMIN_SESSION_SECRET|DB_PASSWORD|SECRET_KEY)\s*[=:]\s*["']?[^\s"'`]{4,}/i,
  },
  {
    name: 'رمز وصول أو مفتاح API مكشوف',
    re: /\b(NETLIFY_TOKEN|API_KEY|ACCESS_TOKEN|PRIVATE_KEY)\s*[=:]\s*["']?[A-Za-z0-9._-]{8,}/i,
  },
  {
    name: 'توكن Bearer مُضمّن بالبناء',
    re: /Bearer\s+[A-Za-z0-9._-]{20,}/,
  },
  {
    name: 'مفتاح Google/Gemini API',
    re: /AIza[0-9A-Za-z_-]{30,}/,
  },
  {
    name: 'مفتاح Netlify/GitHub',
    re: /(nfp_|ghp_|github_pat_)[A-Za-z0-9_]{10,}/,
  },
  {
    name: 'مفتاح AWS',
    re: /AKIA[0-9A-Z]{16}/,
  },
  {
    name: 'مفتاح Stripe حي',
    re: /sk_live_[A-Za-z0-9]{10,}/,
  },
];

// ملفات يجب ألا توجد في المخرجات أصلاً
const FORBIDDEN_FILES = [
  '.env',
  '.env.local',
  '.env.production',
  'admin-auth.json',
  '.data-admin-auth.json',
  'orders-status.json',
  'orders.json',
];

// ملفات المخرجات المسموح بفحصها كنص
const TEXT_EXT = /\.(html|js|css|json|txt|xml|map|webmanifest)$/i;

async function walk(dir) {
  const entries = await readdir(dir, { withFileTypes: true });
  const files = [];
  for (const e of entries) {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) files.push(...(await walk(full)));
    else files.push(full);
  }
  return files;
}

async function main() {
  try {
    await stat(OUT_DIR);
  } catch {
    console.error(`✖ المجلد ${OUT_DIR} غير موجود. شغّل npm run build أولاً.`);
    process.exit(1);
  }

  const files = await walk(OUT_DIR);
  const problems = [];

  for (const file of files) {
    const base = path.basename(file);
    if (FORBIDDEN_FILES.includes(base)) {
      problems.push(`${file}: ملف يجب ألا يُنشر`);
      continue;
    }
    if (!TEXT_EXT.test(base)) continue;
    const content = await readFile(file, 'utf-8');
    for (const { name, re } of PATTERNS) {
      if (re.test(content)) problems.push(`${file}: ${name}`);
    }
  }

  if (problems.length) {
    console.error('✖ تم اكتشاف معلومات حساسة محتملة، أوقفت النشر:\n');
    problems.forEach((p) => console.error('  - ' + p));
    console.error('\nأزل هذه المعلومات ثم أعد البناء.');
    process.exit(1);
  }

  console.log(`✔ فحص الأمان نجح (${files.length} ملف في ${OUT_DIR}/)، لا توجد معلومات حساسة.`);
}

main();

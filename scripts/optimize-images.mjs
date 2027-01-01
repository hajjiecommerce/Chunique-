import { readdir, mkdir, stat } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';

const SRC = 'public/images';
const DEST = 'public/optimized';
const MAX_WIDTH = 800;

async function main() {
  if (!existsSync(SRC)) {
    console.log(`Skipping image optimization: ${SRC} directory not found.`);
    return;
  }

  let sharp;
  try {
    ({ default: sharp } = await import('sharp'));
  } catch {
    console.warn('sharp is not installed. Run "npm install -D sharp" to optimize images.');
    return;
  }

  await mkdir(DEST, { recursive: true });
  const files = (await readdir(SRC)).filter((f) => /\.(jpe?g|png|webp)$/i.test(f));

  if (files.length === 0) {
    console.log(`No images found in ${SRC}.`);
    return;
  }

  for (const file of files) {
    const input = path.join(SRC, file);
    const base = path.parse(file).name;
    const output = path.join(DEST, `${base}.webp`);

    await sharp(input)
      .resize({ width: MAX_WIDTH, withoutEnlargement: true })
      .webp({ quality: 75, effort: 6 })
      .toFile(output);

    const before = (await stat(input)).size;
    const after = (await stat(output)).size;
    console.log(`✓ ${file}: ${(before / 1024).toFixed(0)}KB → ${(after / 1024).toFixed(0)}KB`);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

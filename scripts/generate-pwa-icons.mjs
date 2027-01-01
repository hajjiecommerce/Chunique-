import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';

const publicDir = path.resolve(process.cwd(), 'public');
fs.mkdirSync(publicDir, { recursive: true });

const sourceIcon = path.resolve(process.cwd(), 'public/site-icon.jpg');
if (fs.existsSync(sourceIcon)) {
  try {
    execSync(`convert "${sourceIcon}" -resize 192x192 "${path.join(publicDir, 'pwa-192x192.png')}"`);
    execSync(`convert "${sourceIcon}" -resize 512x512 "${path.join(publicDir, 'pwa-512x512.png')}"`);
    execSync(`convert "${sourceIcon}" -resize 512x512 "${path.join(publicDir, 'pwa-maskable-512x512.png')}"`);
    execSync(`convert "${sourceIcon}" -resize 180x180 "${path.join(publicDir, 'apple-touch-icon.png')}"`);
    execSync(`convert "${sourceIcon}" -resize 64x64 "${path.join(publicDir, 'favicon.ico')}"`);
    execSync(`convert "${sourceIcon}" -resize 32x32 "${path.join(publicDir, 'favicon.png')}"`);

    // Create SVG embedding base64 icon
    const b64 = fs.readFileSync(path.join(publicDir, 'pwa-512x512.png')).toString('base64');
    const svgContent = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">
  <image href="data:image/png;base64,${b64}" width="512" height="512" />
</svg>\n`;
    fs.writeFileSync(path.join(publicDir, 'icon.svg'), svgContent);

    console.log('Successfully generated all PWA icons from site-icon.jpg');
    process.exit(0);
  } catch (err) {
    console.warn('ImageMagick generation note:', err.message);
  }
}

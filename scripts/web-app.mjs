// Web önizlemesini (kagainz.com/app) derler: örnek verili gerçek ekranlar, solda rehber, hesap açılmaz.
//   npm run web:app                 -> dist-app/ klasörüne yazar; içeriği sunucuda /app klasörüne konur
//   KAGAINZ_WEB_BASE=/demo npm run web:app   -> başka bir alt yol için
// Windows'ta da çalışsın diye ortam değişkenleri burada verilir.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const out = path.join(root, 'dist-app');
fs.rmSync(out, { recursive: true, force: true });
const r = spawnSync('npx', ['expo', 'export', '--platform', 'web', '--output-dir', out], {
  cwd: root,
  stdio: 'inherit',
  shell: process.platform === 'win32',
  env: { ...process.env, EXPO_PUBLIC_DEMO: '1', EXPO_NO_TELEMETRY: '1' },
});
if (r.status !== 0) process.exit(r.status ?? 1);
// Gizlilik, şartlar sayfaları ve robots.txt sitenin kökünde yayınlanır; önizleme klasöründe gereksiz.
for (const name of ['gizlilik', 'kullanim-sartlari', 'hesap-silme', 'robots.txt']) fs.rmSync(path.join(out, name), { recursive: true, force: true });
console.log(`\nHazır: ${path.relative(root, out)}/  (sunucuda /app klasörüne koy; /app altındaki bilinmeyen adresler /app/index.html'e gitmeli)`);

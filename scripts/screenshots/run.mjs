// Uygulamanın gerçek ekranlarını örnek verilerle (önizleme modu) telefon boyutunda PNG olarak kaydeder.
// Supabase'e hiç bağlanmaz: EXPO_PUBLIC_PREVIEW=1 ile derlenen web sürümü sahte veri kullanır.
//
//   npm run screenshots                      -> derler, screenshots/ klasörüne yazar
//   npm run screenshots -- --out ./x --only bugun,profil --no-build
//
// Tarayıcı: önce Playwright (npm i -D playwright && npx playwright install chromium),
// yoksa Qt WebEngine (scripts/screenshots/shoot_qt.py).
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '../..');
const args = process.argv.slice(2);
const opt = (name, fallback) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? args[i + 1] : fallback;
};
const outDir = path.resolve(opt('out', path.join(root, 'screenshots')));
const distDir = path.resolve(opt('dist', path.join(root, 'dist-preview')));
const only = opt('only', '')?.split(',').filter(Boolean) ?? [];
const width = Number(opt('width', 440));
const height = Number(opt('height', 956));
const wait = Number(opt('wait', 5000));

let jobs = JSON.parse(fs.readFileSync(path.join(here, 'screens.json'), 'utf8'));
if (only.length) jobs = jobs.filter((j) => only.includes(j.name));
fs.mkdirSync(outDir, { recursive: true });

if (!args.includes('--no-build')) {
  console.log('Önizleme sürümü derleniyor...');
  const r = spawnSync('npx', ['expo', 'export', '--platform', 'web', '--output-dir', distDir], {
    cwd: root,
    stdio: 'inherit',
    env: { ...process.env, EXPO_PUBLIC_PREVIEW: '1', EXPO_NO_TELEMETRY: '1', CI: '1' },
  });
  if (r.status !== 0) process.exit(r.status ?? 1);
}

// Basit statik sunucu; bilinmeyen adresler index.html'e düşer (expo-router tek sayfa).
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.ttf': 'font/ttf', '.json': 'application/json', '.ico': 'image/x-icon' };
const server = http.createServer((req, res) => {
  let file = path.join(distDir, decodeURIComponent(req.url.split('?')[0]));
  if (!file.startsWith(distDir)) return res.writeHead(403).end();
  if (!fs.existsSync(file) || fs.statSync(file).isDirectory()) file = path.join(distDir, 'index.html');
  res.writeHead(200, { 'content-type': types[path.extname(file)] ?? 'application/octet-stream' });
  fs.createReadStream(file).pipe(res);
});
await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
const base = `http://127.0.0.1:${server.address().port}`;

async function withPlaywright() {
  let chromium;
  try {
    ({ chromium } = await import('playwright'));
  } catch {
    return false;
  }
  let browser;
  try {
    browser = await chromium.launch();
  } catch (e) {
    console.log('Playwright tarayıcısı açılamadı, Qt denenecek:', String(e).split('\n')[0]);
    return false;
  }
  for (const job of jobs) {
    const page = await browser.newPage({ viewport: { width, height: job.height ?? height }, locale: 'tr-TR', deviceScaleFactor: 2 });
    await page.goto(base + job.path);
    await page.waitForTimeout(wait);
    if (job.click) {
      await page.getByText(job.click, { exact: false }).first().click();
      await page.waitForTimeout(2000);
    }
    const out = path.join(outDir, `${job.name}.png`);
    await page.screenshot({ path: out });
    console.log('saved', out);
    await page.close();
  }
  await browser.close();
  return true;
}

async function withQt() {
  const jobsFile = path.join(outDir, '.jobs.json');
  fs.writeFileSync(jobsFile, JSON.stringify(jobs));
  const py = ['python3.12', 'python3'].find((p) => spawnSync(p, ['-c', 'import PyQt6.QtWebEngineWidgets']).status === 0);
  if (!py) return false;
  const cmd = spawnSync('which', ['xvfb-run']).status === 0 && !process.env.DISPLAY ? ['xvfb-run', ['-a', py]] : [py, []];
  const child = spawn(cmd[0], [...cmd[1], path.join(here, 'shoot_qt.py'), base, outDir, jobsFile], {
    stdio: 'inherit',
    env: { ...process.env, W: String(width), H: String(height), WAIT: String(wait), QTWEBENGINE_CHROMIUM_FLAGS: '--no-sandbox --disable-gpu' },
  });
  await new Promise((ok) => child.on('exit', ok));
  fs.rmSync(jobsFile, { force: true });
  return true;
}

const done = (await withPlaywright()) || (await withQt());
server.close();
if (!done) {
  console.error('Tarayıcı bulunamadı. Playwright kur (npm i -D playwright && npx playwright install chromium) ya da PyQt6 WebEngine.');
  process.exit(1);
}

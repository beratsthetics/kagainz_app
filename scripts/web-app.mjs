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
// Sunucu yönlendirmesi: /app altındaki her adres (ör. /app/macros) uygulamanın index.html'ine gider.
// Apache (Linux Plesk, cPanel) .htaccess'i, IIS (Windows Plesk) web.config'i okur; ikisi de konur, hangisi geçerliyse o çalışır.
const base = (process.env.KAGAINZ_WEB_BASE || '/app').replace(/\/$/, '');
fs.writeFileSync(
  path.join(out, '.htaccess'),
  `Options -MultiViews
RewriteEngine On
RewriteBase ${base}/
RewriteRule ^index\\.html$ - [L]
RewriteCond %{REQUEST_FILENAME} !-f
RewriteCond %{REQUEST_FILENAME} !-d
RewriteRule . ${base}/index.html [L]

<IfModule mod_headers.c>
  <FilesMatch "\\.(js|ttf|otf|woff2?|png|jpg|webp)$">
    Header set Cache-Control "public, max-age=31536000, immutable"
  </FilesMatch>
  <FilesMatch "index\\.html$">
    Header set Cache-Control "no-cache"
  </FilesMatch>
</IfModule>
`,
);
fs.writeFileSync(
  path.join(out, 'web.config'),
  `<?xml version="1.0" encoding="UTF-8"?>
<configuration>
  <system.webServer>
    <rewrite>
      <rules>
        <rule name="Kagainz uygulama" stopProcessing="true">
          <match url=".*" />
          <conditions logicalGrouping="MatchAll">
            <add input="{REQUEST_FILENAME}" matchType="IsFile" negate="true" />
            <add input="{REQUEST_FILENAME}" matchType="IsDirectory" negate="true" />
          </conditions>
          <action type="Rewrite" url="${base}/index.html" />
        </rule>
      </rules>
    </rewrite>
    <staticContent>
      <remove fileExtension=".json" />
      <mimeMap fileExtension=".json" mimeType="application/json" />
      <remove fileExtension=".ttf" />
      <mimeMap fileExtension=".ttf" mimeType="font/ttf" />
      <remove fileExtension=".otf" />
      <mimeMap fileExtension=".otf" mimeType="font/otf" />
      <remove fileExtension=".woff2" />
      <mimeMap fileExtension=".woff2" mimeType="font/woff2" />
      <remove fileExtension=".webp" />
      <mimeMap fileExtension=".webp" mimeType="image/webp" />
    </staticContent>
  </system.webServer>
</configuration>
`,
);
console.log(`\nHazır: ${path.relative(root, out)}/  (içeriğini sunucuda /app klasörüne koy; yönlendirme için .htaccess ve web.config içinde)`);

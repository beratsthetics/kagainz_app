// Mağazaların istediği herkese açık gizlilik ve şartlar sayfalarını üretir.
// Çalıştır: node --experimental-strip-types scripts/legal-pages.mjs
// Çıktı public/ altına yazılır; `npx expo export -p web` bunları dist/'e kopyalar, böylece
// kagainz.com/gizlilik, kagainz.com/kullanim-sartlari ve kagainz.com/hesap-silme (Google Play) adresleri çalışır.
import { mkdirSync, writeFileSync } from 'node:fs';

import { DELETION, PRIVACY, TERMS } from '../lib/legalText.ts';

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

function page(t) {
  const body = t.sections
    .map((s) => `<h2>${esc(s.title)}</h2>\n${s.body.map((p) => `<p>${esc(p)}</p>`).join('\n')}`)
    .join('\n');
  return `<!DOCTYPE html>
<html lang="tr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(t.title)} · Kagainz</title>
<style>
body{margin:0;background:#08090B;color:#F4F4F5;font:16px/1.6 -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif}
main{max-width:720px;margin:0 auto;padding:40px 20px 80px}
h1{font-size:32px;margin:0 0 4px;letter-spacing:.5px}
h2{font-size:19px;margin:32px 0 8px;color:#fff}
p{margin:0 0 12px;color:#C9CAD1}
.meta{color:#8B8D98;font-size:14px;margin-bottom:24px}
a{color:#3D93FF}
</style>
</head>
<body>
<main>
<h1>${esc(t.title)}</h1>
<div class="meta">Kagainz · Son güncelleme: ${esc(t.updated)}</div>
<p>${esc(t.intro)}</p>
${body}
</main>
</body>
</html>
`;
}

for (const [dir, t] of [['gizlilik', PRIVACY], ['kullanim-sartlari', TERMS], ['hesap-silme', DELETION]]) {
  mkdirSync(`public/${dir}`, { recursive: true });
  writeFileSync(`public/${dir}/index.html`, page(t));
}
console.log('public/gizlilik, public/kullanim-sartlari ve public/hesap-silme sayfaları yazıldı.');

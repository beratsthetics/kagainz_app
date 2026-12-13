// Supabase migration yardımcısı.
//   node scripts/migrations.mjs check              -> aynı numaralı iki dosya var mı (CI bunu çalıştırır)
//   node scripts/migrations.mjs list               -> tüm migration'ları sırayla listeler
//   node scripts/migrations.mjs bundle 0035 0037   -> 0035..0037 arasını tek SQL olarak yazdırır
// bundle çıktısını Supabase > SQL Editor'e yapıştırıp çalıştırabilirsin.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const dir = join(import.meta.dirname, '..', 'supabase', 'migrations');
const files = readdirSync(dir).filter((f) => f.endsWith('.sql')).sort();
const num = (f) => f.split('_')[0];
const [cmd = 'list', from, to] = process.argv.slice(2);

if (cmd === 'check') {
  const seen = new Map();
  const bad = [];
  for (const f of files) {
    if (!/^\d{4}_[a-z0-9_]+\.sql$/.test(f)) bad.push(`Ad biçimi hatalı: ${f} (beklenen: 0001_ad.sql)`);
    const n = num(f);
    if (seen.has(n)) bad.push(`Aynı numara: ${seen.get(n)} ve ${f}`);
    seen.set(n, f);
  }
  if (bad.length) {
    console.error(bad.join('\n'));
    process.exit(1);
  }
  console.log(`${files.length} migration, numaralar benzersiz. Son: ${files.at(-1)}`);
} else if (cmd === 'list') {
  console.log(files.join('\n'));
} else if (cmd === 'bundle') {
  if (!from) {
    console.error('Kullanım: node scripts/migrations.mjs bundle <başlangıç> [bitiş]');
    process.exit(1);
  }
  const pick = files.filter((f) => num(f) >= from.padStart(4, '0') && num(f) <= (to ?? from).padStart(4, '0'));
  if (!pick.length) {
    console.error('Bu aralıkta migration yok.');
    process.exit(1);
  }
  for (const f of pick) process.stdout.write(`-- ===== ${f} =====\n${readFileSync(join(dir, f), 'utf8')}\n\n`);
} else {
  console.error(`Bilinmeyen komut: ${cmd}`);
  process.exit(1);
}

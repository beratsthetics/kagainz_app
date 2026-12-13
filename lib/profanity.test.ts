import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

import { BLOCKED_WORDS, hasProfanity } from './profanity.ts';

test('küfürler engellenir: kısaltma, büyük harf, tekrar, rakam, işaret, aralıklı yazım', () => {
  for (const t of [
    'amk', 'AMK ya', 'ammk', 'aq', 'siktir git', 'SİKTİR', 's i k t i r', 's.ktir', 's*ktir lan', 'or0spu', '0r0spu',
    'orospu çocuğu', 'yarrrak', 'amına koyayım', 'aminakoyim', 'götüne', 'götveren', 'o.ç', 'oç', 'ibnelik',
    '$erefsiz', 'dalyarak', 'f*ck', 'shitty', 'pezevenk',
  ])
    assert.equal(hasProfanity(t), true, t);
});

test('normal mesajlar geçer', () => {
  for (const t of [
    'sık sık geliyorum', 'SIK SIK', 'sıkıştım', 'siklet', 'sikke', 'götürdüm', 'I got it', 'akşam antrenman', 'ananas',
    'amin', 'kasık ağrısı', 'yaramaz çocuk', 'yaramadı', 'am yaptım', 'bacak günü', 'dikkat et', 'picture', 'sıktı',
    'Tasarım', 'kahvaltı', 'e.g. bu', 'www.site.com', 'a b c', 'o da', 'Başarılar!', 'küfür etmeyin', 'makas', '',
  ])
    assert.equal(hasProfanity(t), false, t);
});

test('sunucudaki kelime listesi uygulamadakiyle aynı', () => {
  const sql = readFileSync(new URL('../supabase/migrations/0041_profanity_filter.sql', import.meta.url), 'utf8');
  const fromSql = [...sql.matchAll(/\('([^']+)', (true|false)\)/g)].map((m) => `${m[1]}:${m[2]}`);
  assert.deepEqual(fromSql, BLOCKED_WORDS.map((b) => `${b.word}:${b.whole}`));
  const ts = readFileSync(new URL('./profanity.ts', import.meta.url), 'utf8');
  const [, from, to] = /const FROM = '([^']+)';\nconst TO = '([^']+)';/.exec(ts)!;
  assert.ok(sql.includes(`translate(t, '${from}', '${to}')`), 'harf çevirisi aynı');
});

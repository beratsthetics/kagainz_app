import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';

import { ERR_BUSY, ERR_CODE, ERR_DENIED, ERR_GENERIC, ERR_NOT_READY, ERR_OFFLINE, userError } from './userError';

test('sunucunun Türkçe kural metni olduğu gibi kalır', () => {
  assert.equal(userError('Bu görev şu an tamamlanamaz.'), 'Bu görev şu an tamamlanamaz.');
});

test('teknik metin üyenin anlayacağı cümleye döner', () => {
  assert.equal(userError('Could not find the function public.my_duels in the schema cache'), ERR_NOT_READY);
  assert.equal(userError('relation "public.follows" does not exist'), ERR_NOT_READY);
  assert.equal(userError('Bucket not found'), ERR_NOT_READY);
  assert.equal(userError('TypeError: Failed to fetch'), ERR_OFFLINE);
  assert.equal(userError('Network request failed'), ERR_OFFLINE);
  assert.equal(userError('Email rate limit exceeded'), ERR_BUSY);
  assert.equal(userError('Token has expired or is invalid'), ERR_CODE);
  assert.equal(userError('new row violates row-level security policy for table "messages"'), ERR_DENIED);
  assert.equal(userError('unexpected end of JSON input'), ERR_GENERIC);
  assert.equal(userError(undefined, 'Kaydedilemedi.'), 'Kaydedilemedi.');
});

test('üyeye SQL dosyası çalıştırmasını söyleyen metin kalmadı', () => {
  const files = (dir: string): string[] =>
    readdirSync(dir).flatMap((f) => {
      const p = join(dir, f);
      return statSync(p).isDirectory() ? files(p) : /\.tsx?$/.test(f) && !/\.test\.ts$/.test(f) ? [p] : [];
    });
  const bad = ['app', 'components', 'lib'].flatMap(files).filter((p) => /SQL dosyas\S* Supabase'de çalıştır/.test(readFileSync(p, 'utf8').replace(/\\'/g, "'")));
  assert.deepEqual(bad.filter((p) => !p.includes('panel')), []);
});

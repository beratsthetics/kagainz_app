import assert from 'node:assert/strict';
import { test } from 'node:test';

import { canReadChannel, canWriteChannel, channelById, channelSections, channelTitle, previewLine, previewTime, unreadBadge } from './channels.ts';

test('channelSections: ücretsiz üye üç grubu görür, Pro ve Max kilitli, eski Plus odası gizli', () => {
  const s = channelSections('free');
  assert.deepEqual(
    s.map((x) => [x.group, x.state]),
    [
      ['public', 'open'],
      ['pro', 'locked'],
      ['max', 'locked'],
    ],
  );
  assert.ok(!s.find((x) => x.group === 'pro')!.channels.some((c) => c.id === 'plus'));
});

test('channelSections: Max üye her grupta üye, Plus odasını da görür; koç her şeye üye', () => {
  const s = channelSections('max');
  assert.ok(s.every((x) => x.state !== 'locked'));
  assert.ok(s.find((x) => x.group === 'pro')!.channels.some((c) => c.id === 'plus'));
  assert.ok(channelSections('free', true).every((x) => x.state !== 'locked'));
});

test('yazma kuralı: duyurulara sadece koç, koça-sor a Pro ve üstü yazar, herkes okur', () => {
  const duyuru = channelById('duyurular')!;
  const sor = channelById('koca-sor')!;
  assert.equal(canWriteChannel(duyuru, 'max'), false);
  assert.equal(canWriteChannel(duyuru, 'free', true), true);
  assert.equal(canReadChannel(sor, 'free'), true);
  assert.equal(canWriteChannel(sor, 'free'), false);
  assert.equal(canWriteChannel(sor, 'pro'), true);
  assert.equal(canWriteChannel(sor, 'max'), true);
  assert.equal(canWriteChannel(channelById('genel')!, 'free'), true);
  assert.equal(canReadChannel(channelById('max')!, 'pro'), false);
});

test('channelTitle: büyük harfle başlayan ad, # yok; bilinmeyen odada Türkçe İ', () => {
  assert.equal(channelTitle('ogunler'), 'Öğünler');
  assert.equal(channelTitle('koca-sor'), 'Koça sor');
  assert.equal(channelTitle('max'), 'Max salonu');
  assert.equal(channelTitle('yeni'), 'Yeni');
  assert.equal(channelTitle('izmir-grubu'), 'İzmir grubu');
});

test('unreadBadge: 0 gizli, 99 üstü 99+', () => {
  assert.equal(unreadBadge(0), null);
  assert.equal(unreadBadge(undefined), null);
  assert.equal(unreadBadge(12), '12');
  assert.equal(unreadBadge(150), '99+');
});

test('previewLine ve previewTime', () => {
  const base = { room_id: 'genel', last_at: '2026-12-13T10:05:00', last_kind: 'text', last_body: 'Bugün kimler bacak yapıyor?', last_user: 'kaan', pinned_body: null };
  assert.equal(previewLine(base), 'kaan: Bugün kimler bacak yapıyor?');
  assert.equal(previewLine({ ...base, last_kind: 'meal', last_body: '' }), 'elif bir öğün paylaştı'.replace('elif', 'kaan'));
  assert.equal(previewLine({ ...base, last_at: null }), null);
  const now = new Date('2026-12-13T18:00:00');
  assert.equal(previewTime('2026-12-13T14:02:00', now), '14:02');
  assert.equal(previewTime('2026-12-12T23:00:00', now), 'dün');
  assert.equal(previewTime('2026-12-01T09:00:00', now), '01.12');
});

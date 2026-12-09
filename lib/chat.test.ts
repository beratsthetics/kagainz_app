import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  applyMention,
  buildRows,
  canEdit,
  dateLabel,
  isNetworkError,
  mentionQuery,
  splitMentions,
  statusOf,
  suggestUsernames,
  typingLabel,
} from './chat';

const now = new Date('2026-12-09T15:00:00');
const at = (s: string) => new Date(s).toISOString();

test('tarih etiketi: bugün, dün, tarih', () => {
  assert.equal(dateLabel(at('2026-12-09T08:00:00'), now, 'tr-TR'), 'Bugün');
  assert.equal(dateLabel(at('2026-12-08T23:59:00'), now, 'tr-TR'), 'Dün');
  assert.equal(dateLabel(at('2026-11-02T10:00:00'), now, 'tr-TR'), '2 Kasım');
  assert.equal(dateLabel(at('2025-11-02T10:00:00'), now, 'tr-TR'), '2 Kasım 2025');
});

test('satırlar: gün ayırıcı ve 5 dakikalık gruplama', () => {
  const msgs = [
    { id: 1, user_id: 'a', created_at: at('2026-12-08T10:00:00') },
    { id: 2, user_id: 'a', created_at: at('2026-12-09T10:00:00') },
    { id: 3, user_id: 'a', created_at: at('2026-12-09T10:03:00') },
    { id: 4, user_id: 'a', created_at: at('2026-12-09T10:20:00') },
    { id: 5, user_id: 'b', created_at: at('2026-12-09T10:21:00') },
  ];
  const rows = buildRows(msgs, { now });
  assert.deepEqual(
    rows.map((r) => (r.type === 'msg' ? `${r.message.id}${r.first ? 'F' : ''}${r.last ? 'L' : ''}` : r.type)),
    ['date', '1FL', 'date', '2F', '3L', '4FL', '5FL'],
  );
});

test('okunmamış çizgisi: son okunan id sonrası başkasının ilk mesajı', () => {
  const msgs = [
    { id: 10, user_id: 'b', created_at: at('2026-12-09T10:00:00') },
    { id: 11, user_id: 'me', created_at: at('2026-12-09T10:01:00') },
    { id: 12, user_id: 'b', created_at: at('2026-12-09T10:02:00') },
    { id: 13, user_id: 'b', created_at: at('2026-12-09T10:03:00') },
  ];
  const rows = buildRows(msgs, { me: 'me', unreadAfter: 10, now });
  assert.deepEqual(
    rows.map((r) => (r.type === 'msg' ? `${r.message.id}${r.first ? 'F' : ''}${r.last ? 'L' : ''}` : r.type)),
    ['date', '10FL', '11FL', 'unread', '12F', '13L'],
  );
  assert.equal(buildRows(msgs, { me: 'me', unreadAfter: 13, now }).some((r) => r.type === 'unread'), false);
});

test('@bahsetme parçalama', () => {
  assert.deepEqual(splitMentions('selam @ali nasılsın'), [
    { text: 'selam ', mention: false },
    { text: '@ali', mention: true },
    { text: ' nasılsın', mention: false },
  ]);
  assert.deepEqual(splitMentions('mail@site.com'), [{ text: 'mail@site.com', mention: false }]);
  assert.deepEqual(splitMentions('@a.b'), [{ text: '@a.b', mention: true }]);
});

test('@öneri: yazılan kelime, seçim ve liste', () => {
  assert.equal(mentionQuery('selam @Al'), 'al');
  assert.equal(mentionQuery('selam @'), '');
  assert.equal(mentionQuery('mail@x'), null);
  assert.equal(mentionQuery('selam'), null);
  assert.equal(applyMention('selam @al', 'ali'), 'selam @ali ');
  assert.deepEqual(suggestUsernames('a', ['ali', 'me', 'ayse', 'ali', null, 'bora'], 'me'), ['ali', 'ayse']);
  assert.deepEqual(suggestUsernames('', ['a', 'b', 'c'], null, 2), ['a', 'b']);
});

test('düzenleme 15 dakika ve ses değilse', () => {
  const t = new Date('2026-12-09T10:00:00').getTime();
  assert.equal(canEdit({ created_at: at('2026-12-09T09:50:00') }, t), true);
  assert.equal(canEdit({ created_at: at('2026-12-09T09:44:00') }, t), false);
  assert.equal(canEdit({ created_at: at('2026-12-09T09:59:00'), audio_path: 'x' }, t), false);
  assert.equal(canEdit({ created_at: at('2026-12-09T09:59:00'), deleted_at: 'x' }, t), false);
});

test('ağ hatası ayrımı', () => {
  assert.equal(isNetworkError(new TypeError('Network request failed')), true);
  assert.equal(isNetworkError({ message: 'TypeError: Failed to fetch' }), true);
  assert.equal(isNetworkError({ message: 'new row violates row-level security policy' }), false);
  assert.equal(isNetworkError({ message: 'Çok hızlı yazıyorsun, biraz bekle.' }), false);
});

test('yazıyor metni ve mesaj durumu', () => {
  assert.equal(typingLabel([]), null);
  assert.deepEqual(typingLabel(['ali']), { key: '@{0} yazıyor…', args: ['ali'] });
  assert.deepEqual(typingLabel(['a', 'b', 'c']), { key: '{0} kişi yazıyor…', args: ['3'] });
  assert.equal(statusOf({ id: -1, status: 'queued' }, 100), 'queued');
  assert.equal(statusOf({ id: 5 }, 5), 'read');
  assert.equal(statusOf({ id: 6 }, 5), 'sent');
});

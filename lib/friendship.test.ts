import assert from 'node:assert/strict';
import { test } from 'node:test';

import { checkMedia, relationOf, segmentFill, shortAgo, splitFriends } from './friendship.ts';

test('relationOf maps follow directions to friendship states', () => {
  assert.equal(relationOf(true, true), 'friends');
  assert.equal(relationOf(true, false), 'requested');
  assert.equal(relationOf(false, true), 'incoming');
  assert.equal(relationOf(false, false), 'none');
});

test('splitFriends separates friends, incoming requests and sent requests', () => {
  const a = { id: 'a' };
  const b = { id: 'b' };
  const c = { id: 'c' };
  const { friends, requests, sent } = splitFriends([a, b], [b, c]);
  assert.deepEqual(friends, [b]);
  assert.deepEqual(requests, [c]);
  assert.deepEqual(sent, [a]);
});

test('shortAgo gives short Turkish durations', () => {
  const now = Date.parse('2027-01-01T12:00:00Z');
  assert.equal(shortAgo('2027-01-01T11:59:40Z', now), 'şimdi');
  assert.equal(shortAgo('2027-01-01T11:55:00Z', now), '5 dk');
  assert.equal(shortAgo('2027-01-01T07:00:00Z', now), '5 sa');
  assert.equal(shortAgo('2026-12-29T12:00:00Z', now), '3 g');
  assert.equal(shortAgo('2026-12-01T12:00:00Z', now), '4 hf');
});

test('checkMedia accepts photos and short videos only', () => {
  assert.deepEqual(checkMedia({ type: 'image', mimeType: 'image/png' }), { kind: 'image', mime: 'image/png', ext: 'png' });
  assert.deepEqual(checkMedia({ type: 'image', mimeType: 'image/heic' }), { kind: 'image', mime: 'image/jpeg', ext: 'jpg' });
  assert.deepEqual(checkMedia({ type: 'video', mimeType: 'video/quicktime', duration: 30000 }), { kind: 'video', mime: 'video/quicktime', ext: 'mov' });
  assert.ok('error' in checkMedia({ type: 'video', duration: 90000 }));
  assert.ok('error' in checkMedia({ type: 'image', fileSize: 60 * 1024 * 1024 }));
});

test('segmentFill fills earlier stories and the running one partly', () => {
  assert.equal(segmentFill(0, 2, 0.5), 1);
  assert.equal(segmentFill(2, 2, 0.5), 0.5);
  assert.equal(segmentFill(3, 2, 0.5), 0);
  assert.equal(segmentFill(2, 2, 1.4), 1);
});

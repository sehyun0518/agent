import test from 'node:test';
import assert from 'node:assert/strict';
import { placeHold, queueFor, markReady, expireHolds } from './reservations.mjs';

const now = new Date('2026-06-03T10:00:00Z');

test('places a hold once per tool', () => {
  const holds = placeHold([], { id: 'H-1', memberId: 'M-7', toolId: 'T-3' }, now);
  assert.equal(queueFor(holds, 'T-3').length, 1);
  assert.equal(queueFor(holds, 'T-4').length, 0);
  assert.throws(() => placeHold(holds, { id: 'H-2', memberId: 'M-7', toolId: 'T-3' }, now));
});

test('ready holds expire after the pickup date', () => {
  const [hold] = placeHold([], { id: 'H-1', memberId: 'M-7', toolId: 'T-3' }, now);
  const ready = markReady(hold, now);
  assert.equal(ready.status, 'ready');
  assert.equal(expireHolds([ready], now)[0].status, 'ready');
  assert.equal(expireHolds([ready], new Date('2026-06-20T10:00:00Z'))[0].status, 'expired');
});

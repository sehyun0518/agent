import test from 'node:test';
import assert from 'node:assert/strict';
import { depositFor, placeDeposit, releaseDeposit, keepForDamage } from './deposits.mjs';

const now = new Date('2026-06-03T10:00:00Z');

test('works out the deposit', () => {
  assert.equal(depositFor({ replacementCents: 8999 }), 1800);
  assert.equal(depositFor({ replacementCents: 90000 }), 10000);
});

test('places and releases', () => {
  const held = placeDeposit({ id: 'L-1' }, { replacementCents: 8000 }, now);
  assert.equal(held.status, 'held');
  assert.equal(releaseDeposit(held, now).status, 'released');
});

test('keeps part of it for damage', () => {
  const held = placeDeposit({ id: 'L-1' }, { replacementCents: 8000 }, now);
  assert.equal(keepForDamage(held, 700, now).keptCents, 700);
  assert.equal(keepForDamage(held, 9900, now).keptCents, 1600);
});

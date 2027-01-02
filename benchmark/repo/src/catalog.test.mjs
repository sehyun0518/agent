import test from 'node:test';
import assert from 'node:assert/strict';
import { createTool, addTool, publicTool, addRating, flagForRepair, withdrawTool } from './catalog.mjs';

const sander = createTool({ id: 'T-014', name: 'Belt sander', replacementCents: 9000, lateRateCents: 100 });

test('adds a tool once', () => {
  const catalog = addTool([], sander);
  assert.equal(catalog.length, 1);
  assert.throws(() => addTool(catalog, sander));
});

test('shows availability on the website', () => {
  assert.equal(publicTool(sander).available, true);
  assert.equal(publicTool(withdrawTool(sander, 'worn out')).available, false);
});

test('collects ratings and repair flags', () => {
  assert.deepEqual(addRating(sander, 4).ratings, [4]);
  assert.throws(() => addRating(sander, 6));
  assert.deepEqual(flagForRepair(sander, 'belt slips').flags, ['belt slips']);
});

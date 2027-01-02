import test from 'node:test';
import assert from 'node:assert/strict';
import { can } from './permissions.mjs';

test('roles can do their own work', () => {
  assert.equal(can('volunteer', 'loans:checkout'), true);
  assert.equal(can('coordinator', 'tools:add'), true);
  assert.equal(can('treasurer', 'exports:run'), true);
});

test('an unknown role can do nothing', () => {
  assert.equal(can('visitor', 'loans:checkout'), false);
});

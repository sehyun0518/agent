import test from 'node:test';
import assert from 'node:assert/strict';
import { parseAmount, formatCents, sumCents } from './money.mjs';

test('parses and formats amounts', () => {
  assert.equal(parseAmount('12.50'), 1250);
  assert.equal(parseAmount('7'), 700);
  assert.equal(formatCents(1205), '$12.05');
  assert.equal(formatCents(-50), '-$0.50');
});

test('rejects text that is not an amount', () => {
  assert.throws(() => parseAmount('twelve'));
});

test('sums amounts', () => {
  assert.equal(sumCents([100, 250, -50]), 300);
});

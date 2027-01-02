import test from 'node:test';
import assert from 'node:assert/strict';
import { loansCsv } from './exports.mjs';

test('writes one line per loan and a header', () => {
  const csv = loansCsv([
    { id: 'L-1', memberId: 'M-7', toolId: 'T-3', outOn: '2026-06-03', dueOn: '2026-06-10', returnedOn: null, lateFeeCents: 0 },
    { id: 'L-2', memberId: 'M-8', toolId: 'T-4', outOn: '2026-06-03', dueOn: '2026-06-10', returnedOn: '2026-06-11', lateFeeCents: 100 },
  ]);
  assert.equal(csv.trim().split('\n').length, 3);
  assert.match(csv, /L-2/);
});

test('quotes awkward text', () => {
  assert.match(loansCsv([{ id: 'L-1,b' }]), /"L-1,b"/);
});

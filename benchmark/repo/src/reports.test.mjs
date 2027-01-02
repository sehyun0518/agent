import test from 'node:test';
import assert from 'node:assert/strict';
import { monthlySummary } from './reports.mjs';

test('counts the loans of one month', () => {
  const tools = [{ id: 'T-1', category: 'garden' }, { id: 'T-2', category: 'plumbing' }];
  const loans = [
    ...Array.from({ length: 6 }, () => ({ toolId: 'T-1', outOn: '2026-06-03' })),
    { toolId: 'T-2', outOn: '2026-06-09' },
    { toolId: 'T-1', outOn: '2026-05-30' },
  ];
  assert.deepEqual(monthlySummary(loans, tools, '2026-06'), {
    month: '2026-06',
    loans: 7,
    byCategory: { garden: 6, other: 1 },
  });
});

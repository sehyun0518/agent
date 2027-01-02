import test from 'node:test';
import assert from 'node:assert/strict';
import { createTool } from './catalog.mjs';
import { registerMember } from './members.mjs';
import { checkout, renewLoan, returnLoan, isOverdue } from './loans.mjs';

const now = new Date('2026-06-03T10:00:00Z');
const member = registerMember({ id: 'M-7', name: 'Ines', email: 'ines@example.test', birthday: '1990-02-11' }, now);
const tool = createTool({ id: 'T-3', name: 'Step ladder', replacementCents: 8000, lateRateCents: 100 });
const start = () => checkout({ id: 'L-1', member, tool, openLoans: [] }, now);

test('checks a tool out', () => {
  const result = start();
  assert.equal(result.loan.dueOn, '2026-06-10');
  assert.equal(result.tool.status, 'on-loan');
  assert.equal(result.member.loanCount, 1);
});

test('refuses a tool that is already out', () => {
  assert.throws(() => checkout({ id: 'L-2', member, tool: start().tool, openLoans: [] }, now));
});

test('renews a loan', () => {
  const { loan, tool: out } = start();
  assert.equal(renewLoan(loan, out, { someoneWaiting: false }).dueOn, '2026-06-17');
  assert.throws(() => renewLoan(loan, out, { someoneWaiting: true }));
});

test('returns a loan', () => {
  const { loan, tool: out } = start();
  const back = returnLoan(loan, out, new Date('2026-06-09T12:00:00Z'));
  assert.equal(back.loan.returnedOn, '2026-06-09');
  assert.equal(back.tool.status, 'awaiting-inspection');
});

test('spots overdue loans', () => {
  const { loan } = start();
  assert.equal(isOverdue(loan, new Date('2026-06-10T12:00:00Z')), false);
  assert.equal(isOverdue(loan, new Date('2026-06-11T12:00:00Z')), true);
});

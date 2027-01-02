import test from 'node:test';
import assert from 'node:assert/strict';
import { dueReminder, overdueNotice } from './notifications.mjs';

const loan = { id: 'L-1', dueOn: '2026-06-10' };
const member = { id: 'M-7', name: 'Ines', email: 'ines@example.test', phone: null };
const tool = { id: 'T-3', name: 'Step ladder' };

test('reminds the day before', () => {
  const message = dueReminder(loan, member, tool);
  assert.equal(message.day, '2026-06-09');
  assert.equal(message.to, 'ines@example.test');
  assert.match(message.text, /Step ladder/);
});

test('the overdue notice states the fee', () => {
  const message = overdueNotice(loan, member, tool, 100);
  assert.equal(message.day, '2026-06-11');
  assert.match(message.text, /\$1\.00/);
});

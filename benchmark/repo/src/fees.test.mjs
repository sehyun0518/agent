import test from 'node:test';
import assert from 'node:assert/strict';
import { lateDays, lateFee, waiveFee } from './fees.mjs';

const loan = { id: 'L-1', memberId: 'M-7', dueOn: '2026-06-10', returnedOn: null, lateRateCents: 100 };

test('nothing is owed on the due date', () => {
  assert.equal(lateFee(loan, new Date('2026-06-10T18:00:00Z')), 0);
});

test('charges for each late day', () => {
  assert.equal(lateDays(loan, new Date('2026-06-13T09:00:00Z')), 3);
  assert.equal(lateFee(loan, new Date('2026-06-13T09:00:00Z')), 300);
  assert.equal(lateFee({ ...loan, returnedOn: '2026-06-12' }, new Date('2026-07-01T09:00:00Z')), 200);
});

test('a waiver cancels the amount and keeps the reason', () => {
  const fee = { loanId: 'L-1', memberId: 'M-7', amountCents: 300 };
  const waiver = waiveFee({ id: 'S-1', role: 'coordinator' }, fee, 'hospital stay');
  assert.equal(waiver.amountCents, -300);
  assert.throws(() => waiveFee({ id: 'S-1', role: 'coordinator' }, fee, ''));
});

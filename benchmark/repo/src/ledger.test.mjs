import test from 'node:test';
import assert from 'node:assert/strict';
import { recordEntry, balanceFor } from './ledger.mjs';

const now = new Date('2026-06-12T10:00:00Z');

test('keeps a balance per member', () => {
  let ledger = recordEntry([], { memberId: 'M-7', kind: 'late-fee', amountCents: 300 }, now);
  ledger = recordEntry(ledger, { memberId: 'M-7', kind: 'payment', amountCents: -200 }, now);
  ledger = recordEntry(ledger, { memberId: 'M-8', kind: 'damage', amountCents: 900 }, now);
  assert.equal(balanceFor(ledger, 'M-7'), 100);
  assert.equal(ledger[1].id, 2);
});

test('refuses unknown kinds', () => {
  assert.throws(() => recordEntry([], { memberId: 'M-7', kind: 'gift', amountCents: 1 }, now));
});

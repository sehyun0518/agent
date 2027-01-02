const KINDS = ['late-fee', 'waiver', 'damage', 'payment', 'correction'];

export function recordEntry(ledger, { memberId, kind, amountCents, note = '' }, now) {
  if (!KINDS.includes(kind)) throw new Error(`Unknown kind: ${kind}`);
  const entry = { id: ledger.length + 1, at: now.toISOString(), memberId, kind, amountCents, note };
  return [...ledger, entry];
}

// Positive means the member owes us.
export function balanceFor(ledger, memberId) {
  return ledger
    .filter((entry) => entry.memberId === memberId)
    .reduce((total, entry) => total + entry.amountCents, 0);
}

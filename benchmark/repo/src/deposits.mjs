import { toDay } from './clock.mjs';

const DEPOSIT_SHARE = 0.2;
const MAX_DEPOSIT_CENTS = 10000;

export function depositFor(tool) {
  const wholeDollars = Math.round((tool.replacementCents * DEPOSIT_SHARE) / 100);
  return Math.min(wholeDollars * 100, MAX_DEPOSIT_CENTS);
}

export function placeDeposit(loan, tool, now) {
  return { loanId: loan.id, amountCents: depositFor(tool), placedOn: toDay(now), status: 'held' };
}

export function releaseDeposit(deposit, now) {
  if (deposit.status !== 'held') return deposit;
  return { ...deposit, status: 'released', settledOn: toDay(now) };
}

export function keepForDamage(deposit, damageCents, now) {
  if (deposit.status !== 'held') throw new Error('Deposit is already settled');
  const keptCents = Math.min(damageCents, deposit.amountCents);
  return { ...deposit, status: 'kept', keptCents, settledOn: toDay(now) };
}

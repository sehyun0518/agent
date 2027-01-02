import { daysBetween, toDay } from './clock.mjs';
import { can } from './permissions.mjs';

const MAX_LATE_FEE_CENTS = 1500;

export function lateDays(loan, now) {
  const end = loan.returnedOn ?? toDay(now);
  return Math.max(0, daysBetween(loan.dueOn, end));
}

export function lateFee(loan, now) {
  return Math.min(lateDays(loan, now) * loan.lateRateCents, MAX_LATE_FEE_CENTS);
}

export function waiveFee(staff, { loanId, memberId, amountCents }, reason) {
  if (!can(staff.role, 'fees:waive')) throw new Error('Not allowed to waive fees');
  if (!reason) throw new Error('A reason is needed');
  return { kind: 'waiver', loanId, memberId, amountCents: -amountCents, reason, by: staff.id };
}

import { toDay, addDays, weekday } from './clock.mjs';

const LOAN_DAYS = 7;
const MAX_RENEWALS = 2;
const MAX_OPEN_LOANS = 5;
const MONDAY = 1;

export function dueDate(startDay) {
  const day = addDays(startDay, LOAN_DAYS);
  return weekday(day) === MONDAY ? addDays(day, 1) : day;
}

export function checkout({ id, member, tool, openLoans }, now) {
  if (member.status !== 'active') throw new Error('Member cannot borrow');
  if (tool.status !== 'available') throw new Error('Tool is not available');
  if (tool.consumable) throw new Error('Consumables are not lent');
  if (openLoans.length >= MAX_OPEN_LOANS) throw new Error('Too many open loans');
  if (tool.powered && !member.inductionOn) throw new Error('Induction needed');

  const today = toDay(now);
  const loan = {
    id,
    memberId: member.id,
    toolId: tool.id,
    lateRateCents: tool.lateRateCents,
    outOn: today,
    dueOn: dueDate(today),
    renewals: 0,
    returnedOn: null,
  };
  return {
    loan,
    tool: { ...tool, status: 'on-loan' },
    member: { ...member, loanCount: member.loanCount + 1 },
  };
}

export function renewLoan(loan, tool, { someoneWaiting }) {
  if (loan.returnedOn) throw new Error('Loan is already finished');
  if (tool.status === 'withdrawn') throw new Error('Tool has been withdrawn');
  if (someoneWaiting) throw new Error('Someone is waiting for this tool');
  if (loan.renewals >= MAX_RENEWALS) throw new Error('No renewals left');
  return { ...loan, dueOn: dueDate(loan.dueOn), renewals: loan.renewals + 1 };
}

export function returnLoan(loan, tool, now) {
  if (loan.returnedOn) return { loan, tool };
  return {
    loan: { ...loan, returnedOn: toDay(now) },
    tool: tool.status === 'withdrawn' ? tool : { ...tool, status: 'awaiting-inspection' },
  };
}

export function isOverdue(loan, now) {
  return !loan.returnedOn && loan.dueOn < toDay(now);
}

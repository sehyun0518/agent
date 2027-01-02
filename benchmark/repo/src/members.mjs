import { toDay, addDays } from './clock.mjs';

const MINIMUM_AGE = 18;
const ERASE_AFTER_DAYS = 30;

function ageOn(birthday, day) {
  const years = Number(day.slice(0, 4)) - Number(birthday.slice(0, 4));
  return day.slice(5) < birthday.slice(5) ? years - 1 : years;
}

export function registerMember({ id, name, email, phone = null, birthday }, now) {
  const today = toDay(now);
  if (ageOn(birthday, today) < MINIMUM_AGE) throw new Error('Member is too young');
  return {
    id,
    name,
    email,
    phone,
    birthday,
    joinedOn: today,
    inductionOn: null,
    loanCount: 0,
    status: 'active',
    closedOn: null,
  };
}

export function recordInduction(member, now) {
  return { ...member, inductionOn: toDay(now) };
}

export function suspendMember(member, reason) {
  return { ...member, status: 'suspended', suspendedReason: reason };
}

export function closeAccount(member, now) {
  return { ...member, status: 'closed', closedOn: toDay(now) };
}

export function isDueForErasure(member, now) {
  return member.status === 'closed' && addDays(member.closedOn, ERASE_AFTER_DAYS) <= toDay(now);
}

export function eraseMember(member) {
  return { id: member.id, status: 'erased' };
}

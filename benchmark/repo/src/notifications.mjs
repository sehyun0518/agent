import { addDays } from './clock.mjs';
import { formatCents } from './money.mjs';

const SEND_AT = '10:00';

export function chooseChannel(member) {
  return { channel: 'email', to: member.email };
}

// localTime is wall-clock time where the library is.
export function dueReminder(loan, member, tool) {
  return {
    ...chooseChannel(member),
    day: addDays(loan.dueOn, -1),
    localTime: SEND_AT,
    subject: `${tool.name} is due back tomorrow`,
    text: `Hi ${member.name}, the ${tool.name} is due back on ${loan.dueOn}. Need it longer? You can ask for a renewal.`,
  };
}

export function overdueNotice(loan, member, tool, feeCents) {
  return {
    ...chooseChannel(member),
    day: addDays(loan.dueOn, 1),
    localTime: SEND_AT,
    subject: `Could you bring back the ${tool.name}?`,
    text: `Hi ${member.name}, the ${tool.name} was due on ${loan.dueOn}. The late fee so far is ${formatCents(feeCents)}.`,
  };
}

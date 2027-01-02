export function logEvent(log, { action, subjectId, staffId }, now) {
  return [...log, { at: now.toISOString(), action, subjectId, staffId }];
}

export function logReturn(log, loan, staffId, now) {
  return logEvent(log, { action: 'loan.returned', subjectId: loan.id, staffId }, now);
}

export function eventsFor(log, subjectId) {
  return log.filter((event) => event.subjectId === subjectId);
}

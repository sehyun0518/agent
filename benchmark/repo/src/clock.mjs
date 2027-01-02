const DAY_MS = 24 * 60 * 60 * 1000;

export function toDay(date) {
  return date.toISOString().slice(0, 10);
}

export function addDays(day, count) {
  return toDay(new Date(Date.parse(day) + count * DAY_MS));
}

export function daysBetween(from, to) {
  return Math.round((Date.parse(to) - Date.parse(from)) / DAY_MS);
}

// 0 is Sunday.
export function weekday(day) {
  return new Date(day).getUTCDay();
}

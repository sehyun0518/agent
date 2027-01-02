import { toDay, addDays } from './clock.mjs';

const PICKUP_DAYS = 3;

export function placeHold(holds, { id, memberId, toolId }, now) {
  const duplicate = holds.some(
    (hold) => hold.memberId === memberId && hold.toolId === toolId && hold.status !== 'expired',
  );
  if (duplicate) throw new Error('Member already has a hold on this tool');
  const hold = { id, memberId, toolId, placedAt: now.toISOString(), status: 'waiting', pickupBy: null };
  return [...holds, hold];
}

export function queueFor(holds, toolId) {
  return holds
    .filter((hold) => hold.toolId === toolId && hold.status === 'waiting')
    .sort((a, b) => a.placedAt.localeCompare(b.placedAt));
}

export function markReady(hold, now) {
  return { ...hold, status: 'ready', pickupBy: addDays(toDay(now), PICKUP_DAYS) };
}

export function expireHolds(holds, now) {
  const today = toDay(now);
  return holds.map((hold) =>
    hold.status === 'ready' && hold.pickupBy < today ? { ...hold, status: 'expired' } : hold,
  );
}

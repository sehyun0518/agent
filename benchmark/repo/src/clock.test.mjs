import test from 'node:test';
import assert from 'node:assert/strict';
import { toDay, addDays, daysBetween, weekday } from './clock.mjs';

test('turns a date into a day', () => {
  assert.equal(toDay(new Date('2026-06-03T22:15:00Z')), '2026-06-03');
});

test('adds and counts days across a month end', () => {
  assert.equal(addDays('2026-01-30', 3), '2026-02-02');
  assert.equal(daysBetween('2026-01-30', '2026-02-02'), 3);
});

test('knows the weekday', () => {
  assert.equal(weekday('2026-06-03'), 3);
});

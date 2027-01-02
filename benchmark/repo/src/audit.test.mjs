import test from 'node:test';
import assert from 'node:assert/strict';
import { logEvent, logReturn, eventsFor } from './audit.mjs';

const now = new Date('2026-06-12T10:00:00Z');

test('logs who did what', () => {
  let log = logEvent([], { action: 'tool.withdrawn', subjectId: 'T-3', staffId: 'S-1' }, now);
  log = logReturn(log, { id: 'L-1', memberId: 'M-7' }, 'S-2', now);
  assert.equal(log.length, 2);
  assert.equal(eventsFor(log, 'L-1')[0].staffId, 'S-2');
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { registerMember, recordInduction, suspendMember, closeAccount, isDueForErasure } from './members.mjs';

const now = new Date('2026-06-03T10:00:00Z');
const form = { id: 'M-7', name: 'Ines Okafor', email: 'ines@example.test', birthday: '1990-02-11' };

test('registers an adult', () => {
  const member = registerMember(form, now);
  assert.equal(member.status, 'active');
  assert.equal(member.joinedOn, '2026-06-03');
  assert.throws(() => registerMember({ ...form, birthday: '2008-06-04' }, now));
});

test('records an induction and a suspension', () => {
  const member = registerMember(form, now);
  assert.equal(recordInduction(member, now).inductionOn, '2026-06-03');
  assert.equal(suspendMember(member, 'unreturned ladder').status, 'suspended');
});

test('closed accounts become due for erasure', () => {
  const closed = closeAccount(registerMember(form, now), now);
  assert.equal(isDueForErasure(closed, new Date('2026-06-20T10:00:00Z')), false);
  assert.equal(isDueForErasure(closed, new Date('2026-07-03T10:00:00Z')), true);
});

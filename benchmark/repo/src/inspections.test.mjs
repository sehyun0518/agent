import test from 'node:test';
import assert from 'node:assert/strict';
import { inspectTool } from './inspections.mjs';

const now = new Date('2026-06-10T10:00:00Z');
const tool = { id: 'T-3', status: 'awaiting-inspection', flags: ['loose hinge'] };

test('a passed tool goes back on the shelf', () => {
  const result = inspectTool(tool, { passed: true, inspectorId: 'S-2' }, now);
  assert.equal(result.tool.status, 'available');
  assert.deepEqual(result.tool.flags, []);
});

test('a failed tool goes to repair', () => {
  const result = inspectTool(tool, { passed: false, note: 'hinge', inspectorId: 'S-2' }, now);
  assert.equal(result.tool.status, 'repair');
  assert.equal(result.inspection.note, 'hinge');
});

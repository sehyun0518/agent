import test from 'node:test';
import assert from 'node:assert/strict';
import { ok, fail, paginate } from './api.mjs';

test('wraps results and errors', () => {
  assert.deepEqual(ok([1]).body, { data: [1] });
  assert.equal(fail(404, 'tool_not_found', 'No such tool').body.error.code, 'tool_not_found');
});

test('cuts a list into pages', () => {
  const page = paginate([1, 2, 3, 4, 5], { page: 2, size: 2 });
  assert.deepEqual(page.items, [3, 4]);
  assert.equal(page.total, 5);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { createTool } from './catalog.mjs';
import { searchTools } from './search.mjs';

const catalog = [
  createTool({ id: 'T-1', name: 'Orbital sander' }),
  createTool({ id: 'T-2', name: 'Belt sander' }),
  createTool({ id: 'T-3', name: 'Step ladder' }),
];

test('finds tools by name and sorts them', () => {
  assert.deepEqual(searchTools(catalog, 'SANDER').map((tool) => tool.id), ['T-2', 'T-1']);
});

test('an empty search finds nothing', () => {
  assert.deepEqual(searchTools(catalog, '  '), []);
});

import { toDay } from './clock.mjs';

export function inspectTool(tool, { passed, note = '', inspectorId }, now) {
  if (tool.status !== 'awaiting-inspection' && tool.status !== 'repair') {
    throw new Error('Tool is not waiting for an inspection');
  }
  const inspection = { toolId: tool.id, passed, note, inspectorId, on: toDay(now) };
  const status = passed ? 'available' : 'repair';
  const flags = passed ? [] : tool.flags;
  return { inspection, tool: { ...tool, status, flags } };
}

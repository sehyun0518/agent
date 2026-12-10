// 도구가 무슨 권한을 요구하는지의 단일 출처.
// `Bash`는 read다. write로 세면 거의 모든 역할이 쓰기 역할이 된다.

export const TOOL_REQUIREMENTS = {
  Read: { filesystem: 'read' },
  Grep: { filesystem: 'read' },
  Glob: { filesystem: 'read' },
  Bash: { filesystem: 'read' },
  Task: {},
  Write: { filesystem: 'write' },
  Edit: { filesystem: 'write' },
  NotebookEdit: { filesystem: 'write' },
  WebFetch: { network: 'allowlist' },
  WebSearch: { network: 'allowlist' },
}

/**
 * 도구가 요구하는 권한. 모르는 도구는 null.
 * @returns {{filesystem?: string, network?: string} | null}
 */
export function toolRequirement(tool) {
  if (TOOL_REQUIREMENTS[tool]) return TOOL_REQUIREMENTS[tool]
  if (tool.startsWith('mcp__')) return { filesystem: 'read' }
  return null
}

/** 파일시스템에 쓰는 도구인가. 모르는 도구는 아니라고 본다. */
export function writesFilesystem(tool) {
  return toolRequirement(tool)?.filesystem === 'write'
}

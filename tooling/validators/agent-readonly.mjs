// readonly로 선언한 역할이 쓰기 도구를 들고 있지 않은지 본다.
// 한계: Bash는 여기서 잡지 못한다 — 도구-권한 매핑이 filesystem:read로 분류한다.

const WRITE_TOOLS = new Set(['Write', 'Edit', 'NotebookEdit'])

// 전제: 스키마를 통과한 문서만 들어온다. 원소가 null이면 여기 오기 전에 스키마에서 걸린다.

/** readonly:true인 역할이 든 쓰기 도구. 없으면 빈 배열. */
export function findReadonlyWriteTools(agents) {
  const violations = []
  for (const agent of agents ?? []) {
    if (agent.readonly !== true) continue
    for (const tool of agent.tools ?? []) {
      if (WRITE_TOOLS.has(tool)) violations.push({ agent: agent.id, tool })
    }
  }
  return violations
}

/** readonly:true인 역할이 memory도 선언한 항목. 없으면 빈 배열. */
export function findReadonlyMemory(agents) {
  const violations = []
  for (const agent of agents ?? []) {
    if (agent.readonly === true && agent.memory) violations.push({ agent: agent.id, memory: agent.memory })
  }
  return violations
}

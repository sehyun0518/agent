// 에스컬레이션이 끝나는지 본다 (ADR-0029).
// orchestrator는 Capability가 아니라 종점이다.

const TERMINAL = 'orchestrator'

// action이 escalate일 때만 대상을 따라간다. 스키마 실패한 문서도 여기 들어온다.
const escalationTargetOf = (capability) => {
  const violation = capability?.failure?.['contract-violation']
  if (violation?.action !== 'escalate') return TERMINAL
  return violation.escalateTo ?? TERMINAL
}

/**
 * 존재하지 않는 Capability로 에스컬레이션하는 선언.
 * @returns {Array<{capability: string, escalateTo: string}>}
 */
export function findDanglingEscalations(capabilities) {
  const found = []
  for (const [id, capability] of capabilities ?? []) {
    const target = escalationTargetOf(capability)
    if (target === TERMINAL || capabilities.has(target)) continue
    found.push({ capability: id, escalateTo: target })
  }
  return found
}

/**
 * 종점에 닿지 않고 도는 에스컬레이션 사슬.
 * @returns {Array<{cycle: string[]}>}
 */
export function findEscalationCycles(capabilities) {
  const seen = new Set()
  const cycles = []

  for (const id of capabilities?.keys() ?? []) {
    const path = []
    let current = id

    while (current !== TERMINAL && capabilities.has(current)) {
      const at = path.indexOf(current)
      if (at !== -1) {
        const cycle = path.slice(at)
        const key = [...cycle].sort().join(' ')
        if (!seen.has(key)) {
          seen.add(key)
          // 가장 작은 id에서 시작하도록 회전한다 — 시작점이 달라도 같은 순환이다.
          const pivot = cycle.indexOf([...cycle].sort()[0])
          cycles.push({ cycle: [...cycle.slice(pivot), ...cycle.slice(0, pivot)] })
        }
        break
      }
      path.push(current)
      current = escalationTargetOf(capabilities.get(current))
    }
  }
  return cycles
}

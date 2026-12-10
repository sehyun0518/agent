// 백그라운드로 도는 쓰기 역할이 격리를 선언했는지 본다 (ADR-0028).
// 쓰기 도구는 `tools.mjs`의 표가 단일 출처다. 그 표는 `Bash`를 read로 분류한다.

import { writesFilesystem } from './tools.mjs'

/**
 * 백그라운드인데 격리 없이 쓰는 역할.
 * @param {Map<string, {entrypoints?: {agents?: Array<object>}}>} capabilities
 * @returns {Array<{capability: string, agent: string}>}
 */
export function findUnisolatedBackgroundAgents(capabilities) {
  const found = []
  for (const [id, capability] of capabilities ?? []) {
    for (const agent of capability?.entrypoints?.agents ?? []) {
      if (!agent?.background) continue
      if ((agent.isolation ?? 'none') !== 'none') continue
      if (!(agent.tools ?? []).some(writesFilesystem)) continue
      found.push({ capability: id, agent: agent.id })
    }
  }
  return found
}

/**
 * 격리된 역할이 맡은 단계인데 다음 단계가 거기에 기댄다 (ADR-0063).
 * @param {Map<string, {steps?: Array<object>}>} workflows
 * @param {Map<string, {entrypoints?: {agents?: Array<object>}}>} capabilities
 * @returns {Array<{workflow: string, step: string, agent: string, next: string}>}
 */
export function findIsolatedRolesFeedingLaterSteps(workflows, capabilities) {
  const found = []
  for (const [id, workflow] of workflows ?? []) {
    const steps = (workflow?.steps ?? []).filter((s) => s && typeof s.id === 'string')
    for (const step of steps) {
      // 변형도 역할을 가질 수 있다. 어느 쪽이 돌지 여기서 고르지 않고 둘 다 본다.
      const capability = capabilities?.get?.(step.capability)
      const variant = typeof step.variant === 'string' ? capability?.variants?.[step.variant] : null
      const agents = [...(capability?.entrypoints?.agents ?? []), ...(variant?.entrypoints?.agents ?? [])]
      const isolated = agents.find((a) => a && (a.isolation ?? 'none') !== 'none')
      if (!isolated) continue
      const next = steps.find((s) => Array.isArray(s.dependsOn) && s.dependsOn.includes(step.id))
      if (next) found.push({ workflow: id, step: step.id, agent: isolated.id, next: next.id })
    }
  }
  return found
}

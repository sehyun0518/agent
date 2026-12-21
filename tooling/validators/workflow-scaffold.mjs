// 스캐폴드 단계가 red 게이트 앞에 있는지 본다 (ADR-0011).
// capability가 `<variant>-scaffold`를 선언했으면, 그 변형을 쓰는 step은 스캐폴드 step을 그래프 조상으로 가져야 한다.

const SUFFIX = '-scaffold'

/**
 * 스캐폴드 변형이 선언돼 있는데 그것을 쓰는 조상 step이 없는 step.
 * @param {{hasAncestorProducer(stepId: string, token: string): boolean}} graph
 * @param {Map<string, {variants?: Record<string, {produces?: string[]}>}>} capabilities
 * @param {string[]} [assumes] 흐름 밖에서 충족된다고 선언한 토큰
 * @returns {Array<{step: string, scaffold: string}>}
 */
export function findMissingScaffolds(steps, graph, capabilities, assumes = []) {
  const assumed = new Set(Array.isArray(assumes) ? assumes : [])
  const missing = []
  for (const step of steps ?? []) {
    if (!step.variant || step.variant.endsWith(SUFFIX)) continue

    const scaffoldName = `${step.variant}${SUFFIX}`
    const scaffold = capabilities?.get(step.capability)?.variants?.[scaffoldName]
    if (!scaffold) continue

    const tokens = scaffold.produces ?? []
    if (tokens.some((token) => assumed.has(token))) continue
    if (tokens.some((token) => graph.hasAncestorProducer(step.id, token))) continue
    missing.push({ step: step.id, scaffold: scaffoldName })
  }
  return missing
}

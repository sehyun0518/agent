// 되돌림이 갈 곳이 흐름 안에 있는지 본다. `assumes`에 선언된 토큰은 대상에서 뺀다.

// 전제: 스키마를 통과한 문서만 들어온다. 값 없는 `assumes:`는 null로 파싱되지만 스키마에서 걸린다.

/** 루트와 변형의 requires를 합친 집합. */
function requiredTokens(step, capabilities) {
  const capability = capabilities?.get(step.capability)
  if (!capability) return []
  const variant = step.variant ? capability.variants?.[step.variant] : undefined
  return [...(capability.requires ?? []), ...(variant?.requires ?? [])]
}

/** 이 단계의 변형에 딸린 스캐폴드 변형이 내는 토큰. */
function scaffoldTokens(step, capabilities) {
  if (!step.variant || step.variant.endsWith('-scaffold')) return []
  const scaffold = capabilities?.get(step.capability)?.variants?.[`${step.variant}-scaffold`]
  return scaffold?.produces ?? []
}

/**
 * requires 토큰을 이 워크플로의 어느 step도 생산하지 않는 경우.
 * @param {Map<string, {requires?: string[], variants?: Record<string, {requires?: string[]}>}>} capabilities
 * @param {string[]} assumes 흐름 밖에서 충족된다고 선언한 토큰
 * @returns {Array<{step: string, token: string}>}
 */
export function findUnreachablePreconditions(steps, capabilities, assumes = []) {
  const satisfied = new Set([
    ...(steps ?? []).flatMap((step) => step.produces ?? []),
    ...assumes,
  ])
  const unreachable = []

  for (const step of steps ?? []) {
    for (const token of new Set(requiredTokens(step, capabilities))) {
      if (satisfied.has(token)) continue
      unreachable.push({ step: step.id, token })
    }
  }
  return unreachable
}

/**
 * 아무 step도 요구하지 않거나 흐름이 스스로 생산하는 `assumes` 항목.
 * @returns {Array<{token: string, reason: 'unrequired'|'produced-in-flow'}>}
 */
export function findUnusedAssumes(steps, capabilities, assumes = []) {
  const required = new Set([
    ...(steps ?? []).flatMap((step) => requiredTokens(step, capabilities)),
    ...(steps ?? []).flatMap((step) => scaffoldTokens(step, capabilities)),
  ])
  const produced = new Set((steps ?? []).flatMap((step) => step.produces ?? []))

  return assumes.flatMap((token) => {
    if (produced.has(token)) return [{ token, reason: 'produced-in-flow' }]
    if (!required.has(token)) return [{ token, reason: 'unrequired' }]
    return []
  })
}

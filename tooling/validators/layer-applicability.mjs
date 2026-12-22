// 계층 단계가 "해당 없음"으로 넘어갈 근거를 갖는지 본다 (ADR-0038). unit의 갈래는 따로 본다 (ADR-0087).

const JUDGED_LAYERS = ['ui', 'integration', 'e2e']

/** 이 단계가 속한 계층. 판정 대상이 아니면 null. 접두사(`ui-scaffold`)와 이름 그 자체(`ui`)를 둘 다 받는다. */
export function layerOfStep(stepId) {
  const id = String(stepId ?? '')
  return JUDGED_LAYERS.find((layer) => id === layer || id.startsWith(`${layer}-`)) ?? null
}

/**
 * unit 계층의 단계인가. id가 `unit` · `logic`이거나 그 접두사(`unit-` · `logic-`)로 시작한다.
 * @param {string|null|undefined} stepId
 * @returns {boolean}
 */
export function isUnitLayerStep(stepId) {
  const id = String(stepId ?? '')
  return ['unit', 'logic'].some((name) => id === name || id.startsWith(`${name}-`))
}

/**
 * unit 해당 없음 갈래의 흠. 갈래가 하나도 없는 흐름은 빈 배열이다.
 * @param {object[]|null|undefined} steps
 * @returns {Array<{step: string, problem: 'no-branch'|'no-approval'|'dropped-condition'}>} 흐름 파일의 단계 순서
 */
export function findUnitSkipProblems(steps) {
  const list = (value) => (Array.isArray(value) ? value : [])
  const groupsOf = (step) => list(step?.expectAnyOf).map((group) => list(group?.conditions))
  const isSkip = (c) => c?.evidence === 'test.unit.applicability' && c?.status === 'not-applicable'
  const isUnitResult = (c) => c?.evidence === 'test.unit.result'
  if (!list(steps).some((step) => groupsOf(step).some((g) => g.some(isSkip)))) return []

  const problems = []
  for (const step of list(steps)) {
    const groups = groupsOf(step)
    const expect = list(step?.expect)
    const skips = groups.filter((g) => g.some(isSkip))
    const others = groups.filter((g) => !g.some(isSkip))
    const found = (problem) => problems.push({ step: step.id, problem })

    const needsBranch = isUnitLayerStep(step?.id) || [...expect, ...groups.flat()].some(isUnitResult)
    // unit 결과를 함께 요구하는 갈래는 길이 아니다 — 넘어간 실행에는 그 결과가 없다.
    const open = !expect.some(isUnitResult) && skips.some((g) => !g.some(isUnitResult))
    if (needsBranch && !open) found('no-branch')

    const approved = (g) =>
      g.filter(isSkip).every((na) =>
        g.some((c) => c?.evidence === 'approval-record' && c?.status === 'granted' && c?.from === na.from),
      )
    if (!skips.every(approved)) found('no-approval')

    const dropped = ['test.baseline.result', 'test.final.result'].some((kind) => {
      const has = (g) => g.some((c) => c?.evidence === kind)
      return others.length > 0 && others.every(has) && !skips.every(has)
    })
    if (dropped) found('dropped-condition')
  }
  return problems
}

/**
 * 해당 없음으로 넘어갈 근거가 없는 계층 단계.
 * @param {Array<{id?: string, expectAnyOf?: Array<{conditions?: Array<object>}>}>} steps
 * @returns {Array<{step: string, layer: string}>}
 */
export function findLayerStepsWithoutEscape(steps) {
  const missing = []
  for (const step of steps ?? []) {
    const layer = layerOfStep(step?.id)
    if (!layer) continue

    const kind = `test.${layer}.applicability`
    const hasEscape = (step.expectAnyOf ?? []).some((group) =>
      (group?.conditions ?? []).some(
        (c) => c?.evidence === kind && c?.status === 'not-applicable',
      ),
    )
    if (!hasEscape) missing.push({ step: step.id, layer })
  }
  return missing
}

/**
 * 앞 계층이 해당 없음일 때 들어갈 수 없는 계층 단계 (ADR-0060).
 * @param {Array<{id?: string, expect?: Array<object>, expectAnyOf?: Array<{conditions?: Array<object>}>}>} steps
 * @returns {Array<{step: string, layer: string, previous: string}>}
 */
export function findLayerEntriesBlockedByPreviousLayer(steps) {
  // 수동 검증 결과(`manual-result`, ADR-0013)만 기다려도 같은 자리에서 선다.
  const waitedLayer = (c, layer) => {
    const match = /^test\.([a-z0-9]+)\.(?:manual-)?result$/.exec(c?.evidence ?? '')
    return match && match[1] !== layer && JUDGED_LAYERS.includes(match[1]) ? match[1] : null
  }
  const blocked = []
  for (const step of steps ?? []) {
    const layer = layerOfStep(step?.id)
    if (!layer) continue
    const groups = (Array.isArray(step.expectAnyOf) ? step.expectAnyOf : [])
      .map((group) => (Array.isArray(group?.conditions) ? group.conditions : []))
    // `expect`는 어느 묶음으로 들어오든 함께 걸린다.
    const always = new Set()
    for (const c of Array.isArray(step.expect) ? step.expect : []) {
      const before = waitedLayer(c, layer)
      if (before) always.add(before)
    }
    const previous = new Set(always)
    for (const conditions of groups) {
      for (const c of conditions) {
        const before = waitedLayer(c, layer)
        if (before) previous.add(before)
      }
    }
    for (const before of previous) {
      const kind = `test.${before}.applicability`
      // 해당 없음과 그 계층의 결과를 **함께** 요구하는 묶음은 길이 아니다 — 결과가 없다.
      const canEnter = !always.has(before) && groups.some((conditions) =>
        conditions.some((c) => c?.evidence === kind && c?.status === 'not-applicable') &&
        !conditions.some((c) => waitedLayer(c, layer) === before),
      )
      if (!canEnter) blocked.push({ step: step.id, layer, previous: before })
    }
  }
  return blocked
}

/**
 * 판정을 내는 단계가 흐름 안에 있는지 (ADR-0014).
 * @param {Map<string, {evidence?: Array<{kind?: string}>}>} capabilities
 * @returns {string[]} 생산자가 없는 판정 kind
 */
export function findUnproducedVerdicts(steps, capabilities) {
  const needed = new Set()
  for (const step of steps ?? []) {
    for (const group of step?.expectAnyOf ?? []) {
      for (const c of group?.conditions ?? []) {
        if (c?.from && /^test\.[a-z0-9]+\.applicability$/.test(c?.evidence ?? '')) {
          needed.add(`${c.evidence}|${c.from}`)
        }
      }
    }
  }

  const missing = []
  for (const entry of needed) {
    const [kind, from] = entry.split('|')
    const producer = (steps ?? []).find((s) => s?.id === from)
    const capability = capabilities?.get(producer?.capability)
    const declares = (capability?.evidence ?? []).some((e) => e?.kind === kind)
    if (!declares) missing.push(`${kind} (from ${from})`)
  }
  return missing
}

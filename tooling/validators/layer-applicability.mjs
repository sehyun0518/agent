// 계층 단계가 "해당 없음"으로 넘어갈 근거를 갖는지 본다.
//
// 계층은 전부 필수다. 건너뛰는 것이 아니라 **그 계층이 이 변경에 해당되지 않을 때**
// 넘어간다. 그리고 그 판정은 실행자가 아니라 계약 고정 단계가 한다 — 실행자가 자기
// 일의 유무를 스스로 선언하면 **그 판정을 검증할 근거가 사라진다** (ADR-0038).
//
// 전에는 `skippable`이 단계마다 붙어 있었다. 그러면 설계가 "UI가 있다"고 판정해도
// 실행자가 사유 한 줄로 UI 계층을 통째로 건너뛸 수 있고, **둘이 어긋나도 아무도
// 모른다.** `documentation-impact`가 이미 쓰던 구조를 테스트 계층에 옮긴 것이다.
//
// unit은 대상이 아니다. 동작 변경이면 항상 해당된다 (ADR-0004).

const JUDGED_LAYERS = ['ui', 'integration', 'e2e']

/**
 * 이 단계가 속한 계층. 판정 대상이 아니면 null.
 *
 * `ui-scaffold`처럼 접두사인 것과 `review.yaml`의 `ui`처럼 **이름 그 자체**인 것을 둘 다
 * 받는다. 접두사만 봤더니 `review.yaml`의 세 단계가 통째로 검사에서 빠졌다 — 실패가
 * 아니라 검사가 조용히 꺼진 것이다 (#100 리뷰).
 */
export function layerOfStep(stepId) {
  const id = String(stepId ?? '')
  return JUDGED_LAYERS.find((layer) => id === layer || id.startsWith(`${layer}-`)) ?? null
}

/**
 * 해당 없음으로 넘어갈 근거가 없는 계층 단계.
 *
 * 근거는 `expectAnyOf`의 묶음 중 하나가 `test.<layer>.applicability = not-applicable`을
 * 조건으로 갖는 것이다. `expect`만 있으면 대안이 없다는 뜻이라 그 계층을 영영 못
 * 넘어간다 — 계층이 해당 없는 작업에서 흐름이 막힌다.
 *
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
 * 앞 계층이 해당 없음일 때 들어갈 수 없는 계층 단계.
 *
 * 계층의 첫 단계는 앞 계층의 결과(`test.<앞>.result` · `test.<앞>.manual-result`)를 전이 근거로 갖는다. 앞 계층이
 * 해당 없음이면 그 결과가 영영 없으므로, 같은 단계에 `test.<앞>.applicability =
 * not-applicable` 묶음이 있어야 한다. 없으면 **화면은 없고 통합은 있는 변경**에서 흐름이
 * 통합 설계 앞에서 막힌다 — 첫 실제 실행이 거기서 섰다 (ADR-0060).
 *
 * 자기 계층의 탈출구(`findLayerStepsWithoutEscape`)와 다른 검사다. 그쪽은 이 계층이
 * 해당 없을 때 나가는 길을, 이쪽은 앞 계층이 해당 없을 때 들어오는 길을 본다.
 *
 * @param {Array<{id?: string, expect?: Array<object>, expectAnyOf?: Array<{conditions?: Array<object>}>}>} steps
 * @returns {Array<{step: string, layer: string, previous: string}>}
 */
export function findLayerEntriesBlockedByPreviousLayer(steps) {
  // 수동 검증 결과(`manual-result`, ADR-0013)만 기다려도 같은 자리에서 선다 (#144 리뷰).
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
    // `expect`는 어느 묶음으로 들어오든 함께 걸린다. 여기서 앞 계층의 결과를 기다리면
    // 묶음에 해당 없음이 있어도 들어올 수 없다 (#144 리뷰).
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
 * 판정을 내는 단계가 흐름 안에 있는지.
 *
 * 없으면 `not-applicable` 조건이 영영 채워지지 않는다. `review`처럼 흐름 밖에서 받는
 * 경우는 `from`이 없으므로 여기서 보지 않는다 — 그건 그 워크플로의 정의다 (ADR-0014).
 *
 * @param {Array<object>} steps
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

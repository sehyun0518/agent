// 워크플로 단계 하나를 실행하려면 무엇을 알아야 하는지 모아 준다.
//
// 지금은 파일 다섯을 열어야 한다 — 워크플로(단계), capability(변형·증거·완료 조건),
// 게이트(무엇을 보는지), 프로파일(삽입 단계), 어휘(토큰이 무슨 뜻인지). `change`는
// 단계가 29개다.
//
// **실행하지 않는다.** 선언을 읽어 사람이 볼 것을 인쇄할 뿐이고, 단계를 부르지도
// 증거를 남기지도 상태를 바꾸지도 않는다. 그 자리는 `execution-state`이고 승격
// 조건이 충족되지 않았다 (ADR-0002 · ADR-0032).
//
// 내용을 복제하지 않는다. 호출할 때마다 선언을 읽으므로 드리프트가 구조적으로 없다 —
// 커맨드 파일이 순서를 옮겨 적지 않는 것과 같은 이유다.

import { extensionApplies, anchoredAt } from '../generators/commands.mjs'
import { matchExpectations } from './evidence.mjs'
import { compareTree } from './tree.mjs'
import { layerOfStep } from '../validators/layer-applicability.mjs'
import { DEFAULT_SPECIFICATION_DIRECTORY, findSpecificationDirectoryProblem } from '../validators/profile-specification.mjs'

/** `gate:`가 문자열일 수도 배열일 수도 있다. */
const gateNames = (gate) => (Array.isArray(gate) ? gate : gate ? [gate] : [])

/**
 * 게이트 문서 머리의 메타 불릿을 뽑는다.
 *
 * 본문은 산문이라 읽지 않는다. 세 파일이 공통으로 갖는 `blocking`과 `소비 증거`만
 * 본다 — 그 둘이 "이 단계가 왜 막히나"에 답한다.
 *
 * @param {string} markdown
 * @returns {{blocking: boolean, consumes: string[]}}
 */
export function parseGateHeader(markdown) {
  const text = markdown ?? ''
  const head = text.split('\n## ')[0]
  const blocking = /^- blocking:\s*예/m.test(head)
  // 목록이 여러 줄에 걸친다. `m` 플래그 아래 `$`는 첫 줄 끝에서도 맞아서 첫 줄만 읽고
  // 있었다 — 판정 단계의 안내에 `test.final.result`가 빠져 나왔다. 글의 끝만 끝으로 본다.
  const consumesLine = head.match(/^- 소비 증거:\s*([\s\S]*?)(?=\n- |\n\n|(?![\s\S]))/m)?.[1] ?? ''
  const consumes = [...consumesLine.matchAll(/`([^`]+)`/g)].map((m) => m[1])
  return { blocking, consumes }
}

/**
 * 이 단계에 걸리는, 팩이 끼운 단계.
 *
 * 붙는지 판정하는 규칙은 **여기서 정하지 않는다.** 생성기가 같은 규칙으로 커맨드에
 * 삽입을 적고 있고, 두 곳이 다르면 브리핑과 커맨드가 서로 다른 말을 한다.
 *
 * 처음에 여기서 `anchorCapability`만 보고 다시 썼더니 `bugfix`용 삽입이 `change`
 * 브리핑에 섞였다 — 흐름을 안 가렸고 `anchorStep`도 안 봤다 (ADR-0032).
 */
function insertionsFor(workflowId, step, profiles) {
  const found = []
  for (const profile of profiles ?? []) {
    for (const extension of profile?.workflowExtensions ?? []) {
      if (!extensionApplies(extension, workflowId)) continue
      for (const insert of extension?.insert ?? []) {
        if (!anchoredAt(step, insert)) continue
        found.push({
          profile: profile.id,
          id: insert.id,
          runner: insert.runner,
          mode: insert.mode,
          produces: insert.produces ?? [],
          note: insert.note,
        })
      }
    }
  }
  return found
}


/**
 * 이 변형이 부르는 명령. 프로파일이 그 키를 채웠으면 명령까지 낸다.
 *
 * 소비 저장소 프로파일이 없으면 키만 낸다 — 그것만으로도 어디를 볼지 알 수 있다.
 */
/**
 * 이 단계가 하는 일 없이 넘어가는가 (ADR-0065).
 *
 * 흐름은 넘어가는 단계를 따로 표시하지 않는다. 전이 조건의 한 묶음이 "이 계층은 해당
 * 없다"거나 "이 계층은 처음부터 통과했다"로 성립할 뿐이다. 그래서 안내는 넘어가는 단계에도
 * 돌릴 명령과 「남겨야 하는 증거: 필수」를 그대로 냈고, 역할이 없는 일을 하려 들었다.
 *
 * 자기 계층의 판정만 본다. 앞 계층이 해당 없어서 **넘어온** 것(ADR-0060)은 넘어가는 것이
 * 아니다 — 그 단계는 할 일이 있다.
 *
 * @returns {null | {reason: 'not-applicable' | 'moot', layer: string}}
 */
export function passThroughOf(step, anyOfMatches) {
  const layer = layerOfStep(step?.id)
  if (!layer || !Array.isArray(anyOfMatches)) return null
  let reason = null
  for (const group of anyOfMatches) {
    if (!Array.isArray(group) || group.length === 0 || !group.every((m) => m?.found)) continue
    for (const { expectation } of group) {
      if (expectation?.evidence === `test.${layer}.applicability` && expectation?.status === 'not-applicable') {
        return { reason: 'not-applicable', layer }
      }
      if (expectation?.evidence === `test.${layer}.red-proof` && expectation?.status === 'moot') reason = 'moot'
    }
  }
  return reason ? { reason, layer } : null
}

/** 해당 없음 판정에 사람의 승인 기록이 붙어야 하는 계층 (게이트 require-test-evidence · ADR-0004). */
export const APPROVAL_LAYERS = ['integration', 'e2e']

/**
 * 해당 없음으로 넘어가는 계층에 승인이 필요한가, 있는가 (ADR-0066).
 *
 * @returns {null | 'granted' | 'missing'}
 */
export function approvalOf(passThrough, evidence) {
  if (passThrough?.reason !== 'not-applicable' || !APPROVAL_LAYERS.includes(passThrough.layer)) return null
  let last = null
  for (const record of Array.isArray(evidence) ? evidence : []) {
    if (record?.kind === 'approval-record') last = record.status
  }
  return last === 'granted' ? 'granted' : 'missing'
}

/**
 * 이 단계의 전이 조건 가운데 흐름 밖에서 오는 증거 (ADR-0050).
 *
 * 조건에 `from`이 없고 이 단계가 남긴다고 선언한 것도 아니면, 흐름의 어느 단계도 그것을
 * 만들지 않는다 — 사용자의 선택(`decision-choice`)이나 다른 흐름의 확인
 * (`rollout-verification`)이 그렇다. 역할이 만들면 추천이 결정이 된다.
 *
 * @param {object} step 워크플로의 단계
 * @param {string[]} declaredKinds 이 단계가 남긴다고 선언한 증거의 kind
 * @returns {Array<{evidence: string, status: string}>}
 */
export function externalConditions(step, declaredKinds) {
  const list = (value) => (Array.isArray(value) ? value : [])
  const own = new Set(list(declaredKinds))
  const conditions = [...list(step?.expect), ...list(step?.expectAnyOf).flatMap((g) => list(g?.conditions))]
  const found = []
  for (const condition of conditions) {
    if (typeof condition?.evidence !== 'string' || typeof condition?.status !== 'string') continue
    if (condition.from || own.has(condition.evidence)) continue
    if (found.some((f) => f.evidence === condition.evidence && f.status === condition.status)) continue
    found.push({ evidence: condition.evidence, status: condition.status })
  }
  return found
}

/**
 * 계층 해당 여부 판정이 이 흐름의 뒤 단계와 어긋나는 곳 (ADR-0067).
 *
 * 가벼운 흐름은 통합 · E2E가 해당 없음이어야 판정으로 간다. 계약 고정이 「해당 있음」을
 * 냈는데 다음 단계의 안내는 정상처럼 보였고, 열네 번째 단계에 가서야 조건이 안 맞는다고
 * 나왔다. 판정은 다시 돌려 바뀌는 증거가 아니다 — 난 자리에서 알린다.
 *
 * 묶음 중 하나만 성립하면 되는 조건(`expectAnyOf`)은 보지 않는다. 다른 길이 있다.
 *
 * @returns {Array<{step: string, evidence: string, wanted: string, actual: string, from?: string}>}
 */
export function blockedByJudgement(steps, evidence) {
  const records = Array.isArray(evidence) ? evidence : []
  const found = []
  for (const step of steps ?? []) {
    if (!step) continue
    for (const condition of Array.isArray(step.expect) ? step.expect : []) {
      if (typeof condition?.evidence !== 'string' || !/\.applicability$/.test(condition.evidence)) continue
      let actual = null
      for (const record of records) {
        if (record?.kind !== condition.evidence) continue
        if (condition.from && record.step !== condition.from) continue
        actual = record.status
      }
      if (actual === null || actual === condition.status) continue
      found.push({ step: step.id, evidence: condition.evidence, wanted: condition.status, actual, from: condition.from })
    }
  }
  return found
}

/**
 * 이 단계가 남기는 증거를 전이 조건으로 보는 뒤 단계들. kind → 단계 id 목록.
 *
 * `steps`는 보는 단계 전부, `hard`는 그 가운데 다른 길이 없는 조건(`expect`)으로 보는 단계다.
 *
 * @returns {Record<string, {steps: string[], hard: string[]}>}
 */
function neededByOf(steps, stepId) {
  const found = {}
  for (const later of steps ?? []) {
    // 고치는 중의 선언도 읽는다. 배열이 아닌 것이 와도 던지지 않는다.
    const list = (value) => (Array.isArray(value) ? value : [])
    const conditions = [...list(later?.expect), ...list(later?.expectAnyOf).flatMap((g) => list(g?.conditions))]
    const hard = new Set(list(later?.expect))
    for (const condition of conditions) {
      if (condition?.from !== stepId || typeof condition.evidence !== 'string') continue
      if (typeof later?.id !== 'string') continue
      const entry = (found[condition.evidence] ??= { steps: [], hard: [] })
      if (!entry.steps.includes(later.id)) entry.steps.push(later.id)
      if (hard.has(condition) && !entry.hard.includes(later.id)) entry.hard.push(later.id)
    }
  }
  return found
}

/**
 * 계층의 명령을 전부 다시 돌리는 변형이면 그 목록 (ADR-0064).
 *
 * 최종 검증은 자기 명령이 없다. 형제 변형의 명령이 곧 돌릴 것인데 안내에 안 나와서
 * 프로파일과 ADR을 따로 읽어야 했다. 해당 없음으로 판정된 계층은 그렇다고 말한다.
 */
function rerunFor(capability, variant, profiles, evidence) {
  if (!variant?.rerunsLayerCommands) return null
  const layers = []
  for (const [id, sibling] of Object.entries(capability?.variants ?? {})) {
    if (!sibling?.commandKey) continue
    let applicability = null
    for (const record of Array.isArray(evidence) ? evidence : []) {
      if (record?.kind === `test.${id}.applicability`) applicability = record.status
    }
    layers.push({ layer: id, notApplicable: applicability === 'not-applicable', ...commandFor(sibling, profiles) })
  }
  return layers
}

// 파일을 쓰는 도구. 하나도 없으면 그 역할은 증거 원본을 스스로 남기지 못한다.
const WRITE_TOOLS = ['Write', 'Edit', 'NotebookEdit']

// 요구사항을 채우는 역할. 도구가 없어 프로파일을 읽지 못하므로 안내가 대신 말한다.
const REQUIREMENTS_CAPABILITY = 'requirements'

/**
 * 프로파일이 명령을 선언했는데 화면 계층 명령(`test.ui`)이 없다 — 화면 없는 저장소다.
 *
 * 명령을 하나도 선언하지 않은 프로파일로는 말하지 않는다. 「아직 안 채웠다」와 「화면이
 * 없다」를 가를 수 없다.
 */
export function hasNoUiLayer(profiles) {
  let sawCommands = false
  for (const profile of Array.isArray(profiles) ? profiles : []) {
    const commands = profile?.commands
    if (!commands || typeof commands !== 'object' || Object.keys(commands).length === 0) continue
    sawCommands = true
    if (commands['test.ui'] != null) return false
  }
  return sawCommands
}

function commandFor(variant, profiles) {
  const key = variant?.commandKey
  if (!key) return null
  // 명령을 가진 프로파일이 하나라도 있었는지 갈라 둔다. "아직 안 읽었다"와 "읽었는데
  // 그 키가 없다"는 다른 상태이고, 뒤쪽은 프로파일이 잘못된 것이다 — blog가
  // `test.ui`를 `test.component`로 부르고 있었다 (ADR-0035).
  let sawCommands = false
  // 여기도 순서에 기대고 있었다. testLayerFor만 고치고 넘어갔더니 테스트를 뒤집자
  // 도메인의 명령이 저장소 것을 이겼다 (#99 리뷰). 같은 규칙을 쓴다.
  for (const kind of ['repository', 'domain']) {
    for (const profile of profiles ?? []) {
      if (profile?.kind !== kind) continue
      // 빈 객체는 봤다고 세지 않는다 — 팩 목록의 문서가 `commands: {}`를 가질 수 있다.
      if (Object.keys(profile?.commands ?? {}).length > 0) sawCommands = true
      const found = profile?.commands?.[key]
      // 대상별 명령 (ADR-0042). 기본 명령 없이 대상만 있을 수 있다 — 그때도 "채워졌다"다.
      // 고치는 중의 프로파일도 읽는다. `ios: null`처럼 덜 채운 대상에서 터지면 멀쩡한
      // 기본 명령까지 안 나온다 — 명령 없이 싣고 인쇄할 때 비었다고 말한다.
      const targets = Object.entries(found?.targets ?? {}).map(([name, target]) => ({
        name,
        command: typeof target?.command === 'string' ? target.command : null,
        cwd: target?.cwd,
        description: target?.description,
      }))
      if (found?.command || targets.length > 0) {
        return {
          key,
          command: found.command ?? null,
          cwd: found.cwd,
          from: profile.id,
          ...(targets.length > 0 ? { targets } : {}),
        }
      }
    }
  }
  return { key, command: null, sawCommands }
}

/**
 * 이 계층의 라이브러리·파일 규약. 프로파일이 소유한다.
 *
 * **어느 프로파일에서 왔는지가 중요하다.** 소비 저장소가 그 계층을 안 적었는데 도메인의
 * 값을 그대로 보여주면, 읽는 사람은 자기 저장소가 그렇게 선언한 줄 안다 — blog가
 * 정확히 그 상태였다. 도메인에서 왔으면 **제안**이라고 말한다 (ADR-0037).
 */
function testLayerFor(variantId, profiles) {
  if (!variantId) return null
  // 배열 순서에 기대지 않는다. 순서로 판정했더니 도메인이 앞에 오는 순간 저장소가
  // 적은 것이 가려졌다 — #96에서 한 번 그랬다. kind로 두 번 훑는다 (#99 리뷰).
  //
  // kind가 없는 프로파일은 어느 쪽으로도 안 센다. 스키마가 필수로 요구하므로 그런
  // 문서는 이미 깨진 것이고, 깨진 것을 권위로 삼는 것보다 무시하는 편이 낫다.
  for (const kind of ['repository', 'domain']) {
    for (const profile of profiles ?? []) {
      if (profile?.kind !== kind) continue
      const layer = profile?.testing?.layers?.[variantId]
      if (layer) {
        return { layer: variantId, ...layer, from: profile.id, suggested: kind === 'domain' }
      }
    }
  }
  return null
}

/**
 * 계약과 테스트 계획이 있는 곳 (ADR-0046).
 *
 * 계약을 쓰는 단계와 읽는 단계에만 낸다. 저장소 프로파일이 먼저이고, 아무도 정하지
 * 않았으면 기본값이다 — "정하지 않았다"가 "아무 데나"로 읽히지 않게 기본값도 말한다.
 */
function specificationFor(capability, variant, profiles) {
  const produces = capability?.produces ?? []
  const tokens = [...(capability?.requires ?? []), ...(variant?.requires ?? []), ...produces]
  if (!tokens.includes('specification.contract')) return null
  const writes = produces.includes('specification.contract')
  for (const kind of ['repository', 'domain']) {
    for (const profile of profiles ?? []) {
      if (profile?.kind !== kind) continue
      const directory = profile?.specification?.directory
      if (typeof directory !== 'string' || !directory) continue
      // 브리핑은 검증을 거치지 않은 선언도 읽는다. 커밋되지 않는 자리를 「커밋되는 자리」라고
      // 권하면 안 된다 — 권하지 않고 무엇이 틀렸는지 말한다 (#130 리뷰).
      const problem = findSpecificationDirectoryProblem(directory)
      return { directory, from: profile.id, writes, ...(problem ? { problem } : {}) }
    }
  }
  return { directory: DEFAULT_SPECIFICATION_DIRECTORY, from: null, writes }
}

/**
 * 단계 하나의 브리핑. 없는 단계면 null.
 *
 * @param {{workflow: object, stepId: string, capabilities: Map<string, object>, profiles?: object[], gates?: Map<string, string>}} input
 */
/**
 * 게이트가 소비하는 증거 한 줄. 이 단계가 스스로 남기는 것은 그렇다고 적는다.
 *
 * 승인은 capability가 그 단계의 증거로 선언해도 사람이 단계 앞에서 준다. 「이 단계가
 * 남긴다」고 적으면 역할이 만들어도 되는 것으로 읽힌다 (ADR-0066 · #162 리뷰).
 *
 * 「먼저 있어야 하는 것」 아래에 이 단계가 지금 만들 증거가 그대로 나와, 시작 전에
 * 채울 수 없는 조건으로 읽혔다 (ADR-0071).
 *
 * @param {string[]} consumes
 * @param {Array<{kind?: string}>} [leaves] 이 단계가 남긴다고 선언한 증거
 */
export function consumedLine(consumes, leaves) {
  const own = new Set((Array.isArray(leaves) ? leaves : []).map((e) => e?.kind).filter(Boolean))
  return (Array.isArray(consumes) ? consumes : [])
    .filter((kind) => typeof kind === 'string' && kind !== '')
    .map((kind) => {
      if (kind === 'approval-record') return `${kind} (사람이 준다)`
      return own.has(kind) ? `${kind} (이 단계가 남긴다)` : kind
    })
    .join(' · ')
}

/**
 * 증거 파일이 없을 때의 한 줄.
 *
 * 앞 단계에 기대지 않는 단계에서는 파일이 없는 것이 정상이다. 같은 문구를 내면 빠진
 * 것처럼 읽힌다 (ADR-0071).
 *
 * @param {{dependsOn?: string[], expects?: unknown[], expectAnyOf?: unknown[]}} briefing
 * @param {string} path 증거 파일 경로(보여 줄 모양)
 */
export function missingEvidenceLine(briefing, path) {
  const leans = ['dependsOn', 'expects', 'expectAnyOf'].some(
    (key) => Array.isArray(briefing?.[key]) && briefing[key].length > 0,
  )
  return leans
    ? `증거를 대조하지 않았다 — ${path}이 없다.`
    : `아직 적힌 증거가 없다 — 이 단계는 앞 단계의 증거에 기대지 않는다. ${path}은 첫 기록 때 생긴다.`
}

export function buildStepBriefing({ workflow, stepId, capabilities, profiles, gates, evidence, evidenceVocabulary }) {
  const steps = workflow?.steps ?? []
  const index = steps.findIndex((s) => s?.id === stepId)
  // 워크플로 파일에 없으면 팩이 끼운 단계일 수 있다. 기록은 되는데 안내가 안 나오면
  // 그 단계만 선언을 직접 열어 봐야 한다 — 첫 실제 실행에서 그랬다.
  if (index === -1) return insertedStepBriefing({ workflow, stepId, profiles, gates, evidence, evidenceVocabulary })

  const step = steps[index]
  const capability = capabilities?.get(step.capability)
  const variant = capability?.variants?.[step.variant]

  // expectAnyOf를 쓰는 단계가 서른이다. expect만 대조하면 그쪽은 통째로 안 보인다.
  const anyOfMatches = evidence
    ? (step.expectAnyOf ?? []).map((g) => matchExpectations(evidence, g?.conditions))
    : null

  const passThrough = passThroughOf(step, anyOfMatches)

  return {
    workflow: workflow.id,
    step: step.id,
    // Git 단계는 진행 순서에 없다 — 번호 없이 null (C3).
    position: stepPosition(workflow, step.id, profiles),
    capability: step.capability ?? null,
    variant: step.variant ?? null,
    title: variant?.title ?? capability?.title ?? null,
    agents: (capability?.entrypoints?.agents ?? []).filter(Boolean).map((a) => ({
      id: a.id,
      background: !!a.background,
      isolation: a.isolation ?? 'none',
      // 도구를 하나도 주지 않은 역할. 파일을 쓰지 못한다.
      ...(Array.isArray(a.tools) && a.tools.length === 0 ? { toolless: true } : {}),
      // 도구는 있는데 쓰는 도구가 없는 역할. 판정 역할이 그렇다 — 읽기 전용인데 증거 원본을
      // 남기라는 안내만 받았다 (ADR-0069).
      ...(Array.isArray(a.tools) && a.tools.length > 0 && !a.tools.some((t) => WRITE_TOOLS.includes(t))
        ? { readOnly: true }
        : {}),
    })),
    trigger: step.trigger ?? null,
    // 명령을 돌리는 것이 일인 단계인데 명령이 안 나왔다. capability에서 키를 찾고
    // 소비 프로파일에서 명령을 찾느라 파일 둘을 더 열어야 했다 (ADR-0035).
    command: commandFor(variant, profiles),
    // 요구사항 단계에 넘길 프로파일의 사실 (ADR-0069).
    ...(step.capability === REQUIREMENTS_CAPABILITY && hasNoUiLayer(profiles) ? { noUiLayer: true } : {}),
    rerun: rerunFor(capability, variant, profiles, evidence),
    // 테스트를 쓰는 단계는 라이브러리와 파일 규약이 있어야 한다. 그것도 프로파일에 있다.
    testLayer: testLayerFor(step.variant, profiles),
    specification: specificationFor(capability, variant, profiles),
    dependsOn: step.dependsOn ?? [],
    gates: gateNames(step.gate).map((name) => ({
      name,
      ...parseGateHeader(gates?.get(name)),
    })),
    expects: step.expect ?? [],
    expectAnyOf: step.expectAnyOf ?? [],
    // 증거를 안 넘기면 대조하지 않는다. 흐름을 안 고르고 부르는 것이 기본 사용이다.
    matches: evidence ? matchExpectations(evidence, step.expect) : null,
    anyOfMatches,
    passThrough,
    approval: approvalOf(passThrough, evidence),
    neededBy: neededByOf(steps, step.id),
    blocked: blockedByJudgement(steps, evidence),
    external: externalConditions(
      step,
      (variant?.evidence ?? capability?.evidence ?? []).map((e) => e?.kind),
    ),
    assumed: Array.isArray(workflow.assumes) ? workflow.assumes : [],
    requires: variant?.requires ?? capability?.requires ?? [],
    // 허용 status를 함께 낸다. kind만 보이면 값은 지어내게 된다 — 판정 하나에 표기가
    // 열두 가지로 적혔다 (ADR-0052).
    evidence: (variant?.evidence ?? capability?.evidence ?? []).map((e) =>
      e?.kind && evidenceVocabulary?.[e.kind]?.statuses
        ? { ...e, statuses: evidenceVocabulary[e.kind].statuses }
        : e,
    ),
    completion: variant?.completion ?? capability?.completion ?? null,
    produces: step.produces ?? variant?.produces ?? [],
    skippable: !!step.skippable,
    insertions: insertionsFor(workflow.id, step, profiles),
  }
}

/**
 * 팩이 끼운 단계의 브리핑. 그런 단계가 없으면 null.
 *
 * 끼운 단계는 자기 전이 조건을 선언하지 않는다. `before` · `parallel-with`는 앵커 단계와
 * 같은 자리에서 시작하므로 **앵커의 선행 단계 · 게이트 · 전이 조건을 그대로 받는다.**
 * `after`는 앵커 단계가 끝난 뒤에 돈다.
 */
function insertedStepBriefing({ workflow, stepId, profiles, gates, evidence, evidenceVocabulary }) {
  const inserted = insertedStep(workflow, stepId, profiles)
  if (!inserted) return null
  const anchor = inserted.anchor
  const sharesEntry = inserted.mode !== 'after'
  const expects = sharesEntry ? (anchor.expect ?? []) : []
  const expectAnyOf = sharesEntry ? (anchor.expectAnyOf ?? []) : []
  return {
    workflow: workflow.id,
    step: inserted.id,
    position: stepPosition(workflow, inserted.id, profiles),
    inserted: { by: inserted.profile, mode: inserted.mode ?? null, anchor: anchor.id, runner: inserted.runner ?? null, note: inserted.note ?? null },
    capability: null,
    variant: null,
    title: null,
    agents: [],
    trigger: null,
    command: null,
    testLayer: null,
    dependsOn: sharesEntry ? (anchor.dependsOn ?? []) : [anchor.id],
    gates: (sharesEntry ? gateNames(anchor.gate) : []).map((name) => ({ name, ...parseGateHeader(gates?.get(name)) })),
    expects,
    expectAnyOf,
    matches: evidence ? matchExpectations(evidence, expects) : null,
    anyOfMatches: evidence ? expectAnyOf.map((g) => matchExpectations(evidence, g?.conditions)) : null,
    requires: [],
    // 계약의 기본값은 필수다. 읽을 때 기본값을 채우지 않으므로 여기서 채운다 — 안 적은 것이
    // 「선택」으로 보이면 완료 조건과 어긋난다 (#146 리뷰).
    evidence: inserted.evidence
      .filter((e) => e !== null && typeof e === 'object')
      .map((e) => ({
        ...e,
        required: e.required ?? true,
        ...(e.kind && evidenceVocabulary?.[e.kind]?.statuses ? { statuses: evidenceVocabulary[e.kind].statuses } : {}),
      })),
    completion: inserted.completion,
    produces: inserted.produces,
    skippable: false,
    insertions: [],
  }
}

/** 워크플로에 있는 단계 id. 오타를 냈을 때 무엇이 있는지 보여주려고 쓴다. */
export function stepIds(workflow) {
  return (workflow?.steps ?? []).map((s) => s?.id).filter(Boolean)
}

/**
 * 이 흐름에서 레코드가 가리킬 수 있는 단계 — 워크플로의 단계와 팩이 끼운 단계.
 *
 * 끼워 넣은 단계도 증거를 남긴다. 워크플로 파일만 보면 그 레코드를 전부 "없는 단계"로
 * 읽는다 (ADR-0052).
 *
 * @param {object} workflow
 * @param {object[]} [profiles]
 * @returns {string[]}
 */
export function knownStepIds(workflow, profiles) {
  const ids = new Set(stepIds(workflow))
  for (const step of workflow?.steps ?? []) {
    for (const insertion of insertionsFor(workflow?.id, step, profiles)) {
      if (insertion.id) ids.add(insertion.id)
    }
  }
  return [...ids]
}

/**
 * 진행 순서 — 단계 id의 목록. 팩이 끼운 단계를 넣고 Git 단계를 뺀다.
 *
 * Git 단계는 수동이고 서로 연쇄하지 않아 흐름의 진행 순서에 속하지 않는다 (ADR-0043).
 * 끼운 단계는 앵커가 Git 단계여도 빠지지 않는다. 어느 삽입이 걸리는지는 생성기와 같은
 * 판정(`extensionApplies` · `anchoredAt`)을 쓴다.
 */
function progressOrder(workflow, profiles) {
  const steps = Array.isArray(workflow?.steps) ? workflow.steps : []
  // 앵커 단계(첫 번째로 맞는 것)별로 끼운 단계를 선언 순서대로 모은다. 같은 id는 한 번만.
  const before = new Map()
  const after = new Map()
  const placed = new Set()
  const own = new Set(steps.map((step) => step?.id))
  for (const profile of Array.isArray(profiles) ? profiles : []) {
    for (const extension of profile?.workflowExtensions ?? []) {
      if (!extensionApplies(extension, workflow?.id)) continue
      for (const insert of extension?.insert ?? []) {
        if (typeof insert?.id !== 'string' || !insert.id || placed.has(insert.id)) continue
        // 흐름에 이미 있는 id면 세지 않는다. 그 id의 안내는 흐름의 단계를 고르므로, 여기서
        // 세면 Git 단계가 번호를 받거나 흐름의 단계가 앞으로 당겨진다 (#159 리뷰).
        if (own.has(insert.id)) continue
        const anchor = steps.find((step) => step && anchoredAt(step, insert))
        if (!anchor) continue
        placed.add(insert.id)
        const bucket = insert.mode === 'before' ? before : after
        if (!bucket.has(anchor)) bucket.set(anchor, [])
        bucket.get(anchor).push(insert.id)
      }
    }
  }
  const order = []
  const seen = new Set()
  const push = (id) => {
    if (seen.has(id)) return
    seen.add(id)
    order.push(id)
  }
  for (const step of steps) {
    if (!step) continue
    for (const id of before.get(step) ?? []) push(id)
    if (typeof step.id === 'string' && step.capability !== 'git-operations') push(step.id)
    for (const id of after.get(step) ?? []) push(id)
  }
  return order
}

/**
 * 진행 순서에서 단계의 자리.
 *
 * Git 단계이거나 워크플로에도 끼운 단계에도 없는 id면 null. 던지지 않는다.
 *
 * @param {object} workflow
 * @param {string} stepId
 * @param {object[]} [profiles]
 * @returns {{ index: number, total: number } | null}
 */
export function stepPosition(workflow, stepId, profiles) {
  const order = progressOrder(workflow, profiles)
  const at = order.indexOf(stepId)
  return at === -1 ? null : { index: at + 1, total: order.length }
}

/**
 * 끼워 넣은 단계 하나의 선언. 워크플로의 단계가 아니면 여기서 찾는다.
 *
 * @returns {{id: string, evidence: object[], produces: string[], runner?: string, profile: string, mode?: string, anchor: object, completion: object|null, note?: string}|null}
 */
export function insertedStep(workflow, stepId, profiles) {
  for (const profile of profiles ?? []) {
    for (const extension of profile?.workflowExtensions ?? []) {
      if (!extensionApplies(extension, workflow?.id)) continue
      for (const insert of extension?.insert ?? []) {
        if (insert?.id !== stepId) continue
        const anchor = (workflow?.steps ?? []).find((step) => anchoredAt(step, insert))
        if (!anchor) continue
        return {
          id: insert.id,
          evidence: Array.isArray(insert.evidence) ? insert.evidence : [],
          produces: Array.isArray(insert.produces) ? insert.produces : [],
          runner: insert.runner,
          profile: profile.id,
          mode: insert.mode,
          anchor,
          completion: insert.completion ?? null,
          note: typeof insert.note === 'string' ? insert.note : undefined,
        }
      }
    }
  }
  return null
}

const bullet = (lines) => lines.map((l) => `  ${l}`).join('\n')

/**
 * 브리핑을 사람이 읽을 텍스트로.
 *
 * 비어 있는 절은 인쇄하지 않는다 — 없는 것을 "없음"으로 채우면 화면이 길어지고
 * 진짜 있는 것이 묻힌다.
 *
 * @param {ReturnType<typeof buildStepBriefing>} b
 * @returns {string}
 */
// 조건이 보는 kind가 다른 값이나 다른 단계로 적혀 있을 때 그 값을 말한다 (ADR-0069).
function mismatchOf(match) {
  const actual = match?.actual
  if (!actual) return '그 kind는 있는데 status나 단계가 다르다'
  const wanted = match.expectation ?? {}
  const elsewhere = !!wanted.from && !!actual.step && actual.step !== wanted.from
  // 둘 다 다르면 둘 다 말한다. 값만 말하면 엉뚱한 단계에서 값만 고치게 된다 (#160 리뷰).
  if (actual.status !== wanted.status && elsewhere) {
    return `${actual.status} 로 기록돼 있고 단계도 다르다 (${actual.step}) — ${wanted.from} 단계의 ${wanted.status} 여야 성립한다`
  }
  if (actual.status !== wanted.status) {
    return `${actual.status} 로 기록돼 있다${actual.step ? ` (${actual.step})` : ''} — ${wanted.status} 여야 성립한다`
  }
  return `${actual.status} 로 기록돼 있지만 단계가 다르다${actual.step ? ` (${actual.step})` : ''}`
}

export function renderStepBriefing(b) {
  if (!b) return ''
  const out = []

  if (b.inserted) {
    const where = { before: '앞', after: '뒤', 'parallel-with': '와 함께' }[b.inserted.mode] ?? b.inserted.mode ?? '?'
    const number = b.position ? ` ${b.position.index}/${b.position.total}` : ''
    out.push(`단계  ${b.step}   (${b.workflow}${number} · 팩이 끼운 단계 — ${b.inserted.anchor} ${where})`)
    out.push(`실행자  ${b.inserted.runner ?? '?'}   (팩 목록 ${b.inserted.by})`)
    // 공백뿐인 메모는 빈 줄로 찍힌다 (#146 리뷰).
    const note = b.inserted.note?.trim().split('\n')[0]
    if (note) out.push(bullet([note]))
  } else {
    // 렌더는 Git 단계인지 다시 계산하지 않는다. position이 null인지만 본다.
    const place = b.position ? ` ${b.position.index}/${b.position.total}` : ' · Git 단계'
    out.push(`단계  ${b.step}   (${b.workflow}${place})`)
  }
  if (b.capability) {
    const what = b.variant ? `${b.capability} / ${b.variant}` : b.capability
    out.push(`역할  ${what}${b.title ? ` — ${b.title}` : ''}`)
    for (const agent of b.agents) {
      const flags = [agent.background && 'background', `isolation: ${agent.isolation}`].filter(Boolean)
      out.push(`      agent: ${agent.id}  (${flags.join(' · ')})`)
      // 도구 없는 역할에게 원본 파일을 쓰라고 하면 헛돈다 — 두 번의 실행에서 두 번씩 그랬다.
      if (agent.toolless && b.evidence.some((e) => e?.artifactRequired)) {
        out.push('             도구가 없다 — 글로 반환한다. 증거 원본 파일은 부른 쪽이 반환을 그대로 옮겨 적는다')
      }
      if (agent.readOnly && b.evidence.some((e) => e?.artifactRequired)) {
        // 「읽기 전용이다」라고 했더니 실제 환경을 바꾸는 역할의 적용 단계에도 그 말이 나왔다.
        // 도구에서 아는 것만 말한다.
        out.push('             파일을 쓰는 도구(Write · Edit)가 없다 — 증거 원본 파일을 남기지 못하면 부른 쪽이 반환을 그대로 옮겨 적는다')
      }
    }
  }
  if (b.trigger) out.push(`실행  ${b.trigger}${b.skippable ? ' · 생략 가능 (사유를 증거로)' : ''}`)

  if (b.noUiLayer) {
    out.push('', '프로파일이 말하는 것  (역할에게 그대로 넘긴다)')
    out.push(bullet(['화면 계층 명령(test.ui)이 없다 — 화면 없는 저장소다']))
    out.push(bullet(['target 슬롯은 「화면 없음」으로 채운다. 프로파일이 선언한 사실이라 추론으로 세지 않는다 (ADR-0069)']))
  }

  // 판정이 이 흐름의 뒤 단계와 어긋난다. 어느 단계의 안내에서든 맨 위에 말한다.
  const judgedHere = (b.blocked ?? []).some((block) => block.from === b.step)
  const halted = !!b.blocked?.length && !judgedHere
  if (b.blocked?.length) {
    out.push('', '⚠ 이 흐름으로는 끝까지 갈 수 없다')
    for (const block of b.blocked) {
      out.push(
        bullet([
          `${block.evidence} 가 ${block.actual} 로 판정됐는데 ${block.step} 단계는 ${block.wanted} 여야 열린다`,
        ]),
      )
    }
    out.push(bullet(['판정을 굽히지 않는다. 여기서 멈추고 그 계층의 단계가 있는 흐름으로 옮긴다 (ADR-0045 · ADR-0067).']))
    // 경고 아래에 평소 안내가 그대로 이어져, 경고를 놓치면 진행해도 되는 화면으로 읽혔다.
    // 판정을 낸 단계는 예외다 — 판정을 정정하려면 거기에 다시 적어야 한다.
    if (!judgedHere) out.push(bullet(['아래는 참고다. 이 단계를 수행하지 않고 증거도 남기지 않는다.']))
  }

  if (b.passThrough) {
    const why =
      b.passThrough.reason === 'not-applicable'
        ? `${b.passThrough.layer} 계층이 이 변경에 해당 없다고 판정됐다 (ADR-0038)`
        : `${b.passThrough.layer} 계층의 테스트가 처음부터 통과했다 — 고칠 것이 없다 (ADR-0056)`
    out.push('', '넘어간다 — 이 단계는 하지 않는다')
    out.push(bullet([why, '역할을 부르지 않고 증거도 남기지 않는다. 다음 단계로 간다.']))
    // 이 요구가 게이트 본문에만 있어서 판정 단계에 가서야 드러났다 (ADR-0066).
    if (b.approval === 'granted') out.push(bullet(['✓ 사람의 승인 기록이 있다 (approval-record = granted)']))
    if (b.approval === 'missing') {
      out.push(
        bullet([
          '⚠ 사람의 승인 기록이 없다 — 이 계층의 해당 없음은 approval-record = granted가 있어야 판정을 통과한다',
          `  적는 법  npm run record -- ${b.workflow} specification approval-record granted --summary "<누가 언제 승인했나>" --artifact <경로>`,
        ]),
      )
    }
  }

  if (b.specification?.problem) {
    out.push('', b.specification.writes ? '계약을 둘 곳' : '계약이 있는 곳')
    out.push(
      bullet([
        `정할 수 없다 — ${b.specification.from}의 specification.directory "${b.specification.directory}"는 쓸 수 없는 자리다 (${b.specification.problem}).`,
        '프로파일을 저장소가 추적하는 상대 경로로 고친다. 그 전에는 계약을 쓰지 않는다 (ADR-0046).',
      ]),
    )
  } else if (b.specification) {
    out.push('', b.specification.writes ? '계약을 둘 곳' : '계약이 있는 곳')
    out.push(
      bullet([
        `${b.specification.directory.replace(/\/+$/, '')}/   ←  ${b.specification.from ?? '기본값 (프로파일이 정하지 않았다)'}`,
        ...(b.specification.writes
          ? ['커밋되는 자리다. 실행 기록 폴더(.harness/)에 쓰지 않는다 (ADR-0046).']
          : []),
      ]),
    )
  }

  if (b.command && !b.passThrough) {
    out.push('', '돌릴 명령')
    if (b.command.command || b.command.targets) {
      if (b.command.command) {
        out.push(bullet([`${b.command.command}${b.command.cwd ? `   (cwd: ${b.command.cwd})` : ''}`]))
      }
      if (b.command.targets) {
        out.push(bullet(['대상별 — 테스트 계획이 지목한 대상을 전부 돌린다 (ADR-0042)']))
        for (const target of b.command.targets) {
          const where = target.cwd ? `   (cwd: ${target.cwd})` : ''
          out.push(bullet([`  ${target.name.padEnd(10)} ${target.command ?? '— 명령이 채워지지 않았다'}${where}`]))
          if (target.description) out.push(bullet([`  ${''.padEnd(10)} ${target.description}`]))
        }
      }
      out.push(bullet([`commandKey: ${b.command.key}  ←  ${b.command.from}`]))
    } else {
      out.push(bullet([`commandKey: ${b.command.key}  —  채워지지 않았다`]))
      out.push(
        bullet([
          b.command.sawCommands
            ? '      읽은 프로파일에 이 키가 없다. 다른 이름으로 선언했는지 본다'
            : '      --profile <경로>로 소비 저장소 프로파일을 함께 읽는다',
        ]),
      )
    }
  }

  if (b.rerun) {
    out.push('', '다시 돌릴 명령  (계층별)')
    for (const layer of b.rerun) {
      const name = layer.layer.padEnd(12)
      if (layer.notApplicable) {
        out.push(bullet([`${name} 해당 없음으로 판정됐다 — 돌리지 않는다`]))
        continue
      }
      if (layer.command) {
        out.push(bullet([`${name} ${layer.command}${layer.cwd ? `   (cwd: ${layer.cwd})` : ''}   ←  ${layer.from}`]))
      } else if (!layer.targets) {
        out.push(bullet([`${name} — ${layer.key} 명령이 없다. 해당 없음이거나 수동으로 검증한 계층이면 돌리지 않는다`]))
      }
      for (const target of layer.targets ?? []) {
        out.push(bullet([`${''.padEnd(12)} ${target.name}: ${target.command ?? '— 명령이 채워지지 않았다'}`]))
      }
    }
    out.push(bullet(['어느 트리에서 돌렸는지는 npm run record가 적는다 (ADR-0064).']))
  }

  if (b.testLayer && !b.passThrough) {
    out.push('', b.testLayer.suggested ? '이 계층의 규약  (제안)' : '이 계층의 규약')
    if (b.testLayer.suggested) {
      out.push(bullet([`이 저장소는 안 적었다. ${b.testLayer.from}이 쓰는 것을 보여준다`]))
    }
    if (b.testLayer.manual) out.push(bullet([`수동 — 러너가 없다 (${b.testLayer.from})`]))
    if (b.testLayer.libraries?.length) out.push(bullet([`라이브러리  ${b.testLayer.libraries.join(' · ')}`]))
    if (b.testLayer.filePatterns?.length) out.push(bullet([`파일        ${b.testLayer.filePatterns.join(' · ')}`]))
  }

  if (b.gates.length || b.expects.length || b.expectAnyOf.length || b.dependsOn.length) {
    out.push('', b.inserted && b.inserted.mode !== 'after' ? `먼저 있어야 하는 것  (${b.inserted.anchor} 단계와 같다)` : '먼저 있어야 하는 것')
    if (b.dependsOn.length) out.push(bullet([`선행 단계  ${b.dependsOn.join(' · ')}`]))
    for (const gate of b.gates) {
      out.push(bullet([`gate  ${gate.name}${gate.blocking ? '  (blocking)' : ''}`]))
      if (gate.consumes?.length) out.push(bullet([`      소비 증거  ${consumedLine(gate.consumes, b.evidence)}`]))
      out.push(bullet([`      workflows/gates/${gate.name}.md`]))
    }
    for (const [i, e] of b.expects.entries()) {
      if (!e?.evidence) continue
      out.push(bullet([`expect  ${e.evidence} = ${e.status}${e.from ? `  (from: ${e.from})` : ''}`]))
      const match = b.matches?.[i]
      if (!match) continue
      if (match.found) {
        out.push(bullet([`        ✓ 있다${match.found.summary ? ` — ${match.found.summary}` : ''}`]))
        const tree = compareTree(match.found, b.currentTree)
        if (tree === 'same') out.push(bullet(['        ✓ 지금 작업 트리에서 나온 것이다']))
        if (tree === 'different') {
          out.push(bullet(['        ⚠ 지금 작업 트리와 다른 트리에서 나왔다 — 그 뒤에 무엇인가 바뀌었다. 그 단계부터 다시 한다 (ADR-0043)']))
        }
        if (tree === 'missing') out.push(bullet(['        ⚠ tree가 없다 — 어느 트리의 것인지 대조할 수 없다']))
        if (tree === null && match.found.tree && b.currentTreeError) {
          out.push(bullet([`        ⚠ 지금 작업 트리를 구하지 못해 대조하지 않았다 — ${b.currentTreeError}`]))
        }
      } else if (match.superseded) out.push(bullet(['        ⚠ 있었는데 같은 단계의 나중 기록이 바꿨다']))
      else if (match.sameKind) {
        // 기록 실수처럼 읽히면 안 된다. 판정이 달라서 안 맞는 것이면 그 값을 말한다.
        const block = (b.blocked ?? []).find((x) => x.step === b.step && x.evidence === e.evidence)
        out.push(
          bullet([
            block
              ? `        ⚠ ${block.actual} 로 판정됐다 — 이 조건은 성립하지 않는다`
              : `        ⚠ ${mismatchOf(match)}`,
          ]),
        )
      }
      else out.push(bullet(['        ⚠ 없다']))
    }
    // 바깥 배열이 OR이고 각 묶음의 conditions가 AND다 (workflow.schema.json).
    if (b.expectAnyOf.length) {
      const satisfied = (b.anyOfMatches ?? []).some((g) => g.length && g.every((m) => m.found))
      const state = !b.anyOfMatches ? '' : satisfied ? ' — 성립했다' : ' — 아직 성립한 묶음이 없다'
      out.push(bullet([`expectAnyOf  아래 묶음 중 하나가 성립하면 된다${state}`]))
      for (const [gi, group] of b.expectAnyOf.entries()) {
        const conditions = (group?.conditions ?? [])
          .filter((e) => e?.evidence)
          .map((e) => `${e.evidence} = ${e.status}${e.from ? ` (from: ${e.from})` : ''}`)
          .join('  그리고  ')
        const groupMatches = b.anyOfMatches?.[gi]
        // 묶음 안은 AND다. 하나라도 없으면 그 묶음은 성립하지 않는다.
        const mark = !groupMatches
          ? ''
          : groupMatches.length && groupMatches.every((m) => m.found)
            ? '  ✓'
            : // 다른 묶음이 성립했으면 이 묶음은 필요 없다. 경고로 읽히면 안 된다 — 역할 여섯이
              // 이 표시를 문제로 보고했다.
              satisfied
              ? ''
              : '  ⚠'
        out.push(bullet([`      · ${conditions}${mark}`]))
        // 「아직」은 기다리면 되는 것처럼 읽힌다. 다른 값으로 이미 적혀 있으면 그 값을 말한다.
        if (!satisfied) {
          for (const m of groupMatches ?? []) {
            if (!m.found && m.sameKind) out.push(bullet([`          ${m.expectation.evidence} — ${mismatchOf(m)}`]))
          }
        }
      }
    }
  }

  // 흐름의 어느 단계도 만들지 않는 증거. 역할에게 넘기는 목록에 없으므로 따로 말한다.
  if (b.external?.length) {
    out.push('', '흐름 밖에서 오는 증거  (역할이 만들지 않는다 — 사람이 주거나 다른 흐름이 남긴다)')
    for (const e of b.external) {
      out.push(bullet([`${e.evidence} = ${e.status}`]))
      out.push(
        bullet([
          `  적는 법  npm run record -- ${b.workflow} ${b.step} ${e.evidence} ${e.status} --summary "<한 줄>" --artifact <경로> --produced-by <남긴 쪽>`,
        ]),
      )
    }
  }

  if (b.requires.length) {
    out.push('', '요구 토큰')
    // 이 흐름에 그 토큰을 내는 단계가 없으면 없는 것을 요구하는 것처럼 읽힌다.
    out.push(bullet(b.requires.map((token) => (b.assumed?.includes(token) ? `${token}   (흐름 밖에서 충족된 전제 — assumes)` : token))))
  }

  if (b.evidence.length && !b.passThrough) {
    out.push('', halted ? '남겨야 하는 증거  (이 흐름에서는 남기지 않는다 — 위 경고)' : '남겨야 하는 증거')
    for (const e of b.evidence) {
      if (!e?.kind) continue
      // 선언은 「선택」인데 다음 단계의 전이 조건이 그것을 본다 — 실패 확인 증거가 그랬다.
      const neededBy = b.neededBy?.[e.kind]
      const flags = [
        e.required ? '필수' : '선택',
        e.artifactRequired && 'artifact 필수',
        // 역할에게 넘기는 목록에 승인이 섞여 나온다. 역할이 지어내면 승인이 아니다 (ADR-0066).
        e.kind === 'approval-record' && '사람이 준다 — 역할이 만들지 않는다',
        // 다른 길이 없는 조건으로 보면 선언이 「선택」이어도 그 단계는 이것 없이 열리지 않는다.
        neededBy?.steps?.length &&
          (!e.required && neededBy.hard.length
            ? `${neededBy.hard.join(' · ')} 단계는 이것이 있어야 열린다`
            : `${neededBy.steps.join(' · ')} 단계가 본다`),
      ]
        .filter(Boolean)
        .join(' · ')
      out.push(bullet([`${e.kind.padEnd(24)}  ${flags}`]))
      if (e.statuses?.length) out.push(bullet([`${''.padEnd(24)}  status: ${e.statuses.join(' · ')}`]))
    }
    const required = b.completion?.requiresEvidence ?? []
    if (required.length) {
      const shown = required
        .map((r) => (Array.isArray(r) ? r.join(' 또는 ') : r))
        .join(' · ')
      out.push(bullet([`완료 조건  ${shown}`]))
    }
    // 손으로 적으면 필드 이름 하나가 달라도 대조가 조용히 0건이 된다. 적는 명령을 그대로 낸다.
    // 원본이 전부 필수면 선택처럼 적지 않는다. 흐름과 프로파일을 고르는 인자도 함께 낸다 —
    // 빼고 부르면 다른 흐름에 적거나 하네스 자신의 증거 자리에 적는다.
    const kinds = b.evidence.filter((e) => e?.kind)
    const artifact = kinds.length > 0 && kinds.every((e) => e.artifactRequired) ? '--artifact <경로>' : '[--artifact <경로>]'
    out.push(bullet([`적는 법    npm run record -- ${b.workflow} ${b.step} <kind> <status> --summary "<한 줄>" ${artifact} [--profile <경로>] [--run <runId>]`]))
  }

  if (b.produces.length) {
    out.push('', '내는 토큰')
    out.push(bullet(b.produces))
  }

  if (b.insertions.length) {
    out.push('', '팩이 끼운 단계')
    for (const i of b.insertions) {
      out.push(bullet([`${i.id}  (${i.profile} · ${i.mode} · runner: ${i.runner})`]))
      if (i.note) out.push(bullet([`      ${i.note.split('\n')[0]}`]))
    }
  }

  out.push(
    '',
    // 「실행 automatic」 바로 아래에 「자동 아님」이 나와 역할이 헷갈렸다. 무엇이 자동이 아닌지 적는다.
    '하네스가 단계를 스스로 부르지 않는다 — 단계 호출과 증거 기록은 사람 또는 메인 에이전트가 한다 (ADR-0002). 기록은 npm run record로 적는다 (ADR-0052).',
    '증거는 주 체크아웃에 쓴다 (ADR-0018 · operations.md §1.4.2).',
  )
  return out.join('\n')
}

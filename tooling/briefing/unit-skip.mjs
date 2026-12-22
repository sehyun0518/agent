// unit 계층을 해당 없음으로 넘어간 실행의 판정. 순수 함수만 둔다.

import { isUnitLayerStep } from '../validators/layer-applicability.mjs'

const OTHER_LAYERS = ['ui', 'integration', 'e2e']
/** 러너 없이 검증할 수 있는 계층. */
const MANUAL_LAYERS = ['integration', 'e2e']
const PASSED = ['passed', 'baseline-only']

const list = (value) => (Array.isArray(value) ? value : [])

/** 조건에 맞는 마지막 기록의 status. 없으면 null. */
function lastStatus(evidence, kind, step) {
  let status = null
  for (const record of list(evidence)) {
    if (record?.kind !== kind) continue
    if (step !== undefined && record.step !== step) continue
    status = record.status
  }
  return status
}

const verdictOf = (evidence, layer, judge) => lastStatus(evidence, `test.${layer}.applicability`, judge)

/** 갈래가 있고 unit을 해당 없음으로 판정했으면 판정 단계. 아니면 null. */
function skippedJudge(input) {
  const judge = unitEscapeJudge(input?.steps)
  if (!judge || !Array.isArray(input.evidence)) return null
  return verdictOf(input.evidence, 'unit', judge) === 'not-applicable' ? judge : null
}

/** 계층의 결과. 대상이 적힌 결과는 대상마다 마지막 것이 통과여야 하고, 아니면 통과하지 않은 것을 낸다. */
function resultStatus(evidence, layer) {
  const kind = `test.${layer}.result`
  const byTarget = new Map()
  for (const record of list(evidence)) {
    if (record?.kind === kind && record.target) byTarget.set(record.target, record.status)
  }
  return [...byTarget.values()].find((status) => !PASSED.includes(status)) ?? lastStatus(evidence, kind)
}

const hasConfirmedRed = (evidence, layer) => lastStatus(evidence, `test.${layer}.red-proof`) === 'confirmed'

/**
 * 흐름에 unit 해당 없음 갈래가 있으면 그 판정을 내는 단계.
 * @param {object[]|null|undefined} steps
 * @returns {string|null} 첫 `test.unit.applicability = not-applicable` 조건의 from
 */
export function unitEscapeJudge(steps) {
  for (const step of list(steps)) {
    for (const group of list(step?.expectAnyOf)) {
      for (const c of list(group?.conditions)) {
        if (c?.evidence === 'test.unit.applicability' && c.status === 'not-applicable' && c.from) return c.from
      }
    }
  }
  return null
}

/**
 * unit을 넘어간 실행이 판정으로 가기에 모자란 것.
 * @param {{steps: object[], evidence: object[]|null|undefined}} input
 * @returns {null | Array<{code: 'approval'|'no-layer'|'no-red'} | {code: 'no-result', layer: 'ui'|'integration'|'e2e'}>}
 */
export function unitSkipProblems(input) {
  const judge = skippedJudge(input)
  if (!judge) return null
  const { evidence } = input
  const problems = []
  if (lastStatus(evidence, 'approval-record', judge) !== 'granted') problems.push({ code: 'approval' })
  const applicable = OTHER_LAYERS.filter((layer) => verdictOf(evidence, layer, judge) === 'applicable')
  if (applicable.length === 0) problems.push({ code: 'no-layer' })
  for (const layer of OTHER_LAYERS) {
    if (verdictOf(evidence, layer, judge) === 'not-applicable') continue
    let status = resultStatus(evidence, layer)
    // 수동 검증 결과는 러너 결과가 한 건도 없을 때만 대신한다.
    if (status === null && MANUAL_LAYERS.includes(layer)) {
      status = lastStatus(evidence, `test.${layer}.manual-result`) === 'passed' ? 'passed' : null
    }
    if (!PASSED.includes(status)) problems.push({ code: 'no-result', layer })
  }
  if (applicable.length > 0 && !applicable.some((layer) => hasConfirmedRed(evidence, layer))) {
    problems.push({ code: 'no-red' })
  }
  return problems
}

/**
 * 네 계층의 판정이 모두 해당 없음이면 그 판정을 낸 단계.
 * @param {{steps: object[], evidence: object[]|null|undefined}} input
 * @returns {string|null}
 */
export function allLayersSkippedBy(input) {
  const judge = skippedJudge(input)
  if (!judge) return null
  return OTHER_LAYERS.every((layer) => verdictOf(input.evidence, layer, judge) === 'not-applicable') ? judge : null
}

/**
 * unit 해당 없음 갈래가 없는 흐름에서 unit을 해당 없음으로 판정했을 때의 막힘. `blocked`의 한 항목과 같은 모양이다.
 * @param {{steps: object[], evidence: object[]|null|undefined, judge: string|null}} input
 * @returns {null | {step: string, evidence: 'test.unit.applicability', wanted: 'applicable', actual: 'not-applicable', from: string}}
 */
export function unitVerdictBlock(input) {
  const { steps, evidence, judge } = input ?? {}
  if (!judge || unitEscapeJudge(steps)) return null
  if (verdictOf(evidence, 'unit', judge) !== 'not-applicable') return null
  const step = list(steps).find(
    (s) => isUnitLayerStep(s?.id) && [s.gate].flat().includes('require-red-evidence'),
  )
  if (!step) return null
  return { step: step.id, evidence: 'test.unit.applicability', wanted: 'applicable', actual: 'not-applicable', from: judge }
}

/**
 * unit 단계가 해당 없음으로 판정됐지만 아직 넘어갈 수 없는 까닭.
 * @param {{step: object, steps: object[], evidence: object[]|null|undefined, passThrough: object|null}} input
 * @returns {null | {reason: 'approval'|'entry', judge: string}}
 */
export function unitSkipPendingOf(input) {
  if (input?.passThrough || !isUnitLayerStep(input?.step?.id)) return null
  const judge = skippedJudge(input)
  if (!judge) return null
  const granted = lastStatus(input.evidence, 'approval-record', judge) === 'granted'
  return { reason: granted ? 'entry' : 'approval', judge }
}

/**
 * 승인을 받아 unit을 넘어간 실행에서 채워지지 않는 토큰 — unit 단계만 내는 것.
 * @param {{steps: object[], evidence: object[]|null|undefined}} input
 * @returns {string[]}
 */
export function unitSkippedTokens(input) {
  const judge = skippedJudge(input)
  if (!judge || lastStatus(input.evidence, 'approval-record', judge) !== 'granted') return []
  const producedBy = (inUnit) =>
    list(input.steps).filter((s) => isUnitLayerStep(s?.id) === inUnit).flatMap((s) => list(s?.produces))
  const elsewhere = new Set(producedBy(false))
  return [...new Set(producedBy(true))].filter((token) => !elsewhere.has(token))
}

/**
 * unit을 넘어갔고 해당 있음인 계층에서 확인된 red가 하나도 없는가.
 * @param {{steps: object[], evidence: object[]|null|undefined}} input
 * @returns {boolean}
 */
export function lacksEarlierRed(input) {
  const judge = skippedJudge(input)
  if (!judge) return false
  const { evidence } = input
  return !OTHER_LAYERS.some(
    (layer) => verdictOf(evidence, layer, judge) === 'applicable' && hasConfirmedRed(evidence, layer),
  )
}

const PROBLEM_TEXT = {
  approval: (_, judge) => `사람의 승인 기록이 없다 (approval-record = granted · ${judge} 단계)`,
  'no-layer': () => 'ui · integration · e2e 가운데 해당 있음으로 판정된 계층이 없다',
  'no-result': ({ layer }) => `${layer} 계층이 해당 없음이 아닌데 통과한 결과가 없다 (test.${layer}.result)`,
  'no-red': () => '해당 있음인 계층 가운데 실패를 먼저 확인한 것이 없다 (test.<계층>.red-proof = confirmed)',
}

/**
 * 모자란 것 하나의 글자.
 * @param {{code: string, layer?: string}} problem
 * @param {string} judge
 * @returns {string}
 */
export function unitSkipProblemText(problem, judge) {
  const code = problem?.code
  return Object.hasOwn(PROBLEM_TEXT, code ?? '') ? PROBLEM_TEXT[code](problem, judge) : ''
}

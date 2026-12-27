// 기준선의 실패 항목을 읽고 견준다. 순수 함수만 둔다.

export const BASELINE_KIND = 'test.baseline.result'
export const BASELINE_ONLY = 'baseline-only'
/** 기준선과 견주는 kind. */
export const COMPARED_KINDS = ['test.unit.result', 'test.ui.result', 'test.integration.result', 'test.e2e.result', 'test.final.result']

export const KEY_PATTERN = /^([A-Za-z0-9][A-Za-z0-9._-]*)(?:#([A-Za-z0-9][A-Za-z0-9._-]*))?$/
const KIND_PATTERN = /^[A-Za-z_$][A-Za-z0-9_$.]*$/
const LINE_PATTERN = /^(\S+) +(\S+) +(.+)$/
const UNKNOWN_KIND = 'unknown'

const NOTICE_NO_LIST =
  '알림: 기준선이 failed인데 --failure가 없다 — 뒤 단계가 견줄 목록이 없어 baseline-only를 적을 수 없다'
const NOTICE_ALL_IN_BASELINE = '알림: 실패가 전부 기준선에 있다 — baseline-only로 적을 수 있다'

const PROBLEM_TEXT = {
  'no-baseline-step': () => '이 흐름에 기준선 단계가 없다',
  missing: () => '기준선 기록이 없다',
  late: () => '기준선이 다음 단계의 기록보다 늦게 적혔다',
  'not-failed': (detail) => `기준선이 failed가 아니다 (${detail})`,
  'no-failures': () => '기준선에 실패 목록이 없다',
}

const listOf = (value) => (Array.isArray(value) ? value : [])
const baselineStepOf = (steps) => listOf(steps).find((s) => s?.capability === 'test-execution' && s?.variant === 'baseline')

/** 항목 한 줄을 읽는다. 모양이 틀리면 null. 앞뒤 공백은 뺀다.
 * @param {unknown} text
 * @returns {{key: string, target: string|null, kind: string, name: string, text: string} | null} text는 정규화한 한 줄(칸 사이 공백 하나) */
export function parseFailure(text) {
  if (typeof text !== 'string') return null
  const line = LINE_PATTERN.exec(text.trim())
  if (!line) return null
  const [, place, kind, rawName] = line
  const key = KEY_PATTERN.exec(place)
  if (!key || !KIND_PATTERN.test(kind)) return null
  const name = rawName.trim()
  return { key: key[1], target: key[2] ?? null, kind, name, text: `${place} ${kind} ${name}` }
}

/** 같은 실패인가. 키 · 대상 · 종류 · 이름이 전부 같고 종류가 `unknown`이 아니다. 어느 쪽이 null이면 false. */
export function sameFailure(a, b) {
  if (!a || !b) return false
  if (a.kind === UNKNOWN_KIND || b.kind === UNKNOWN_KIND) return false
  return a.key === b.key && a.target === b.target && a.kind === b.kind && a.name === b.name
}

const laterStepIds = (steps, baselineId) => {
  const list = listOf(steps)
  const at = list.findIndex((s) => s?.id === baselineId)
  return new Set(
    list
      .slice(at + 1)
      .filter((s) => s?.capability !== 'git-operations')
      .map((s) => s?.id),
  )
}

/**
 * 다음 단계의 기록보다 먼저 적힌 마지막 기준선 레코드. status는 보지 않는다.
 * @param {Array<object>} steps 흐름의 steps
 * @param {Array<object>} evidence 증거 레코드(파일 순서)
 * @returns {{ok: true, step: string, record: object}
 *   | {ok: false, problem: 'no-baseline-step'|'missing'|'late', step?: string}}
 */
export function baselineRecordOf(steps, evidence) {
  const base = baselineStepOf(steps)
  if (!base) return { ok: false, problem: 'no-baseline-step' }
  const records = listOf(evidence)
  const later = laterStepIds(steps, base.id)
  const found = records.findIndex((r) => later.has(r?.step))
  const boundary = found === -1 ? records.length : found
  const isBaseline = (r) => r?.kind === BASELINE_KIND && r?.step === base.id
  const before = records.slice(0, boundary).filter(isBaseline)
  if (before.length === 0) {
    return { ok: false, problem: records.slice(boundary).some(isBaseline) ? 'late' : 'missing', step: base.id }
  }
  return { ok: true, step: base.id, record: before[before.length - 1] }
}

/**
 * 이 실행에서 쓸 수 있는 기준선.
 * @param {Array<object>} steps 흐름의 steps
 * @param {Array<object>} evidence 증거 레코드(파일 순서)
 * @returns {{ok: true, step: string, record: object, failures: Array<ReturnType<typeof parseFailure>>, ignored: number}
 *   | {ok: false, problem: 'no-baseline-step'|'missing'|'late'|'not-failed'|'no-failures', step?: string, detail?: string}}
 */
export function baselineOf(steps, evidence) {
  const base = baselineRecordOf(steps, evidence)
  if (!base.ok) return base
  const { record } = base
  if (record.status !== 'failed') return { ok: false, problem: 'not-failed', step: base.step, detail: String(record.status) }
  const items = listOf(record.failures)
  const failures = items.map(parseFailure).filter(Boolean)
  if (failures.length === 0) return { ok: false, problem: 'no-failures', step: base.step }
  return { ok: true, step: base.step, record, failures, ignored: items.length - failures.length }
}

/** 레코드의 failures를 기준선과 견준다. 원래 글자를 돌려준다. 모양이 틀린 항목은 unmatched다.
 * @returns {{matched: string[], unmatched: string[]}} */
export function compareWithBaseline(record, baseline) {
  const matched = []
  const unmatched = []
  for (const item of listOf(record?.failures)) {
    const parsed = parseFailure(item)
    const found = baseline?.ok === true && parsed !== null && baseline.failures.some((b) => sameFailure(parsed, b))
    ;(found ? matched : unmatched).push(item)
  }
  return { matched, unmatched }
}

/**
 * 기록 명령이 이 레코드를 적기 전에 본다. 부수효과 없음.
 * @param {{record: object, steps: Array<object>, evidence: Array<object>}} input
 * @returns {{problems: Array<{problem: string, detail?: string}>, notices: string[]}}
 */
export function checkBaselineRecord(input) {
  const { record, steps, evidence } = input ?? {}
  const problems = []
  const notices = []
  const failures = listOf(record?.failures)
  const hasFailures = failures.length > 0
  const kind = record?.kind
  const status = record?.status

  for (const item of failures) {
    if (parseFailure(item) === null) problems.push({ problem: 'failure-malformed', detail: String(item) })
  }
  if (hasFailures && (![BASELINE_KIND, ...COMPARED_KINDS].includes(kind) || !['failed', BASELINE_ONLY].includes(status))) {
    problems.push({ problem: 'failures-not-allowed', detail: `${kind}: ${status}` })
  }

  const base = baselineStepOf(steps)
  if (kind === BASELINE_KIND && base) {
    const later = laterStepIds(steps, base.id)
    const first = listOf(evidence).find((r) => later.has(r?.step))
    if (first) problems.push({ problem: 'baseline-late', detail: String(first.step) })
  }
  if (kind === BASELINE_KIND && status === 'failed' && !hasFailures) notices.push(NOTICE_NO_LIST)

  const baseline = baselineOf(steps, evidence)
  if (status === BASELINE_ONLY) {
    if (!hasFailures) problems.push({ problem: 'baseline-only-without-failures' })
    if (!baseline.ok) problems.push({ problem: 'baseline-unusable', detail: baselineProblemText(baseline) })
    else {
      const { unmatched } = compareWithBaseline(record, baseline)
      if (unmatched.length > 0) problems.push({ problem: 'not-in-baseline', detail: unmatched.join(' · ') })
    }
  } else if (COMPARED_KINDS.includes(kind) && status === 'failed' && hasFailures && baseline.ok) {
    const { unmatched } = compareWithBaseline(record, baseline)
    if (unmatched.length === 0) notices.push(NOTICE_ALL_IN_BASELINE)
  }
  return { problems, notices }
}

/** baselineOf 실패의 한국어 한 줄. */
export function baselineProblemText(result) {
  return (PROBLEM_TEXT[result?.problem] ?? (() => String(result?.problem)))(result?.detail)
}

// 흐름이 남긴 증거를 읽어 `expect`와 대조한다. 판정하지 않고 있는지 없는지만 말한다 (ADR-0033).

/** `from`이 있으면 `step`으로 가린다 — `producedBy`로는 못 가린다 (ADR-0033). */
const satisfies = (record, expectation) =>
  // 둘 다 값이 있을 때만 비교한다 — undefined === undefined로 빈 레코드가 빈 기대를 채우면 안 된다.
  Boolean(record?.kind) &&
  Boolean(expectation?.evidence) &&
  record.kind === expectation.evidence &&
  record.status === expectation.status &&
  (!expectation.from || record.step === expectation.from)

/**
 * 같은 단계 · 같은 kind의 마지막 레코드만 본다 — 정정한 뒤에는 옛 레코드가 기대를 채우면 안 된다 (ADR-0033).
 * @returns {{found: object|null, superseded: object|null}} superseded: 기대를 채웠지만 같은 단계의 나중 레코드에 밀린 것
 */
const lastMatch = (records, expectation) => {
  const seen = new Set()
  let superseded = null
  for (let i = (records?.length ?? 0) - 1; i >= 0; i -= 1) {
    const record = records[i]
    if (!expectation?.evidence || record?.kind !== expectation.evidence) continue
    if (expectation.from && record.step !== expectation.from) continue
    const step = record.step ?? ''
    if (seen.has(step)) {
      if (!superseded && satisfies(record, expectation)) superseded = record
      continue
    }
    seen.add(step)
    if (satisfies(record, expectation)) return { found: record, superseded: null }
  }
  return { found: null, superseded }
}

function actualOf(list, expectation) {
  const same = list.filter((r) => r?.kind === expectation.evidence && typeof r?.status === 'string')
  if (!same.length) return {}
  const fromStep = expectation.from ? same.filter((r) => r.step === expectation.from) : same
  const last = (fromStep.length ? fromStep : same).at(-1)
  return { actual: { status: last.status, ...(typeof last.step === 'string' ? { step: last.step } : {}) } }
}

/**
 * `expect` 하나하나에 대해 증거가 있는지.
 * @param {Array<{evidence: string, status: string, from?: string}>} expectations
 * @returns {Array<{expectation: object, found: object|null, sameKind: boolean, superseded: object|null, actual?: {status: string, step?: string}}>}
 */
export function matchExpectations(records, expectations) {
  const list = Array.isArray(records) ? records : []
  return (expectations ?? []).filter(Boolean).map((expectation) => ({
    expectation,
    ...lastMatch(list, expectation),
    // 같은 kind가 다른 status나 다른 단계로 있으면 "아예 없다"와 갈라서 말한다.
    sameKind: list.some((r) => r?.kind === expectation.evidence),
    // 그 kind로 마지막에 적힌 것 — 조건이 단계를 가리키면 그 단계의 기록을 먼저 본다 (ADR-0069).
    ...actualOf(list, expectation),
  }))
}

/** 원본 경로 값들을 다듬는다 — 앞뒤 공백을 떼고, 빈 것과 문자열이 아닌 것을 빼고, 먼저 나온 것만 남긴다. @returns {string[]} */
export function normalizeArtifacts(values) {
  if (!Array.isArray(values)) return []
  const trimmed = values.filter((v) => typeof v === 'string').map((v) => v.trim()).filter((v) => v !== '')
  return [...new Set(trimmed)]
}

/** 레코드가 가리키는 원본 전부. 첫째가 `artifact`다. @returns {string[]} */
export function artifactsOf(record) {
  if (record === null || typeof record !== 'object') return []
  return normalizeArtifacts([record.artifact, ...(Array.isArray(record.artifacts) ? record.artifacts : [])])
}

/**
 * `evidence.yaml`의 본문에서 레코드 목록을 꺼낸다. 최상위가 `evidence:` 키인 것도, 그냥 목록인 것도 받는다.
 * @returns {{records: object[], malformed: number}}
 */
export function readEvidenceRecords(doc) {
  const raw = Array.isArray(doc) ? doc : Array.isArray(doc?.evidence) ? doc.evidence : []
  const records = raw.filter((r) => r && typeof r === 'object' && r.kind && r.status)
  return { records, malformed: raw.length - records.length }
}

/** `readEvidenceRecords`가 남기는 레코드마다 증거 파일 목록 안의 자리(1부터). @returns {number[]} */
export function recordPositions(doc) {
  const raw = Array.isArray(doc) ? doc : Array.isArray(doc?.evidence) ? doc.evidence : []
  const positions = []
  raw.forEach((r, i) => {
    if (r && typeof r === 'object' && r.kind && r.status) positions.push(i + 1)
  })
  return positions
}

/**
 * 레코드 하나하나가 대조될 수 있는 모양인지 본다.
 * 네임스페이스 kind(`ns:kind`)는 어휘 밖이라 kind와 status를 보지 않는다.
 * @param {{evidenceVocabulary?: Record<string, {statuses?: string[]}>, stepIds?: string[]}} known
 * @returns {Array<{index: number, problem: string, detail?: string}>}
 */
export function lintEvidenceRecords(doc, { evidenceVocabulary, stepIds } = {}) {
  const raw = Array.isArray(doc) ? doc : Array.isArray(doc?.evidence) ? doc.evidence : []
  const steps = stepIds ? new Set(stepIds) : null
  const problems = []
  raw.forEach((record, i) => {
    const index = i + 1
    if (!record || typeof record !== 'object' || Array.isArray(record)) {
      problems.push({ index, problem: 'not-a-record' })
      return
    }
    if (!record.kind) problems.push({ index, problem: 'missing-kind' })
    if (!record.status) problems.push({ index, problem: 'missing-status' })

    if (!record.step) {
      problems.push(
        record.from
          ? { index, problem: 'from-instead-of-step', detail: String(record.from) }
          : { index, problem: 'missing-step' },
      )
    } else if (steps && !steps.has(record.step)) {
      problems.push({ index, problem: 'unknown-step', detail: String(record.step) })
    }

    // YAML은 `kind: true` · `kind: 123`을 문자열로 읽지 않는다 — 어디에도 맞지 않으므로 어휘 없이도 짚는다.
    if (record.kind && typeof record.kind !== 'string') {
      problems.push({ index, problem: 'unknown-kind', detail: String(record.kind) })
      return
    }
    const kind = record.kind || null
    if (!kind || kind.includes(':') || !evidenceVocabulary) return
    const entry = evidenceVocabulary[kind]
    if (!entry) {
      problems.push({ index, problem: 'unknown-kind', detail: kind })
      return
    }
    if (record.status && Array.isArray(entry.statuses) && !entry.statuses.includes(record.status)) {
      problems.push({
        index,
        problem: 'status-not-allowed',
        detail: `${kind}: ${record.status} (허용: ${entry.statuses.join(' · ')})`,
      })
    }
  })
  return problems
}

const PROBLEM_TEXT = {
  'not-a-record': () => '레코드가 아니다',
  'missing-kind': () => 'kind가 없다',
  'missing-status': () => 'status가 없다',
  'missing-step': () => 'step이 없다 — 어느 단계의 증거인지 가릴 수 없다',
  'from-instead-of-step': (d) => `step 대신 from: ${d} 로 적었다 — 레코드는 step에 적는다`,
  'unknown-step': (d) => `step: ${d} 는 이 워크플로에 없는 단계다`,
  'unknown-kind': (d) => `kind: ${d} 는 어휘에 없다`,
  'status-not-allowed': (d) => `허용되지 않는 status — ${d}`,
}

export function describeEvidenceProblem({ index, problem, detail }) {
  return `#${index}  ${(PROBLEM_TEXT[problem] ?? (() => problem))(detail)}`
}

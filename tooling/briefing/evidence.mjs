// 흐름이 남긴 증거를 읽어 `expect`와 대조한다.
//
// **판정하지 않는다.** 있는지 없는지만 말한다. 게이트의 성립 조건은 산문이라
// (`moot`이 정당한가, red가 예상한 이유인가) 파일로 답할 수 없고, 그 판단은 여전히
// 사람이 한다 (ADR-0033 결정 4).
//
// 그래도 말과 파일이 갈리는 것은 보인다. 이 세션이 낸 실패가 그 자리에 있었다 —
// 검증이 안 돌았는데 "정상 종료한다"고 적었고, 2줄만 고쳤다고 하고 129줄을 재포맷했다.
// **대조할 대상이 없으면 자기신고가 유일한 기록이다.**

/**
 * 레코드가 이 기대를 채우는가.
 *
 * `from`이 있으면 `step`으로 가린다. `producedBy`로는 못 가린다 —
 * `test-execution#unit`이 `unit-red`와 `unit-green` 둘 다다 (ADR-0033 결정 2).
 */
const satisfies = (record, expectation) =>
  // 둘 다 값이 있을 때만 비교한다. 없는 것끼리 undefined === undefined로 맞아 버리면
  // 빈 레코드가 빈 기대를 채웠다고 말하게 된다.
  Boolean(record?.kind) &&
  Boolean(expectation?.evidence) &&
  record.kind === expectation.evidence &&
  record.status === expectation.status &&
  (!expectation.from || record.step === expectation.from)

/**
 * 재시도하거나 정정하면 같은 단계의 같은 kind 레코드가 둘이 된다. 덮어쓰지 않고 쌓으므로
 * **그 단계의 마지막 것만** 본다 (ADR-0033).
 *
 * 전에는 "기대를 채우는 마지막 레코드"를 찾았다. 그러면 `not-applicable`을 `required`로
 * 정정해도 옛 레코드가 여전히 `not-applicable` 기대를 채운다 — 첫 실제 실행에서 두 묶음이
 * 함께 성립한다고 나왔다. 정정이 전이 판단에 닿지 않는 것이다.
 *
 * `from`이 없으면 단계마다 따로 본다. 다른 단계의 레코드는 서로의 재시도가 아니다.
 *
 * @returns {{found: object|null, superseded: object|null}} superseded: 기대를 채웠지만 같은
 *   단계의 나중 레코드에 밀린 것. 왜 없다고 하는지 알려 준다.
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
 *
 * @param {Array<object>} records `evidence.yaml`이 담은 레코드
 * @param {Array<{evidence: string, status: string, from?: string}>} expectations
 * @returns {Array<{expectation: object, found: object|null, sameKind: boolean, superseded: object|null, actual?: {status: string, step?: string}}>}
 */
export function matchExpectations(records, expectations) {
  const list = Array.isArray(records) ? records : []
  return (expectations ?? []).filter(Boolean).map((expectation) => ({
    expectation,
    ...lastMatch(list, expectation),
    // 같은 kind가 다른 status나 다른 단계로 있으면 "아예 없다"와 다르다.
    // 무엇을 봐야 하는지가 달라지므로 갈라서 말한다.
    sameKind: list.some((r) => r?.kind === expectation.evidence),
    // 그 kind로 마지막에 적힌 것. 「failed로 기록돼 있다」와 「아직 없다」는 할 일이 다르다
    // (ADR-0069). 조건이 단계를 가리키면 그 단계의 기록을 먼저 본다.
    ...actualOf(list, expectation),
  }))
}

/**
 * `evidence.yaml`의 본문에서 레코드 목록을 꺼낸다.
 *
 * 최상위가 `evidence:` 키인 것도, 그냥 목록인 것도 받는다 — 어휘 §5의 예시가
 * `evidence:` 아래에 적고 있고, 손으로 쓸 때 그 키를 빼는 것이 흔하다.
 *
 * 검증기가 실행 산출물을 검사하지 않으므로(ADR-0033 버린 대안 4) 모양이 틀린 것은
 * 여기서 걸러 내고 몇 건인지 돌려준다. 조용히 버리면 "증거가 없다"와 구분되지 않는다.
 *
 * @param {unknown} doc
 * @returns {{records: object[], malformed: number}}
 */
export function readEvidenceRecords(doc) {
  const raw = Array.isArray(doc) ? doc : Array.isArray(doc?.evidence) ? doc.evidence : []
  const records = raw.filter((r) => r && typeof r === 'object' && r.kind && r.status)
  return { records, malformed: raw.length - records.length }
}

/**
 * 레코드 하나하나가 대조될 수 있는 모양인지 본다.
 *
 * **판정하지 않는다.** 증거가 옳은지는 여전히 게이트와 사람이 본다. 여기서 보는 것은
 * "이 레코드는 어떤 `expect`에도 맞을 수 없다"뿐이다 — 필드 이름이 하나 다르면 대조는
 * 조용히 0건이 되고, 그 사실은 한 달 뒤에 99개를 한꺼번에 읽어야 드러났다 (ADR-0044).
 *
 * 팩이 끼운 단계의 네임스페이스 kind(`ns:kind`)는 어휘 밖이라 kind와
 * status를 보지 않는다.
 *
 * @param {unknown} doc `evidence.yaml` 본문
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
      // 가장 흔했던 실수다. `expect`의 `from`을 보고 레코드에도 `from`으로 적는다.
      problems.push(
        record.from
          ? { index, problem: 'from-instead-of-step', detail: String(record.from) }
          : { index, problem: 'missing-step' },
      )
    } else if (steps && !steps.has(record.step)) {
      problems.push({ index, problem: 'unknown-step', detail: String(record.step) })
    }

    // YAML은 `kind: true` · `kind: 123`을 문자열로 읽지 않는다. 대조는 문자열끼리라
    // 이런 값은 어디에도 맞지 않는다 — 어휘를 받지 않았어도 짚는다.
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

/** 사람이 읽을 한 줄. */
export function describeEvidenceProblem({ index, problem, detail }) {
  return `#${index}  ${(PROBLEM_TEXT[problem] ?? (() => problem))(detail)}`
}

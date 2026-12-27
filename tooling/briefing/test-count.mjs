// 돈 테스트 수를 읽고 기준선과 견준다. 순수 함수만 둔다.

import { BASELINE_KIND, KEY_PATTERN, baselineProblemText, baselineRecordOf } from './baseline.mjs'

export const FINAL_KIND = 'test.final.result'

const COUNT_PATTERN = /^(0|[1-9][0-9]*)$/
const UNKNOWN = 'unknown'
const NO_COUNTS = '기준선에도 이 기록에도 돈 테스트 수가 없다'
const NO_BASELINE_COUNTS = '알림: 기준선에 돈 테스트 수(--count)가 없다 — 최종 검증이 견주지 못한다'

const listOf = (value) => (Array.isArray(value) ? value : [])

/** 자리마다의 수. 모양이 틀린 항목은 빼고, 같은 자리는 나중 것이다. */
const countsOf = (record) =>
  new Map(listOf(record?.counts).map(parseCount).filter(Boolean).map(({ place, count }) => [place, count]))

const zeroText = (place) => `${place} — 돈 테스트가 0개다. 통과로 끝났어도 확인한 것이 없다`

function compareLine({ place, before, after }) {
  const cannot = `${place} — 돈 테스트 수를 견주지 못했다:`
  if (before === null && after === null) return { warn: true, text: `${cannot} 기준선에도 이 기록에도 수가 없다` }
  if (before === null) return { warn: true, text: `${cannot} 기준선에 수가 없다 (지금 ${after}개)` }
  if (after === null) return { warn: true, text: `${cannot} 이 기록에 수가 없다 (기준선 ${before}개)` }
  if (after < before) return { warn: true, text: `${place} — 돈 테스트가 기준선 ${before}개에서 ${after}개로 줄었다` }
  return { warn: false, text: `${place} — 돈 테스트가 기준선 ${before}개, 지금 ${after}개다` }
}

/** 항목 한 줄. 모양이 틀리면 null. place는 `<명령 키>[#<대상>]`, count는 unknown이면 null이다.
 * @param {unknown} text
 * @returns {{place: string, count: number|null} | null} */
export function parseCount(text) {
  if (typeof text !== 'string') return null
  const [place, value, ...rest] = text.trim().split(/\s+/)
  if (value === undefined || rest.length > 0 || !KEY_PATTERN.test(place)) return null
  if (value === UNKNOWN) return { place, count: null }
  return COUNT_PATTERN.test(value) ? { place, count: Number(value) } : null
}

/** 레코드의 수를 이 실행의 기준선과 견준다.
 * @param {{record: object, steps: object[], evidence: object[]}} input
 * @returns {{problem: string|null, rows: Array<{place: string, before: number|null, after: number|null}>}} */
export function compareCounts(input) {
  const { record, steps, evidence } = input ?? {}
  const baseline = baselineRecordOf(steps, evidence)
  const before = baseline.ok ? countsOf(baseline.record) : new Map()
  const after = countsOf(record)
  const rows = [...new Set([...before.keys(), ...after.keys()])].map((place) => ({
    place,
    before: before.get(place) ?? null,
    after: after.get(place) ?? null,
  }))
  if (!baseline.ok) return { problem: baselineProblemText(baseline), rows }
  return { problem: rows.length === 0 ? NO_COUNTS : null, rows }
}

/** 견준 결과의 줄. warn이 거짓이면 줄지 않은 것이다.
 * @param {ReturnType<typeof compareCounts>} result
 * @returns {Array<{warn: boolean, text: string}>} */
export function countLines(result) {
  const problem = result?.problem ?? null
  const head = problem === null ? [] : [{ warn: true, text: `돈 테스트 수를 견주지 못했다 — ${problem}` }]
  return [
    ...head,
    ...listOf(result?.rows).flatMap((row) => [
      ...(problem === null ? [compareLine(row)] : []),
      ...(row.after === 0 ? [{ warn: true, text: zeroText(row.place) }] : []),
    ]),
  ]
}

/** 기록 명령이 적기 전에 본다.
 * @param {{record: object, steps: object[], evidence: object[]}} input evidence는 이 레코드를 적기 전의 것
 * @returns {{problems: Array<{problem: string, detail: string}>, notices: string[]}} */
export function checkCountRecord(input) {
  const { record } = input ?? {}
  const kind = record?.kind
  const items = listOf(record?.counts)
  const problems = items
    .filter((item) => parseCount(item) === null)
    .map((item) => ({ problem: 'count-malformed', detail: String(item) }))

  if (kind !== BASELINE_KIND && kind !== FINAL_KIND) {
    if (items.length > 0) problems.push({ problem: 'counts-not-allowed', detail: String(kind) })
    return { problems, notices: [] }
  }

  const given = new Map()
  for (const { place, count } of items.map(parseCount).filter(Boolean)) {
    given.set(place, (given.get(place) ?? new Set()).add(count))
  }
  for (const [place, values] of given) {
    if (values.size > 1) problems.push({ problem: 'count-repeated', detail: place })
  }

  if (kind === FINAL_KIND) {
    const notices = countLines(compareCounts(input))
      .filter((line) => line.warn)
      .map((line) => `알림: ${line.text}`)
    return { problems, notices }
  }
  const counts = countsOf(record)
  if (counts.size === 0) return { problems, notices: [NO_BASELINE_COUNTS] }
  const notices = [...counts].filter(([, count]) => count === 0).map(([place]) => `알림: ${zeroText(place)}`)
  return { problems, notices }
}

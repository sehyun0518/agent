// 신뢰성을 집계할 입력이 이벤트 계약에 있는지 본다 (ADR-0030).

/**
 * 집계에 필요하다고 선언했는데 이벤트 계약에 없는 필드.
 * @param {{properties?: Record<string, unknown>}} eventSchema
 * @param {Array<{field: string, metric: string}>} required
 */
export function findMissingAggregationInputs(eventSchema, required) {
  const present = new Set(Object.keys(eventSchema?.properties ?? {}))
  return (required ?? []).filter(({ field }) => !present.has(field))
}

/** 신뢰성 지표마다 무엇이 있어야 계산되는지. `metric`은 그 지표를 못 만들게 되는 이유이고 실패 메시지에 그대로 들어간다. */
export const AGGREGATION_INPUTS = [
  { field: 'event', metric: '시작과 완료를 못 가른다 — 완주율의 분모와 분자다' },
  { field: 'runId', metric: '실행 하나를 묶지 못한다' },
  { field: 'workflow', metric: '"이 종류의 일"에서 종류를 못 가른다 — 단계 집합으로는 추론되지 않는다' },
  { field: 'capability', metric: '어느 단계에서 난 일인지 못 가른다' },
  { field: 'variant', metric: '같은 Capability의 어느 변형인지 못 가른다' },
  { field: 'outcome', metric: '완주와 실패를 못 가른다' },
  { field: 'attempt', metric: '재시도로 통과한 것과 한 번에 통과한 것을 못 가른다 (ADR-0023)' },
  { field: 'failureClass', metric: '어떤 성질의 실패였는지 못 가른다' },
  { field: 'evidence', metric: '어느 게이트에서 멈췄는지 못 가른다' },
  { field: 'durationMs', metric: '어디서 오래 걸렸는지 못 가른다' },
]

// ADR-0030의 대조표와 위 목록이 같은지 본다. 표에서 백틱 안의 이름만 뽑는다.

const TABLE_HEADING = '## 조사'
const BACKTICKED = /`([A-Za-z][A-Za-z0-9]*)`/g

/** 대조표 절만 떼어낸다. 문서 전체를 보면 본문이 표의 누락을 가린다. */
function tableSection(markdown) {
  const text = markdown ?? ''
  const start = text.indexOf(TABLE_HEADING)
  if (start === -1) return ''
  const rest = text.slice(start + TABLE_HEADING.length)
  const end = rest.indexOf('\n## ')
  return (end === -1 ? rest : rest.slice(0, end))
    .split('\n')
    .filter((line) => line.startsWith('|') && !line.startsWith('|--'))
    .join('\n')
}

/**
 * 표에만 있는 필드와 목록에만 있는 필드.
 * @returns {{onlyInTable: string[], onlyInList: string[]}}
 */
export function findAggregationTableDrift(adrMarkdown, inputs = AGGREGATION_INPUTS) {
  const inTable = new Set(
    [...tableSection(adrMarkdown).matchAll(BACKTICKED)].map((match) => match[1]),
  )
  const inList = new Set((inputs ?? []).map(({ field }) => field))
  return {
    onlyInTable: [...inTable].filter((field) => !inList.has(field)).sort(),
    onlyInList: [...inList].filter((field) => !inTable.has(field)).sort(),
  }
}

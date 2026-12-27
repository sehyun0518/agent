// 증거 레코드 하나를 모양을 확인한 뒤 파일 끝에 덧붙인다. 판정하지 않는다 (ADR-0052).

import { lintEvidenceRecords, normalizeArtifacts } from './evidence.mjs'
import { refusalLine } from './exemption.mjs'

/** 따옴표 없이 적어도 YAML이 문자열로 읽는 값. 콜론으로 끝나면 키로 읽힌다. */
const PLAIN = /^\.{0,2}\/?[A-Za-z][A-Za-z0-9_.:#/-]*(?<!:)$/
const RESERVED = new Set(['true', 'false', 'null', 'yes', 'no', 'on', 'off', 'y', 'n'])
// JSON 문자열은 YAML 큰따옴표 문자열이다. 줄바꿈 · 따옴표 · 콜론이 든 요약도 한 줄로 남는다.
const scalar = (value) =>
  PLAIN.test(value) && !RESERVED.has(value.toLowerCase()) ? value : JSON.stringify(value)

// `tree`는 트리를 적어야 하는 증거에만 붙는다 (ADR-0064). `workflow`는 어느 흐름의 레코드인지 가린다 (ADR-0071).
const FIELDS = ['kind', 'status', 'step', 'workflow', 'summary', 'tree', 'artifact', 'artifacts', 'failures', 'counts', 'producedBy']

/**
 * 빈 값은 필드를 두지 않는다 — `summary: ""`는 적은 것처럼 보인다. `counts`의 빈 항목은 남긴다 — 모양 검사가 거절한다.
 * @param {{kind?: string, status?: string, step?: string, workflow?: string, summary?: string, tree?: string, artifact?: string|string[], failures?: string[], counts?: string[], producedBy?: string}} input
 * @returns {Record<string, string|string[]>} 원본이 둘 이상이면 `artifacts`가 더해진다. 실패 항목이 있으면 `failures`가, 돈 테스트 수가 있으면 `counts`가 더해진다
 */
export function buildRecord(input) {
  const record = {}
  for (const field of FIELDS) {
    if (field === 'artifacts') continue
    const value = input?.[field]
    if (field === 'failures' || field === 'counts') {
      const list = Array.isArray(value)
        ? [...new Set(value.filter((v) => typeof v === 'string').map((v) => v.trim()).filter((v) => v !== '' || field === 'counts'))]
        : []
      if (list.length > 0) record[field] = list
    } else if (field === 'artifact' && Array.isArray(value)) {
      const list = normalizeArtifacts(value)
      if (list.length > 0) record.artifact = list[0]
      if (list.length > 1) record.artifacts = list
    } else if (typeof value === 'string' && value.trim() !== '') record[field] = value.trim()
  }
  return record
}

/** 레코드 한 건의 YAML. 블록 모양으로 적는다. */
export function renderRecord(record, indent = '') {
  const lines = []
  for (const field of FIELDS.filter((f) => record?.[f] !== undefined)) {
    const lead = `${indent}${lines.length === 0 ? '- ' : '  '}`
    if (Array.isArray(record[field])) {
      lines.push(`${lead}${field}:`, ...record[field].map((item) => `${indent}    - ${scalar(String(item))}`))
    } else lines.push(`${lead}${field}: ${scalar(String(record[field]))}`)
  }
  return `${lines.join('\n')}\n`
}

/**
 * 이 레코드를 적어도 되는가. 빈 배열이면 된다. 모양은 `lintEvidenceRecords`와 같은 함수로 본다.
 * @param {{evidenceVocabulary?: object, stepIds?: string[], declared?: Array<{kind?: string, artifactRequired?: boolean}>}} known
 *   `declared`는 이 단계가 남긴다고 선언한 증거
 * @returns {Array<{problem: string, detail?: string}>}
 */
export function checkRecord(record, { evidenceVocabulary, stepIds, declared } = {}) {
  const problems = lintEvidenceRecords([record], { evidenceVocabulary, stepIds }).map(
    ({ problem, detail }) => ({ problem, detail }),
  )
  const entry = (declared ?? []).find((e) => e?.kind && e.kind === record?.kind)
  if (entry?.artifactRequired && !record?.artifact) {
    problems.push({ problem: 'artifact-required', detail: String(record.kind) })
  }
  return problems
}

/** `--artifact`를 여럿 주면서 빈 값을 섞었는가. 빈 배열이면 된다. @returns {Array<{problem: 'artifact-empty'}>} */
export function checkArtifactValues(values) {
  if (!Array.isArray(values) || values.length < 2) return []
  return values.some((v) => typeof v !== 'string' || v.trim() === '') ? [{ problem: 'artifact-empty' }] : []
}

/** 이 단계가 남긴다고 선언하지 않은 kind인가. 거절하지 않고 알리기만 한다. */
export function undeclaredKind(record, declared) {
  const kinds = (declared ?? []).map((e) => e?.kind).filter(Boolean)
  if (kinds.length === 0 || !record?.kind || kinds.includes(record.kind)) return null
  return { kind: record.kind, declared: kinds }
}

/** 팩이 끼운 단계에 적었을 때의 알림 한 줄. 끼운 단계가 아니면 null. */
export function insertedStepNotice(stepId, inserted) {
  if (inserted === null || inserted === undefined) return null
  const id = inserted.profile
  const by = typeof id === 'string' && id !== '' ? ` (${id})` : ''
  return `${stepId} 는 팩이 끼운 단계다${by}.`
}

const recordsOf = (doc) => (Array.isArray(doc) ? doc : Array.isArray(doc?.evidence) ? doc.evidence : null)

/**
 * 파일 본문 끝에 레코드를 덧붙인 새 본문. 다시 읽어 방금 것 한 건이 늘었는지 확인한 뒤에만 돌려준다.
 * @param {string|null} text 지금 본문. 파일이 없으면 null
 * @param {(text: string) => unknown} parse YAML 파서
 * @returns {{text: string, count: number} | {error: string, detail?: string}}
 */
export function appendRecord(text, record, parse) {
  const current = text ?? ''
  let doc
  try {
    doc = current.trim() === '' ? null : parse(current)
  } catch (error) {
    return { error: 'unreadable', detail: String(error?.message ?? error).split('\n')[0] }
  }
  // 주석만 있는 파일은 빈 파일로 읽힌다.
  const before = doc == null ? [] : recordsOf(doc)
  if (!before) return { error: 'not-a-record-list' }

  // `evidence:` 아래에 적힌 파일이면 그 들여쓰기를 따른다.
  let indent = ''
  if (doc != null && !Array.isArray(doc)) {
    const lines = current.split('\n')
    const at = lines.findIndex((line) => /^evidence:\s*(#.*)?$/.test(line))
    const item = at === -1 ? null : lines.slice(at + 1).find((line) => /^\s*- /.test(line))
    if (!item) return { error: 'cannot-append' }
    indent = item.match(/^\s*/)[0]
  }

  const next = `${current}${current === '' || current.endsWith('\n') ? '' : '\n'}${renderRecord(record, indent)}`
  let after
  try {
    after = recordsOf(parse(next))
  } catch {
    return { error: 'cannot-append' }
  }
  const last = after?.[after.length - 1]
  const same =
    after?.length === before.length + 1 &&
    last &&
    typeof last === 'object' &&
    Object.keys(last).length === Object.keys(record).length &&
    Object.keys(record).every((key) =>
      Array.isArray(record[key])
        ? Array.isArray(last[key]) && last[key].length === record[key].length && record[key].every((v, i) => last[key][i] === v)
        : last[key] === record[key],
    )
  return same ? { text: next, count: after.length } : { error: 'cannot-append' }
}

const REFUSAL = {
  'missing-kind': () => 'kind가 없다',
  'missing-status': () => 'status가 없다',
  'missing-step': () => 'step이 없다',
  'unknown-step': (d) => `step: ${d} 는 이 흐름에 없는 단계다`,
  'unknown-kind': (d) => `kind: ${d} 는 어휘에 없다`,
  'status-not-allowed': (d) => `허용되지 않는 status — ${d}`,
  'artifact-required': (d) => `${d} 는 원본 경로가 필수다 — --artifact <경로>`,
  'artifact-empty': () => '--artifact 값이 비어 있다 — 여럿을 줄 때 빈 값을 섞지 않는다',
  unreadable: (d) => `증거 파일을 읽지 못했다${d ? ` — ${d}` : ''}. 고친 뒤에 다시 적는다`,
  'not-a-record-list': () => '증거 파일이 레코드 목록이 아니다',
  'cannot-append':
    () => '이 파일 끝에는 덧붙일 수 없다 — 목록이 한 줄 모양이거나 evidence: 뒤에 다른 키가 있다',
  'failure-malformed': (d) => `--failure 값의 모양이 틀렸다 — "<명령 키>[#<대상>] <실패 종류> <테스트 이름>" (${d})`,
  'failures-not-allowed': (d) =>
    `--failure는 ${d} 에 붙일 수 없다 — test.baseline.result · test.<layer>.result · test.final.result의 failed · baseline-only에만 붙인다`,
  'baseline-only-without-failures': () => 'baseline-only는 실패 목록이 있어야 한다 — 실패마다 --failure를 붙인다',
  'baseline-unusable': (d) => `기준선과 견줄 수 없다 — ${d}. 실패를 failed로 적는다`,
  'not-in-baseline': (d) => `기준선에 없는 실패가 있다 — ${d}. failed로 적는다`,
  'baseline-late': (d) => `기준선은 다음 단계의 기록보다 먼저 있어야 한다 — 이미 ${d} 단계의 기록이 있다`,
  'count-malformed': (d) => `--count 값의 모양이 틀렸다 — "<명령 키>[#<대상>] <수>", 수를 모르면 unknown (${d})`,
  'counts-not-allowed': (d) => `--count는 ${d} 에 붙일 수 없다 — test.baseline.result · test.final.result에만 붙인다`,
  'count-repeated': (d) => `${d} 의 --count가 둘 이상이다 — 명령(대상)마다 하나만 준다`,
  'unit-skip': (d) => `unit 계층을 넘어간 변경의 판정을 passed로 적을 수 없다 — ${d} (ADR-0087)`,
}

/**
 * 기록 명령의 인자를 건으로 나눈다. `used`의 자리(프로파일 인자)는 건너뛴다.
 * @param {string[]} args process.argv.slice(2)
 * @param {Set<number>} [used]
 * @returns {{workflowId: string, stepId: string, entries: Array<{kind: string, status: string, summary?: string, artifacts: string[], failures?: string[], counts?: string[], producedBy?: string}>, run?: string, dryRun: boolean, next?: true}
 *   | {error: 'missing-value', flag: string} | {error: 'unknown-flag', flag: string} | {error: 'usage'}}
 */
export function parseRecordArgs(args, used) {
  const list = Array.isArray(args) ? args : []
  const skipped = used instanceof Set ? used : new Set()
  const VALUE_FLAGS = ['--summary', '--artifact', '--failure', '--count', '--produced-by', '--run']

  for (let i = 0; i < list.length; i += 1) {
    if (skipped.has(i) || !VALUE_FLAGS.includes(list[i])) continue
    const value = list[i + 1]
    if (value === undefined || value.startsWith('--')) return { error: 'missing-value', flag: list[i] }
    i += 1
  }

  const segments = [{ places: [], artifacts: [], failures: [], counts: [] }]
  let run
  let dryRun = false
  let next = false
  for (let i = 0; i < list.length; i += 1) {
    if (skipped.has(i)) continue
    const arg = list[i]
    const segment = segments[segments.length - 1]
    if (VALUE_FLAGS.includes(arg)) {
      const value = list[i + 1]
      i += 1
      if (arg === '--artifact') segment.artifacts.push(value)
      else if (arg === '--failure') segment.failures.push(value)
      else if (arg === '--count') segment.counts.push(value)
      else if (arg === '--run') run = value
      else if (arg === '--summary') segment.summary = value
      else segment.producedBy = value
    } else if (arg === '--and') segments.push({ places: [], artifacts: [], failures: [], counts: [] })
    else if (arg === '--dry-run') dryRun = true
    else if (arg === '--next') next = true
    else if (arg.startsWith('--')) return { error: 'unknown-flag', flag: arg }
    else segment.places.push(arg)
  }

  const [first, ...later] = segments
  const shaped = first.places.length === 4 && later.every((s) => s.places.length === 2)
  if (!shaped || segments.some((s) => s.places.includes(''))) return { error: 'usage' }

  const [workflowId, stepId, ...firstPair] = first.places
  const entries = [[firstPair, first], ...later.map((s) => [s.places, s])].map(([[kind, status], s]) => ({
    kind,
    status,
    ...(s.summary !== undefined && { summary: s.summary }),
    artifacts: s.artifacts,
    ...(s.failures.length > 0 && { failures: s.failures }),
    ...(s.counts.length > 0 && { counts: s.counts }),
    ...(s.producedBy !== undefined && { producedBy: s.producedBy }),
  }))
  return { workflowId, stepId, entries, ...(run !== undefined && { run }), dryRun, ...(next && { next: true }) }
}

/**
 * 레코드 여럿을 차례로 덧붙인 본문. 한 건마다 appendRecord와 같은 확인을 거친다.
 * @param {string|null} text
 * @param {object[]} records
 * @param {(text: string) => unknown} parse
 * @returns {{text: string, count: number} | {error: string, detail?: string, index?: number}}
 */
export function appendRecords(text, records, parse) {
  if (!Array.isArray(records) || records.length === 0) return { error: 'no-records' }
  let current = text
  let count = 0
  for (const [i, record] of records.entries()) {
    const result = appendRecord(current, record, parse)
    if (result.error) return { ...result, index: i + 1 }
    current = result.text
    count = result.count
  }
  return { text: current, count }
}

/** @param {{shown: string, records: object[], count: number}} input @returns {string[]} */
export function batchWrittenLines({ shown, records, count }) {
  const total = records.length
  return [
    `적었다 — ${shown}  ${total}건 (${count - total + 1} – ${count}번째)`,
    ...records.map((r) => `  ${r.kind} ${r.status}`),
  ]
}

/** @param {{shown: string, records: object[]}} input @returns {string[]} */
export function batchDryRunLines({ shown, records }) {
  return [
    `적지 않았다 (--dry-run). ${shown}에 ${records.length}건이 이렇게 덧붙는다:`,
    '',
    ...records.flatMap((r) => renderRecord(r).trimEnd().split('\n')),
  ]
}

/** @param {{total: number, refused: Array<{index: number, kind: string, status: string, problems: Array<{problem: string, detail?: string}>}>}} input @returns {string[]} */
export function batchRefusalLines({ total, refused }) {
  return [
    `적지 않았다 — ${total}건 가운데 ${refused.length}건이 맞지 않아 아무것도 적지 않았다.`,
    ...refused.flatMap((r) => [
      `  ${r.index}번째  ${r.kind} ${r.status}`,
      ...r.problems.map((p) => `    ${describeRefusal(p)}`),
    ]),
  ]
}

export function describeRefusal({ problem, error, detail }) {
  const key = problem ?? error
  return (REFUSAL[key] ?? (() => key))(detail)
}

/**
 * kind · status 때문에 거절할 때 그 단계가 남기는 증거를 보이는 줄.
 * @param {{problems?: Array<{problem?: string}>|null, stepId?: string, declared?: Array<{kind?: string}>|null, evidenceVocabulary?: Record<string, {statuses?: string[]}>|null}} input
 * @returns {string[]}
 */
export function declaredOnRefusal(input) {
  const { problems, stepId, declared, evidenceVocabulary } = input ?? {}
  const refused = (Array.isArray(problems) ? problems : []).some(
    (p) => p?.problem === 'unknown-kind' || p?.problem === 'status-not-allowed',
  )
  if (!refused) return []
  const kinds = [
    ...new Set((Array.isArray(declared) ? declared : []).map((d) => d?.kind).filter((k) => typeof k === 'string' && k !== '')),
  ]
  if (kinds.length === 0) return []
  const lines = kinds.map((kind) => {
    const statuses = evidenceVocabulary?.[kind]?.statuses
    const shown = Array.isArray(statuses) && statuses.length > 0 ? statuses.join(' · ') : '(어휘가 status를 정하지 않는다)'
    return `  ${kind} = ${shown}${kind === 'approval-record' ? '  (사람이 준다 — 역할이 만들지 않는다)' : ''}`
  })
  return ['', `${stepId} 단계가 남기는 증거  (kind = status 후보)`, ...lines]
}

/**
 * 네 계층이 모두 해당 없음으로 판정됐을 때의 알림.
 * @returns {string[]}
 */
export function allSkippedRecordNotice() {
  return [
    '',
    '알림: 네 계층이 모두 해당 없음으로 판정됐다 — 승인이 있어도 판정으로 갈 수 없다 (ADR-0087).',
    '  바뀐 것을 확인할 계층을 다시 판정하거나, 멈추고 사람에게 알린다',
  ]
}

const NOTICE_LAYERS = {
  'test.unit.applicability': 'unit',
  'test.integration.applicability': 'integration',
  'test.e2e.applicability': 'e2e',
}

/**
 * unit · 통합 · E2E의 해당 없음을 적었을 때 승인이 필요한지 · 있는지 · 면제인지를 알린다.
 * @param {{kind?: string, status?: string, approval?: 'granted'|'missing', howTo?: string, finding?: object|null}} input
 * @returns {string[]}
 */
export function applicabilityRecordNotice(input) {
  const layer = Object.hasOwn(NOTICE_LAYERS, input?.kind ?? '') ? NOTICE_LAYERS[input.kind] : null
  if (!layer || input.status !== 'not-applicable') return []
  const finding = layer === 'e2e' ? input.finding : null
  if (finding?.exempt === true) {
    return [
      '',
      `알림: e2e 계층의 해당 없음에 사람의 승인을 요구하지 않는다 — 바뀐 파일 ${finding.count}개가 전부 프로파일이 선언한 경로 안이다 (ADR-0081).`,
      '  작업 트리와 HEAD를 견준 것이다 — 선언 밖의 파일이나 프로파일을 고치면 승인이 필요해진다. 판정 단계의 안내가 다시 대조한다',
    ]
  }
  const howTo = typeof input.howTo === 'string' && input.howTo !== '' ? input.howTo : null
  const approvalLines =
    input.approval === 'granted'
      ? ['  ✓ 승인 기록이 있다 (approval-record = granted) — 이 판정에 대한 승인인지는 그 원본 파일로 확인한다']
      : ['  ⚠ 승인 기록이 아직 없다 — 사람에게 받아 적는다. 역할이 만들지 않는다', ...(howTo ? [`  적는 법  ${howTo}`] : [])]
  const refusal = finding?.exempt === false ? refusalLine(finding) : ''
  return [
    '',
    `알림: ${layer} 계층의 해당 없음은 사람의 승인 기록(approval-record = granted)이 있어야 판정을 통과한다 (ADR-0066).`,
    ...approvalLines,
    ...(refusal ? [`  ${refusal}`] : []),
  ]
}

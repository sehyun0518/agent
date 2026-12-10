// 증거 레코드 하나를 모양을 확인한 뒤 파일 끝에 덧붙인다. 판정하지 않는다 (ADR-0052).

import { lintEvidenceRecords } from './evidence.mjs'

/** 따옴표 없이 적어도 YAML이 문자열로 읽는 값. 콜론으로 끝나면 키로 읽힌다. */
const PLAIN = /^\.{0,2}\/?[A-Za-z][A-Za-z0-9_.:#/-]*(?<!:)$/
const RESERVED = new Set(['true', 'false', 'null', 'yes', 'no', 'on', 'off', 'y', 'n'])
// JSON 문자열은 YAML 큰따옴표 문자열이다. 줄바꿈 · 따옴표 · 콜론이 든 요약도 한 줄로 남는다.
const scalar = (value) =>
  PLAIN.test(value) && !RESERVED.has(value.toLowerCase()) ? value : JSON.stringify(value)

// `tree`는 트리를 적어야 하는 증거에만 붙는다 (ADR-0064). `workflow`는 어느 흐름의 레코드인지 가린다 (ADR-0071).
const FIELDS = ['kind', 'status', 'step', 'workflow', 'summary', 'tree', 'artifact', 'producedBy']

/**
 * 빈 값은 필드를 두지 않는다 — `summary: ""`는 적은 것처럼 보인다.
 * @param {{kind?: string, status?: string, step?: string, workflow?: string, summary?: string, tree?: string, artifact?: string, producedBy?: string}} input
 */
export function buildRecord(input) {
  const record = {}
  for (const field of FIELDS) {
    const value = input?.[field]
    if (typeof value === 'string' && value.trim() !== '') record[field] = value.trim()
  }
  return record
}

/** 레코드 한 건의 YAML. 블록 모양으로 적는다. */
export function renderRecord(record, indent = '') {
  const lines = FIELDS.filter((field) => record?.[field] !== undefined).map(
    (field, i) => `${indent}${i === 0 ? '- ' : '  '}${field}: ${scalar(String(record[field]))}`,
  )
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
    Object.keys(record).every((key) => last[key] === record[key])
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
  unreadable: (d) => `증거 파일을 읽지 못했다${d ? ` — ${d}` : ''}. 고친 뒤에 다시 적는다`,
  'not-a-record-list': () => '증거 파일이 레코드 목록이 아니다',
  'cannot-append':
    () => '이 파일 끝에는 덧붙일 수 없다 — 목록이 한 줄 모양이거나 evidence: 뒤에 다른 키가 있다',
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

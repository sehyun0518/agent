// 통합 · unit 계층 해당 없음 판정과 작업 트리 변경의 대조. 순수 함수만 둔다.

const APPLICABILITY_KIND = 'test.integration.applicability'

const isText = (value) => typeof value === 'string' && value !== ''

/** 조각 하나를 맞춘다. `*`와 `?`만 뜻이 있고 나머지는 글자 그대로다. */
function matchesSegment(segment, pattern) {
  const source = [...pattern.replace(/\*+/g, '*')]
    .map((ch) => (ch === '*' ? '[^/]*' : ch === '?' ? '[^/]' : ch.replace(/[\\^$.*+?()[\]{}|/]/g, '\\$&')))
    .join('')
  return new RegExp(`^${source}$`, 's').test(segment)
}

function matchesSegments(path, at, pattern, from, seen = new Map()) {
  if (from === pattern.length) return at === path.length
  const key = at * (pattern.length + 1) + from
  if (seen.has(key)) return seen.get(key)
  let matched = false
  if (pattern[from] === '**') {
    // 끝의 `**`는 아래 전부이므로 조각이 하나 이상 남아 있어야 한다.
    if (from === pattern.length - 1) matched = at < path.length
    else {
      for (let skip = at; skip <= path.length && !matched; skip++) {
        matched = matchesSegments(path, skip, pattern, from + 1, seen)
      }
    }
  } else {
    matched = at < path.length && matchesSegment(path[at], pattern[from]) && matchesSegments(path, at + 1, pattern, from + 1, seen)
  }
  seen.set(key, matched)
  return matched
}

/** @returns {boolean} */
export function matchesFilePattern(path, pattern) {
  if (!isText(path) || !isText(pattern)) return false
  return matchesSegments(path.split('/'), 0, pattern.split('/'), 0)
}

/**
 * @param {{capability?: string|null, evidence?: object[]|null, filePatterns?: string[]|null}} input
 * @returns {{patterns: string[]} | null}
 */
export function crossCheckTarget({ capability, evidence, filePatterns } = {}) {
  if (capability !== 'review' || !Array.isArray(evidence)) return null
  const last = evidence.findLast((record) => record?.kind === APPLICABILITY_KIND)
  if (last?.status !== 'not-applicable') return null
  const patterns = [...new Set((Array.isArray(filePatterns) ? filePatterns : []).filter(isText))]
  return patterns.length > 0 ? { patterns } : null
}

/**
 * @param {{capability?: string|null, evidence?: object[]|null, filePatterns?: string[]|null, otherPatterns?: string[]|null}} input
 * @returns {{patterns: string[], except: string[]} | null}
 */
export function unitCrossCheckTarget(input) {
  const { capability, evidence, filePatterns, otherPatterns } = input ?? {}
  if (capability !== 'review' || !Array.isArray(evidence)) return null
  const last = evidence.findLast((record) => record?.kind === 'test.unit.applicability')
  if (last?.status !== 'not-applicable') return null
  const unique = (list) => [...new Set((Array.isArray(list) ? list : []).filter(isText))]
  const patterns = unique(filePatterns)
  return patterns.length > 0 ? { patterns, except: unique(otherPatterns) } : null
}

/**
 * @param {{patterns: string[], except: string[], changes?: {files: string[]} | {error: string}} | null | undefined} check
 * @returns {null | {files: string[]} | {error: string}}
 */
export function findUnitCrossCheck(check) {
  const changes = check?.changes
  if (!changes) return null
  if (isText(changes.error)) return { error: changes.error }
  const hits = (file, patterns) =>
    (Array.isArray(patterns) ? patterns : []).some((pattern) => matchesFilePattern(file, pattern))
  const files = (Array.isArray(changes.files) ? changes.files : []).filter(
    (file) => hits(file, check.patterns) && !hits(file, check.except),
  )
  return files.length > 0 ? { files: [...new Set(files)].sort() } : null
}

/** @returns {string[]} */
export function renderUnitCrossCheck(finding) {
  if (!finding) return []
  if (isText(finding.error)) {
    const why = finding.error.split('\n')[0]
    return ['', `⚠ unit 계층 판정과 변경을 대조하지 못했다 — 작업 트리의 변경을 구하지 못했다: ${why}`]
  }
  if (!Array.isArray(finding.files)) return []
  return [
    '',
    '⚠ unit 계층을 해당 없음으로 판정했는데 unit 계층 파일이 바뀌었다',
    ...finding.files.map((file) => `    ${file}`),
    '  계약 고정 단계의 판정을 다시 본다 — unit 계층의 둘째 질문 (ADR-0073 · ADR-0087)',
  ]
}

/**
 * @param {{patterns: string[], changes?: {files: string[]} | {error: string}} | null | undefined} crossCheck
 * @returns {null | {files: string[]} | {error: string}}
 */
export function findCrossCheck(crossCheck) {
  const changes = crossCheck?.changes
  if (!changes) return null
  if (isText(changes.error)) return { error: changes.error }
  const patterns = Array.isArray(crossCheck.patterns) ? crossCheck.patterns : []
  const files = (Array.isArray(changes.files) ? changes.files : []).filter((file) =>
    patterns.some((pattern) => matchesFilePattern(file, pattern)),
  )
  return files.length > 0 ? { files: [...new Set(files)].sort() } : null
}

/** @returns {string[]} */
export function renderCrossCheck(finding) {
  if (!finding) return []
  if (isText(finding.error)) {
    const why = finding.error.split('\n')[0]
    return ['', `⚠ 통합 계층 판정과 변경을 대조하지 못했다 — 작업 트리의 변경을 구하지 못했다: ${why}`]
  }
  if (!Array.isArray(finding.files)) return []
  return [
    '',
    '⚠ 통합 계층을 해당 없음으로 판정했는데 통합 계층 파일이 바뀌었다',
    ...finding.files.map((file) => `    ${file}`),
    '  계약 고정 단계의 판정을 다시 본다 — 통합 계층의 둘째 질문 (ADR-0072 · ADR-0073)',
  ]
}

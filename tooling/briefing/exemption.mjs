// E2E 해당 없음 판정의 승인 면제. 순수 함수만 둔다.

import { matchesFilePattern } from './cross-check.mjs'
import { MEMORY_PATHS } from './tree.mjs'

const APPLICABILITY_KIND = 'test.e2e.applicability'

const isText = (value) => typeof value === 'string' && value !== ''
const texts = (value) => (Array.isArray(value) ? value.filter(isText) : [])
const firstLine = (value) => String(value).split('\n')[0]
const isUnwatched = (path) => MEMORY_PATHS.some((dir) => `/${path}`.includes(`/${dir}/`))
const isOutside = (path) => path === '..' || path.startsWith('../') || path.startsWith('/') || /^[A-Za-z]:/.test(path)

/** @returns {string[]} */
export function exemptPathsOf(profiles) {
  if (!Array.isArray(profiles)) return []
  const paths = profiles.flatMap((profile) =>
    profile && typeof profile === 'object' && profile.kind === 'repository' ? texts(profile.e2eExemptPaths) : [],
  )
  return [...new Set(paths)]
}

/**
 * @param {{profiles?: object[]|null, evidence?: object[]|null}} input
 * @returns {{patterns: string[]} | null}
 */
export function exemptionTarget(input) {
  const evidence = input?.evidence
  if (!Array.isArray(evidence)) return null
  const last = evidence.findLast((record) => record?.kind === APPLICABILITY_KIND)
  if (last?.status !== 'not-applicable') return null
  const patterns = exemptPathsOf(input.profiles)
  return patterns.length > 0 ? { patterns } : null
}

/**
 * @param {{patterns: string[], profileFiles?: string[], changes?: {files: string[]}|{error: string}, head?: {topLevel: boolean, committed: string[]}|{error: string}} | null | undefined} exemption
 * @returns {null | {exempt: true, count: number, patterns: string[], profileFiles: string[]} | {exempt: false, reason: string, detail?: string, files?: string[]}}
 */
export function findExemption(exemption) {
  if (!exemption || typeof exemption !== 'object') return null
  const { changes, head } = exemption
  if (!changes) return null
  const refuse = (reason, extra = {}) => ({ exempt: false, reason, ...extra })
  if (isText(changes.error)) return refuse('changes-error', { detail: firstLine(changes.error) })
  if (!head || typeof head !== 'object') return refuse('head-error', { detail: '확인하지 않았다' })
  if (isText(head.error)) return refuse('head-error', { detail: firstLine(head.error) })
  if (head.topLevel !== true) return refuse('not-top-level')

  const profileFiles = texts(exemption.profileFiles)
  if (profileFiles.length === 0) return refuse('no-profile-file')
  const outside = profileFiles.find(isOutside)
  if (outside !== undefined) return refuse('profile-outside', { detail: outside })
  const unwatched = profileFiles.find(isUnwatched)
  if (unwatched !== undefined) return refuse('profile-unwatched', { detail: unwatched })
  const committed = texts(head.committed)
  const uncommitted = profileFiles.find((file) => !committed.includes(file))
  if (uncommitted !== undefined) return refuse('profile-uncommitted', { detail: uncommitted })

  const files = [...new Set(texts(changes.files))]
  const changed = profileFiles.find((file) => files.includes(file))
  if (changed !== undefined) return refuse('profile-changed', { detail: changed })
  if (files.length === 0) return refuse('no-changes')

  const patterns = texts(exemption.patterns)
  const unmatched = files.filter((file) => !patterns.some((pattern) => matchesFilePattern(file, pattern)))
  if (unmatched.length > 0) return refuse('outside-files', { files: unmatched.sort() })
  return { exempt: true, count: files.length, patterns, profileFiles }
}

/** @returns {string} */
export function exemptLine(finding) {
  if (finding?.exempt !== true) return ''
  return `✓ 사람의 승인을 요구하지 않는다 — 바뀐 파일 ${finding.count}개가 전부 프로파일이 선언한 경로 안이다 (ADR-0081)`
}

function outsideFiles(files) {
  const list = texts(files)
  const shown = list.slice(0, 3).join(' · ')
  return list.length > 3 ? `${shown} 외 ${list.length - 3}개` : shown
}

const REASONS = {
  'changes-error': (f) => `작업 트리의 변경을 구하지 못했다: ${f.detail}`,
  'head-error': (f) => `HEAD를 확인하지 못했다: ${f.detail}`,
  'not-top-level': () => '증거를 찾는 폴더가 저장소 최상위가 아니다 — 폴더 밖의 변경을 보지 못한다',
  'no-profile-file': () => '선언을 담은 프로파일의 경로를 알 수 없다',
  'profile-outside': (f) => `프로파일이 증거를 찾는 저장소 밖에 있다: ${f.detail}`,
  'profile-unwatched': (f) => `프로파일이 변경을 대조하지 않는 자리에 있다: ${f.detail}`,
  'profile-uncommitted': (f) => `프로파일이 HEAD에 없다: ${f.detail}`,
  'profile-changed': (f) => `프로파일이 바뀌었다: ${f.detail}`,
  'no-changes': () => '바뀐 파일이 없다 — 이미 커밋된 변경은 대조하지 못한다',
  'outside-files': (f) => `선언 밖의 파일이 바뀌었다: ${outsideFiles(f.files)}`,
}

/** @returns {string} */
export function refusalLine(finding) {
  if (finding?.exempt !== false || !Object.hasOwn(REASONS, finding.reason)) return ''
  return `e2e 계층의 승인을 면제하지 않았다 — ${REASONS[finding.reason](finding)} (ADR-0081)`
}

/** @returns {string[]} */
export function renderExemptionNotice(finding, judge) {
  if (finding?.exempt !== true) return []
  return [
    '',
    '해당 없음 승인 면제  (e2e 계층)',
    `  ${exemptLine(finding)}`,
    `  선언  e2eExemptPaths: ${texts(finding.patterns).join(' · ')}   ←  ${texts(finding.profileFiles).join(' · ')}`,
    '  작업 트리와 HEAD를 견준 것이다 — 선언 밖의 파일이나 프로파일을 고치면 승인이 필요해지고, 이미 커밋된 변경은 보지 못한다',
    ...(judge ? ['  판정 단계다 — 이 묶음을 판정 역할에게 그대로 넘긴다'] : []),
  ]
}

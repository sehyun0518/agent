// 계약과 테스트 계획을 두는 곳이 커밋되는 자리인지 본다 (ADR-0046).

/** 기본값. 프로파일이 정하지 않으면 여기다. */
export const DEFAULT_SPECIFICATION_DIRECTORY = 'docs/specs'

// `.harness/`는 실행 산출물(ADR-0033), `.agent-harness/`는 하네스 설치 자리(ADR-0035)다.
const UNTRACKED_ROOTS = ['.harness', '.agent-harness', '.git']

/**
 * @param {unknown} directory profile.specification.directory
 * @returns {null | 'absolute' | 'escapes-repository' | 'untracked-root'}
 */
export function findSpecificationDirectoryProblem(directory) {
  if (typeof directory !== 'string' || directory.length === 0) return null
  const normalized = directory.replaceAll('\\', '/')
  if (normalized.startsWith('/') || /^[A-Za-z]:\//.test(normalized) || normalized.startsWith('~')) return 'absolute'
  const segments = normalized.split('/').filter((s) => s && s !== '.')
  if (segments.includes('..')) return 'escapes-repository'
  // 어느 깊이든 본다. 모노레포에서는 하네스가 `apps/web/.agent-harness/`처럼 안쪽에 놓인다.
  if (segments.some((s) => UNTRACKED_ROOTS.includes(s))) return 'untracked-root'
  return null
}

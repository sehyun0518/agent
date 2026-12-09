// 계약과 테스트 계획을 두는 곳이 커밋되는 자리인지 본다 (ADR-0046).
//
// 계약은 정본이고 증거는 실행 산출물이다. 수명이 다르다. 그런데 둘을 같은 폴더에 쓰기
// 시작하면 — 편한 자리가 실행 기록 폴더였다 — 정본이 커밋되지 않는 자리에 쌓인다.
// 소비 저장소 하나에서 계약 123개가 그렇게 한 기기에만 있었다.
//
// 저장소가 그 경로를 실제로 추적하는지는 여기서 모른다. 검증기는 선언을 보고 git을
// 부르지 않는다. 볼 수 있는 것은 **하네스가 커밋하지 않는다고 정한 자리**를 가리키는지다.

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

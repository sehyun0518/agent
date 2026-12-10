// 네트워크 범위 선언이 실제로 범위인지 본다.
// 빈 목록은 "아직 안 정했다"이지 "아무 데도 못 나간다"가 아니다.

// 코어 기준은 capability들의 합집합이다.

/** 프로파일이 코어 범위를 넓힌 호스트. 코어 목록이 비어 있으면 넓힘을 판정하지 않는다. */
export function findWidenedHosts(coreAllowlist, profileAllowlist) {
  const core = coreAllowlist ?? []
  if (core.length === 0) return []
  const allowed = new Set(core)
  return (profileAllowlist ?? []).filter((host) => !allowed.has(host)).sort()
}

/** 소비 저장소(`kind: repository`)가 채워야 하는데 비어 있는 곳. 하네스 자신의 저장소에서는 돌지 않는다 (ADR-0001 D9). */
export function findUnfilledAllowlist(permissions, kind) {
  if (kind !== 'repository') return false
  return permissions?.network === 'allowlist' && (permissions.networkAllowlist ?? []).length === 0
}

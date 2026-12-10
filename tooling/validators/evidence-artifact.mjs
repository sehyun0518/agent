// 코어 증거는 원본 경로 없이 남길 수 없다.
// 프로파일 네임스페이스 증거(`frontend:` 등)는 대상이 아니다.

// 전제: 스키마를 통과한 문서만 들어온다.

/** 코어 증거인데 artifactRequired가 켜져 있지 않은 선언. 없으면 빈 배열. */
export function findEvidenceWithoutArtifact(scopes) {
  const violations = []
  for (const { label, evidence } of scopes ?? []) {
    for (const item of evidence ?? []) {
      if (item.kind.includes(':')) continue
      if (item.artifactRequired === true) continue
      violations.push({ scope: label, kind: item.kind })
    }
  }
  return violations
}

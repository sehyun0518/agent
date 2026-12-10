// completion.requiresEvidence의 대안 묶음을 다룬다.

/** 문자열과 배열이 섞인 목록을 대안 묶음의 목록으로 고른다. */
export function normalizeRequiredEvidence(requiresEvidence) {
  return (requiresEvidence ?? []).map((entry) => (Array.isArray(entry) ? entry : [entry]))
}

/** 묶음 안에 evidence로 선언되지 않은 kind. */
export function findUndeclaredCompletionEvidence(groups, declaredEvidence) {
  const undeclared = []
  for (const group of groups ?? []) {
    for (const kind of group) {
      if (!declaredEvidence.has(kind)) undeclared.push({ kind })
    }
  }
  return undeclared
}

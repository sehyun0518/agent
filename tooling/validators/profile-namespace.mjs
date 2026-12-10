// 프로파일이 자기 네임스페이스 밖의 토큰을 만들지 않는지 본다.
// 코어 토큰(접두사 없음)은 그대로 허용한다.

/**
 * 자기 것이 아닌 네임스페이스를 쓴 토큰.
 * @returns {Array<{token: string, namespace: string}>}
 */
export function findForeignNamespaceTokens(tokens, ownerNamespace) {
  const foreign = []
  for (const token of tokens ?? []) {
    const colon = (token ?? '').indexOf(':')
    if (colon === -1) continue
    const namespace = token.slice(0, colon)
    if (namespace !== ownerNamespace) foreign.push({ token, namespace })
  }
  return foreign
}

/** 삽입 단계가 선언한 토큰 전부. 계약 필드가 늘면 여기도 늘어야 한다. */
export function insertTokens(insert) {
  return [
    ...(insert?.produces ?? []),
    ...(insert?.evidence ?? []).map((item) => item.kind),
    ...(insert?.completion?.requiresEvidence ?? []),
    ...(insert?.skippable?.evidenceOnSkip ? [insert.skippable.evidenceOnSkip] : []),
  ].filter((token) => typeof token === 'string')
}

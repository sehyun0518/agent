// 게이트가 본다고 적은 증거가 어휘에 있는 증거인지 본다.
//
// 문서화 게이트가 `documentation.changeset`을 소비 증거로 적고 있었다. 그것은 산출물 토큰이고,
// 문서화 단계가 실제로 남기는 증거는 `changed-files`다. 역할마다 따로 돌린 완주에서 판정
// 역할이 게이트가 말한 이름의 레코드를 찾다가 없다고 보고했다.
//
// 게이트 문서는 사람이 읽는 글이지만 머리말의 「소비 증거」 줄은 단계 안내가 그대로 옮겨
// 보여 준다. 거기 적힌 이름은 `evidence.yaml`에서 찾을 수 있는 이름이어야 한다.

const LAYERS = ['unit', 'ui', 'integration', 'e2e']

/**
 * @param {Map<string, {consumes?: string[]}> | Iterable<[string, {consumes?: string[]}]>} gates 게이트 이름 → 머리말
 * @param {Record<string, unknown>} evidenceVocabulary
 * @returns {Array<{gate: string, name: string}>}
 */
export function findUnknownGateEvidence(gates, evidenceVocabulary) {
  const known = new Set(Object.keys(evidenceVocabulary ?? {}))
  const found = []
  for (const [gate, header] of gates ?? []) {
    for (const name of header?.consumes ?? []) {
      if (typeof name !== 'string') continue
      // `test.<layer>.red-proof`는 계층마다의 증거를 한 번에 적은 것이다.
      const names = name.includes('<layer>') ? LAYERS.map((layer) => name.replace('<layer>', layer)) : [name]
      if (!names.some((candidate) => known.has(candidate))) found.push({ gate, name })
    }
  }
  return found
}

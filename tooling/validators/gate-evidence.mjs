// 게이트가 본다고 적은 증거가 어휘에 있는 증거인지 본다.

const LAYERS = ['unit', 'ui', 'integration', 'e2e']

/**
 * @param {Map<string, {consumes?: string[]}> | Iterable<[string, {consumes?: string[]}]>} gates 게이트 이름 → 머리말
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

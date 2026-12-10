// 소비 저장소가 테스트 계층을 어떻게 쓰는지 안 적었을 때 팩 목록의 것을 알려준다. 막지 않는다.

/** 이 계층에 대해 프로파일이 선언한 것. 없으면 null. */
const layerOf = (profile, layer) => profile?.testing?.layers?.[layer] ?? null

/** `commands`에서 `test.<layer>` 키의 계층 이름만 뽑는다. */
export function testLayersInCommands(commands) {
  return Object.keys(commands ?? {})
    .map((key) => /^test\.([a-z][a-z0-9-]*)$/.exec(key)?.[1])
    .filter(Boolean)
}

/**
 * 명령은 선언했는데 계층 규약이 없는 자리와, 도메인이 제안하는 것.
 * @param {{id?: string, kind?: string, commands?: object, testing?: object}} consumer
 * @param {Array<{id?: string, kind?: string, testing?: object}>} profiles 도메인 후보
 * @returns {Array<{layer: string, suggestions: Array<{from: string, libraries?: string[], filePatterns?: string[]}>}>}
 */
export function findLayerAdvice(consumer, profiles) {
  if (consumer?.kind !== 'repository') return []

  const advice = []
  for (const layer of testLayersInCommands(consumer.commands)) {
    if (layerOf(consumer, layer)) continue

    const suggestions = []
    for (const profile of profiles ?? []) {
      // 자기 자신을 id로 거르지 않는다. 두 프로파일이 같은 id를 쓸 때 멀쩡한 도메인 제안이 사라진다.
      if (profile?.kind !== 'domain') continue
      const found = layerOf(profile, layer)
      if (!found || found.manual) continue
      const libraries = found.libraries ?? []
      const filePatterns = found.filePatterns ?? []
      // 둘 다 비면 보여줄 것이 없다.
      if (libraries.length === 0 && filePatterns.length === 0) continue
      suggestions.push({ from: profile.id, libraries, filePatterns })
    }
    advice.push({ layer, suggestions })
  }
  return advice
}

/** 사람이 읽을 한 줄들. */
export function renderLayerAdvice(advice) {
  const lines = []
  for (const { layer, suggestions = [] } of advice ?? []) {
    if (suggestions.length === 0) {
      lines.push(`testing.layers.${layer}가 없다. 팩 목록에도 그 계층이 없어 제안할 것이 없다.`)
      continue
    }
    for (const s of suggestions) {
      const parts = [
        s.libraries?.length ? `라이브러리 ${s.libraries.join(' · ')}` : null,
        s.filePatterns?.length ? `파일 ${s.filePatterns.join(' · ')}` : null,
      ].filter(Boolean)
      lines.push(`testing.layers.${layer}가 없다. ${s.from}은 이렇게 쓴다 — ${parts.join(' / ')}`)
    }
  }
  return lines
}

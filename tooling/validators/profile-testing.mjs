export function resolveTestingLayers(domainLayers = {}, repositoryLayers = {}) {
  const resolved = {}
  for (const layer of new Set([...Object.keys(domainLayers), ...Object.keys(repositoryLayers)])) {
    // 계층 내부를 merge하면 서로 다른 스택의 라이브러리와 패턴이 섞인다.
    resolved[layer] = structuredClone(repositoryLayers[layer] ?? domainLayers[layer])
  }
  return resolved
}

export function librarySignature(layer) {
  return JSON.stringify(layer?.libraries ?? [])
}

const patternsOf = (layer) =>
  (Array.isArray(layer?.filePatterns) ? layer.filePatterns : []).filter((p) => typeof p === 'string' && p.length > 0)

/**
 * 서로 구분되지 않는 계층 쌍 (ADR-0061). 글자가 같은 패턴만 겹친 것으로 보고, manual 계층은 대상이 아니다.
 * @param {Record<string, {libraries?: string[], filePatterns?: string[], manual?: object}>} layers
 * @returns {Array<{layer: string, other: string, reason: 'no-file-patterns' | 'shared-file-pattern', pattern?: string}>}
 */
export function findIndistinctLayers(layers) {
  const problems = []
  const seen = []
  const entries = layers !== null && typeof layers === 'object' && !Array.isArray(layers) ? Object.entries(layers) : []
  for (const [layer, config] of entries) {
    if (!config || typeof config !== 'object' || config.manual) continue
    const signature = librarySignature(config)
    const patterns = patternsOf(config)
    for (const earlier of seen) {
      if (earlier.signature !== signature) continue
      if (patterns.length === 0 || earlier.patterns.length === 0) {
        problems.push({ layer, other: earlier.layer, reason: 'no-file-patterns' })
        break
      }
      const shared = patterns.find((p) => earlier.patterns.includes(p))
      if (shared !== undefined) {
        problems.push({ layer, other: earlier.layer, reason: 'shared-file-pattern', pattern: shared })
        break
      }
    }
    seen.push({ layer, signature, patterns })
  }
  return problems
}

/** 구분되지 않는 계층 쌍을 사람이 읽을 한 줄로. 앞에 경로를 붙여 쓴다. */
export function describeIndistinctLayers({ other, reason, pattern }) {
  return reason === 'shared-file-pattern'
    ? `${other}와 라이브러리가 같고 filePatterns의 "${pattern}"도 같다. 어느 파일이 어느 계층인지 알 수 없다. (ADR-0061)`
    : `${other}와 같은 라이브러리 집합이다. 도구로 구분할 수 없으면 두 계층 모두 filePatterns를 적어 파일로 구분한다. (ADR-0061)`
}

// 계층은 러너를 두거나(libraries) 문서화된 수동 절차로 검증하거나(manual) 둘 중 하나다 (ADR-0013).

/**
 * @param {Record<string, {libraries?: string[], manual?: object, humanCheck?: object}>} testLayers
 * @param {Record<string, unknown>} [evidenceVocabulary] vocabulary.json의 evidence 맵. 주면 humanCheck를 둘 수 있는 계층을 가린다
 * @returns {Array<{layer: string, problem: 'both-runner-and-manual'|'manual-with-command'|'missing-command'|'human-check-with-manual'|'human-check-without-runner'|'human-check-without-libraries'|'human-check-unsupported-layer'}>}
 */
export function findTestLayerConflicts(testLayers, commands, kind, evidenceVocabulary) {
  const problems = []
  for (const [layer, config] of Object.entries(testLayers ?? {})) {
    const manual = Boolean(config?.manual)
    const hasLibraries = (config?.libraries ?? []).length > 0
    const hasCommand = Boolean(commands?.[`test.${layer}`])

    // 러너가 있는데 수동으로 하겠다는 뜻이 된다. 어느 쪽이 진짜인지 알 수 없다.
    if (manual && hasLibraries) problems.push({ layer, problem: 'both-runner-and-manual' })
    if (manual && hasCommand) problems.push({ layer, problem: 'manual-with-command' })

    // humanCheck는 러너가 판정하지 못하는 잔여분이다 (ADR-0041).
    const humanCheck = Boolean(config?.humanCheck)
    // 어휘에 `test.<layer>.human-check`가 있는 계층만 받는다.
    if (humanCheck && evidenceVocabulary && !Object.hasOwn(evidenceVocabulary, `test.${layer}.human-check`)) {
      problems.push({ layer, problem: 'human-check-unsupported-layer' })
    }
    if (humanCheck && manual) problems.push({ layer, problem: 'human-check-with-manual' })
    if (humanCheck && !manual && kind === 'repository' && !hasCommand) {
      problems.push({ layer, problem: 'human-check-without-runner' })
    }
    // domain 프로파일은 명령을 소유하지 않는다. 거기서 러너는 libraries다.
    if (humanCheck && !manual && kind !== 'repository' && !hasLibraries) {
      problems.push({ layer, problem: 'human-check-without-libraries' })
    }

    // manual은 러너가 없는 것이 선언의 내용이므로 명령을 요구하지 않는다.
    if (kind === 'repository' && !manual && !hasCommand) {
      problems.push({ layer, problem: 'missing-command' })
    }
  }
  return problems
}

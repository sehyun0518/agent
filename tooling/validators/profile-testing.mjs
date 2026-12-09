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
 * 서로 구분되지 않는 계층 쌍.
 *
 * 계층은 **도구나 파일로** 갈린다. 라이브러리 집합이 다르면 도구로 갈린다. 같으면 두 계층이
 * 모두 `filePatterns`를 적고 겹치는 패턴이 없어야 한다 — 그러면 어느 파일이 어느 계층인지
 * 선언으로 알 수 있다 (ADR-0061).
 *
 * 전에는 라이브러리만 봤다. 러너 하나로 모든 계층을 도는 저장소(예: `node:test`만 쓰는
 * 하네스 자신)는 계층을 적을 수 없었고, 쓰지 않는 라이브러리 이름을 덧붙여 우회했다.
 *
 * 패턴이 실제로 같은 파일을 잡는지는 보지 않는다. 글자가 같은 패턴만 겹친 것으로 본다.
 *
 * manual 계층은 러너가 없으므로 대상이 아니다 (ADR-0013).
 *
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

// 계층은 러너를 두거나(libraries) 문서화된 수동 절차로 검증하거나(manual) 둘 중
// 하나다 (ADR-0013). 스키마는 "적어도 하나"까지만 보고, 여기서 나머지를 본다 —
// 모순과 누락을 사람이 읽을 수 있는 문장으로 내기 위해서다.

/**
 * @param {Record<string, {libraries?: string[], manual?: object, humanCheck?: object}>} testLayers
 * @param {Record<string, unknown>} commands 프로파일의 commands 맵
 * @param {string} kind 프로파일 kind ('domain' | 'repository')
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

    // humanCheck는 러너가 판정하지 못하는 잔여분이다 (ADR-0041). 러너가 없으면 잔여분이
    // 아니라 계층 전체가 수동이고, 그것은 manual이 이미 말한다.
    const humanCheck = Boolean(config?.humanCheck)
    // 어휘에 `test.<layer>.human-check`가 있는 계층만 받는다. 없는 계층에 선언하면
    // 결과를 남길 증거가 없다 — 선언만 있고 갈 자리가 없는 상태가 된다.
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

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

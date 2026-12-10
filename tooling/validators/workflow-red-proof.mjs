// moot 분기가 있어야 할 자리에 있는지 본다 (ADR-0012). 어느 계층이 moot을 허용하는지는 vocabulary.json이 소유한다.

const RED_PROOF = /^test\.[a-z][a-z0-9-]*\.red-proof$/

/**
 * moot을 허용하는 red-proof를 보면서 moot 분기가 없는 step. `expect`와 `expectAnyOf`를 함께 본다.
 * @param {Record<string, {statuses: string[]}>} evidence vocabulary.json의 evidence 맵
 * @returns {Array<{step: string, evidence: string}>}
 */
export function findMissingMootBranches(steps, evidence) {
  const missing = []
  for (const step of steps ?? []) {
    const conditions = [
      ...(step.expect ?? []),
      ...(step.expectAnyOf ?? []).flatMap((group) => group.conditions ?? []),
    ]

    const statusesByKind = new Map()
    for (const condition of conditions) {
      if (!RED_PROOF.test(condition.evidence ?? '')) continue
      if (!statusesByKind.has(condition.evidence)) statusesByKind.set(condition.evidence, new Set())
      statusesByKind.get(condition.evidence).add(condition.status)
    }

    for (const [kind, statuses] of statusesByKind) {
      if (!(evidence?.[kind]?.statuses ?? []).includes('moot')) continue
      if (statuses.has('moot')) continue
      missing.push({ step: step.id, evidence: kind })
    }
  }
  return missing
}

/**
 * moot으로 넘어가는 단계에 기대면서, 자기는 moot으로 넘어갈 분기가 없는 step (ADR-0056).
 * @param {Record<string, {statuses: string[]}>} evidence vocabulary.json의 evidence 맵
 * @returns {Array<{step: string, dependsOn: string, evidence: string}>}
 */
export function findMootWithoutPassThrough(steps, evidence) {
  const mootKinds = (step) =>
    new Set(
      (step.expectAnyOf ?? [])
        .flatMap((group) => group.conditions ?? [])
        .filter(
          (c) =>
            RED_PROOF.test(c.evidence ?? '') &&
            c.status === 'moot' &&
            (evidence?.[c.evidence]?.statuses ?? []).includes('moot'),
        )
        .map((c) => c.evidence),
    )
  const byId = new Map((steps ?? []).map((step) => [step.id, step]))
  const missing = []
  for (const step of steps ?? []) {
    const own = mootKinds(step)
    for (const dep of step.dependsOn ?? []) {
      const upstream = byId.get(dep)
      // 구현 단계만 본다. red-proof를 받아 넘어가는 것은 그 단계다.
      if (!upstream?.gate || ![].concat(upstream.gate).includes('require-red-evidence')) continue
      for (const kind of mootKinds(upstream)) {
        if (!own.has(kind)) missing.push({ step: step.id, dependsOn: dep, evidence: kind })
      }
    }
  }
  return missing
}

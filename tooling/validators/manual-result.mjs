// 어휘가 연 수동 검증 경로를 선언이 실제로 내놓는지 본다 (ADR-0013).

const RESULT = /^(test\.[a-z][a-z0-9-]*)\.result$/

/**
 * 어휘에 `<prefix>.manual-result`가 있는데 그것을 evidence에 내놓지 않은 스코프.
 * @param {Array<{label: string, evidence?: Array<{kind: string}>}>} scopes
 * @returns {Array<{scope: string, kind: string}>}
 */
export function findUnofferedManualResults(scopes, evidenceVocabulary) {
  const unoffered = []
  for (const { label, evidence } of scopes ?? []) {
    const declared = new Set((evidence ?? []).map((item) => item.kind))
    for (const kind of declared) {
      const match = RESULT.exec(kind)
      if (!match) continue
      const manual = `${match[1]}.manual-result`
      if (!Object.hasOwn(evidenceVocabulary ?? {}, manual)) continue
      if (declared.has(manual)) continue
      unoffered.push({ scope: label, kind: manual })
    }
  }
  return unoffered
}

/**
 * `test.<layer>.result`를 조건으로 보면서 수동 검증 분기를 두지 않은 step.
 * @returns {Array<{step: string, kind: string}>}
 */
export function findMissingManualBranches(steps, evidenceVocabulary) {
  const missing = []
  for (const step of steps ?? []) {
    const kinds = new Set(
      [
        ...(step.expect ?? []),
        ...(step.expectAnyOf ?? []).flatMap((group) => group.conditions ?? []),
      ].map((condition) => condition.evidence),
    )

    for (const kind of kinds) {
      const match = RESULT.exec(kind ?? '')
      if (!match) continue
      const manual = `${match[1]}.manual-result`
      if (!Object.hasOwn(evidenceVocabulary ?? {}, manual)) continue
      if (kinds.has(manual)) continue
      missing.push({ step: step.id, kind: manual })
    }
  }
  return missing
}

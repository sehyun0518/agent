// 하네스의 승인 선언을 플랫폼 permission 런타임으로 투영한다.

/** 이 플랫폼에 실제로 투영된 패턴. 배열이 아니거나 비어 있으면 투영이 아니다. */
function patternsFor(entry, platform) {
  const value = entry?.[platform]
  if (!Array.isArray(value)) return []
  return value.filter(
    (pattern) =>
      (typeof pattern === 'string' && pattern.length > 0) ||
      (Array.isArray(pattern) &&
        pattern.length > 0 &&
        pattern.every((token) => typeof token === 'string' && token.length > 0)),
  )
}

/** `{ 'git-operations': {variants: {push: {requiresApproval: true}}} }` → `['git-operations#push']` */
export function approvalRequiredVariants(capabilities) {
  const found = []
  for (const [id, capability] of capabilities ?? []) {
    for (const [name, variant] of Object.entries(capability?.variants ?? {})) {
      if (variant?.requiresApproval === true) found.push(`${id}#${name}`)
    }
    if (!capability?.variants && capability?.requiresApproval === true) found.push(id)
  }
  return found
}

/**
 * 선언과 투영 표가 어긋난 곳.
 *
 * `unprojected` — 승인을 요구하는데 이 플랫폼의 명령 패턴이 없다.
 * `orphan` — 표에는 있는데 그런 변형이 없거나 승인을 요구하지 않는다.
 * `both` — 명령 패턴도 있고 투영하지 않는다는 사유도 있다.
 */
export function findPermissionMismatches(capabilities, table, platform) {
  const declared = new Set(approvalRequiredVariants(capabilities))
  const entries = table?.approvalRequired ?? {}
  const projected = new Set(
    Object.entries(entries)
      .filter(([, patterns]) => patternsFor(patterns, platform).length > 0)
      .map(([key]) => key),
  )

  // 명령을 미리 알 수 없는 변형은 사유와 함께 투영하지 않는다고 적는다 (ADR-0049). 빈 사유는 인정하지 않는다.
  const reasons = table?.approvalUnprojectable ?? {}
  const excused = new Set(
    Object.entries(reasons)
      .filter(([, why]) => typeof why === 'string' && why.trim().length > 0)
      .map(([key]) => key),
  )

  return [
    ...[...declared]
      .filter((k) => !projected.has(k) && !excused.has(k))
      .map((key) => ({ key, problem: 'unprojected' })),
    ...[...new Set([...Object.keys(entries), ...Object.keys(reasons)])]
      .filter((k) => !declared.has(k))
      .map((key) => ({ key, problem: 'orphan' })),
    ...Object.keys(reasons)
      .filter((k) => declared.has(k) && Object.hasOwn(entries, k))
      .map((key) => ({ key, problem: 'both' })),
  ]
}

/** 켜져 있는데 투영도 안 하고 사유도 없는 플랫폼. */
export function findUndeclaredPlatforms(platforms, table) {
  const excused = table?.unprojected ?? {}
  return Object.entries(platforms ?? {})
    .filter(
      ([name, config]) =>
        !name.startsWith('$') && config?.enabled && !config.permissionFile && !excused[name],
    )
    .map(([name]) => name)
}

/** 플랫폼이 읽는 설정. ask는 승인 선언에서, deny는 어떤 변형도 선언하지 않은 것에서 온다. 중복은 없앤다. */
export function buildSettings(capabilities, table, platform) {
  const unique = (entries) => {
    const byValue = new Map(entries.map((entry) => [JSON.stringify(entry), entry]))
    return [...byValue.entries()]
      .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
      .map(([, entry]) => entry)
  }

  const ask = unique(
    approvalRequiredVariants(capabilities).flatMap((key) =>
      patternsFor(table?.approvalRequired?.[key], platform),
    ),
  )
  const deny = unique(
    Object.values(table?.neverAllowed ?? {}).flatMap((group) => patternsFor(group, platform)),
  )
  return { permissions: { ask, deny } }
}

function renderCodexRule(pattern, decision, justification) {
  const invalid =
    !Array.isArray(pattern) ||
    pattern.length === 0 ||
    pattern.some((token) => typeof token !== 'string' || token.length === 0)
  if (invalid) {
    throw new Error(
      `codex-rules 패턴은 비어 있지 않은 명령 토큰 배열이어야 한다: ${JSON.stringify(pattern)}`,
    )
  }
  const tokens = pattern.map((token) => JSON.stringify(token)).join(', ')
  return (
    `prefix_rule(\n` +
    `    pattern = [${tokens}],\n` +
    `    decision = ${JSON.stringify(decision)},\n` +
    `    justification = ${JSON.stringify(justification)},\n` +
    `)`
  )
}

/** 플랫폼 permission 파일을 canonical 형식으로 렌더링한다. */
export function renderPermissionFile(format, settings) {
  if (format === 'claude-settings') return `${JSON.stringify(settings, null, 2)}\n`
  if (format === 'codex-rules') {
    const rules = [
      ...(settings?.permissions?.ask ?? []).map((pattern) =>
        renderCodexRule(
          pattern,
          'prompt',
          'capability.yaml의 requiresApproval 선언에서 생성됨',
        ),
      ),
      ...(settings?.permissions?.deny ?? []).map((pattern) =>
        renderCodexRule(
          pattern,
          'forbidden',
          'permissions.json의 neverAllowed 선언에서 생성됨',
        ),
      ),
    ]
    return (
      `# 이 파일은 생성물이다. tooling/generators/permissions.json을 고치고 npm run generate를 실행한다.\n` +
      (rules.length > 0 ? `\n${rules.join('\n\n')}\n` : '')
    )
  }
  throw new Error(`permissionFormat "${format}"에 렌더러가 없다.`)
}

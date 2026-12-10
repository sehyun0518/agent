// 프로파일이 이름으로 부르는 실행자가 실재하는지 해석한다.

/**
 * @param {Map<string, any>|Iterable<[string, any]>} capabilities capability id → manifest
 * @param {Array<{id: string}>} agents 프로파일이 선언한 도메인 전용 역할
 * @param {Array<{id: string, run?: object}>} skills 프로파일의 스킬. `run`을 단 것만 실행자다 (ADR-0055)
 * @returns {Set<string>} 실행자로 쓸 수 있는 이름 전체
 */
export function resolveRunners(capabilities, agents = [], skills = []) {
  const entries = capabilities instanceof Map ? capabilities : new Map(capabilities)
  const runners = new Set([
    ...entries.keys(),
    ...agents.map((agent) => agent.id),
    ...skills.filter((skill) => skill?.run).map((skill) => skill.id),
  ])
  for (const [id, capability] of entries) {
    for (const variant of Object.keys(capability?.variants ?? {})) runners.add(`${id}#${variant}`)
  }
  return runners
}

/**
 * roster와 routing이 부르는 이름 중 해석되지 않는 것을 모은다.
 * @param {{roster?: Array, routing?: Array}} profile
 * @returns {Array<{field: string, index: number, name: string, label: string}>}
 */
export function findUnresolvedRunners(profile, runners) {
  const problems = []

  for (const [index, entry] of (profile.roster ?? []).entries()) {
    if (!runners.has(entry.runner)) {
      problems.push({ field: 'roster', index, name: entry.runner, label: entry.unit })
    }
  }

  for (const [index, entry] of (profile.routing ?? []).entries()) {
    if (!runners.has(entry.owner)) {
      problems.push({ field: 'routing', index, name: entry.owner, label: entry.symptom })
    }
  }

  return problems
}

/**
 * 한 워크플로에 같은 id가 두 번 삽입되는지 본다. `workflow: "*"`는 특정 워크플로 블록과 겹칠 수 있다.
 * @param {{workflowExtensions?: Array}} profile
 * @param {Map<string, any>|Iterable<[string, any]>} workflows 워크플로 id → 문서
 * @returns {Array<{workflowId: string, insertId: string, count: number}>}
 */
export function findDuplicateInserts(profile, workflows) {
  const all = workflows instanceof Map ? workflows : new Map(workflows)
  const seen = new Map() // workflowId → Map<insertId, count>

  for (const extension of profile.workflowExtensions ?? []) {
    const targets =
      extension.workflow === '*' ? [...all.keys()] : all.has(extension.workflow) ? [extension.workflow] : []

    for (const insert of extension.insert ?? []) {
      for (const workflowId of targets) {
        const counts = seen.get(workflowId) ?? new Map()
        counts.set(insert.id, (counts.get(insert.id) ?? 0) + 1)
        seen.set(workflowId, counts)
      }
    }
  }

  const problems = []
  for (const [workflowId, counts] of seen) {
    for (const [insertId, count] of counts) {
      if (count > 1) problems.push({ workflowId, insertId, count })
    }
  }
  return problems
}

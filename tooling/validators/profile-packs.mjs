// 팩 목록에서 저장소가 고른 것을 팩 목록에 더한다 (ADR-0051).
//
// 프론트엔드 프로파일 하나에 웹 · React Native · Lynx의 규칙 팩과 도구가 함께 있었고
// 전부 주입됐다. Lynx 저장소의 역할에 웹 브라우저 도구가 붙고, E2E 계층의 기본값이 웹
// 러너였다. 이제 프로파일은 실행 환경에 묶인 것을 갖지 않는다. 그것들은 프로파일 옆
// 팩 목록(packs.yaml)에 있고, 저장소가 자기 프로파일의 `packs`에 적은 것만 더해진다.
//
// 여기는 순수 함수만 둔다. 파일을 읽는 일은 pack-catalog.mjs가 한다.
//
// 브리핑은 검증을 거치지 않은 선언도 읽는다. 스키마가 깨진 문서(빈 항목 · id 없는 역할)에서
// 죽지 않게 항목을 방어적으로 읽는다. 깨진 것을 알리는 일은 스키마 검증이 한다.

import { librarySignature, findTestLayerConflicts } from './profile-testing.mjs'

const hasId = (entry) => typeof entry?.id === 'string'
// 검증 안 된 선언을 읽는다. 배열이어야 할 자리에 문자열이 오면 글자 단위로 돌고, 객체여야
// 할 자리에 문자열이 오면 인덱스가 키로 섞인다 — 모양이 틀리면 없는 것으로 본다.
const list = (value) => (Array.isArray(value) ? value : [])
const record = (value) => (value !== null && typeof value === 'object' && !Array.isArray(value) ? value : {})
const packEntries = (catalog) =>
  Object.entries(catalog?.packs ?? {}).filter(([, pack]) => pack !== null && typeof pack === 'object')

/** 목록에 있는 팩 id들. */
export function packIds(catalog) {
  return Object.keys(catalog?.packs ?? {})
}

/**
 * 저장소 프로파일이 고른 팩. 저장소 프로파일이 `packs`를 아예 안 적었으면 null —
 * "하나도 안 쓴다"(`[]`)와 "아직 안 정했다"를 구분한다.
 *
 * @param {Array<{kind?: string, packs?: string[]}>} profiles
 * @returns {string[] | null}
 */
export function chosenPacks(profiles) {
  let chosen = null
  for (const profile of profiles ?? []) {
    if (profile?.kind !== 'repository' || !Array.isArray(profile.packs)) continue
    chosen = [...new Set([...(chosen ?? []), ...profile.packs])]
  }
  return chosen
}

function mergeAgents(base, additionsRaw) {
  const additions = list(additionsRaw)
  if (!additions.length) return base
  const byId = new Map(additions.filter(hasId).map((a) => [a.id, a]))
  return (base ?? []).map((agent) => {
    if (!hasId(agent)) return agent
    const add = byId.get(agent.id)
    if (!add) return agent
    const merged = { ...agent, tools: [...new Set([...list(agent.tools), ...list(add.tools)])] }
    // 팩 둘이 같은 서버를 주면 한 번만 붙인다.
    const seen = new Set()
    const servers = [...list(agent.mcpServers), ...list(add.mcpServers)].filter((server) => {
      const key = JSON.stringify(server)
      if (seen.has(key)) return false
      seen.add(key)
      return true
    })
    if (servers.length > 0) merged.mcpServers = servers
    return merged
  })
}

/**
 * 고른 팩에, 그 팩들이 `requires`로 기대는 팩을 더한 목록. 기대는 쪽이 먼저 온다 —
 * 뒤에 오는 팩이 앞 팩의 스킬에 도구를 더할 수 있어야 한다.
 *
 * 목록에 없는 이름과 순환은 건너뛴다. 알리는 일은 `findPackProblems`가 한다.
 *
 * @param {{packs?: Record<string, object>} | null} catalog
 * @param {string[]} ids
 * @returns {string[]}
 */
export function expandPacks(catalog, ids) {
  const usable = new Map(packEntries(catalog))
  const ordered = []
  const visiting = new Set()
  const visit = (id) => {
    if (!usable.has(id) || ordered.includes(id) || visiting.has(id)) return
    visiting.add(id)
    for (const dep of list(usable.get(id).requires)) visit(dep)
    visiting.delete(id)
    ordered.push(id)
  }
  for (const id of ids ?? []) visit(id)
  return ordered
}

/**
 * 팩을 더한 문서 — 팩 목록의 base에서 만든 것이다 (ADR-0059). 목록이 없거나 고른 팩이 아니면 그대로 돌려준다.
 *
 * - 고른 팩과 그것이 `requires`로 기대는 팩의 스킬 · 바인딩 · 역할 도구 · 끼워 넣는 단계 ·
 *   배정표 · 연결표 · 지식 경로를 더한다 (ADR-0058). 목록에 없는 이름은 건너뛴다 — 틀린
 *   이름을 알리는 일은 `findPackProblems`가 한다.
 * - 테스트 계층은 **고른 팩 가운데 하나만 그 계층을 적었을 때** 받는다. 둘이 같은 계층을
 *   적었으면 러너를 합칠 수 없으므로 아무것도 제안하지 않고 저장소가 정하게 둔다.
 * - `'all'`은 목록 전체를 더한다. 하네스가 자기 생성물을 낼 때와 검증기가 모든 팩의
 *   주입을 검사할 때 쓴다. 테스트 계층은 더하지 않는다.
 *
 * @param {object} profile
 * @param {{packs?: Record<string, object>} | null} catalog
 * @param {string[] | 'all'} chosen
 */
export function applyPacks(profile, catalog, chosen) {
  if (profile?.kind !== 'domain' || !catalog?.packs) return profile
  const usable = new Map(packEntries(catalog))
  const ids = expandPacks(catalog, chosen === 'all' ? [...usable.keys()] : [...new Set(chosen ?? [])])
  if (ids.length === 0) return profile

  const packs = ids.map((id) => usable.get(id))
  const effective = {
    ...profile,
    skills: [...list(profile.skills)],
    bindings: [...list(profile.bindings)],
  }
  let agents = profile.agents
  for (const pack of packs) {
    for (const skill of list(pack.skills).filter(hasId)) {
      if (!effective.skills.some((s) => s?.id === skill.id)) effective.skills.push(skill)
    }
    effective.bindings.push(...list(pack.bindings).filter(Boolean))
    agents = mergeAgents(agents, pack.agents)
    // 따로 도는 스킬도 실행자 이름이다 (ADR-0055). 팩이 더하는 도구는 그 스킬의 run에 붙는다.
    effective.skills = effective.skills.map((skill) => {
      if (!hasId(skill) || !skill.run) return skill
      const [run] = mergeAgents([{ ...skill.run, id: skill.id }], pack.agents)
      const { id: _id, ...merged } = run
      return { ...skill, run: merged }
    })
  }
  if (agents) effective.agents = agents

  // 프로파일이 담던 나머지. 순서가 뜻을 갖지 않으므로 뒤에 붙인다 (ADR-0058).
  for (const field of ['roster', 'routing', 'workflowExtensions']) {
    const added = packs.flatMap((pack) => (Array.isArray(pack[field]) ? pack[field] : []))
    if (added.length > 0) effective[field] = [...list(profile[field]), ...added]
  }
  const knowledge = Object.assign({}, record(profile.knowledge), ...packs.map((pack) => record(pack.knowledge)))
  if (Object.keys(knowledge).length > 0) effective.knowledge = knowledge

  if (chosen !== 'all') {
    const layers = { ...(profile.testing?.layers ?? {}) }
    const owners = new Map()
    for (const pack of packs) {
      for (const layer of Object.keys(pack.testing?.layers ?? {})) {
        owners.set(layer, [...(owners.get(layer) ?? []), pack])
      }
    }
    for (const [layer, declaring] of owners) {
      if (declaring.length === 1) layers[layer] = declaring[0].testing.layers[layer]
    }
    if (Object.keys(layers).length > 0) effective.testing = { layers }
  }
  return effective
}

/**
 * 팩 선언의 문제.
 *
 * - `unknown-pack` — 저장소가 적은 팩이 어느 목록에도 없다. 조용히 지나가면 그 팩의
 *   규칙이 빠진 생성물이 정상처럼 나온다.
 * - `unknown-agent` — 팩이 도구를 더하려는 역할이나 따로 도는 스킬이 프로파일에도, 그 팩과
 *   그 팩이 기대는 팩에도 없다.
 * - `duplicate-skill` — 팩의 스킬 id가 프로파일이나 다른 팩의 것과 겹친다.
 * - `unknown-requirement` — `requires`가 목록에 없는 팩을 가리킨다.
 * - `requirement-cycle` — `requires`가 돌아서 자기에게 온다.
 *
 * @param {{catalogs?: Array<{profile: object, catalog: object}>, profiles?: object[]}} input
 */
/** `from`의 `requires`를 따라가면 `target`에 닿는가. */
function reaches(entries, from, target, seen = new Set()) {
  for (const dep of list(entries.get(from)?.requires)) {
    if (dep === target) return true
    if (seen.has(dep)) continue
    seen.add(dep)
    if (reaches(entries, dep, target, seen)) return true
  }
  return false
}

export function findPackProblems({ catalogs = [], profiles = [] }) {
  const problems = []
  const known = [...new Set(catalogs.flatMap(({ catalog }) => packIds(catalog)))]

  for (const pack of chosenPacks(profiles) ?? []) {
    if (!known.includes(pack)) problems.push({ problem: 'unknown-pack', pack, known })
  }

  for (const { profile, catalog } of catalogs) {
    const runIds = (skills) => list(skills).filter((s) => hasId(s) && s.run).map((s) => s.id)
    const own = new Set([
      ...list(profile?.agents).filter(hasId).map((a) => a.id),
      // 따로 도는 스킬도 도구를 받는다 (ADR-0055).
      ...runIds(profile?.skills),
    ])
    const entries = new Map(packEntries(catalog))
    const skillOwner = new Map(list(profile?.skills).filter(hasId).map((s) => [s.id, '프로파일']))
    for (const [pack, config] of entries) {
      for (const dep of list(config.requires)) {
        if (!entries.has(dep)) problems.push({ problem: 'unknown-requirement', pack, requires: dep })
      }
      if (reaches(entries, pack, pack)) problems.push({ problem: 'requirement-cycle', pack })
      // 이 팩을 고르면 함께 오는 것까지가 도구를 받을 수 있는 대상이다.
      const agentIds = new Set([...own, ...expandPacks(catalog, [pack]).flatMap((id) => runIds(entries.get(id).skills))])
      for (const agent of list(config.agents).filter(hasId)) {
        if (!agentIds.has(agent.id)) {
          problems.push({ problem: 'unknown-agent', pack, profile: profile?.id, agent: agent.id })
        }
      }
      for (const skill of list(config.skills).filter(hasId)) {
        if (skillOwner.has(skill.id)) {
          problems.push({ problem: 'duplicate-skill', pack, skill: skill.id, other: skillOwner.get(skill.id) })
        }
        skillOwner.set(skill.id, `팩 ${pack}`)
      }
    }
  }
  return problems
}

/**
 * 팩의 테스트 계층 문제. **팩 하나만 고른 저장소가 받는 모양**으로 본다 — 프로파일이
 * 공통 계층을 가지면 그것과 합친 뒤에 본다. 팩 안에서만 보면 공통 `ui`와 팩의 `unit`이
 * 같은 도구를 써도 지나간다.
 *
 * - `same-signature` — 두 계층의 라이브러리 집합이 같다. 계층을 도구로 구분할 수 없다.
 * - `both-runner-and-manual` — 팩의 계층이 러너와 수동 절차를 함께 적었다 (ADR-0013).
 *
 * @param {object} profile 팩 목록의 base에서 만든 문서
 * @param {object} catalog
 * @returns {Array<{pack: string, layer: string, problem: string, other?: string}>}
 */
export function findPackLayerProblems(profile, catalog) {
  const problems = []
  for (const [pack, config] of packEntries(catalog)) {
    for (const { layer, problem } of findTestLayerConflicts(config.testing?.layers, undefined, 'domain')) {
      problems.push({ pack, layer, problem })
    }
    const layers = applyPacks(profile, catalog, [pack])?.testing?.layers ?? config.testing?.layers ?? {}
    const seen = new Map()
    for (const [layer, layerConfig] of Object.entries(layers)) {
      if (!layerConfig || layerConfig.manual) continue
      const signature = librarySignature(layerConfig)
      if (seen.has(signature)) problems.push({ pack, layer, problem: 'same-signature', other: seen.get(signature) })
      else seen.set(signature, layer)
    }
  }
  return problems
}

/** 사람이 읽을 한 줄. */
export function describePackProblem(p) {
  if (p.problem === 'unknown-pack') {
    const list = p.known?.length ? p.known.join(' · ') : '없음'
    return `packs "${p.pack}": 그런 팩이 목록에 없다. 있는 것: ${list}.`
  }
  if (p.problem === 'same-signature') {
    return `packs.${p.pack}.testing.layers.${p.layer}: ${p.other}와 같은 라이브러리 집합이다. 계층을 도구로 구분할 수 없다.`
  }
  if (p.problem === 'both-runner-and-manual') {
    return `packs.${p.pack}.testing.layers.${p.layer}: libraries와 manual이 함께 있다. 러너가 있으면 그것을 쓴다.`
  }
  if (p.problem === 'unknown-requirement') {
    return `packs.${p.pack}.requires의 "${p.requires}"는 목록에 없는 팩이다.`
  }
  if (p.problem === 'requirement-cycle') {
    return `packs.${p.pack}.requires가 돌아서 자기에게 온다.`
  }
  if (p.problem === 'duplicate-skill') {
    return `packs.${p.pack}.skills "${p.skill}": ${p.other}에 같은 id가 있다.`
  }
  return `packs.${p.pack}.agents의 "${p.agent}"는 ${p.profile} 프로파일의 역할도 따로 도는 스킬도 아니다.`
}

/**
 * 의존성으로 보아 쓸 만한 팩. 초기 설정이 제안할 때 쓴다 — 주입하지 않는다.
 *
 * @param {Array<{packs?: Record<string, {detect?: {dependencies?: string[]}}>}>} catalogs
 * @param {Iterable<string>} dependencies 저장소의 package.json들에 있는 의존성 이름
 * @returns {Array<{id: string, because: string[]}>}
 */
export function detectPacks(catalogs, dependencies) {
  const have = new Set(dependencies ?? [])
  const found = []
  for (const catalog of catalogs ?? []) {
    for (const [id, pack] of packEntries(catalog)) {
      const because = list(pack.detect?.dependencies).filter((d) => have.has(d))
      if (because.length > 0 && !found.some((f) => f.id === id)) found.push({ id, because })
    }
  }
  return found
}

// 따로 도는 스킬과 그것을 돌리는 실행자.
//
// 역할을 선언하지 않고 단계를 돌린다. 프로파일은 스킬에 `run`을 달아 "따로 돈다 ·
// 이 등급 · 이 도구"만 적고, 실행자 파일은 생성기가 낸다. 실행자는 이름 붙은 담당자가
// 아니라 등급과 추가 도구의 조합이다 — 같은 조합을 쓰는 스킬은 실행자를 함께 쓴다
// (ADR-0055).

/** `run`을 단 스킬. */
export function runSkills(profile) {
  return (profile?.skills ?? []).filter((skill) => skill?.run && typeof skill.run === 'object')
}

/** 도구 이름에서 실행자 이름에 쓸 조각. `mcp__playwright` → `playwright`. */
const toolSlug = (tool) =>
  String(tool)
    .replace(/^mcp__/, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')

/**
 * 실행자 이름. 등급과 추가 도구와 모델 등급이 같으면 이름이 같다.
 *
 * 모델 등급은 `cheap`일 때만 이름에 든다 — 나머지는 부른 쪽의 모델을 그대로 쓴다.
 *
 * @param {{tier: string, tools?: string[], modelTier?: string}} run
 */
export function executorName(run) {
  const parts = [run.tier, ...[...new Set((run.tools ?? []).map(toolSlug))].filter(Boolean).sort()]
  if (run.modelTier === 'cheap') parts.push('cheap')
  return parts.join('-')
}

/** 키 순서에 흔들리지 않는 직렬화. 같은 정의를 다른 순서로 적은 것을 다르다고 하지 않는다. */
const canonical = (value) => {
  if (Array.isArray(value)) return `[${value.map(canonical).join(',')}]`
  if (value && typeof value === 'object') {
    return `{${Object.keys(value)
      .sort()
      .map((key) => `${JSON.stringify(key)}:${canonical(value[key])}`)
      .join(',')}}`
  }
  return JSON.stringify(value)
}

/**
 * 실행자를 함께 쓸 수 있는지 가르는 값. 이름이 아니라 **적은 그대로의 도구**로 가른다 —
 * `mcp__foo_bar`와 `mcp__foo-bar`는 이름 조각이 같지만 다른 도구다.
 */
const executorKey = (run) =>
  canonical([run.tier, [...new Set(run.tools ?? [])].sort(), run.modelTier === 'cheap'])

/**
 * 프로파일들의 따로 도는 스킬에서 실행자를 모은다.
 *
 * @param {object[]} profiles
 * @param {Record<string, {tools: string[], readonly?: boolean, description: string, file: string}>} tiers
 * @returns {{executors: object[], steps: object[], problems: Array<{problem: string, skill: string, detail?: string}>}}
 *   `executors`는 실행자, `steps`는 스킬마다 어느 실행자를 쓰는지
 */
export function collectExecutors(profiles, tiers) {
  const executors = new Map()
  const steps = []
  const problems = []

  for (const profile of profiles ?? []) {
    for (const skill of runSkills(profile)) {
      const tier = tiers?.[skill.run.tier]
      if (!tier) {
        problems.push({ problem: 'unknown-tier', skill: skill.id, detail: String(skill.run.tier) })
        continue
      }
      const id = executorName(skill.run)
      const extra = [...new Set(skill.run.tools ?? [])]
      const servers = skill.run.mcpServers ?? []
      const found = executors.get(id)
      if (!found) {
        executors.set(id, {
          id,
          key: executorKey(skill.run),
          tier: skill.run.tier,
          description: tier.description,
          file: tier.file,
          tools: [...new Set([...tier.tools, ...extra])],
          readonly: tier.readonly === true,
          modelTier: skill.run.modelTier ?? 'inherit',
          mcpServers: servers,
          usedBy: [skill.id],
        })
      } else if (found.key !== executorKey(skill.run)) {
        // 이름 조각만 같고 도구가 다르다. 함께 쓰면 뒤 스킬이 청한 도구가 빠진다.
        problems.push({ problem: 'name-collision', skill: skill.id, detail: id })
        continue
      } else {
        found.usedBy.push(skill.id)
        // 서버 정의까지 같아야 실행자를 함께 쓸 수 있다.
        if (canonical(found.mcpServers) !== canonical(servers)) {
          problems.push({ problem: 'server-mismatch', skill: skill.id, detail: id })
        }
      }
      steps.push({ skill: skill.id, profile: profile.id, executor: id, run: skill.run, path: skill.path })
    }
  }
  return { executors: [...executors.values()].map(({ key, ...executor }) => executor), steps, problems }
}

/**
 * 사람이 부를 때만 도는 스킬을 워크플로에 끼운 삽입.
 *
 * `manual`은 "흐름이 부르지 않는다"는 선언이다. 끼워 넣으면 두 선언이 어긋난다.
 *
 * @returns {Array<{skill: string, workflow: string, insert: string}>}
 */
export function findManualInserts(profile) {
  // 검증 안 된 선언을 읽는다. id가 없는 스킬이나 빈 삽입에서 죽지 않는다 — 그것은 스키마가 짚는다.
  const manual = new Set(
    runSkills(profile)
      .filter((skill) => skill.run.manual === true && typeof skill.id === 'string')
      .map((skill) => skill.id),
  )
  const found = []
  for (const extension of profile?.workflowExtensions ?? []) {
    for (const insert of extension?.insert ?? []) {
      if (!insert || !manual.has(insert.runner)) continue
      found.push({ skill: insert.runner, workflow: extension.workflow, insert: insert.id })
    }
  }
  return found
}

/** 읽기 전용 등급에 쓰기 도구를 더한 스킬. */
export function findReaderWriteTools(profile, tiers, writes) {
  const found = []
  for (const skill of runSkills(profile)) {
    if (tiers?.[skill.run.tier]?.readonly !== true) continue
    for (const tool of skill.run.tools ?? []) {
      if (writes(tool)) found.push({ skill: skill.id, tool })
    }
  }
  return found
}

/**
 * `SKILL.md`의 머리에 따로 도는 선언을 넣는다.
 *
 * 원본은 플랫폼을 모른다. 따로 도는 방법은 플랫폼마다 다르므로 생성물에만 적는다.
 * 원본이 같은 키를 이미 갖고 있으면 고치지 않고 알린다 — 두 곳이 다른 실행자를
 * 가리키게 된다.
 *
 * @param {string} text `SKILL.md` 본문
 * @param {string} executor 실행자 이름
 * @param {{manual?: boolean}} [options] `manual`이면 모델이 스스로 고르지 못하게 한다
 * @returns {{text: string} | {error: string}}
 */
export function withForkFrontmatter(text, executor, { manual = false } = {}) {
  const match = /^---\r?\n([\s\S]*?)\r?\n---\r?\n/.exec(text ?? '')
  if (!match) return { error: 'no-frontmatter' }
  if (/^(context|agent|background|disable-model-invocation)\s*:/m.test(match[1])) {
    return { error: 'already-declared' }
  }
  // 원본의 줄바꿈을 따른다. 섞으면 머리만 다른 줄바꿈이 된다.
  const nl = match[0].includes('\r\n') ? '\r\n' : '\n'
  const added = ['context: fork', `agent: ${executor}`, 'background: false']
  if (manual) added.push('disable-model-invocation: true')
  const head = ['---', match[1], ...added, '---', ''].join(nl)
  return { text: head + text.slice(match[0].length) }
}

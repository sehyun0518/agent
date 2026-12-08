#!/usr/bin/env node
// capabilities/ + packs/ + packages/orchestrator/ 를 단일 출처로 플랫폼 미러를 생성한다.
//
//   node tooling/generators/generate.mjs           미러를 쓴다
//   node tooling/generators/generate.mjs --check   쓰지 않고 드리프트만 보고한다 (CI 게이트)
//   node tooling/generators/generate.mjs --into <경로>   소비 저장소로 낸다 (ADR-0040)
//
// 생성 대상(.claude · .codex)은 직접 편집하지 않는다. 소스를 고치고 다시 생성한다.
// 생성 집합에 없는데 관리 디렉터리에 남아 있는 파일은 고아로 보고하고 제거한다.

import { readFileSync, writeFileSync, readdirSync, existsSync, mkdirSync, statSync, realpathSync, rmSync } from 'node:fs'
import { join, dirname, relative, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parse as parseYaml, stringify as stringifyYaml } from 'yaml'
import { renderCodexMcp, mergeCodexMcp } from './mcp.mjs'
import { renderCodexAgentConfig } from './codex-agent.mjs'
import { applyPacks, findPackProblems, describePackProblem, chosenPacks, packIds } from '../validators/profile-packs.mjs'
import { readPackCatalog, baseProfile, packCatalogDir, PACK_CATALOG_DIR, PACK_CATALOG_FILE } from '../validators/pack-catalog.mjs'
import {
  buildSettings,
  findPermissionMismatches,
  findUndeclaredPlatforms,
  renderPermissionFile,
} from './permissions.mjs'
import {
  MANIFEST_PATH,
  toPosix,
  buildManifest,
  findStaleMirrorFiles,
  findUnmanagedFiles,
} from './consumer-mirror.mjs'
import {
  commandsFromCapabilities,
  commandsFromProfile,
  commandsFromWorkflows,
  commandsFromTools,
  harnessPathFrom,
  toolScript,
  findDuplicateCommands,
} from './commands.mjs'
import { collectExecutors, withForkFrontmatter } from './executors.mjs'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..')
const CHECK_ONLY = process.argv.includes('--check')

// `--into <경로>`면 소비 저장소로 낸다. 소스는 언제나 하네스에서 읽고 출력만 옮긴다
// (ADR-0040). 안 주면 하네스 자기 미러다.
const intoFlag = process.argv.indexOf('--into')
if (intoFlag !== -1 && !process.argv[intoFlag + 1]) {
  console.error('--into 뒤에 경로가 없다.')
  process.exit(2)
}
const INTO = intoFlag === -1 ? null : resolve(process.argv[intoFlag + 1])
const OUT_BASE = INTO ?? ROOT
if (INTO && !existsSync(INTO)) {
  console.error(`--into ${process.argv[intoFlag + 1]} 가 없다.`)
  process.exit(2)
}
// existsSync는 일반 파일도 통과시킨다. 그대로 두면 나중에 ENOTDIR로 죽어서
// 인자가 잘못됐다는 것이 안 보인다 — init-cli가 이미 같은 검사를 한다.
if (INTO && !statSync(INTO).isDirectory()) {
  console.error(`--into ${process.argv[intoFlag + 1]} 은 디렉터리가 아니다.`)
  process.exit(2)
}

// 소비 저장소의 프로파일. 팩을 고르는 자리다 (ADR-0051). 없거나 깨졌으면 팩 없이 낸다 —
// 프로파일 자체의 검증은 이 명령의 일이 아니다.
const MANIFEST_DIR_PROFILE = '.agent-harness/profile.yaml'
const CATALOG_LABEL = `${PACK_CATALOG_DIR}/${PACK_CATALOG_FILE}`
function readConsumerProfile() {
  if (!INTO) return null
  const path = join(INTO, MANIFEST_DIR_PROFILE)
  if (!existsSync(path)) return null
  try {
    const doc = parseYaml(readFileSync(path, 'utf8'))
    return doc !== null && typeof doc === 'object' && !Array.isArray(doc) ? doc : null
  } catch {
    return null
  }
}
const CONSUMER_PROFILE = readConsumerProfile()
// 소비 저장소로 낼 때는 그 저장소가 고른 팩만 더한다. 하네스 자신의 생성물은 목록 전체를
// 담는다 — 목록에 있는 것이 생성까지 되는지 여기서 확인된다.
const CONSUMER_PACKS = chosenPacks(CONSUMER_PROFILE ? [CONSUMER_PROFILE] : [])
const PACKS = INTO ? (CONSUMER_PACKS ?? []) : 'all'

/**
 * 쓰려는 디렉터리가 정말 소비 저장소 안인지.
 *
 * 남의 저장소를 받아 여기에 겨눌 수 있다. `.claude`가 저장소 밖을 가리키는
 * 심볼릭 링크면 `writeFileSync`가 **그 밖에** 425개를 쓴다. 문자열 담김으로는
 * 안 걸리므로 실제 경로로 본다 (#102 리뷰).
 */
function refuseEscapingOutput(dir) {
  if (!INTO) return
  let probe = dir
  while (!existsSync(probe) && dirname(probe) !== probe) probe = dirname(probe)
  const real = realpathSync(probe)
  const root = realpathSync(INTO)
  if (real !== root && !real.startsWith(root + sep)) {
    console.error(`${relative(INTO, dir)} 이 저장소 밖(${real})을 가리킨다 — 쓰지 않는다.`)
    console.error('  심볼릭 링크를 걷어내고 다시 부른다.')
    process.exit(2)
  }
}

const platforms = JSON.parse(readFileSync(join(ROOT, 'tooling', 'generators', 'platforms.json'), 'utf8'))

const written = []
const drifted = []
const orphans = []
const errors = []
const expected = new Set()
const pendingWrites = new Map()

function listDirs(dir) {
  if (!existsSync(dir)) return []
  return readdirSync(dir).filter((e) => !e.startsWith('.') && statSync(join(dir, e)).isDirectory())
}

function listFiles(dir, found = []) {
  if (!existsSync(dir)) return found
  for (const entry of readdirSync(dir)) {
    if (entry.startsWith('.')) continue
    const path = join(dir, entry)
    if (statSync(path).isDirectory()) listFiles(path, found)
    else found.push(path)
  }
  return found
}

/** 소스 md에는 frontmatter가 없다(manifest로 단일화). 실수로 남아 있으면 잡아낸다. */
function readBody(path, owner) {
  const text = readFileSync(path, 'utf8')
  if (text.startsWith('---\n')) {
    errors.push(`${relative(ROOT, path)}: 소스 본문에 frontmatter가 남아 있다. 메타데이터는 ${owner}가 소유한다.`)
  }
  return text.endsWith('\n') ? text : text + '\n'
}

/** 스킬 참조에서 표시 이름만 뽑는다. requirements/foo, frontend:foo → foo */
function skillName(ref) {
  return ref.split(/[:/]/).pop()
}

/** 스킬 디렉터리 안의 모든 파일. 규칙 팩의 rules/ 하위까지 포함한다. */
function skillFiles(dir, prefix = '', found = []) {
  for (const entry of readdirSync(dir)) {
    if (entry.startsWith('.')) continue
    const path = join(dir, entry)
    const rel = prefix ? `${prefix}/${entry}` : entry
    if (statSync(path).isDirectory()) skillFiles(path, rel, found)
    else found.push({ rel, path })
  }
  return found
}

// ------------------------------------------------------------------ 소스 수집

function collectSources() {
  const agents = []
  const skills = new Map() // name → 소스 디렉터리
  const capabilities = []
  const profiles = []
  const catalogs = []
  const workflows = []

  for (const id of listDirs(join(ROOT, 'capabilities'))) {
    const dir = join(ROOT, 'capabilities', id)
    const manifestPath = join(dir, 'capability.yaml')
    if (!existsSync(manifestPath)) continue
    const manifest = parseYaml(readFileSync(manifestPath, 'utf8'))
    capabilities.push(manifest)

    for (const agent of manifest.entrypoints?.agents ?? []) {
      agents.push({
        ...agent,
        owner: `capability:${id}`,
        capability: id,
        dir,
        skills: [...(manifest.entrypoints?.skills ?? [])],
        readonly: agent.readonly ?? manifest.permissions?.filesystem !== 'write',
      })
    }

    for (const name of listDirs(join(dir, 'skills'))) {
      const skillDir = join(dir, 'skills', name)
      if (existsSync(join(skillDir, 'SKILL.md'))) skills.set(name, skillDir)
    }
  }

  // 하네스가 소유하는 경계 계약 스킬. 어느 레이어에도 속하지 않는다.
  for (const name of listDirs(join(ROOT, 'packages', 'boundary-contracts'))) {
    const dir = join(ROOT, 'packages', 'boundary-contracts', name)
    if (existsSync(join(dir, 'SKILL.md'))) skills.set(name, dir)
  }

  const orchestratorPath = join(ROOT, 'packages', 'orchestrator', 'orchestrator.yaml')
  if (existsSync(orchestratorPath)) {
    const doc = parseYaml(readFileSync(orchestratorPath, 'utf8'))
    agents.push({
      ...doc.agent,
      owner: 'orchestrator',
      capability: null,
      dir: dirname(orchestratorPath),
      skills: [...(doc.skills ?? [])],
      readonly: true,
    })
  }

  // 하네스 쪽 선언은 팩 목록 하나다. 그 `base`에 고른 팩을 더한다 (ADR-0059).
  const catalog = readPackCatalog(ROOT)
  const rawProfile = baseProfile(catalog)
  if (existsSync(join(packCatalogDir(ROOT), PACK_CATALOG_FILE)) && !rawProfile) {
    errors.push(`${CATALOG_LABEL}: 읽지 못했다. 문법이 깨졌거나 namespace가 없다.`)
  }
  for (const base of rawProfile ? [rawProfile] : []) {
    const id = base.id
    const dir = packCatalogDir(ROOT)
    catalogs.push({ profile: base, catalog })
    const profile = applyPacks(base, catalog, PACKS)
    profiles.push(profile)

    for (const agent of profile.agents ?? []) {
      agents.push({
        ...agent,
        owner: `profile:${id}`,
        capability: null,
        profile: id,
        dir,
        skills: agent.skills ?? [],
      })
    }

    for (const skill of profile.skills ?? []) {
      const path = join(dir, skill.path)
      if (!existsSync(path) || !statSync(path).isDirectory() || !existsSync(join(path, 'SKILL.md'))) {
        errors.push(`${CATALOG_LABEL}: 스킬 "${skill.id}"는 SKILL.md를 가진 디렉터리여야 한다.`)
        continue
      }
      skills.set(skill.id, path)
    }

    // 프로파일이 Capability 에이전트에 스킬·도구·MCP를 주입한다.
    for (const binding of profile.bindings ?? []) {
      const targets = agents.filter((a) => a.owner === `capability:${binding.capability}`)
      if (targets.length === 0) {
        errors.push(`${CATALOG_LABEL}: 바인딩 대상 capability "${binding.capability}"를 찾을 수 없다.`)
        continue
      }
      for (const target of targets) {
        // skillsOneOf는 실행 시 택일이다. 혼용 금지는 본문 규칙이 맡는다.
        target.skills.push(...(binding.skills ?? []), ...(binding.skillsOneOf ?? []))
        if (binding.tools?.length) target.tools = [...new Set([...(target.tools ?? []), ...binding.tools])]
        if (binding.mcpServers?.length) target.mcpServers = [...(target.mcpServers ?? []), ...binding.mcpServers]
      }
    }
  }

  // 저장소가 적은 팩이 목록에 없으면 그 팩의 규칙이 빠진 생성물이 정상처럼 나온다.
  // 조용히 내지 않는다.
  for (const problem of findPackProblems({ catalogs, profiles: CONSUMER_PROFILE ? [CONSUMER_PROFILE] : [] })) {
    if (problem.problem === 'unknown-pack') errors.push(`${MANIFEST_DIR_PROFILE}: ${describePackProblem(problem)}`)
  }
  // 안 적은 것과 하나도 안 쓰는 것은 다르다. 안 적었으면 무엇이 있는지 알린다.
  const available = catalogs.flatMap(({ catalog }) => packIds(catalog))
  if (INTO && CONSUMER_PACKS === null && available.length > 0) {
    console.log(
      `알림: ${MANIFEST_DIR_PROFILE}에 packs가 없다. 실행 환경별 규칙 팩 없이 낸다. ` +
        `있는 팩: ${available.join(' · ')} — npm run init이 의존성을 보고 제안한다 (ADR-0051).`,
    )
  }

  for (const path of listFiles(join(ROOT, 'workflows'))) {
    if (!path.endsWith('.yaml')) continue
    const workflow = parseYaml(readFileSync(path, 'utf8'))
    if (!isDocument(workflow)) {
      errors.push(`${relative(ROOT, path)}: 파싱 결과가 객체가 아니다. 빈 파일이거나 문법이 깨졌다.`)
      continue
    }
    workflows.push(workflow)
  }

  // 수동 실행 대상은 계약에서 유도한다. 중앙 목록을 두면 새 변형을 넣으면서
  // 목록을 안 고쳤을 때 조용히 빠진다.
  const capabilityMap = new Map(capabilities.map((c) => [c.id, c]))
  const commands = [
    ...commandsFromWorkflows(workflows, profiles),
    ...commandsFromCapabilities(capabilityMap),
    ...profiles.flatMap((profile) => commandsFromProfile(profile)),
    ...commandsFromTools(),
  ]
  for (const { name, sources: from } of findDuplicateCommands(commands)) {
    errors.push(`커맨드 이름 "${name}"이 중복됐다: ${from.join(' · ')}`)
  }

  return { agents, skills, capabilities, profiles, workflows, commands }
}

// ------------------------------------------------------------------ Claude

function renderClaudeAgent(agent, config) {
  const front = { name: agent.id, description: agent.description }

  const model = config.modelMap[agent.modelTier ?? 'inherit']
  if (model) front.model = model

  // 비어 있지 않은 도구 목록은 기존 관행대로 쉼표 구분으로 낸다.
  // 빈 목록은 `tools: []`로 낸다 — 빈 스칼라(`tools:`)는 플랫폼이 "모든 도구"로
  // 해석하므로 도구를 주지 않으려는 의도와 정반대가 된다.
  const tools = agent.tools ?? []
  front.tools = tools.length > 0 ? tools.join(', ') : []

  const skills = [...new Set((agent.skills ?? []).map(skillName))]
  if (skills.length > 0) front.skills = skills

  if (agent.memory) front.memory = agent.memory
  if (agent.background) front.background = true
  if (agent.isolation && agent.isolation !== 'none') front.isolation = agent.isolation
  if (agent.color) front.color = agent.color
  if (agent.mcpServers?.length) front.mcpServers = agent.mcpServers

  const body = readBody(join(agent.dir, agent.file), agent.owner)
  // lineWidth: 0 — 긴 description이 접히면 사람이 읽기 어렵고 diff가 흔들린다.
  return `---\n${stringifyYaml(front, { lineWidth: 0 })}---\n\n${body}`
}

// ------------------------------------------------------------------ 공통

/**
 * 빈 파일이나 깨진 YAML은 `null`로 파싱된다.
 *
 * 걸러내지 않고 오류로 세운다. 조용히 버리면 워크플로 하나가 통째로 빠진 미러가
 * 정상처럼 생성되고, 그것이 이 PR이 고치는 바로 그 실패다 (#52). 스키마 위반은
 * `npm run validate`가 잡지만 `npm run generate`는 단독으로도 돈다.
 */
function isDocument(doc) {
  return doc !== null && typeof doc === 'object' && !Array.isArray(doc)
}

function sourcePathOf(agent) {
  return relative(ROOT, join(agent.dir, agent.file))
}

function ownerLabel(agent) {
  if (agent.owner === 'orchestrator') return '조정자 (Capability 아님)'
  if (agent.profile) return `팩 목록(\`${CATALOG_LABEL}\`)`
  return `Capability \`${agent.capability}\``
}

// ------------------------------------------------------------------ 커맨드

/**
 * 수동 실행 대상의 진입점. 본문은 얇은 래퍼다 — 절차를 여기 요약하면 소스가 바뀔 때
 * 함께 안 바뀌어 조용히 틀린 문서가 된다(ADR-0006).
 */
/**
 * 워크플로 파일에 없는 단계가 있다는 사실을 알린다.
 *
 * 삽입 지점은 프로파일이 소유하므로 여기에 옮겨 적지 않는다. 무엇이 붙는지와 어디를
 * 읽어야 하는지까지만 낸다 — 그것이 없으면 워크플로 파일을 충실히 따를수록 도메인
 * 단계가 조용히 빠진다 (#52).
 */
function renderInsertions(insertions) {
  if (!insertions || insertions.length === 0) return ''
  const byProfile = new Map()
  for (const { profile, id } of insertions) {
    if (!byProfile.has(profile)) byProfile.set(profile, [])
    byProfile.get(profile).push(id)
  }
  const lines = [...byProfile].map(
    ([, ids]) =>
      `- \`${CATALOG_LABEL}\`의 팩이 \`workflowExtensions\`로 끼운다 — ` +
      ids.map((id) => `\`${id}\``).join(' · '),
  )
  return (
    `**워크플로 파일에 없는 단계가 ${insertions.length}개 더 있다.**\n\n` +
    `${lines.join('\n')}\n\n` +
    `삽입 지점은 프로파일이 소유하므로 그 파일에서 읽는다. 워크플로 파일만 따르면\n` +
    `도메인 단계가 통째로 빠지고, 아무것도 그것을 지적하지 않는다.\n\n`
  )
}

const HARNESS_PATH = harnessPathFrom(INTO, ROOT, relative)

function renderCommand(command) {
  const front = { description: command.description.replace(/\s+/g, ' ').slice(0, 200) }
  // 워크플로는 흐름 전체를 건네므로 본문이 다르다. 다만 순서를 여기 옮겨 적지
  // 않는 원칙은 같다 — 워크플로 파일이 바뀌면 이 파일은 그대로여야 한다.
  if (command.kind === 'workflow') {
    const source = `workflows/${command.workflow}.yaml`
    return (
      `---\n${stringifyYaml(front, { lineWidth: 0 })}---\n\n` +
      `\`${source}\`를 읽고 그 순서대로 진행한다. 단계 ${command.stepCount}개다.\n\n` +
      `각 step의 \`expect\`·\`expectAnyOf\`가 전이 조건이고, \`gate\`가 가리키는\n` +
      `\`workflows/gates/*.md\`가 무엇을 봐야 하는지 정한다. 계층은 전부 필수다 —\n` +
      `건너뛰는 것이 아니라 계약 고정 단계의 \`test.<layer>.applicability\` 판정이\n` +
      `\`not-applicable\`일 때 넘어간다 (ADR-0038).\n\n` +
      `순서를 여기 옮겨 적지 않는다. 워크플로 파일이 단일 출처다.\n\n` +
      renderInsertions(command.insertions) +
      `**자동이 아닌 것.** 이 저장소에는 워크플로 실행 엔진도 증거 저장소도 없다\n` +
      `(ADR-0002). 단계 호출과 증거 기록은 사람 또는 메인 에이전트가 한다. 게이트가\n` +
      `증거를 본다고 돼 있으면 그 증거를 실제로 남겼는지 직접 확인해야 한다.\n\n` +
      `Git 작업은 이 흐름에 자동으로 붙지 않는다. \`/git-commit\`처럼 따로 부른다.\n`
    )
  }

  // 도구는 절차를 담지 않고 스크립트를 가리킨다. 스크립트가 호출 시점에 선언을 읽는다.
  if (command.kind === 'tool') {
    return (
      `---\n${stringifyYaml(front, { lineWidth: 0 })}---\n\n` +
      `\`\`\`bash\n${toolScript(command, HARNESS_PATH)}\n\`\`\`\n\n` +
      `${command.note ?? ''}\n\n` +
      `이 파일에 내용을 옮겨 적지 않는다.\n`
    )
  }

  const target =
    command.kind === 'variant'
      ? `Capability \`${command.capability}\`의 \`${command.variant}\` 변형`
      : `역할 \`${command.runner}\``

  const source =
    command.kind === 'variant'
      ? `capabilities/${command.capability}/capability.yaml`
      : CATALOG_LABEL

  return (
    `---\n${stringifyYaml(front, { lineWidth: 0 })}---\n\n` +
    `${target}을 실행한다.\n\n` +
    `계약과 절차는 \`${source}\`가 소유한다. 이 파일은 진입점일 뿐이라 내용을 복제하지 않는다.\n\n` +
    `이 커맨드는 다른 커맨드를 이어서 부르지 않는다. 다음 단계가 필요하면 사람이 다시 부른다.\n`
  )
}

// ------------------------------------------------------------------ Codex

function renderCodexAgent(agent) {
  const front = { name: agent.id, source: sourcePathOf(agent) }
  if (agent.capability) front.capability = agent.capability
  if (agent.profile) front.profile = agent.profile

  const skills = [...new Set((agent.skills ?? []).map(skillName))]
  if (skills.length > 0) front.skills = skills

  if (agent.mcpServers?.length) front.mcpServers = [...new Set(agent.mcpServers.flatMap(Object.keys))]

  return (
    `---\n${stringifyYaml(front, { lineWidth: 0 })}---\n\n` +
    `# ${agent.id} (Codex 래퍼)\n\n` +
    `${ownerLabel(agent)}의 역할이다. 원본은 \`${sourcePathOf(agent)}\`.\n\n` +
    `## 사용\n\n` +
    `1. \`${sourcePathOf(agent)}\`를 읽고 따른다.\n` +
    `2. 필요한 스킬은 \`.codex/skills/<skill>/SKILL.md\`에서 읽는다. 대형 규칙 팩은 필요한\n` +
    `   rule 파일만 추가로 연다.\n` +
    `3. 이 래퍼는 원본을 복제하지 않는다. 역할을 바꾸려면 원본을 고친다.\n`
  )
}

function renderCodexEntry({ capabilities, workflows, profiles }) {
  const capList = capabilities.map((c) => `- \`${c.id}\` — ${c.title}`).join('\n')
  const wfList = workflows.map((w) => `- \`${w.id}\` — ${w.title}`).join('\n')
  const prList = profiles.map((p) => `- \`${p.id}\` — ${p.title ?? p.id}`).join('\n')

  return (
    `# Codex Agent Harness\n\n` +
    `**이 파일은 생성물이다. 직접 편집하지 않는다.** 소스를 고치고 \`npm run generate\`를 돌린다.\n\n` +
    `## 단일 출처\n\n` +
    `| 영역 | 위치 |\n|---|---|\n` +
    `| 작업 계약 | \`capabilities/<id>/capability.yaml\` |\n` +
    `| 역할 본문 | \`capabilities/<id>/agents/\` |\n` +
    `| 팩 목록 · 스킬 | \`${CATALOG_LABEL}\` · \`${PACK_CATALOG_DIR}/skills/\` |\n` +
    `| 조정자 | \`packages/orchestrator/\` |\n` +
    `| 워크플로 | \`workflows/\` |\n` +
    `| 정책 | \`policies/\` |\n` +
    `| 어휘 | \`docs/vocabulary.md\` |\n\n` +
    `\`.codex/agents/*.toml\`은 네이티브 서브 에이전트 설정이고, \`*.md\`는 역할 안내다.\n` +
    `MCP가 필요한 작업은 해당 이름의 서브 에이전트로 호출한다. 설정 변경 후에는 새 세션에서 호출한다.\n\n` +
    `## Capability\n\n${capList}\n\n` +
    `## 워크플로\n\n${wfList}\n\n` +
    `## 프로파일\n\n${prList}\n\n` +
    `## 운용 원칙\n\n` +
    `1. 요구사항이 모호하면 \`requirements\`부터 시작해 스펙을 완결한다.\n` +
    `2. 스펙이 충분하면 \`packages/orchestrator/orchestrator.md\`를 기준으로 분해한다.\n` +
    `3. 역할 실행은 \`.codex/agents/<id>.md\`를 열고 그 \`source\` 원본을 함께 따른다.\n` +
    `4. **증거 없이 다음 단계로 가지 않는다.** 상태 플래그가 아니라 증거가 전이 근거다.\n` +
    `5. 동작 구현은 같은 계층의 \`test.<layer>.red-confirmed\` 없이 시작하지 않는다.\n` +
    `6. Git 작업은 서로 연쇄하지 않는다. 커밋·푸시·PR을 각각 명시적으로 호출한다.\n` +
    `7. 커밋·PR에 자동화 도구 출처 문구를 자동으로 넣지 않는다.\n\n` +
    `## 드리프트 방지\n\n` +
    `\`.codex/agents/*\`는 원본을 복제하지 않는다. 역할을 바꾸려면 소스를 고치고 재생성한다.\n` +
    `CI가 재생성 결과와 커밋 상태를 대조한다.\n`
  )
}

// ------------------------------------------------------------------ 출력

function emit(path, content) {
  const rel = toPosix(relative(OUT_BASE, path))
  expected.add(rel)

  const current = existsSync(path) ? readFileSync(path, 'utf8') : null
  if (current === content) return

  if (CHECK_ONLY) {
    drifted.push(rel)
    return
  }
  pendingWrites.set(path, content)
}

const permissionTable = JSON.parse(readFileSync(join(ROOT, 'tooling', 'generators', 'permissions.json'), 'utf8'))

const sources = collectSources()

// 따로 도는 스킬. 역할을 선언하지 않고 단계를 돌린다 (ADR-0055).
const executorTable = JSON.parse(readFileSync(join(ROOT, 'tooling', 'generators', 'executors.json'), 'utf8'))
const stepRunners = collectExecutors(sources.profiles, executorTable.tiers)
for (const { problem, skill, detail } of stepRunners.problems) {
  errors.push(
    problem === 'unknown-tier'
      ? `스킬 "${skill}": run.tier "${detail}"는 없는 등급이다. 있는 것: ${Object.keys(executorTable.tiers).join(' · ')}`
      : problem === 'name-collision'
        ? `스킬 "${skill}": 실행자 이름 "${detail}"가 도구가 다른 스킬과 겹친다. 도구 이름이 기호만 다르다.`
        : `스킬 "${skill}": 실행자 "${detail}"를 함께 쓰는 다른 스킬과 mcpServers 정의가 다르다.`,
  )
}
// Claude에서는 실행자가 에이전트다. 본문은 등급이 갖고, 도구와 서버는 스킬이 더한다.
const executorAgents = stepRunners.executors.map((executor) => ({
  ...executor,
  owner: 'executor',
  capability: null,
  profile: null,
  dir: ROOT,
  skills: [],
}))
// Codex에는 따로 도는 스킬이 없다. 스킬마다 그 스킬을 읽고 따르는 서브 에이전트를 낸다.
const stepAgents = stepRunners.steps.map((step) => {
  const executor = stepRunners.executors.find((e) => e.id === step.executor)
  const profile = sources.profiles.find((p) => p.id === step.profile)
  const skill = (profile?.skills ?? []).find((s) => s.id === step.skill)
  return {
    id: step.skill,
    description: skill?.description ?? executor.description,
    owner: `profile:${step.profile}`,
    capability: null,
    profile: step.profile,
    dir: packCatalogDir(ROOT),
    file: `${step.path}/SKILL.md`,
    tools: executor.tools,
    readonly: executor.readonly,
    mcpServers: executor.mcpServers,
    skills: [],
  }
})
const forkTargets = new Map(stepRunners.steps.map((step) => [step.skill, step]))
// 같은 플랫폼에 나가는 것끼리 이름이 겹치면 파일을 덮어쓴다. Claude에는 역할과 실행자가,
// Codex에는 역할과 스킬마다의 서브 에이전트가 나간다.
for (const generated of [executorAgents, stepAgents]) {
  const seen = new Set(sources.agents.map((agent) => agent.id))
  for (const { id } of generated) {
    if (seen.has(id)) {
      errors.push(`"${id}": 선언된 역할이나 다른 따로 도는 스킬과 이름이 겹친다. 이름을 바꾼다.`)
    }
    seen.add(id)
  }
}
const CAPABILITY_MAP = new Map(sources.capabilities.map((c) => [c.id, c]))
const { agents, skills } = sources

for (const [platform, config] of Object.entries(platforms)) {
  if (platform.startsWith('$') || !config.enabled) continue
  const out = (...parts) => join(OUT_BASE, config.outputDir, ...parts)
  refuseEscapingOutput(join(OUT_BASE, config.outputDir))

  if (platform === 'claude') {
    for (const agent of [...agents, ...executorAgents]) {
      emit(out(config.agentDir, `${agent.id}.md`), renderClaudeAgent(agent, config))
    }
    if (config.commandDir) {
      for (const command of sources.commands) {
        emit(out(config.commandDir, `${command.name}.md`), renderCommand(command))
      }
    }
    for (const [name, dir] of skills) {
      for (const { rel, path } of skillFiles(dir)) {
        const text = readFileSync(path, 'utf8')
        // 따로 도는 스킬은 머리에 실행자를 적는다. 원본은 플랫폼을 모른다.
        if (rel !== config.skillFile || !forkTargets.has(name)) {
          emit(out(config.skillDir, name, rel), text)
          continue
        }
        const target = forkTargets.get(name)
        const forked = withForkFrontmatter(text, target.executor, { manual: target.run.manual === true })
        if (forked.error) {
          errors.push(
            forked.error === 'no-frontmatter'
              ? `스킬 "${name}": run을 달았는데 SKILL.md에 frontmatter가 없다.`
              : `스킬 "${name}": SKILL.md가 context · agent · background · disable-model-invocation을 직접 적고 있다. run이 정한다.`,
          )
          continue
        }
        emit(out(config.skillDir, name, rel), forked.text)
      }
    }

  } else if (platform === 'codex') {
    const mcpPath = out('config.toml')
    refuseEscapingOutput(mcpPath)
    try {
      const current = existsSync(mcpPath) ? readFileSync(mcpPath, 'utf8') : ''
      emit(mcpPath, mergeCodexMcp(current, renderCodexMcp([...agents, ...stepAgents])))
    } catch (error) {
      errors.push(error.message)
    }
    const codexAgents = [...agents, ...stepAgents]
    const serverNames = [...new Set(codexAgents.flatMap((agent) => (agent.mcpServers ?? []).flatMap(Object.keys)))]
    for (const agent of codexAgents) {
      emit(out(config.agentDir, `${agent.id}.md`), renderCodexAgent(agent))
      const manifest = agent.capability
        ? `capabilities/${agent.capability}/capability.yaml`
        : agent.profile ? CATALOG_LABEL : 'packages/orchestrator/orchestrator.yaml'
      emit(out(config.agentDir, `${agent.id}.toml`), renderCodexAgentConfig(agent, {
        source: sourcePathOf(agent), manifest, harnessPath: HARNESS_PATH, serverNames,
      }))
    }
    for (const [name, dir] of skills) {
      for (const { rel, path } of skillFiles(dir)) emit(out(config.skillDir, name, rel), readFileSync(path, 'utf8'))
    }
    emit(out('AGENTS.md'), renderCodexEntry(sources))
    emit(
      out('README.md'),
      `# .codex — 생성된 미러\n\n` +
        `**이 디렉터리는 생성물이다. 직접 편집하지 않는다.** 진입점은 \`.codex/AGENTS.md\`.\n\n` +
        `- \`agents/*.toml\` — Codex가 실제로 불러오는 네이티브 서브 에이전트와 역할별 MCP 설정이다.\n` +
        `- \`agents/*.md\` — 역할 안내. 본문은 각 \`source\`가 가리키는 소스가 단일 출처다.\n` +
        `- \`skills/\` — \`SKILL.md\` 미러. 규칙 팩은 \`rules/\` 하위까지 그대로 옮긴다.\n` +
        `- \`rules/permissions.rules\` — 승인·금지 명령을 Codex 런타임에 투영한 생성 규칙이다.\n\n` +
        `- \`config.toml\` — MCP 서버 설정. 하네스 관리 블록만 생성하며 나머지 설정은 보존한다.\n\n` +
        `수정은 \`capabilities/\`·\`${PACK_CATALOG_DIR}/\`·\`packages/orchestrator/\`에서 하고\n` +
        `\`npm run generate\`를 돌린다. CI가 재생성 결과와 커밋 상태를 대조한다.\n`,
    )
  } else {
    errors.push(`플랫폼 "${platform}"이 켜져 있지만 렌더러가 없다.`)
  }

  // 승인 선언을 이 플랫폼의 permission 런타임으로 투영한다 (ADR-0015). 이 저장소에는
  // 런타임이 없지만 플랫폼에는 있다 — 여기가 실제 강제를 얻는 유일한 자리다.
  // 투영 대상이 없는 플랫폼은 건너뛴다. 사유는 permissions.json이 갖고 있고, 사유
  // 없이 비어 있으면 아래 findUndeclaredPlatforms가 잡는다.
  if (!config.permissionFile) continue
  for (const { key, problem } of findPermissionMismatches(CAPABILITY_MAP, permissionTable, platform)) {
    errors.push(
      problem === 'unprojected'
        ? `${key}: requiresApproval인데 permissions.json에 "${platform}" 명령 패턴이 없다. 선언이 그 플랫폼의 런타임에 도달하지 않는다.`
        : `permissions.json의 "${key}": 그런 변형이 없거나 승인을 요구하지 않는다. 표가 오래됐다.`,
    )
  }
  try {
    emit(
      out(config.permissionFile),
      renderPermissionFile(
        config.permissionFormat,
        buildSettings(CAPABILITY_MAP, permissionTable, platform),
      ),
    )
  } catch (error) {
    errors.push(`플랫폼 "${platform}"의 ${error.message}`)
  }
}

// 켜져 있는데 투영도 안 하고 사유도 없는 플랫폼. 투영하지 않는 것 자체는 정당할 수
// 있고, 조용한 것이 문제다 — 사유가 없으면 그 플랫폼에서 승인이 강제되지 않는다는
// 사실을 아무도 모른다.
for (const name of findUndeclaredPlatforms(platforms, permissionTable)) {
  errors.push(
    `플랫폼 "${name}": permissionFile도 없고 permissions.json의 unprojected에도 없다. ` +
      `투영하지 않을 거면 왜인지 적어라 — 승인이 강제되지 않는다는 사실이 조용히 묻힌다.`,
  )
}

// 선언·렌더·병합 검증이 모두 끝나기 전에는 어떤 생성물도 바꾸지 않는다.
// 실패한 출력이 expected에서 빠져도 정리 단계가 기존 개인 설정을 지우지 못하게 한다.
if (errors.length > 0) {
  console.error('\n오류:')
  for (const message of errors) console.error(`  ✗ ${message}`)
  process.exit(1)
}
for (const [path, content] of pendingWrites) {
  mkdirSync(dirname(path), { recursive: true })
  writeFileSync(path, content)
  written.push(toPosix(relative(OUT_BASE, path)))
}

// ------------------------------------------------- 고아 정리
// 생성 집합에 없는데 관리 디렉터리에 남아 있는 파일. 이름이 바뀐 역할의 옛 파일이
// 그대로 남으면 플랫폼이 그걸 계속 읽는다.

const unmanaged = []

if (INTO) {
  // 소비 저장소는 자기 역할·스킬을 가질 수 있다. **생성 집합에 없다고 지우지 않는다** —
  // 지난번에 우리가 놓은 것만 지운다 (ADR-0040).
  const manifestPath = join(INTO, MANIFEST_PATH)
  refuseEscapingOutput(dirname(manifestPath))
  // 손으로 고칠 파일이다 — ADR-0040이 고치지 말라고 적어 둔 것이 그 증거다. 여기서
  // 죽으면 다시 내서 고칠 길까지 막힌다. 조용히 넘기지는 않는다.
  let previous = {}
  if (existsSync(manifestPath)) {
    try {
      previous = JSON.parse(readFileSync(manifestPath, 'utf8'))
    } catch (error) {
      console.warn(`매니페스트를 읽지 못했다 — 이번엔 아무것도 지우지 않고 다시 쓴다.`)
      console.warn(`  ${MANIFEST_PATH}: ${String(error.message).split('\n')[0]}`)
    }
  }
  const emitted = [...expected]

  for (const rel of findStaleMirrorFiles(emitted, previous, INTO)) {
    const path = join(INTO, rel)
    if (!existsSync(path)) continue
    orphans.push(rel)
    if (!CHECK_ONLY) rmSync(path)
  }

  const present = []
  for (const [platform, config] of Object.entries(platforms)) {
    if (platform.startsWith('$') || !config.enabled) continue
    for (const sub of [config.agentDir, config.skillDir, config.commandDir, 'rules'].filter(Boolean)) {
      for (const path of listFiles(join(INTO, config.outputDir, sub))) present.push(toPosix(relative(INTO, path)))
    }
  }
  unmanaged.push(...findUnmanagedFiles(present, emitted, previous))

  if (!CHECK_ONLY) {
    const version = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8')).version
    mkdirSync(dirname(manifestPath), { recursive: true })
    writeFileSync(manifestPath, `${JSON.stringify(buildManifest({ version, files: emitted }), null, 2)}\n`)
  }
} else {
  for (const [platform, config] of Object.entries(platforms)) {
    if (platform.startsWith('$') || !config.enabled) continue
    // 커맨드도 본다. 빠져 있어서 수동 역할이 사라진 뒤에도 그 커맨드가 남아 없는 역할을
    // 부르라고 안내했다 (ADR-0057).
    for (const sub of [config.agentDir, config.skillDir, config.commandDir, 'rules'].filter(Boolean)) {
      for (const path of listFiles(join(ROOT, config.outputDir, sub))) {
        const rel = toPosix(relative(ROOT, path))
        if (expected.has(rel)) continue
        orphans.push(rel)
        if (!CHECK_ONLY) rmSync(path)
      }
    }
  }
}

// ------------------------------------------------------------------ 보고

console.log(
  `소스: 에이전트 ${agents.length}, 스킬 ${skills.size}, ` +
    `Capability ${sources.capabilities.length}, 워크플로 ${sources.workflows.length}`,
)

if (unmanaged.length > 0) {
  // 지우지 않는다. 저장소가 일부러 둔 것일 수 있고 그 판단은 저장소가 한다.
  console.log(`\n하네스가 관리하지 않는 파일 ${unmanaged.length}개 — 손대지 않는다:`)
  for (const rel of unmanaged) console.log(`  · ${rel}`)
  console.log('  손으로 복사한 것이면 이제 하네스가 내는 것으로 바뀌었는지 본다 (ADR-0040)')
}

if (CHECK_ONLY) {
  if (drifted.length + orphans.length > 0) {
    if (drifted.length > 0) {
      console.error(`\n드리프트 ${drifted.length}건 — 생성 결과가 커밋 상태와 다르다:`)
      for (const path of drifted) console.error(`  ✗ ${path}`)
    }
    if (orphans.length > 0) {
      console.error(`\n고아 ${orphans.length}건 — 소스에 대응이 없는 생성물:`)
      for (const path of orphans) console.error(`  ✗ ${path}`)
    }
    console.error('\n`npm run generate`로 다시 생성하고 커밋해라. 미러를 직접 편집하지 않는다.')
    process.exit(1)
  }
  console.log('드리프트 없음.')
} else {
  if (written.length === 0 && orphans.length === 0) console.log('변경 없음.')
  for (const path of written) console.log(`  wrote   ${path}`)
  for (const path of orphans) console.log(`  removed ${path}`)
}

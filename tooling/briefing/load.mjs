// 브리핑과 기록 명령이 함께 쓰는 읽기.
//
// 둘 다 같은 선언과 같은 증거 파일을 본다. 따로 읽으면 한쪽만 고쳐졌을 때 브리핑이
// "없다"고 말한 자리에 기록 명령이 적는다 — 읽는 길을 하나로 둔다 (ADR-0052).

import { readFileSync, readdirSync, existsSync } from 'node:fs'
import { join, dirname, basename, relative, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parse as parseYaml } from 'yaml'
import { walk } from '../walk.mjs'
import { applyPacks, findPackProblems, describePackProblem, chosenPacks } from '../validators/profile-packs.mjs'
import { readPackCatalog } from '../validators/pack-catalog.mjs'

export const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..')

// 이 도구는 검증 안 된 선언을 읽는다 — 고치는 중에 부르는 것이 정상 사용이다.
// 그래서 스키마가 보장한다고 가정하지 않고, 깨진 파일에는 스택 대신 어디가 깨졌는지 낸다.
export const readYaml = (path) => {
  try {
    return parseYaml(readFileSync(path, 'utf8'))
  } catch (error) {
    console.error(`YAML을 읽지 못했다: ${relative(ROOT, path)}`)
    console.error(`  ${error.message.split('\n')[0]}`)
    process.exit(1)
  }
}

// 검증기와 같은 재귀 탐색을 쓴다. 한 겹만 보면 중첩된 capability를 못 찾고, 워크플로가
// 그것을 가리키면 검증은 통과하는데 브리핑에서만 조용히 사라진다 (#92 리뷰).
export function loadCapabilities() {
  const map = new Map()
  for (const path of walk(join(ROOT, 'capabilities'), (p) => basename(p) === 'capability.yaml')) {
    const doc = readYaml(path)
    if (doc?.id) map.set(doc.id, doc)
  }
  return map
}

// 소비 저장소 프로파일은 ROOT 밖에 있다 — 하네스가 `.agent-harness/harness/`이면
// 프로파일은 그 한 단계 위다. 걷어서는 못 찾으므로 경로로 받는다 (ADR-0035).
//
// 검증기와 달리 `examples/consumer-repo`를 읽지 않는다. 검증기는 스키마가 실제 소비
// 설정을 표현할 수 있는지 보려고 읽지만, 브리핑은 **지금 이 저장소에서 무엇을 할지**를
// 낸다 — 예시의 명령을 보여주면 돌리면 안 되는 명령을 돌리라고 말하게 된다.
// 소비 저장소가 먼저다. `testing.layers`는 "같은 계층의 domain 기본값을 전체 대체"하고
// (`docs/consumer-profile.md`) 명령은 저장소가 소유한다 — 도메인을 먼저 보면 그 규칙이
// 뒤집힌다. 순서를 반대로 뒀다가 예시 저장소의 파일 패턴이 도메인 것에 가려졌다.
export function loadProfiles(extra) {
  // 같은 파일을 두 번 주면 앞의 것이 이기지만 두 번 읽는다.
  const paths = [...new Set([...extra, ...walk(join(ROOT, 'profiles'), (p) => basename(p) === 'profile.yaml')])]
  const loaded = paths.map((path) => ({ path, profile: readYaml(path) })).filter(({ profile }) => profile)
  const profiles = loaded.map(({ profile }) => profile)
  const catalogs = loaded
    .map(({ path, profile }) => ({ profile, catalog: readPackCatalog(path) }))
    .filter(({ catalog }) => catalog)
  // 저장소가 고른 팩만 도메인 프로파일에 더한다 (ADR-0051).
  for (const problem of findPackProblems({ catalogs, profiles })) {
    if (problem.problem === 'unknown-pack') console.error(`경고: ${describePackProblem(problem)}`)
  }
  const chosen = chosenPacks(profiles) ?? []
  return loaded.map(({ path, profile }) => applyPacks(profile, readPackCatalog(path), chosen))
}

export function workflowIds() {
  return readdirSync(join(ROOT, 'workflows'))
    .filter((n) => n.endsWith('.yaml') || n.endsWith('.yml'))
    .map((n) => basename(n).replace(/\.ya?ml$/, ''))
}

/** 워크플로 파일의 경로. 없으면 undefined. */
export function workflowPath(workflowId) {
  return ['yaml', 'yml'].map((ext) => join(ROOT, 'workflows', `${workflowId}.${ext}`)).find(existsSync)
}

/** 어휘가 등록한 증거. 못 읽으면 undefined — 어휘 없이도 모양은 볼 수 있다. */
export function loadEvidenceVocabulary() {
  try {
    return JSON.parse(readFileSync(join(ROOT, 'packages', 'manifest-contracts', 'vocabulary.json'), 'utf8'))
      .evidence
  } catch {
    return undefined
  }
}

/**
 * 증거가 있는 곳. `--profile`이 소비 저장소를 가리키면 거기가 주 체크아웃이다 —
 * 일은 그 저장소에서 하고 증거도 그 옆에 쌓인다(ADR-0018). ROOT만 보면 소비
 * 저장소에서 흐름을 돌리는 내내 "대조하지 않았다"만 나온다.
 */
export function evidenceRoot(profilePaths) {
  for (const value of profilePaths) {
    const marker = `${sep}.agent-harness${sep}`
    const at = resolve(value).lastIndexOf(marker)
    if (at !== -1) return resolve(value).slice(0, at)
  }
  return ROOT
}

// 발급은 정하지 않는다(execution-state). 읽는 쪽이 찾는 방법만 정한다 — ADR-0033 결정 3.
export function resolveRun(requested, base) {
  const dir = join(base, '.harness', 'runs')
  if (requested) return { runId: requested }
  if (!existsSync(dir)) return { runId: null }
  const runs = readdirSync(dir).filter((n) => !n.startsWith('.'))
  if (runs.length === 1) return { runId: runs[0] }
  if (runs.length === 0) return { runId: null }
  // "가장 최근"을 고르지 않는다. 틀리면 다른 흐름의 증거로 통과했다고 말하게 된다.
  return { runId: null, ambiguous: runs }
}

/** 그 흐름의 증거 파일. */
export const evidencePath = (base, runId) => join(base, '.harness', 'runs', runId, 'evidence.yaml')

/**
 * `--profile <경로>`를 모은다. 여러 번 줄 수 있다.
 *
 * @param {string[]} args
 * @returns {{paths: string[], used: Set<number>}}
 */
export function profileArgs(args) {
  const paths = []
  const used = new Set()
  for (let i = 0; i < args.length; i += 1) {
    if (args[i] !== '--profile') continue
    const value = args[i + 1]
    if (!value || value.startsWith('-')) {
      console.error('--profile 뒤에 경로가 없다.')
      process.exit(2)
    }
    if (!existsSync(value)) {
      console.error(`--profile ${value} 가 없다.`)
      process.exit(2)
    }
    paths.push(value)
    used.add(i).add(i + 1)
    i += 1
  }
  return { paths, used }
}

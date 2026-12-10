// 브리핑과 기록 명령이 함께 쓰는 읽기 (ADR-0052).

import { readFileSync, readdirSync, existsSync, realpathSync } from 'node:fs'
import { join, dirname, basename, relative, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parse as parseYaml } from 'yaml'
import { walk } from '../walk.mjs'
import { applyPacks, findPackProblems, describePackProblem, chosenPacks } from '../validators/profile-packs.mjs'
import { readPackCatalog, baseProfile } from '../validators/pack-catalog.mjs'

export const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..')

// 검증 안 된 선언도 읽는다 — 깨진 파일에는 스택 대신 어디가 깨졌는지 낸다.
export const readYaml = (path) => {
  try {
    return parseYaml(readFileSync(path, 'utf8'))
  } catch (error) {
    console.error(`YAML을 읽지 못했다: ${relative(ROOT, path)}`)
    console.error(`  ${error.message.split('\n')[0]}`)
    process.exit(1)
  }
}

// 검증기와 같은 재귀 탐색을 쓴다 — 한 겹만 보면 중첩된 capability가 조용히 빠진다.
export function loadCapabilities() {
  const map = new Map()
  for (const path of walk(join(ROOT, 'capabilities'), (p) => basename(p) === 'capability.yaml')) {
    const doc = readYaml(path)
    if (doc?.id) map.set(doc.id, doc)
  }
  return map
}

// 프로파일은 경로로 받는다 (ADR-0035). `examples/consumer-repo`는 읽지 않고, 소비 저장소가 도메인보다 먼저다.
export function loadProfiles(extra) {
  const repository = [...new Set(extra)].map(readYaml).filter(Boolean)
  // 팩 목록의 `base`에 저장소가 고른 팩만 더한다 (ADR-0051 · ADR-0059).
  const catalog = readPackCatalog(ROOT)
  const base = baseProfile(catalog)
  if (!base) return repository
  for (const problem of findPackProblems({ catalogs: [{ profile: base, catalog }], profiles: repository })) {
    if (problem.problem === 'unknown-pack') console.error(`경고: ${describePackProblem(problem)}`)
  }
  return [...repository, applyPacks(base, catalog, chosenPacks(repository) ?? [])]
}

export function workflowIds() {
  return readdirSync(join(ROOT, 'workflows'))
    .filter((n) => n.endsWith('.yaml') || n.endsWith('.yml'))
    .map((n) => basename(n).replace(/\.ya?ml$/, ''))
}

export function workflowPath(workflowId) {
  return ['yaml', 'yml'].map((ext) => join(ROOT, 'workflows', `${workflowId}.${ext}`)).find(existsSync)
}

/** 어휘가 등록한 증거. 못 읽으면 undefined. */
export function loadEvidenceVocabulary() {
  try {
    return JSON.parse(readFileSync(join(ROOT, 'packages', 'manifest-contracts', 'vocabulary.json'), 'utf8'))
      .evidence
  } catch {
    return undefined
  }
}

/** 증거가 있는 곳. `--profile`이 소비 저장소를 가리키면 거기가 주 체크아웃이다 (ADR-0018). */
export function evidenceRoot(profilePaths) {
  for (const value of profilePaths) {
    const marker = `${sep}.agent-harness${sep}`
    const at = resolve(value).lastIndexOf(marker)
    if (at !== -1) return resolve(value).slice(0, at)
  }
  return ROOT
}

// 읽는 쪽이 흐름을 찾는 방법 (ADR-0033).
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

/** 증거가 있는 저장소를 부른 자리 기준의 상대 경로로 보인다. @returns {string} */
export function shownEvidenceRoot(base, from) {
  const ok = (v) => typeof v === 'string' && v !== ''
  if (!ok(base) || !ok(from)) return ''
  return relative(real(from), real(base)).split(sep).join('/') || '.'
}

// 한쪽만 심볼릭 링크를 지난 경로면 같은 폴더가 다른 경로로 나온다. 없는 경로는 있는 조상까지만 푼다.
function real(path) {
  const full = resolve(path)
  try {
    return realpathSync(full)
  } catch {
    const parent = dirname(full)
    return parent === full ? full : join(real(parent), basename(full))
  }
}

export const evidencePath = (base, runId) => join(base, '.harness', 'runs', runId, 'evidence.yaml')

/**
 * `--profile <경로>`를 모은다. 여러 번 줄 수 있다.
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

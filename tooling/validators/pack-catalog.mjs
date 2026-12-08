// 팩 목록 파일을 읽는다. 판정은 profile-packs.mjs에 있다 (ADR-0051).

import { readFileSync, existsSync, readdirSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { parse as parseYaml } from 'yaml'

export const PACK_CATALOG_FILE = 'packs.yaml'

/** 프로파일 파일 옆의 팩 목록 경로. */
export function packCatalogPath(profilePath) {
  return join(dirname(profilePath), PACK_CATALOG_FILE)
}

/**
 * 프로파일 옆의 팩 목록. 없거나 못 읽으면 null — 깨진 목록을 알리는 일은 검증기가 한다.
 *
 * @param {string} profilePath profile.yaml 경로
 */
export function readPackCatalog(profilePath) {
  const path = packCatalogPath(profilePath)
  if (!existsSync(path)) return null
  try {
    const doc = parseYaml(readFileSync(path, 'utf8'))
    return doc !== null && typeof doc === 'object' && !Array.isArray(doc) ? doc : null
  } catch {
    return null
  }
}

const SKIP = new Set(['node_modules', '.git', '.agent-harness', 'dist', 'build', 'Pods'])

/**
 * 저장소의 package.json들에 있는 의존성 이름. 워크스페이스를 따라가지 않고 얕게 훑는다 —
 * 제안에 쓰는 것이라 놓쳐도 사람이 적으면 된다.
 *
 * @param {string} repo
 * @param {number} depth 루트에서 몇 단계 아래까지 보는가
 * @returns {Set<string>}
 */
export function repositoryDependencies(repo, depth = 3) {
  const names = new Set()
  const visit = (dir, left) => {
    const manifest = join(dir, 'package.json')
    if (existsSync(manifest)) {
      try {
        const doc = JSON.parse(readFileSync(manifest, 'utf8'))
        for (const field of ['dependencies', 'devDependencies', 'peerDependencies']) {
          for (const name of Object.keys(doc?.[field] ?? {})) names.add(name)
        }
      } catch {
        // 깨진 package.json은 건너뛴다. 초기 설정이 고칠 일이 아니다.
      }
    }
    if (left === 0) return
    let entries = []
    try {
      entries = readdirSync(dir, { withFileTypes: true })
    } catch {
      return
    }
    for (const entry of entries) {
      if (!entry.isDirectory() || entry.name.startsWith('.') || SKIP.has(entry.name)) continue
      visit(join(dir, entry.name), left - 1)
    }
  }
  visit(repo, depth)
  return names
}

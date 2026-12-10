// 팩 목록 파일을 읽는다. 판정은 profile-packs.mjs에 있다 (ADR-0051).

import { readFileSync, existsSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { parse as parseYaml } from 'yaml'

export const PACK_CATALOG_DIR = 'packs'
export const PACK_CATALOG_FILE = 'packs.yaml'

/** 팩 목록의 스킬 · 지식 문서가 놓인 디렉터리. */
export function packCatalogDir(root) {
  return join(root, PACK_CATALOG_DIR)
}

export function packCatalogPath(root) {
  return join(packCatalogDir(root), PACK_CATALOG_FILE)
}

/** 팩 목록. 없거나 못 읽으면 null. */
export function readPackCatalog(root) {
  const path = packCatalogPath(root)
  if (!existsSync(path)) return null
  try {
    const doc = parseYaml(readFileSync(path, 'utf8'))
    return doc !== null && typeof doc === 'object' && !Array.isArray(doc) ? doc : null
  } catch {
    return null
  }
}

/**
 * 팩을 하나도 고르지 않아도 놓이는 것. `kind: 'domain'`은 파일에 적는 값이 아니라 내부 표지다.
 * @param {{namespace?: string, base?: object} | null} catalog
 */
export function baseProfile(catalog) {
  if (!catalog || typeof catalog.namespace !== 'string') return null
  const base = catalog.base !== null && typeof catalog.base === 'object' && !Array.isArray(catalog.base) ? catalog.base : {}
  return {
    schemaVersion: 1,
    id: catalog.namespace,
    kind: 'domain',
    namespace: catalog.namespace,
    title: '팩 목록',
    ...base,
  }
}

const SKIP = new Set(['node_modules', '.git', '.agent-harness', 'dist', 'build', 'Pods'])

/** 저장소의 package.json들에 있는 의존성 이름. 워크스페이스를 따라가지 않고 얕게 훑는다. */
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
        // 깨진 package.json은 건너뛴다.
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

// 팩 목록 파일을 읽는다. 판정은 profile-packs.mjs에 있다 (ADR-0051).
//
// 목록은 하네스에 하나다 — `packs/packs.yaml`. 전에는 도메인 프로파일 옆에 있었고
// 프로파일마다 하나씩 둘 수 있었다. 프로파일 파일이 사라져서 자리가 하나로 줄었다 (ADR-0059).

import { readFileSync, existsSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { parse as parseYaml } from 'yaml'

export const PACK_CATALOG_DIR = 'packs'
export const PACK_CATALOG_FILE = 'packs.yaml'

/** 팩 목록의 스킬 · 지식 문서가 놓인 디렉터리. */
export function packCatalogDir(root) {
  return join(root, PACK_CATALOG_DIR)
}

/** 팩 목록 경로. */
export function packCatalogPath(root) {
  return join(packCatalogDir(root), PACK_CATALOG_FILE)
}

/**
 * 팩 목록. 없거나 못 읽으면 null — 깨진 목록을 알리는 일은 검증기가 한다.
 *
 * @param {string} root 하네스 루트
 */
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
 * 팩을 하나도 고르지 않아도 놓이는 것. 목록의 `base`를, 팩을 더할 수 있는 문서 모양으로
 * 돌려준다 — 생성기 · 검증기 · 브리핑이 전에 팩 목록을 읽던 자리에서 이것을 읽는다.
 *
 * `kind: 'domain'`은 파일에 적는 값이 아니다. "팩이 더해지는 쪽"을 가리키는 내부 표지다.
 *
 * @param {{namespace?: string, base?: object} | null} catalog
 * @returns {object | null}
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

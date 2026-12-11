// 지금 작업 트리의 트리 SHA를 낸다 (ADR-0064).
// 임시 인덱스에 작업 트리를 담는다 — 추적 안 된 파일은 들어가고 무시되는 파일(`.harness/` 등)은 빠진다.

import { execFileSync } from 'node:child_process'
import { mkdtempSync, realpathSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { isAbsolute, join, posix } from 'node:path'

/** 역할이 실행 중에 적는 메모리 자리. 트리에 넣지 않는다. */
export const MEMORY_PATHS = ['.claude/agent-memory', '.claude/agent-memory-local']

/** 어느 트리의 것인지 적어야 하는 증거. */
export const TREE_KINDS = ['test.final.result', 'review-verdict']

/** 작업 트리를 임시 인덱스에 담고 `use(git, hasHead)`를 부른다. 실패하면 한 줄 이유를 낸다. */
function inTempIndex(root, use) {
  let dir = null
  try {
    dir = mkdtempSync(join(tmpdir(), 'harness-tree-'))
    const env = { ...process.env, GIT_INDEX_FILE: join(dir, 'index') }
    const git = (...args) =>
      execFileSync('git', args, { cwd: root, env, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] })
    let hasHead = true
    try {
      git('read-tree', 'HEAD')
    } catch {
      // 첫 커밋 전이다. 빈 인덱스에서 시작한다.
      hasHead = false
    }
    // 역할의 메모리는 제품 변경이 아니다 — 추적되는 저장소에서도 뺀다.
    git('add', '-A', '--', ':(top)', ...MEMORY_PATHS.map((path) => `:(top,exclude,glob)**/${path}/**`))
    return use(git, hasHead)
  } catch (error) {
    const message = String(error?.stderr || error?.message || error).trim().split('\n')[0]
    return { error: message || 'git을 돌리지 못했다' }
  } finally {
    // 정리가 실패해도 위에서 낸 결과나 이유를 가리지 않는다.
    try {
      if (dir) rmSync(dir, { recursive: true, force: true })
    } catch {
      // 임시 폴더가 남는다. 결과에는 영향이 없다.
    }
  }
}

/** @returns {{tree: string} | {error: string}} */
export function workingTreeSha(root) {
  return inTempIndex(root, (git) => {
    const tree = git('write-tree').trim()
    return /^[0-9a-f]{40,64}$/.test(tree) ? { tree } : { error: `트리 SHA가 아니다: ${tree}` }
  })
}

/**
 * HEAD와 다른 파일의 경로(`root` 기준). 이름을 바꾼 파일은 옛 경로와 새 경로 둘 다다.
 * @returns {{files: string[]} | {error: string}}
 */
export function workingTreeChanges(root) {
  return inTempIndex(root, (git, hasHead) => {
    // 첫 커밋 전에는 HEAD가 없어 인덱스에 든 것이 전부 변경이다.
    const raw = hasHead
      ? git('diff', '--cached', '--name-only', '--no-renames', '--relative', '--ignore-submodules=none', '-z')
      : git('ls-files', '--cached', '-z')
    return { files: [...new Set(raw.split('\0').filter(Boolean))].sort() }
  })
}

/**
 * 적힌 트리와 지금 트리를 견준다.
 * @returns {null | 'same' | 'different' | 'missing'}
 */
export function compareTree(record, current) {
  if (!record || !TREE_KINDS.includes(record.kind)) return null
  if (typeof record.tree !== 'string' || record.tree === '') return 'missing'
  if (typeof current !== 'string' || current === '') return null
  return record.tree === current ? 'same' : 'different'
}

/**
 * `root`가 저장소 최상위인지와 `paths` 가운데 HEAD에 파일로 있는 것. 인덱스를 건드리지 않는다.
 * @param {string} root
 * @param {string[]} paths root 기준 상대 경로
 * @returns {{topLevel: boolean, committed: string[]} | {error: string}}
 */
export function headFacts(root, paths) {
  try {
    const git = (...args) =>
      execFileSync('git', ['--literal-pathspecs', ...args], { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] })
    const top = git('rev-parse', '--show-toplevel').replace(/\r?\n$/, '')
    const topLevel = realpathSync(top) === realpathSync(root)
    // 저장소 밖 경로를 주면 git이 실패하므로 미리 뺀다.
    const inside = (Array.isArray(paths) ? paths : []).filter(
      (path) => typeof path === 'string' && path !== '' && !isAbsolute(path) && !/^[A-Za-z]:/.test(path) &&
        !posix.normalize(path).split('/').includes('..'),
    )
    let hasHead = true
    try {
      git('rev-parse', '--verify', '-q', 'HEAD^{commit}')
    } catch (error) {
      // 종료 코드 1은 첫 커밋 전이다. 그 밖은 확인 실패다.
      if (error?.status !== 1) throw error
      hasHead = false
    }
    if (!hasHead || inside.length === 0) return { topLevel, committed: [] }
    // 링크는 가리키는 곳이 바뀌어도 변경으로 잡히지 않으므로 보통 파일만 센다.
    const listed = new Set(
      git('ls-tree', '-r', '-z', 'HEAD', '--', ...inside).split('\0').filter(Boolean)
        .map((entry) => entry.match(/^(\d+) \S+ \S+\t([\s\S]*)$/))
        .filter((m) => m && (m[1] === '100644' || m[1] === '100755'))
        .map((m) => m[2]),
    )
    return { topLevel, committed: inside.filter((path) => listed.has(path)) }
  } catch (error) {
    const message = String(error?.stderr || error?.message || error).trim().split('\n')[0]
    return { error: message || 'git을 돌리지 못했다' }
  }
}

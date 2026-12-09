// 지금 작업 트리의 트리 SHA를 낸다 (ADR-0064).
//
// 최종 검증과 판정은 "어느 트리에서 한 것인가"를 적어야 한다 (ADR-0043). 그 값을 역할이
// 셸 한 줄로 구하게 했더니 — 임시 인덱스를 잡고 read-tree · add · write-tree — 실제 실행에서
// 그 명령이 권한에 막혀 값 없이 판정이 나갔다. 적는 도구가 직접 구한다.
//
// 인덱스를 건드리지 않는다. 임시 인덱스에 작업 트리를 담는다 — 추적 안 된 파일은 들어가고
// 무시되는 파일(`.harness/` 등)은 빠진다. 그래서 증거를 적어도 값이 바뀌지 않는다.
// 커밋돼 있고 작업 트리가 깨끗하면 `git rev-parse HEAD^{tree}`와 같다.

import { execFileSync } from 'node:child_process'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

/** 역할이 실행 중에 적는 메모리 자리. 트리에 넣지 않는다. */
export const MEMORY_PATHS = ['.claude/agent-memory', '.claude/agent-memory-local']

/** 어느 트리의 것인지 적어야 하는 증거. */
export const TREE_KINDS = ['test.final.result', 'review-verdict']

/**
 * @param {string} root 저장소 안의 폴더
 * @returns {{tree: string} | {error: string}}
 */
export function workingTreeSha(root) {
  let dir = null
  try {
    dir = mkdtempSync(join(tmpdir(), 'harness-tree-'))
    const env = { ...process.env, GIT_INDEX_FILE: join(dir, 'index') }
    const git = (...args) =>
      execFileSync('git', args, { cwd: root, env, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim()
    try {
      git('read-tree', 'HEAD')
    } catch {
      // 첫 커밋 전이다. 빈 인덱스에서 시작한다.
    }
    // 역할의 메모리는 제품 변경이 아니다. 판정 역할이 메모리에 적는 것만으로 "최종 검증 뒤에
    // 무엇인가 바뀌었다"가 되면 안 된다. 추적되는 저장소에서도 뺀다.
    git('add', '-A', '--', ':(top)', ...MEMORY_PATHS.map((path) => `:(top,exclude,glob)**/${path}/**`))
    const tree = git('write-tree')
    return /^[0-9a-f]{40,64}$/.test(tree) ? { tree } : { error: `트리 SHA가 아니다: ${tree}` }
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

/**
 * 적힌 트리와 지금 트리를 견준다. 막지 않고 말한다.
 *
 * @param {{kind?: string, tree?: string} | null | undefined} record
 * @param {string | null | undefined} current
 * @returns {null | 'same' | 'different' | 'missing'}
 */
export function compareTree(record, current) {
  if (!record || !TREE_KINDS.includes(record.kind)) return null
  if (typeof record.tree !== 'string' || record.tree === '') return 'missing'
  if (typeof current !== 'string' || current === '') return null
  return record.tree === current ? 'same' : 'different'
}

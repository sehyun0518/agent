// 생성물을 소비 저장소에 낼 때 무엇이 하네스 것인지 기록한다 (ADR-0040).

import { resolve, sep } from 'node:path'

/** 소비 저장소에 두는 매니페스트 경로. 프로파일 옆이다. */
export const MANIFEST_PATH = '.agent-harness/generated.json'

/** 경로를 POSIX 구분자로 맞춘다. 매니페스트가 플랫폼을 건너다니므로 기록 · 읽기 양쪽 다 통과시킨다. */
export function toPosix(path) {
  return String(path).replace(/\\/g, '/')
}

function manifestFiles(previous) {
  const files = previous?.files
  return Array.isArray(files) ? files : []
}

/** 상대 경로가 기준(절대 경로) 밖으로 나가는가. 지우기 전에 매니페스트 항목을 이것으로 거른다. */
export function escapesBase(base, rel) {
  const target = resolve(base, rel)
  return target !== base && !target.startsWith(base.endsWith(sep) ? base : base + sep)
}

/**
 * 지난번에 우리가 놓은 것 중 이번에 안 낸 것만 지울 대상으로 고른다. 매니페스트에 없는 파일은 손대지 않는다.
 *
 * @param {{files?: string[]}} previous 지난번 매니페스트
 * @param {string} [base] 소비 저장소 절대 경로. 주면 밖으로 나가는 항목을 뺀다
 */
export function findStaleMirrorFiles(emitted, previous, base) {
  const now = new Set((emitted ?? []).map(toPosix))
  return manifestFiles(previous)
    .map(toPosix)
    .filter((path) => !now.has(path))
    .filter((path) => !base || !escapesBase(base, path))
    .sort()
}

/** 소비 저장소에 이미 있는데 매니페스트에 없는 파일. 지우지 않고 알리기만 한다. */
export function findUnmanagedFiles(present, emitted, previous) {
  const known = new Set([...(emitted ?? []), ...manifestFiles(previous)].map(toPosix))
  return (present ?? []).map(toPosix).filter((path) => !known.has(path)).sort()
}

export function buildManifest({ version, files }) {
  return {
    $comment:
      '하네스가 이 저장소에 놓은 생성물. 직접 고치지 않는다 — 하네스에서 다시 낸다. ' +
      '여기 없는 파일은 하네스가 손대지 않는다 (ADR-0040).',
    harness: version,
    files: [...(files ?? [])].map(toPosix).sort(),
  }
}

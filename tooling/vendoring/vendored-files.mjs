// 벤더링한 파일이 손대지지 않았는지 본다 — 기록한 해시와 대조하는 로컬 변조 검사다 (ADR-0008 · ADR-0016).

import { createHash } from 'node:crypto'
import { parse as parseYaml } from 'yaml'

const BEGIN = '<!-- vendored:begin -->'
const END = '<!-- vendored:end -->'

/** CRLF와 파일 끝 개행만 고른다. 그 밖에는 아무것도 하지 않는다 (ADR-0008 결정 2). */
export function normalize(text) {
  return `${(text ?? '').replace(/\r\n/g, '\n').replace(/\n+$/, '')}\n`
}

export function digest(text) {
  return createHash('sha256').update(normalize(text), 'utf8').digest('hex')
}

/**
 * SKILL.md의 frontmatter. 개행은 `\r?\n`으로 받는다 — LF만 받으면 CRLF 파일이 대조에서 통째로 빠진다.
 * @returns {{raw: string, data: object} | {problem: string}}
 */
export function parseFrontmatter(text) {
  const match = /^---\r?\n([\s\S]*?)\r?\n---\r?\n/.exec(text ?? '')
  if (!match) return { problem: 'frontmatter가 없다' }
  try {
    return { raw: match[1], data: parseYaml(match[1]) ?? {} }
  } catch (error) {
    return { problem: error.message.split('\n')[0] }
  }
}

/** 팩의 종류. 마커 유무가 아니라 선언(`metadata`)으로 가른다. */
export function classifyPack(metadata) {
  if (!metadata?.source) return 'own'
  return metadata.vendored === 'body-rewritten' ? 'body-rewritten' : 'vendored'
}

/** 마커 사이 본문. 마커가 없거나 짝이 안 맞으면 사유를 낸다. */
export function extractVendoredBody(text) {
  const source = (text ?? '').replace(/\r\n/g, '\n')
  const begin = source.indexOf(BEGIN)
  const end = source.indexOf(END)

  if (begin === -1 || end === -1) return { problem: 'missing-marker' }
  if (end < begin) return { problem: 'marker-out-of-order' }
  if (source.indexOf(BEGIN, begin + 1) !== -1 || source.indexOf(END, end + 1) !== -1) {
    return { problem: 'marker-repeated' }
  }
  return { body: source.slice(begin + BEGIN.length, end).replace(/^\n+/, '').replace(/\n+$/, '') }
}

/**
 * 기록된 해시와 지금 내용이 다른 곳. 파일이 사라진 것도, 기록에 없는 파일이 생긴 것도 드리프트다.
 * @param {Record<string, string>} current 경로 → 해시
 * @param {Record<string, string>} recorded 경로 → 해시
 * @returns {Array<{path: string, problem: 'changed'|'missing'|'unrecorded'}>}
 */
export function findDrift(current, recorded) {
  const drift = []
  for (const [path, hash] of Object.entries(recorded ?? {})) {
    if (!Object.hasOwn(current ?? {}, path)) drift.push({ path, problem: 'missing' })
    else if (current[path] !== hash) drift.push({ path, problem: 'changed' })
  }
  for (const path of Object.keys(current ?? {})) {
    if (!Object.hasOwn(recorded ?? {}, path)) drift.push({ path, problem: 'unrecorded' })
  }
  return drift.sort((a, b) => a.path.localeCompare(b.path))
}

/** @typedef {{id: string, situation: string}} GuideRow */
/** @typedef {{id: string, problem: 'differs'|'not-in-guide'|'not-in-workflows', when?: string, situation?: string}} WhenDrift */

const SECTION = /^### 1\.1 /
const HEADING = /^#{1,6} /
const TABLE_HEAD = /^\|\s*상황\s*\|\s*워크플로\s*\|\s*$/

/** 1.1절의 `| 상황 | 워크플로 |` 표 하나만 읽는다. */
export function guideSituations(markdown) {
  if (typeof markdown !== 'string') return []
  const lines = markdown.split(/\r?\n/)
  const start = lines.findIndex((line) => SECTION.test(line))
  if (start === -1) return []
  const rows = []
  let inTable = false
  for (const line of lines.slice(start + 1)) {
    if (HEADING.test(line)) break
    if (!inTable) {
      inTable = TABLE_HEAD.test(line)
      continue
    }
    if (!line.startsWith('|')) break
    const cells = line.split('|').slice(1, -1).map((cell) => cell.trim())
    if (cells.length < 2 || /^:?-+:?$/.test(cells[0])) continue
    rows.push({ id: cells[1].replace(/`/g, ''), situation: cells[0] })
  }
  return rows
}

/** @returns {WhenDrift[]} */
export function findWhenDrift(workflows, markdown) {
  const rows = new Map(guideSituations(markdown).map((row) => [row.id, row.situation]))
  const declared = new Map(
    (Array.isArray(workflows) ? workflows : [])
      .filter((w) => typeof w?.id === 'string')
      .map((w) => [w.id, w.when]),
  )
  const drift = []
  for (const [id, when] of declared) {
    if (!rows.has(id)) drift.push({ id, problem: 'not-in-guide', when })
    else if (rows.get(id) !== when) drift.push({ id, problem: 'differs', when, situation: rows.get(id) })
  }
  for (const [id, situation] of rows) {
    if (!declared.has(id)) drift.push({ id, problem: 'not-in-workflows', situation })
  }
  return drift.sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))
}

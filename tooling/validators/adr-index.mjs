// README의 결정 기록 표가 실제 ADR을 다 담는지 본다.

const ADR_FILE = /^(\d{4})-/
const ADR_LINK = /docs\/adr\/(\d{4})-/g
const INDEX_HEADING = '## 결정 기록'

/** 결정 기록 절만 떼어낸다. 문서 전체를 보면 본문의 링크가 표의 누락을 가린다. */
function indexSection(markdown) {
  const text = markdown ?? ''
  const start = text.indexOf(INDEX_HEADING)
  if (start === -1) return ''
  const rest = text.slice(start + INDEX_HEADING.length)
  const end = rest.indexOf('\n## ')
  return end === -1 ? rest : rest.slice(0, end)
}

/** `0011-logic-scaffold.md` → `0011` */
export function adrNumbers(fileNames) {
  return [...new Set((fileNames ?? []).map((n) => ADR_FILE.exec(n)?.[1]).filter(Boolean))].sort()
}

/**
 * 표에 없는 ADR과, 표에만 있고 파일이 없는 번호.
 * @returns {Array<{number: string, problem: 'not-in-index'|'no-file'}>}
 */
export function findAdrIndexDrift(markdown, fileNames) {
  const listed = new Set([...indexSection(markdown).matchAll(ADR_LINK)].map((m) => m[1]))
  const actual = new Set(adrNumbers(fileNames))

  return [
    ...[...actual].filter((n) => !listed.has(n)).map((number) => ({ number, problem: 'not-in-index' })),
    ...[...listed].filter((n) => !actual.has(n)).map((number) => ({ number, problem: 'no-file' })),
  ].sort((a, b) => a.number.localeCompare(b.number))
}

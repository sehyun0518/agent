// 리뷰 봇의 상표명이 저장소에 들어오지 않게 한다.
// 이 파일에만 이름이 있다.

/** 적지 않는 이름. 소문자로 비교한다. */
export const VENDOR_NAMES = ['coderabbit', 'coderabbitai', 'gemini-code-assist', 'llamapreview']

const LONGEST_FIRST = [...VENDOR_NAMES].sort((a, b) => b.length - a.length)

/**
 * 상표명이 들어간 곳. 이 파일 자신은 세지 않는다.
 * @param {Array<{path: string, text: string}>} files
 * @returns {Array<{path: string, name: string, line: number}>}
 */
export function findVendorNames(files) {
  const found = []
  for (const { path, text } of files ?? []) {
    if (typeof path !== 'string' || path.endsWith('vendor-names.mjs')) continue
    const lines = String(text ?? '').split('\n')
    for (const [index, line] of lines.entries()) {
      const lower = line.toLowerCase()
      // 한 줄에 한 건이다. 이름 하나가 다른 이름을 품으므로 긴 것부터 본다.
      const name = LONGEST_FIRST.find((candidate) => lower.includes(candidate))
      if (name) found.push({ path, name, line: index + 1 })
    }
  }
  return found
}

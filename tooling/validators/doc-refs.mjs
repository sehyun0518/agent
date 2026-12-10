// 문서의 절을 가리키는 참조가 실재하는지 본다.
// 문서 이름을 백틱 경로로 명시한 참조만 본다.

const REFERENCE = /`(docs\/[A-Za-z0-9._/-]+\.md)`\s*(?:의\s*)?§(\d+(?:\.\d+)*)/g
const HEADING = /^#{1,6}\s+(\d+(?:\.\d+)*)[.\s]/gm

/** 문서가 가진 절 번호. `## 2. 관리` · `### 2.6.1 머지하기 전에` 둘 다 받는다. */
export function sectionNumbers(markdown) {
  return new Set([...(markdown ?? '').matchAll(HEADING)].map((m) => m[1]))
}

/**
 * 없는 절을 가리키는 참조.
 * @param {Array<{path: string, text: string}>} sources 참조를 담은 파일들
 * @param {Map<string, string>} documents 문서 경로 → 본문
 * @returns {Array<{source: string, target: string, section: string}>}
 */
export function findBrokenSectionRefs(sources, documents) {
  const sections = new Map()
  const broken = []

  for (const { path, text } of sources ?? []) {
    for (const [, target, section] of (text ?? '').matchAll(REFERENCE)) {
      const body = documents?.get(target)
      // 없는 문서를 가리키는 것은 이 검사가 보지 않는다. 경로 오타는 다른 축이다.
      if (body === undefined) continue
      if (!sections.has(target)) sections.set(target, sectionNumbers(body))
      if (!sections.get(target).has(section)) broken.push({ source: path, target, section })
    }
  }
  return broken
}

// 훅 문서가 선언한 이벤트가 실재하는 지점인지 본다.

/** 훅 문서인가. 경로 구분자는 `/`와 `\` 둘 다 받고 `README.md`는 훅이 아니다. */
export function isHookDoc(path) {
  const text = String(path ?? '')
  if (!/\.md$/i.test(text) || /(^|[/\\])readme\.md$/i.test(text)) return false
  // `hooks`가 바로 위 디렉터리여야 한다. 맨 앞에 오는 상대 경로(`hooks/x.md`)도 받는다.
  return /(^|[/\\])hooks[/\\][^/\\]+$/.test(text)
}

const EVENT_LINE = /^- 이벤트:\s*`([^`]+)`/m

/** 정책 스키마가 아는 훅 이벤트. */
export function knownHookEvents(policySchema) {
  const found = []
  const walk = (node) => {
    if (Array.isArray(node)) return node.forEach(walk)
    if (!node || typeof node !== 'object') return
    if (Array.isArray(node.enum) && node.enum.includes('before-capability')) found.push(...node.enum)
    Object.values(node).forEach(walk)
  }
  walk(policySchema)
  return [...new Set(found)]
}

/** 훅 문서에서 선언한 이벤트 이름. 없으면 null. */
export function hookEventOf(markdown) {
  return EVENT_LINE.exec(markdown ?? '')?.[1] ?? null
}

/**
 * 실재하지 않는 이벤트를 선언한 훅. 이벤트 줄이 아예 없는 것도 낸다.
 * @param {Array<{path: string, text: string}>} hooks
 * @returns {Array<{hook: string, event: string|null}>}
 */
export function findUnknownHookEvents(hooks, events) {
  const known = new Set(events ?? [])
  return (hooks ?? [])
    .map(({ path, text }) => ({ hook: path, event: hookEventOf(text) }))
    .filter(({ event }) => !event || !known.has(event))
}

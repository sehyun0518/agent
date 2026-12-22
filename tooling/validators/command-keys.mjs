// 소비 저장소가 선언한 명령 키가 실제로 쓰이는 키인지 본다.

/** commandKey가 아니지만 하네스가 뜻을 아는 키. */
export const CONVENTION_KEYS = ['preflight']

/** 선택 키. 정적 형식 검사만 담는다. 최종 검증과 계약 고정 단계 끝이 돌린다. */
export const LINT_KEY = 'lint'

/** 모든 capability variant가 선언한 commandKey. */
export function declaredCommandKeys(capabilities) {
  const keys = []
  for (const [, capability] of capabilities ?? []) {
    if (capability?.commandKey) keys.push(capability.commandKey)
    for (const variant of Object.values(capability?.variants ?? {})) {
      if (variant?.commandKey) keys.push(variant.commandKey)
    }
  }
  return [...new Set(keys)].sort()
}

/** 선언했는데 아무도 부르지 않는 명령 키. 반대 방향은 `findTestLayerConflicts`가 계층별로 본다. */
export function findUnusedCommandKeys(commands, commandKeys, conventions = [...CONVENTION_KEYS, LINT_KEY]) {
  const known = new Set([...(commandKeys ?? []), ...conventions])
  return Object.keys(commands ?? {})
    .filter((key) => !known.has(key))
    .sort()
}

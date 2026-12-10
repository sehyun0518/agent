// `npm run check`와 CI 워크플로가 같은 검사를 도는지 본다 (ADR-0016).

/** `a && b && c` → ['a', 'b', 'c'] */
export function commandsInScript(script) {
  return (script ?? '')
    .split('&&')
    .map((part) => part.trim())
    .filter(Boolean)
}

/** `check`에 있는데 CI에 없는 명령. 한 방향만 보고, 문자열을 정규화하지 않고 그대로 대조한다. */
export function findChecksMissingFromCi(checkScript, ciCommands) {
  // CI 쪽도 같은 방식으로 가른다. step 하나가 `run: |`로 여러 줄이거나 `&&`로 이어질 수 있다.
  const inCi = new Set(
    (ciCommands ?? []).flatMap((command) => (command ?? '').split('\n').flatMap(commandsInScript)),
  )
  return commandsInScript(checkScript).filter((command) => !inCi.has(command))
}

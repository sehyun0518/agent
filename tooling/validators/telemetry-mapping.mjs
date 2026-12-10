// 프로파일의 이벤트 이름 매핑이 실재하는 이벤트를 가리키는지 본다.
// 값은 보지 않는다. 저장소가 자기 이름을 정하는 자리다.

/** `event.schema.json`이 아는 이벤트 이름. */
export function knownEventNames(eventSchema) {
  return eventSchema?.properties?.event?.enum ?? []
}

/**
 * 코어에 없는 이벤트를 가리키는 매핑 키.
 * @param {Map<string, {telemetry?: Record<string, string>}>} profiles
 * @returns {Array<{profile: string, event: string}>}
 */
export function findUnknownTelemetryEvents(profiles, knownEvents) {
  const known = new Set(knownEvents ?? [])
  const found = []
  for (const [id, profile] of profiles ?? []) {
    const telemetry = profile?.telemetry
    // 스키마 검증과 독립적으로 돈다 (ADR-0029). 배열이나 문자열이 오면 Object.keys가 인덱스를 낸다.
    if (!telemetry || typeof telemetry !== 'object' || Array.isArray(telemetry)) continue
    for (const event of Object.keys(telemetry)) {
      if (known.has(event)) continue
      found.push({ profile: id, event })
    }
  }
  return found
}

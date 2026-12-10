// 소비 저장소에 프로파일 뼈대를 놓고 무엇을 채워야 하는지 말한다. 탐지도 검증도 하지 않는다 (ADR-0026 · ADR-0039).

/** 디렉터리 이름을 스키마가 받는 식별자(`^[a-z][a-z0-9-]*$`)로 바꾼다. 숫자로 시작하면 앞에 글자를 붙인다. */
export function slug(name) {
  const cleaned = String(name ?? '')
    .replace(/[^a-z0-9-]/gi, '-')
    .toLowerCase()
    .replace(/-+/g, '-')
    .replace(/^-+|-+$/g, '')
  if (!cleaned) return 'repo'
  return /^[a-z]/.test(cleaned) ? cleaned : `repo-${cleaned}`
}

/** 프로파일에 적을 YAML 스칼라. `true` · `false` · `null`은 따옴표 없이 적으면 문자열로 안 읽힌다. */
export function yamlScalar(value) {
  return /^(true|false|null)$/i.test(value) ? `"${value}"` : value
}

/** 최소 유효 프로파일. 스키마의 required 넷만 채우고 나머지는 주석으로 남긴다. */
/**
 * 뼈대의 팩 절. 의존성에서 찾았으면 적어 주고, 못 찾았으면 무엇이 있는지만 보여 주고 비워 둔다.
 * @param {{detected?: Array<{id: string, because: string[]}>, available?: string[]}} input
 */
export function packsBlock({ detected, available }) {
  const list = (available ?? []).length ? (available ?? []).join(' · ') : '없음'
  if (!detected?.length) {
    return `# 의존성에서 찾지 못했다. 있는 팩: ${list}\npacks: []`
  }
  const lines = detected.map(({ id, because }) => `  - ${id}   # ${because.join(' · ')}`)
  return `# 의존성을 보고 골랐다. 틀렸으면 고친다. 있는 팩: ${list}\npacks:\n${lines.join('\n')}`
}

/** 프로파일이 안 적은 팩 가운데 의존성으로 보아 쓸 만한 것. */
export function packsNotChosen(profile, detected) {
  const chosen = new Set(Array.isArray(profile?.packs) ? profile.packs : [])
  return (detected ?? []).filter(({ id }) => !chosen.has(id))
}

export function skeleton({ id, namespace, commandKeys, conventionKeys, detected, available }) {
  const keys = (commandKeys ?? []).map((k) => `  #   ${k}`).join('\n')
  const conventions = (conventionKeys ?? []).map((k) => `  #   ${k}`).join('\n')
  return `# ${id} 로컬 profile
#
# 이 저장소가 소유하는 것: 실행 명령 · 컨벤션 · 권한 축소.
# 순서와 게이트는 하네스의 workflows/ 가 소유한다.

schemaVersion: 1
id: ${yamlScalar(id)}
kind: repository
namespace: ${yamlScalar(namespace)}

# ---------------------------------------------------------------- 실행 명령
# 코어 변형의 commandKey가 여기를 찾는다. 이름이 아래와 다르면 **양쪽 다 조용히**
# 안 맞는다 — 선언한 명령은 아무도 안 부르고 코어는 없는 키를 찾는다 (ADR-0026).
#
# 코어가 찾는 키
${keys}
#
# 규약 키 (없어도 되지만, 없으면 툴체인 실패가 첫 명령에서야 드러난다 — ADR-0026)
${conventions}
commands: {}

# ---------------------------------------------------------------- 팩
# 실행 환경별 규칙 팩 · 도구 · 테스트 계층. 여기 적은 것만 받는다 (ADR-0051).
${packsBlock({ detected, available })}

# ---------------------------------------------------------------- 테스트 계층
# 안 적으면 고른 팩이 쓰는 것을 제안받는다. 막지 않는다 (ADR-0037).
#
# testing:
#   layers:
#     unit: { libraries: [], filePatterns: [] }

# ---------------------------------------------------------------- 권한 축소
# 좁힐 수만 있다. Capability보다 넓게 선언하면 검증기가 거부한다.
permissions:
  network: none
  destructive: false
`
}

/**
 * 서브모듈이 제대로 붙었는지. 디렉터리가 있을 때만 부른다. gitlink와 `.git`이 둘 다 있어야 정상이다 (ADR-0020).
 * @returns {string|null} 문제 설명. 정상이면 null
 */
export function submoduleProblem({ gitlink, dotGit }) {
  if (gitlink && dotGit) return null
  if (!gitlink && dotGit) {
    return '디렉터리는 git 저장소인데 인덱스에 서브모듈로 기록되지 않았다 — 중첩 저장소다 (ADR-0020).'
  }
  return '파일 복사본이다 — 서브모듈로 동작하지 않아 버전을 올릴 수 없다. git submodule add로 다시 붙인다.'
}

/** 프로파일이 아직 안 채운 것. */
export function whatIsLeft(profile, commandKeys, conventionKeys) {
  const declared = new Set(Object.keys(profile?.commands ?? {}))
  return {
    missing: (commandKeys ?? []).filter((k) => !declared.has(k)),
    conventionsMissing: (conventionKeys ?? []).filter((k) => !declared.has(k)),
  }
}

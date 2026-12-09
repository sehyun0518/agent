// 소비 저장소에 프로파일 뼈대를 놓고 무엇을 채워야 하는지 말한다.
//
// **탐지하지 않는다.** `package.json`을 읽어 `vitest`를 알아내면 그 순간 하네스가 Node
// 생태계를 아는 것이고, ADR-0026이 그은 선을 넘는다 — "하네스는 Node도 pnpm도 모른다".
// 채울 것을 **선언에서 유도해 목록으로 보여줄 뿐**이고, 무엇을 쓸지는 저장소가 정한다.
//
// 그래서 이 명령이 하는 일은 셋이다.
//
//   1. 없으면 최소 유효 프로파일을 쓴다 (있으면 손대지 않는다)
//   2. 코어가 찾는 명령 키를 선언에서 유도해 보여준다
//   3. 서브모듈이 제대로 붙었는지 본다 — 실제로 파일 복사본이던 저장소가 있었다
//
// 검증은 하지 않는다. `validate --profile`이 그 일을 하고, 여기서 다시 하면 같은
// 판정이 두 곳에 생긴다 (ADR-0039).

/**
 * 디렉터리 이름을 스키마가 받는 식별자로 바꾼다.
 *
 * `id`와 `namespace`가 **같은 패턴**을 요구한다 — `^[a-z][a-z0-9-]*$`. 전에는
 * `namespace`만 정리하고 `id`는 디렉터리 이름을 그대로 썼다. 그래서 `MyApp`이나
 * `my_app` 같은 흔한 이름에서 **첫 검증이 바로 실패했다.**
 *
 * ADR-0039 결정 3이 막으려던 것이 정확히 그 상황이다 — 통과에서 시작해야
 * "설정이 잘못됐나"와 "아직 안 채웠나"가 구분된다.
 *
 * 숫자로 시작하는 이름도 패턴을 어긴다(`2048`). 앞에 글자를 붙인다.
 *
 * @param {string} name 디렉터리 이름
 * @returns {string}
 */
export function slug(name) {
  const cleaned = String(name ?? '')
    .replace(/[^a-z0-9-]/gi, '-')
    .toLowerCase()
    .replace(/-+/g, '-')
    .replace(/^-+|-+$/g, '')
  if (!cleaned) return 'repo'
  return /^[a-z]/.test(cleaned) ? cleaned : `repo-${cleaned}`
}

/**
 * 프로파일에 적을 YAML 스칼라.
 *
 * `true` · `false` · `null` 은 슬러그 패턴을 통과하는데 **따옴표 없이 적으면
 * 문자열로 안 읽힌다** — 파서가 불리언과 null로 바꾼다. 그러면 `id`가 문자열이
 * 아니게 되어 스키마를 어긴다. 저장소 이름이 `null`인 경우다 (#104 리뷰).
 *
 * @param {string} value
 * @returns {string}
 */
export function yamlScalar(value) {
  return /^(true|false|null)$/i.test(value) ? `"${value}"` : value
}

/** 최소 유효 프로파일. 스키마의 required 넷만 채우고 나머지는 주석으로 남긴다. */
/**
 * 뼈대의 팩 절.
 *
 * 의존성에서 찾았으면 **적어 준다** — 주석으로만 남기면 아무도 안 풀고, 그러면 규칙 팩
 * 없이 생성된다. 못 찾았으면 무엇이 있는지만 보여 주고 비워 둔다.
 *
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
 * 서브모듈이 제대로 붙었는지.
 *
 * **디렉터리가 있다는 전제로 부른다.** 없으면 부르지 않는다 — 나란히 두는 배치가
 * 정당하기 때문이다(ADR-0020).
 *
 * 실제 저장소가 **파일 복사본**이었다 — git 인덱스는 gitlink인데 디렉터리에 `.git`이
 * 없고 `node_modules`까지 들어 있었다. 그 상태로는 버전을 올릴 수 없다.
 *
 * 제대로 붙은 것은 **둘 다 참일 때뿐**이다. 처음에 `!gitlink && !dotGit`을 정상으로
 * 뒀는데, 그것도 파일 복사본이다 — 인덱스에도 없고 저장소도 아닌 디렉터리가 거기
 * 있다는 뜻이다 (#101 리뷰).
 *
 * @param {{gitlink: boolean, dotGit: boolean}} state
 * @returns {string|null} 문제 설명. 정상이면 null
 */
export function submoduleProblem({ gitlink, dotGit }) {
  if (gitlink && dotGit) return null
  if (!gitlink && dotGit) {
    return '디렉터리는 git 저장소인데 인덱스에 서브모듈로 기록되지 않았다 — 중첩 저장소다 (ADR-0020).'
  }
  return '파일 복사본이다 — 서브모듈로 동작하지 않아 버전을 올릴 수 없다. git submodule add로 다시 붙인다.'
}

/**
 * 프로파일이 아직 안 채운 것.
 *
 * @param {{commands?: object}} profile
 * @param {string[]} commandKeys 코어가 찾는 키
 * @param {string[]} conventionKeys
 * @returns {{missing: string[], conventionsMissing: string[]}}
 */
export function whatIsLeft(profile, commandKeys, conventionKeys) {
  const declared = new Set(Object.keys(profile?.commands ?? {}))
  return {
    missing: (commandKeys ?? []).filter((k) => !declared.has(k)),
    conventionsMissing: (conventionKeys ?? []).filter((k) => !declared.has(k)),
  }
}

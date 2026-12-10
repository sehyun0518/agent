# 계약: 통합 계층 해당 없음 판정과 변경 파일을 판정 단계의 안내가 대조한다

- 흐름: `change` · run `2026-12-10-applicability-cross-check`
- 요구사항: `requirements` 단계가 낸 작업 스펙이다(완결성 `passed`, 추론 없음). 그 파일은
  커밋되지 않으므로 수용 기준 여덟을 아래 「요구사항」에 옮겨 적었다.
- 근거: ADR-0072의 「이 결정이 다루지 않는 것」이 남긴 일이다. 정해져 넘어온 것은 둘이다 —
  걸리면 경고이고 막지 않는다, 통합 계층의 파일이 변경에 들어 있는지만 대조한다.
- 앞선 계약 없음. `docs/specs/`의 다른 문서는 이 변경과 겹치지 않고, 고치지 않는다.

## 요구사항

요구사항 단계의 수용 기준과 번호가 같다.

1. 마지막 `test.integration.applicability`가 `not-applicable`이고 통합 계층 `filePatterns`에
   맞는 파일이 작업 트리 변경(추적 변경 + 추적되지 않는 새 파일, 무시 파일 제외)에 있으면,
   `review` 안내에 경고 한 묶음이 나온다. 묶음에는 판정과 변경의 불일치, 해당 파일 경로 전부,
   계약 고정 판정을 다시 보라는 문구가 들어 있다.
2. 마지막 값이 `applicable`이거나, 레코드가 없거나, 증거를 대조하지 않은 안내(실행을 고르지
   않음 · 증거 파일 없음)이거나, `not-applicable`이어도 맞는 파일이 변경에 없으면 안내에 줄이
   하나도 더해지지 않는다. 「문제 없음」류의 문구도 없다.
3. 경고가 나와도 종료 코드는 그대로다(`--strict` 포함). 증거는 적히지 않고 실행은 막히지 않는다.
4. 프로파일이 통합 계층에 파일 패턴을 선언하지 않았으면 대조하지 않는다.
5. 작업 트리 변경을 구하지 못하면(git이 없거나 실패) 대조하지 못했다는 한 줄과 그 이유가 나온다.
6. `review` 이외 단계의 안내 출력은 변경 전과 같고, `review` 단계가 있는 모든 흐름에서 같은
   동작이 난다.
7. ADR-0073이 생기고 「대가」에 한계 넷이 적힌다. README의 ADR 표에 0073 행이 있고,
   ADR-0072에는 0073을 가리키는 줄만 더해진다. `docs/operations.md`에 경고가 한두 문장으로
   적힌다.
8. 새 `tooling/` 코드와 테스트의 주석에 이력 서술 · PR 번호 · 결정 이유 문단이 없다. 문서와
   `tooling/**/*.mjs`에 리뷰 봇 업체 이름이 없고 검증기를 통과한다.

패턴 미선언(4)과 git 실패(5)가 겹치면 4가 먼저다. 패턴이 없으면 git을 부르지 않고, 대조하는
경우에만 「구하지 못했다」 줄이 난다.

## 무엇이 바뀌는가

판정 단계(`review`)의 안내에 조건이 맞을 때만 경고 묶음 하나 또는 「대조하지 못했다」 한 줄이
더해진다. 그 밖의 안내 내용 · 증거 어휘 · CLI 인자 · 종료 코드 · 프로파일 스키마 · 흐름의
단계는 바뀌지 않는다. 생성기의 입력(`capabilities/` · `workflows/` · `packs/`)을 고치지 않으므로
생성물도 바뀌지 않는다.

화면이 없다. 컴포넌트 · props · API 스키마 · 측정 이벤트는 이 변경에 없다(요구사항의
`measurement`가 「없음」). 이 저장소에는 `tsconfig`도 TypeScript 소스도 없어 타입 계약 파일을
두지 않는다(기존 `docs/specs/`의 규약과 같다). 고정하는 것은 아래의 함수 입출력과 문자열이다.

## 고정하는 계약

### C1. 모듈의 경계

| 모듈 | 성격 | 이 변경에서 |
|---|---|---|
| `tooling/briefing/cross-check.mjs` | **새로.** 순수 함수만. 파일도 git도 읽지 않고 `import`가 없다 | C2 – C5 |
| `tooling/briefing/tree.mjs` | git을 부르는 쪽. 이미 `workingTreeSha`가 있다 | C6 `workingTreeChanges`를 더한다 |
| `tooling/briefing/step.mjs` | 안내 조립과 렌더. 순수 | C7 — 브리핑에 `crossCheck`를 싣고 렌더에 한 자리를 끼운다 |
| `tooling/briefing/cli.mjs` | 프로세스 입구. git 호출을 정하는 유일한 곳 | C8 — 한 줄 |

`cross-check.mjs`는 `step.mjs`를 불러오지 않는다(`step.mjs`가 이 모듈을 불러온다 — 돌아
물리는 참조를 만들지 않는다). 그래서 프로파일에서 패턴을 고르는 일은 `step.mjs`가 하고
이 모듈은 패턴 목록을 받는다.

새 모듈을 둔 까닭: `tree.mjs`는 git을 부르는 파일이고 `step.mjs`는 794행이다. 패턴 대조와
경고 문구를 git 없이 단위 테스트할 수 있게 따로 둔다.

### C2. `matchesFilePattern` — 패턴 대조

```js
/** @returns {boolean} */
export function matchesFilePattern(path, pattern)
```

경로 전체를 패턴 전체와 맞춘다. 대소문자를 가린다. 경로는 `/`로 나눈 상대 경로다.

| 패턴의 글자 | 뜻 |
|---|---|
| `*` | `/`가 아닌 글자 0개 이상 |
| `?` | `/`가 아닌 글자 정확히 1개 |
| 조각 전체가 `**` | 디렉터리 0개 이상. `**/x`는 최상위의 `x`에도 맞고, `a/**`는 `a` 아래 전부에 맞고, `**` 하나는 전부에 맞는다 |
| 그 밖의 모든 글자 | 글자 그대로. `.` · `(` · `[` · `{` · `+`도 그렇다 |

- 조각의 일부로 쓰인 `**`(`a**b`)는 `*`와 같다.
- 중괄호 · 대괄호 · 부정(`!`)은 뜻이 없다 — 글자 그대로 맞춘다.
- `/`가 없는 패턴은 최상위 파일에만 맞는다. 파일 이름만 보고 맞추지 않는다.
- `path`나 `pattern`이 문자열이 아니거나 빈 문자열이면 `false`다. 던지지 않는다.
- Node의 `path.matchesGlob`에 기대지 않는다 — `engines`의 하한(22.0)에 없는 API다.

| 패턴 | 맞는다 | 맞지 않는다 |
|---|---|---|
| `tooling/validators/generation-failure.test.mjs` | 같은 경로 | `x/tooling/validators/generation-failure.test.mjs` · `…test.mjs.bak` |
| `tooling/validators/*.e2e.test.mjs` | `tooling/validators/mirror.e2e.test.mjs` | `tooling/validators/sub/a.e2e.test.mjs` · `tooling/validators/aXe2e.test.mjs` |
| `**/*.integration.test.ts` | `a.integration.test.ts` · `src/x/y.integration.test.ts` | `src/x/y.integration.test.tsx` |
| `e2e/**/*.spec.ts` | `e2e/a.spec.ts` · `e2e/x/y/a.spec.ts` | `src/e2e/a.spec.ts` |
| `a?.mjs` | `ab.mjs` | `a.mjs` · `a/.mjs` |
| `app/(group)/[id].test.ts` | 같은 경로 | `app/group/i.test.ts` |
| `{a,b}.ts` | `{a,b}.ts` | `a.ts` |

### C3. `crossCheckTarget` — 대조할 것인가

```js
/**
 * @param {{capability?: string|null, evidence?: object[]|null, filePatterns?: string[]|null}} input
 * @returns {{patterns: string[]} | null}
 */
export function crossCheckTarget({ capability, evidence, filePatterns })
```

아래가 **모두** 참일 때만 `{ patterns }`이고, 하나라도 아니면 `null`이다.

1. `capability === 'review'`.
2. `evidence`가 배열이고, 그 안에서 `kind === 'test.integration.applicability'`인 **마지막**
   레코드(배열 순서)의 `status`가 `not-applicable`이다. 레코드의 `step` · `workflow`는 보지
   않는다(`rerunFor`가 같은 kind의 마지막 값을 고르는 방식과 같다).
3. `filePatterns`에서 빈 문자열과 문자열이 아닌 것을 빼고 남은 것이 하나 이상이다.

`patterns`는 3에서 남은 것이고, 같은 값은 처음 것만 남기며 순서를 지킨다. 인자가 없거나
모양이 틀려도 던지지 않는다.

### C4. `findCrossCheck` — 무엇이 걸렸는가

```js
/**
 * @param {{patterns: string[], changes?: {files: string[]} | {error: string}} | null | undefined} crossCheck
 * @returns {null | {files: string[]} | {error: string}}
 */
export function findCrossCheck(crossCheck)
```

| 입력 | 결과 |
|---|---|
| `crossCheck`가 없다, 또는 `changes`가 없다 (git을 부르지 않았다) | `null` |
| `changes.error`가 비어 있지 않은 문자열이다 | `{ error }` — `files`가 함께 있어도 그렇다 |
| `changes.files` 가운데 `patterns`의 어느 하나에 맞는 것이 있다 | `{ files }` — 맞는 것만, 중복 없이, 문자열 순서로 정렬 |
| 맞는 것이 없다 | `null` |

### C5. `renderCrossCheck` — 경고 문구

```js
/** @returns {string[]} */
export function renderCrossCheck(finding)
```

`finding`이 `null`이면 빈 배열이다. 그 밖에는 아래 줄을 **글자 그대로** 낸다. 첫 원소의 빈
문자열은 안내의 다른 절과 같은 구분 빈 줄이다.

`{ files }`일 때 — 파일 줄은 걸린 파일마다 하나이고 줄이지 않는다(공백 넷 뒤에 경로).

```text

⚠ 통합 계층을 해당 없음으로 판정했는데 통합 계층 파일이 바뀌었다
    <경로 1>
    <경로 2>
  계약 고정 단계의 판정을 다시 본다 — 통합 계층의 둘째 질문 (ADR-0072 · ADR-0073)
```

`{ error }`일 때 — 한 줄이다. `error`가 여러 줄이면 첫 줄만 쓴다.

```text

⚠ 통합 계층 판정과 변경을 대조하지 못했다 — 작업 트리의 변경을 구하지 못했다: <이유>
```

통과를 알리는 문구는 없다. 걸린 것이 없으면 아무것도 내지 않는다.

### C6. `workingTreeChanges` — git을 부르는 쪽 (`tooling/briefing/tree.mjs`)

```js
/** @returns {{files: string[]} | {error: string}} */
export function workingTreeChanges(root)
```

`files`에 들어가는 것:

- HEAD와 다른 추적 파일 — 고친 것 · 지운 것 · 종류가 바뀐 것. 인덱스에 올렸는지는 가리지 않는다.
- 추적되지 않는 새 파일. **파일 하나하나의 경로**다 — 새 디렉터리 이름으로 뭉쳐 내지 않는다.
- 이름을 바꾼 파일은 옛 경로와 새 경로 **둘 다**.
- 첫 커밋 전이면 무시되지 않는 파일 전부.

들어가지 않는 것: 무시되는 파일(`.gitignore` 등), HEAD와 같은 파일, 이미 커밋된 변경.

모양:

- 경로는 `root` 기준 상대 경로이고 `/`로 나눈다. `root`가 저장소 최상위가 아니면 `root`
  밖의 변경은 뺀다 — 패턴이 프로파일이 있는 폴더 기준이기 때문이다.
- 중복 없이 문자열 순서로 정렬한다.
- 공백 · 한글이 든 경로를 따옴표나 이스케이프 없이 그대로 낸다.
- 실제 인덱스와 작업 트리를 바꾸지 않는다(부르기 전후의 `git status --porcelain`이 같다).
- 던지지 않는다. git이 없거나 저장소가 아니거나 명령이 실패하면 `{ error }`이고, `error`는
  비어 있지 않은 한 줄이다(`workingTreeSha`의 `error`와 같은 규칙).

`MEMORY_PATHS` 아래의 경로가 들어가는지는 고정하지 않는다.

구현에 대한 제약은 둘이다. 어떤 git 명령을 쓰는지는 계약이 아니다.

- `tree.mjs`에 이미 있는 것(임시 인덱스에 작업 트리를 담는 준비)을 먼저 보고 다시 쓴다. 같은
  준비를 두 번 적지 않는다.
- `workingTreeSha` · `compareTree` · `MEMORY_PATHS` · `TREE_KINDS`의 동작과 반환은 바뀌지
  않는다. 기존 단위 테스트를 고치지 않고 통과한다.

### C7. `step.mjs` — 브리핑과 렌더

**`buildStepBriefing`** 은 워크플로 단계의 브리핑에 다음 결과가 `null`이 아닐 때만
`crossCheck` 키를 싣는다. `null`이면 **키 자체가 없다**(`noUiLayer`와 같은 방식).

```js
crossCheckTarget({
  capability: step.capability,
  evidence,
  filePatterns: testLayerFor('integration', profiles)?.filePatterns,
})
```

- 패턴은 「이 계층의 규약」과 같은 규칙(`testLayerFor`)으로 고른다. 저장소 프로파일이 통합
  계층을 선언했으면 그 객체 전체가 쓰이고(패턴 없이 수동 절차만 적었으면 패턴이 없는 것이다),
  선언하지 않았으면 고른 팩의 것이 쓰인다. 새 규칙을 만들지 않는다.
- 싣는 값은 `{ patterns }`뿐이다. `buildStepBriefing`은 git을 부르지 않는다.
- 팩이 끼운 단계의 브리핑(`insertedStepBriefing`)은 고치지 않는다.
- 브리핑의 다른 필드는 모양도 값도 바뀌지 않는다.

**`renderStepBriefing`** 은 한 자리에 `renderCrossCheck(findCrossCheck(b.crossCheck))`의 줄을
끼운다. 자리는 「⚠ 이 흐름으로는 끝까지 갈 수 없다」 묶음(`b.blocked`)을 내는 곳 **바로 뒤**,
「넘어간다」 묶음(`b.passThrough`)을 내는 곳 **바로 앞**이다. 그 밖의 줄은 바뀌지 않는다.

- 렌더는 `capability`나 증거를 다시 보지 않는다. `b.crossCheck`만 본다.
- `b.crossCheck`가 없거나 `changes`가 없으면 출력은 지금과 **한 글자도 다르지 않다.**

### C8. `cli.mjs` — git을 부르는 조건

`buildStepBriefing` 뒤, `renderStepBriefing` 앞에서 한 가지를 한다.

```js
if (briefing.crossCheck) briefing.crossCheck.changes = workingTreeChanges(evidenceBase)
```

- `briefing.crossCheck`가 없으면 `workingTreeChanges`를 부르지 않는다. 판정 단계가 아닌 안내,
  증거를 대조하지 않은 안내, 패턴이 없는 프로파일에서는 git 프로세스가 더 뜨지 않는다.
- 저장소 자리는 `workingTreeSha`에 넘기는 것과 같은 `evidenceBase`다.
- 종료 코드를 정하는 줄(`strict` · `unreadable` · `problems`)은 건드리지 않는다. 증거 파일에
  쓰지 않는다. 표준 오류에 내지 않는다 — 경고는 안내의 일부라 표준 출력이다.

### 바꾸지 않는 것

- `tooling/briefing/record-cli.mjs` · `record.mjs` · `evidence.mjs` · `load.mjs` · `reviews*.mjs`.
- `tooling/generators/` · 검증기 · `workflows/` · `capabilities/` · `packs/` · 프로파일 스키마 ·
  증거 어휘(`docs/vocabulary.md` · `vocabulary.json`).
- 생성물(`.claude/` · `.codex/`). `npm run generate`를 돌릴 일이 없다.
- 게이트 문서 `require-test-evidence`. 그 표의 「도구는 보지 않는다」는 사유와 질문의 대조를
  말하고, 그것은 여전히 사람이 본다.

### 코드 규칙 (새 `tooling/` 코드와 테스트 파일에 함께 적용)

- 주석은 함수당 많아야 한 줄 설명, 코드만으로 알 수 없는 함정 한 줄, 객체 모양을 알리는 타입
  줄(`@param` · `@returns`)만 쓴다.
- 이력 서술 · PR 번호 · 결정 이유 문단을 주석으로 쓰지 않는다. 이유는 ADR-0073에 있다.
- `docs/**/*.md` · `README.md` · `tooling/**/*.mjs`에 리뷰 봇 업체 이름을 적지 않는다
  (`npm run validate`가 막는다).

## 작업 단위와 병렬화

컴포넌트 트리는 없다. 데이터 흐름:

```text
evidence.yaml ─┐
프로파일 ──────┼─ cli.mjs ─ buildStepBriefing ─ crossCheckTarget ─→ briefing.crossCheck { patterns }
워크플로 ──────┘      │
                      ├─ (crossCheck가 있을 때만) workingTreeChanges(evidenceBase) ─→ crossCheck.changes
                      └─ renderStepBriefing ─ findCrossCheck ─ renderCrossCheck ─→ 표준 출력
```

| 단위 | 파일 | 계약 | 단계 | 서로 기다리는가 |
|---|---|---|---|---|
| W1 대조와 문구 | `tooling/briefing/cross-check.mjs` | C2 – C5 | `logic` | 독립 |
| W2 변경 구하기 | `tooling/briefing/tree.mjs` | C6 | `logic` | 독립 |
| W3 브리핑과 렌더 | `tooling/briefing/step.mjs` | C7 | `logic` | W1의 시그니처만 쓴다 — 이 계약이 고정했으므로 기다리지 않는다 |
| W4 입구 | `tooling/briefing/cli.mjs` | C8 | `integration-implementation` | W2 · W3 뒤 |
| W5 문서 | 아래 documentation-impact | — | `documentation` | 독립 |

W1 · W2 · W3은 파일이 겹치지 않아 병렬로 할 수 있다.

**`logic` 단계는 `cli.mjs`를 고치지 않는다.** `cli.mjs`는 불러오는 순간 실행되는 스크립트라
단위 테스트가 닿지 않는다. 그 한 줄(C8)은 통합 계층의 red가 요구하고
`integration-implementation`이 넣는다.

### `logic-scaffold`가 만들 껍데기

테스트 파일이 `import` 해석에서 죽지 않게 export만 둔다. `step.mjs` · `cli.mjs`는 건드리지 않는다.

| 파일 | export | 껍데기가 돌려주는 값 |
|---|---|---|
| `tooling/briefing/cross-check.mjs` (새 파일) | `matchesFilePattern` | `false` |
| 같다 | `crossCheckTarget` | `null` |
| 같다 | `findCrossCheck` | `null` |
| 같다 | `renderCrossCheck` | `[]` |
| `tooling/briefing/tree.mjs` (있는 파일에 더한다) | `workingTreeChanges` | `{ files: [] }` |

### `change`의 단계와의 대응

| 단계 | 이 변경에서 하는 일 |
|---|---|
| `logic-scaffold` | 위 껍데기 다섯 |
| `unit-design` · `unit-red` | U1 – U31을 `tooling/validators/contracts.test.mjs`에 쓴다 |
| `logic` | W1 · W2 · W3 |
| `unit-green` | `test.unit` |
| `ui-scaffold` – `ui-green` | 넘어간다 (ui 해당 없음) |
| `integration-design` · `integration-red` | I11 – I15를 `tooling/validators/generation-failure.test.mjs`에 쓴다 |
| `integration-implementation` · `integration-green` | W4 |
| `e2e-design` – `e2e-green` | 넘어간다 (e2e 해당 없음. 사람의 승인 기록이 있어야 한다 — ADR-0066) |
| `documentation` | W5 |

## test-plan

### 작업 단위별 responsibility

- W1: 패턴과 경로가 맞는지 가리고, 대조할 조건이 섰는지 정하고, 걸린 파일을 고르고, 경고
  줄을 만든다.
- W2: 작업 트리가 HEAD와 다른 파일의 경로를 실제 인덱스를 건드리지 않고 낸다. 못 내면 이유를
  돌려준다.
- W3: 판정 단계의 브리핑에 대조 대상을 싣고, 걸린 것이 있을 때만 정해진 자리에 줄을 낸다.
- W4: 대조 대상이 있을 때만 git을 부르고 결과를 브리핑에 붙인다.
- W5: 결정 기록과 운영 문서가 이 경고와 그 한계를 말한다.

### pureFunctions

| 모듈 | export | 입력 | 출력 | 오류 | 부수효과 |
|---|---|---|---|---|---|
| `tooling/briefing/cross-check.mjs` | `matchesFilePattern` (새로) | `path`, `pattern` | `boolean` (C2) | 던지지 않는다 | 없음 |
| 같다 | `crossCheckTarget` (새로) | `{ capability, evidence, filePatterns }` | `{ patterns }` 또는 `null` (C3) | 던지지 않는다 | 없음 |
| 같다 | `findCrossCheck` (새로) | `{ patterns, changes? }` 또는 없음 | `{ files }` · `{ error }` · `null` (C4) | 던지지 않는다 | 없음 |
| 같다 | `renderCrossCheck` (새로) | `findCrossCheck`의 결과 | `string[]` (C5) | 던지지 않는다 | 없음 |
| `tooling/briefing/step.mjs` | `buildStepBriefing` | 지금과 같다 | 조건이 서면 `crossCheck` 키가 더해진다 (C7) | 지금과 같다 | 없음 |
| 같다 | `renderStepBriefing` | 브리핑 객체 | C7의 자리에 C5의 줄 | 던지지 않는다 | 없음 |

순수하지 않은 것 하나: `tooling/briefing/tree.mjs`의 `workingTreeChanges`(C6). git 프로세스를
띄우고 임시 파일을 쓴다. 이 저장소는 같은 파일의 `workingTreeSha`를 단위 계층 파일에서 임시
저장소로 시험한다 — 같은 자리에서 같은 방식으로 본다.

### unit — `tooling/validators/contracts.test.mjs`

`matchesFilePattern` (C2의 표를 그대로 단언한다)

- U1: 글자 그대로인 패턴은 같은 경로에만 맞는다. 앞뒤에 글자가 더 붙은 경로에는 맞지 않는다.
- U2: `*`는 `/`를 넘지 않는다. `.`은 글자 그대로다.
- U3: `**/x`는 최상위와 깊은 곳 둘 다에 맞는다. `e2e/**/*.spec.ts` · `a/**`.
- U4: `?`는 `/`가 아닌 한 글자다. 괄호 · 대괄호 · 중괄호는 글자 그대로 맞춘다.
- U5: 문자열이 아닌 값 · 빈 문자열에는 `false`이고 던지지 않는다.

`crossCheckTarget`

- U6: `review` · 마지막 값 `not-applicable` · 패턴 하나 이상이면 `{ patterns }`.
- U7: 마지막 값이 이긴다. `not-applicable` 뒤에 `applicable`이 적혔으면 `null`, 그 반대면
  대상이다. 레코드의 `step`이 달라도 마지막 것을 본다.
- U8: `null`인 경우 — 다른 capability · `capability`가 `null`, `evidence`가 없음 · `null` · 빈
  배열, 그 kind의 레코드가 없음, 패턴이 없음 · 빈 배열 · 문자열이 아닌 것뿐. 던지지 않는다.
- U9: 패턴에서 빈 문자열과 문자열이 아닌 것을 빼고, 같은 값은 한 번만, 순서대로 남긴다.

`findCrossCheck`

- U10: 맞는 파일만, 중복 없이, 정렬해 낸다. 맞지 않는 파일은 빠진다.
- U11: `null`인 경우 — `crossCheck` 없음, `changes` 없음, 맞는 파일 없음, `files`가 빈 배열.
- U12: `changes.error`가 있으면 `{ error }`다. `files`가 함께 있어도 그렇다.

`renderCrossCheck`

- U13: `{ files }`의 결과가 C5의 줄과 `deepEqual`이다(빈 줄 · 제목 · 파일마다 한 줄 · 맺음 줄).
  파일이 셋이면 파일 줄도 셋이다.
- U14: `{ error }`의 결과가 빈 줄과 한 줄이다. 여러 줄인 `error`는 첫 줄만 들어간다.
- U15: `null`이면 빈 배열이다.

`workingTreeChanges` (임시 저장소. 기존 `treeRepo` 준비를 다시 쓴다)

- U16: 깨끗한 작업 트리에서 `{ files: [] }`.
- U17: 고친 추적 파일 · 인덱스에 올린 변경 · 지운 추적 파일 · 새 디렉터리 안의 추적되지 않는
  파일이 파일 경로로 들어가고, 무시되는 파일은 빠진다. 정렬돼 있다.
- U18: 부르기 전후의 `git status --porcelain`이 같다.
- U19: 이름을 바꾼 파일은 옛 경로와 새 경로가 둘 다 있다.
- U20: 공백과 한글이 든 경로가 그대로 나온다.
- U21: git 저장소가 아니면 던지지 않고 `{ error }`를 낸다. `error`는 비어 있지 않고 줄바꿈이
  없다. 위쪽 폴더의 저장소를 잡지 않게 `GIT_CEILING_DIRECTORIES`를 건다(기존 테스트와 같다).
- U22: 첫 커밋 전이면 무시되지 않는 파일이 전부 들어간다.
- U23: `root`가 저장소의 하위 폴더이면 경로가 그 폴더 기준이고 폴더 밖의 변경은 없다.
- U24 (기존 유지): 「트리는 도구가 적고 견준다」 절의 `workingTreeSha` · `compareTree` 테스트를
  고치지 않고 통과한다.

`buildStepBriefing` · `renderStepBriefing`

- U25: capability가 `review`인 단계 · `not-applicable` 레코드 · 통합 계층 패턴을 선언한 저장소
  프로파일이면 `crossCheck`가 `{ patterns }`와 `deepEqual`이다.
- U26: `'crossCheck' in briefing`이 거짓인 경우 — 같은 증거와 프로파일의 다른 단계, 마지막 값이
  `applicable`, `evidence`를 넘기지 않음, 통합 계층에 수동 절차만 선언한 프로파일, 프로파일 없음.
- U27: 저장소 프로파일이 통합 계층을 선언하지 않으면 팩(`kind: domain`)의 패턴이 쓰인다.
  저장소 프로파일이 패턴 없이 선언했으면 팩의 패턴은 쓰이지 않는다.
- U28: `crossCheck.changes`에 맞는 파일이 있으면 출력에 C5의 묶음이 있다. 묶음은 첫 줄(머리줄)
  뒤, `먼저 있어야 하는 것` 앞이다. `blocked`가 함께 있으면 그 묶음 뒤다. 묶음의 줄을 빼면
  `changes` 없이 렌더한 출력과 같다.
- U29: `changes`가 없거나 맞는 파일이 없으면 출력이 `crossCheck`를 지운 브리핑의 출력과
  **같은 문자열**이다. `문제 없음`이 없다.
- U30: `changes.error`가 있으면 `대조하지 못했다` 줄이 정확히 하나다.
- U31: 실제 `workflows/*.yaml` 가운데 capability가 `review`인 단계를 가진 흐름(`change` ·
  `change-light` · `bugfix` · `review`)마다 그 단계의 브리핑에 `crossCheck`가 있고, 같은 흐름의
  다른 모든 단계에는 없다. 이 파일은 이미 실제 워크플로 파일을 읽는다.

red 기대 (`unit-red`, 껍데기 뒤 · `logic` 앞). 실패는 전부 **단언 실패**여야 한다. 없는
export로 파일이 통째로 죽으면 red가 아니라 껍데기의 결함이다.

| 테스트 | 기대 | 까닭 |
|---|---|---|
| U1 – U4 | 실패 | 껍데기가 늘 `false`다 |
| U6 · U7 · U9 | 실패 | 껍데기가 늘 `null`이다 |
| U10 · U12 · U13 · U14 | 실패 | 껍데기가 `null` · `[]`를 낸다 |
| U17 · U19 · U20 · U21 · U22 · U23 | 실패 | 껍데기가 `{ files: [] }`를 낸다 |
| U25 · U27 · U28 · U30 · U31 | 실패 | `step.mjs`가 아직 `crossCheck`를 싣지도 내지도 않는다 |
| U5 · U8 · U11 · U15 · U16 · U18 · U26 · U29 | 통과 | 없음을 보는 단언이라 껍데기로도 선다. red의 근거로 세지 않는다 — 회귀를 막는 테스트다 |
| U24 | 통과 | 고치지 않는 기존 테스트다 |

### ui

해당 없음. 화면이 없고 프로파일에 `test.ui` 명령과 `testing.layers.ui`가 없다. 컴포넌트 ·
상태 · 상호작용 · test-id가 없다.

### integration — `tooling/validators/generation-failure.test.mjs`

경계: 증거 파일 · 프로파일 파일 → `cli.mjs` 프로세스(인자 해석 · 증거 읽기 · 프로파일 읽기 ·
안내 조립) → git 프로세스 → 렌더 → 표준 출력과 종료 코드. 단위 테스트는 손으로 만든 브리핑과
`changes`를 넣는다. **git을 부를지 말지 · 어느 폴더에서 부르는지 · 결과가 출력까지 닿는지 ·
종료 코드가 그대로인지**는 이 경계에서만 보인다. 같은 파일의 I1 · I5 – I8이 이미 이 CLI를
프로세스로 돌린다.

준비: 임시 폴더에 `.agent-harness/profile.yaml`(`kind: repository` · `packs: []` ·
`testing.layers.integration.filePatterns`), `.gitignore`(`.harness/`와 무시할 시험 파일),
`.harness/runs/r1/evidence.yaml`을 두고 git 저장소로 만들어 한 번 커밋한다. CLI는
`--profile <그 프로파일> --run r1`로 부른다. 번호는 그 파일의 마지막(I10) 뒤를 잇는다.

- I11 (기준 1): 레코드가 `not-applicable`이고, 패턴에 맞는 추적 파일을 고치고 맞는 새 파일을
  더하고 맞는 무시 파일을 둔 뒤 `change review`. 종료 코드 0. 표준 출력에 C5의 제목 줄 · 두
  파일의 경로 줄 · 맺음 줄이 있고, 무시 파일의 경로는 없다.
- I12 (기준 3): I11의 상태에서 `--strict`를 붙인 종료 코드가, 같은 폴더를 깨끗한 작업 트리로
  되돌리고 `--strict`로 돌린 종료 코드와 같다. 돌리기 전후의 `evidence.yaml`이 바이트로 같다.
- I13 (기준 2 · 4): 줄이 더해지지 않는 경우. 맞는 파일을 고친 작업 트리와 깨끗한 작업 트리의
  표준 출력이 **같은 문자열**이다 — 레코드가 `applicable`, 레코드가 없음, 프로파일에 통합 계층
  패턴이 없음, 증거 파일이 없음. 그리고 `not-applicable`이고 맞지 않는 파일만 고친 출력이
  깨끗한 작업 트리의 출력과 같다. 어느 출력에도 `문제 없음`이 없다.
- I14 (기준 5 · 4): git 저장소가 아닌 임시 폴더(자식 프로세스에 `GIT_CEILING_DIRECTORIES`를
  건다)에서 `not-applicable` · 패턴 있음이면 `대조하지 못했다 — ` 줄이 정확히 하나이고 뒤에
  이유가 있으며 종료 코드 0이다. 같은 폴더에서 패턴이 없으면 그 줄이 없다.
- I15 (기준 6): I11의 상태에서 `change` · `change-light` · `bugfix` · `review` 흐름의 `review`
  단계마다 제목 줄이 있다. 같은 상태에서 `change final-verification` · `change documentation`의
  출력에는 제목 줄이 없고, 깨끗한 작업 트리의 출력과 같다.

I15에서 `review` 흐름은 `specification` 단계가 없다. 레코드의 `step`을 그 흐름에 있는 단계로
적거나, 「대조될 수 없는 레코드」 줄이 함께 나오는 것을 받아들인다 — 종료 코드는 `--strict`
없이 0이다.

red 기대 (`integration-red`). 이 단계는 `logic` · `unit-green` 뒤에 온다. 그때 `step.mjs`는
`crossCheck`를 싣지만 `cli.mjs`가 git을 부르지 않아 `changes`가 없다. I11 · I14의 첫 단언 ·
I15의 제목 줄 단언이 **단언 실패**로 red다. I12 · I13과 I15의 「없다」 쪽은 처음부터 통과한다 —
회귀를 막는 테스트이고 red의 근거로 세지 않는다. `integration-implementation`이 C8의 한 줄을
넣으면 전부 통과한다. 기대값(C5의 글자)을 고쳐 통과시키지 않는다.

### e2e

해당 없음. 이 저장소의 e2e 계층(`tooling/validators/*.e2e.test.mjs`)은 **커밋된 생성물**을
읽고, 생성기도 명령도 돌리지 않는다(그 파일의 머리 주석). 이 변경으로 다시 나는 생성물이
없다. 근거는 아래 「E2E 계층의 판정」.

### layers

| 계층 | 판정 | 사유 |
|---|---|---|
| unit | required | 패턴 대조 · 대상 판정 · 문구 · 변경 구하기가 새로 생기는 동작 변경이다 |
| ui | not-applicable | 화면 없음. 프로파일에 `test.ui` 명령과 계층 선언이 없고 `packs: []`다 |
| integration | required | 아래 「통합 계층의 판정」 — 첫째 질문이 참이다 |
| e2e | not-applicable | 아래 「E2E 계층의 판정」 — 커밋된 생성물이 하나도 바뀌지 않는다 |

증거로 남기는 값은 `ui` not-applicable · `integration` applicable · `e2e` not-applicable이다.

**e2e의 해당 없음은 사람의 승인 기록(`approval-record = granted`)이 있어야 판정 단계를 통과한다**
(ADR-0066). 이 단계는 승인을 적지 않았고, 이 실행에 승인 기록이 없다.

#### 통합 계층의 판정 — 두 질문 (ADR-0072)

**Q1. 수용 기준의 관찰 지점이 둘 이상의 실제 모듈 또는 프로세스 경계를 지난 뒤에 있고,
unit · ui 테스트가 그 경로를 보지 못하는가 — 참.**

- 기준 1 · 3 · 5 · 6의 관찰 지점은 `npm run step`의 표준 출력과 종료 코드다. 그 앞에 `cli.mjs`
  프로세스(인자 해석 → `load.mjs`의 증거 · 프로파일 읽기 → `step.mjs`의 조립) → git 자식
  프로세스 → 렌더가 있다.
- 단위 계층은 그 경로를 보지 못한다. `cli.mjs`는 불러오면 곧바로 실행되고 `process.exit`를
  부르는 스크립트다 — `tooling/briefing/cli.mjs`를 끝까지 읽었고 export가 없다.
  `tooling/validators/contracts.test.mjs`에서 `briefing/`을 불러오는 줄을 찾았다
  (`grep "from '../briefing"` · `import('../briefing/tree.mjs')`): `step.mjs` · `evidence.mjs` ·
  `reviews.mjs` · `tree.mjs`뿐이고 `cli.mjs`는 없다.
- 그 경로가 실제로 결과를 가른다. git을 부르는 조건과 넘기는 폴더(C8)가 틀리면 단위 테스트는
  전부 통과하면서 경고가 나오지 않거나, 패턴이 없는 저장소에서 「구하지 못했다」가 나온다.
- 화면 계층은 없다.

**Q2. 프로파일이 통합 계층에 배정한 파일이 이 변경이 바꾸는 값 · 동작을 이미 단언하는가 — 거짓.**

- 배정된 파일은 `tooling/validators/generation-failure.test.mjs` 하나다
  (`.agent-harness/profile.yaml`의 `testing.layers.integration.filePatterns`). 수동 절차는 없다.
- 그 파일의 테스트 이름 열둘을 뽑아 읽었고(`grep "^test("`), `review` · `applicability` ·
  `--run` · `--strict`를 찾았다. 안내 CLI를 돌리는 단언은 I1(`change documentation`의 절 제목)과
  I5 – I8(`documentation` · `accessibility` · `commit`의 머리줄)이다. 판정 단계의 안내를 돌리는
  단언, 증거를 대조한 안내(`--run`은 기록 명령의 `--dry-run`에만 있다), 종료 코드와 `--strict`를
  보는 단언이 없다.
- 그 단언들이 보는 단계의 출력은 이 변경에서 바뀌지 않는다(기준 6).

하나가 참이므로 해당 있음이다. 승인이 필요한 판정이 아니다.

#### E2E 계층의 판정

E2E 계층에는 두 질문 같은 조건이 적혀 있지 않다(ADR-0072가 넣지 않았다). 프로파일의 배정과
이 변경이 닿는 곳을 견주어 판정한다.

- 프로파일이 이 계층에 배정한 것은 `tooling/validators/*.e2e.test.mjs`이고 명령의 설명은
  「커밋된 생성물을 읽는다 — 이 저장소에서 흐름 명령을 여는 사람이 보는 것」이다. 맞는 파일은
  `mirror.e2e.test.mjs` 하나이고 끝까지 읽었다. `.claude/commands/*.md`와
  `.claude/agents/spec.md`만 읽는다.
- 생성물은 `tooling/generators/`가 낸다. `generate.mjs` · `commands.mjs`의 `import` 줄을
  뽑았다 — `tooling/briefing/`을 불러오지 않는다. 생성기의 입력인 `capabilities/` ·
  `workflows/` · `packs/`를 이 변경은 고치지 않는다. 고치는 문서(`docs/` · `README.md`)는
  생성물에 옮겨지지 않는다(`generate.mjs`에서 `docs/` · `README`를 찾았다 — 어휘 문서의 경로를
  글자로 적는 줄과 `.codex/README.md`를 쓰는 줄뿐이다).
- 이 변경의 사용자 여정(명령을 돌리고 표준 출력을 읽는다)은 이 저장소에서 통합 계층에
  배정돼 있고(I1 · I5 – I8이 선례다), I11 – I15가 실제 CLI와 실제 git으로 끝까지 본다.
  E2E 계층이 더 볼 경계가 없다.

같은 꼴의 선례: [`briefing-step-count.md`](briefing-step-count.md)가 안내의 머리줄 변경에서
같은 까닭으로 e2e를 해당 없음으로 판정했다.

### targets

프로파일의 어느 계층도 `commands.<key>.targets`를 선언하지 않았다. 계층마다 명령이 하나다:
`test.unit` · `test.integration`.

### 수용 기준과의 대응

| 수용 기준 | 확인 |
|---|---|
| 1. 경고 한 묶음 | U6 · U10 · U13 · U17 · U25 · U28 · I11 |
| 2. 줄이 더해지지 않는다 | U7 · U8 · U11 · U15 · U26 · U29 · I13 |
| 3. 종료 코드 · 증거 · 막지 않음 | I12. `git diff tooling/briefing/cli.mjs`가 종료 코드 줄을 건드리지 않는지 판정이 읽는다 |
| 4. 패턴 미선언이면 대조하지 않는다 | U8 · U26 · U27 · I13 · I14의 둘째 |
| 5. 구하지 못하면 한 줄과 이유 | U12 · U14 · U21 · U30 · I14 |
| 6. 판정 단계에서만, 모든 흐름에서 | U26 · U31 · I15 |
| 7. 문서 | 문서화 단계. README의 행은 `npm run validate`(ADR 색인 대조), ADR-0072의 삭제 수 0은 `git diff --numstat`, 나머지는 판정이 읽는다 |
| 8. 주석 규칙 · 업체 이름 | 판정이 diff를 읽는다. 업체 이름은 `npm run validate` |

## documentation-impact

판정: **required**. 단계 안내가 내는 것이 늘고, 프로파일의 `filePatterns`를 도구가 처음으로
읽어 해석한다. 문서 다섯이 낡는다. 전부 문서화 단계가 고친다 — 어느 테스트도 이 문서들의
글자를 보지 않는다.

| 문서 | 무엇을 고치는가 |
|---|---|
| `docs/adr/0073-applicability-cross-check.md` | **새로 쓴다.** 머리말은 기존 ADR의 모양(상태: 채택 · 날짜: 2026-12-10 · 다루는 축: 단계 안내 · 관련: ADR-0072 · ADR-0064 · ADR-0066 · ADR-0038). 「결정」에 대조의 조건(C3), 작업 트리 변경의 뜻(C6), 패턴을 읽는 법(C2의 표), 경고와 「대조하지 못했다」 줄, 막지 않고 종료 코드를 바꾸지 않고 증거를 적지 않는다는 것. 「대가」에 한계 넷 — 아래 |
| `README.md` | 「결정 기록」 표에 0073 행을 **ADR-0072 행 바로 뒤**에 더한다. 없으면 검증기가 막는다. ADR 파일과 같은 단계에서 함께 더한다 |
| `docs/adr/0072-integration-applicability-condition.md` | 「## 이 결정이 다루지 않는 것」의 문단 끝에 0073을 가리키는 줄 하나만 더한다. **더한 줄만 있고 지운 줄이 없다**(`git diff --numstat`의 삭제 수 0) |
| `docs/operations.md` | §1.3.1 「단계 하나를 시작할 때」에 한두 문장. 자리는 「통합 · E2E를 해당 없음으로 넘어가려면 …」 문단 뒤. 판정 단계의 안내가 통합 계층 해당 없음 판정과 작업 트리의 변경을 대조해 경고한다는 것, 막지 않는다는 것, ADR-0073 |
| `docs/consumer-profile.md` | `filePatterns`를 설명하는 곳(「계층은 도구나 파일로 갈려야 한다」 문단 근처)에 한 문장. 단계 안내가 통합 계층의 패턴을 읽을 때 `*` · `?` · `**`만 뜻이 있다는 것과 ADR-0073. **요구사항이 든 문서가 아니다** — 「가정과 미해결」 2번 |

ADR-0073의 「대가」에 적을 한계 넷(요구사항이 정했다):

1. 이미 커밋된 변경은 보지 못한다. 작업 트리와 HEAD만 견준다.
2. 새 경계가 생겼는데 통합 테스트를 쓰지 않은 경우는 보지 못한다.
3. 수동 절차만 선언한 저장소에서는 돌지 않는다.
4. E2E 계층은 대조하지 않는다.

ADR-0073에 함께 적을 것: 저장소 프로파일이 통합 계층을 선언하지 않았으면 고른 팩의 패턴으로
대조한다는 것(「가정과 미해결」 1번), 패턴에서 중괄호 · 대괄호가 뜻이 없다는 것.

낡지 않는 것(`tree.mjs` · `briefing/` · `단계 안내` · `npm run step` · `0072` · `filePatterns`를
`README.md` · `docs/*.md` · `tooling/README.md` · `workflows/gates/` · `capabilities/`에서 찾았다):

- `tooling/README.md` — `npm run step` 행은 한 줄 요약이고 안내가 내는 경고를 하나하나 적지
  않는다(트리 대조 · 넘어감 알림도 그 행에 없다).
- `docs/vocabulary.md` — 증거 종류와 상태가 그대로다. 경고는 증거가 아니다.
- `workflows/gates/require-test-evidence.md` — 표의 「도구는 보지 않는다」는 사유가 두 질문에
  답했는지를 말한다. 그것은 여전히 도구가 보지 않는다.
- `capabilities/specification/agents/spec.md` · `capabilities/review/` — 역할의 일이 바뀌지
  않는다. 고치면 생성물이 다시 나므로 고치지 않는 것이 범위와도 맞다.
- `docs/adr/0064-tool-records-tree.md` — 트리 SHA의 동작이 그대로다.
- `.claude/` · `.codex/` — 생성물이고 이 변경으로 다시 나지 않는다.

## 시각 확인

해당 없음. 화면이 바뀌지 않는다.

## 가정과 미해결

1. **팩이 제안한 패턴도 대조에 쓴다.** 요구사항은 「프로파일의 `filePatterns`」라고만 했다.
   저장소 프로파일이 통합 계층을 선언하지 않으면 고른 팩의 계층이 쓰인다는 것이 이미 있는
   규칙이고(`docs/consumer-profile.md` · `testLayerFor`), 안내의 「이 계층의 규약」이 같은 값을
   보여 준다. 대조만 다른 규칙으로 고르면 안내 안에서 두 값이 어긋난다. 치르는 것: 저장소가
   팩의 파일 이름 규약을 따르지 않으면 대조가 조용히 걸리지 않는다. 하네스 자신은
   `packs: []`라 차이가 없다. 저장소 프로파일의 선언만 보게 하려면 C7의 첫 항목과 U27을 고친다.
2. **`docs/consumer-profile.md`를 낡는 문서에 넣었다.** 요구사항이 든 문서는 넷이다. 패턴의
   글자를 도구가 해석하는 것은 이번이 처음이고(지금까지는 안내가 그대로 보여 주기만 했다),
   프로파일을 쓰는 사람이 읽는 문서가 그 해석을 말하지 않으면 중괄호를 쓴 패턴이 조용히
   걸리지 않는다. 범위를 넘는다고 보면 그 행만 지운다 — 해석은 ADR-0073에 남는다.
3. **패턴 해석은 직접 정했다(C2).** 저장소에 패턴을 해석하는 코드가 없었고 스키마는 문자열
   이라고만 한다. 저장소의 패턴 전부(`packs/packs.yaml` · 프로파일 둘)가 쓰는 것은 `*`와
   `**`뿐이라 그 둘과 `?`만 뜻을 주었다.
4. **판정 단계는 capability가 `review`인 단계로 가린다.** 지금 네 흐름에서 그런 단계는 id도
   `review`다. `step.mjs`가 요구사항 단계를 capability로 가리는 것과 같은 방식이다.
5. **경고의 자리와 글자(C5 · C7)는 이 계약이 정했다.** 요구사항은 담을 내용 셋만 정했다.
   자리는 판정이 어긋날 때의 경고(`blocked`) 바로 뒤다 — 읽는 사람이 가장 먼저 보는 곳이다.
   「대조하지 못했다」는 한 줄이고, 앞의 빈 줄은 다른 절과 같은 구분이다.
6. **`root`가 저장소의 하위 폴더인 경우를 고정했다(C6 · U23).** 요구사항에 없다. 패턴은
   프로파일이 있는 폴더 기준이고 git은 저장소 최상위 기준으로 경로를 내므로, 맞추지 않으면
   그런 저장소에서 대조가 조용히 걸리지 않는다.
7. **C6을 만족하는 git 명령을 이 단계에서 돌려 보지 못했다.** 임시 저장소에서 시험하는 명령이
   권한에 막혔다. 그래서 어떤 명령을 쓰는지는 계약에 넣지 않았고 관찰되는 동작만 고정했다 —
   U16 – U23이 실제 git으로 본다.
8. 새 ADR의 번호 0073은 지금 `docs/adr/`의 마지막(0072) 다음이다. 같은 날 다른 변경이 먼저
   쓰면 문서화 단계가 다음 번호를 쓰고, C5의 맺음 줄의 번호도 함께 바뀌어야 하므로 이 계약으로
   되돌린다.

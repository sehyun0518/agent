# 계약: 단계 안내의 머리줄이 Git 단계를 빼고 센다

- 흐름: `change` · run `2026-12-09-step-count-full`
- 요구사항: `requirements` 단계가 낸 작업 스펙이다(완결성 `passed`, 추론 0). 수용 기준
  다섯을 아래 「요구사항」에 옮겨 적었다. 팩이 끼운 단계의 머리줄 모양은 요청자가 이
  단계에 맡겼다 — C4의 셋째 행이 그 결정이다.
- 이력: 같은 요청으로 `change-light`(run `2026-12-09-step-count`)를 먼저 돌렸고, 그때의
  계약 고정이 통합 계층을 해당 있음으로 판정해 `change`로 옮겼다(ADR-0045 결정 2 ·
  ADR-0067). 이 문서는 그 고정본을 `change`에 맞춰 다시 고정한 것이다. C1–C5는 바뀌지
  않았다. 바뀐 것은 흐름 참조 · 단계 대응 · 통합 계층의 red 기대 · 가정 1번이다.
- 근거: Git 단계는 수동이고 서로 연쇄하지 않아 흐름의 진행 순서에 속하지 않는다
  (`workflows/*.yaml`의 주석, ADR-0043). ADR-0045는 `change-light`를 「14단계」,
  `change`를 「Git 단계를 빼고 23단계」라고 부른다. 안내의 머리줄만 Git 단계를 넣어
  `2/20`으로 센다.

## 요구사항

요구사항 단계의 수용 기준과 번호가 같다.

1. Git 단계(capability가 `git-operations`인 단계)가 아닌 단계는 Git 단계를 뺀 순서와
   개수로 「(change-light 2/14)」처럼 낸다.
2. Git 단계의 안내는 번호 없이 「(change-light · Git 단계)」로 낸다.
3. 팩이 끼운 단계는 Git 단계가 아니므로 순서와 개수에 들어간다.
4. Git 단계가 없는 흐름은 지금과 같다.
5. 브리핑 객체의 `position`은 `{ index, total }` 모양을 유지하고, Git 단계에서는 `null`이다.

## 무엇이 바뀌는가

`tooling/briefing/step.mjs`의 `buildStepBriefing`이 내는 `position`의 **뜻**과,
`renderStepBriefing`이 내는 **머리줄 한 줄**이 바뀐다. 그 밖의 안내 내용 · 증거 어휘 ·
CLI 인자 · 종료 코드는 바뀌지 않는다. `tooling/briefing/cli.mjs`는 고치지 않는다.

화면이 없다. 컴포넌트 · props · API 스키마 · 측정 이벤트는 이 변경에 없다. 이 저장소에는
`tsconfig`도 TypeScript 소스도 없어 타입 계약 파일을 두지 않는다(기존 `docs/specs/`의
규약과 같다). 고정하는 것은 아래의 함수 입출력과 문자열이다.

## 고정하는 계약

### C1. 진행 순서 (정의)

흐름 하나의 **진행 순서**는 단계 id의 목록이고 이렇게 만든다.

1. `workflow.steps`를 선언 순서대로 지난다.
2. 각 단계 앞에 그 단계를 앵커로 `mode: before`로 끼운 단계를, 뒤에 그 밖의 방식
   (`after` · `parallel-with` · 그 밖의 값이나 값 없음)으로 끼운 단계를 놓는다. 한 자리에
   여럿이면 선언 순서(프로파일 → `workflowExtensions` → `insert`)다.
3. 끼운 단계는 **한 번만** 들어간다. 앵커 조건에 맞는 단계가 여럿이면 첫 단계에만
   놓는다(`insertedStep`이 앵커를 고르는 규칙과 같다). 같은 id가 다시 나오면 먼저 나온
   것만 센다. `id`가 없는 삽입은 세지 않는다(`knownStepIds`와 같다).
4. 어느 삽입이 이 흐름 · 이 단계에 걸리는지는 기존 판정을 그대로 쓴다 —
   `extensionApplies`(`workflow: "*"` 포함)와 `anchoredAt`. 새 판정을 만들지 않는다.
5. 마지막에 `capability === 'git-operations'`인 **워크플로 단계**를 뺀다. 끼운 단계는
   앵커가 Git 단계여도 빠지지 않는다(요구사항 3).

`total`은 이 목록의 길이, `index`는 목록에서의 1부터 센 자리다.

### C2. `stepPosition` (새 export, 순수 함수)

```js
/**
 * @param {object} workflow
 * @param {string} stepId
 * @param {object[]} [profiles]
 * @returns {{ index: number, total: number } | null}
 */
export function stepPosition(workflow, stepId, profiles)
```

- `stepId`가 진행 순서(C1)에 있으면 `{ index, total }`.
- Git 단계이거나, 워크플로에도 끼운 단계에도 없는 id면 `null`.
- `workflow` · `workflow.steps` · `profiles`가 없거나 `null`이어도 던지지 않는다.
- 부수효과가 없다. 파일을 읽지 않는다.

모듈은 `tooling/briefing/step.mjs`다. 순서 목록을 내는 내부 함수를 따로 두는지는
구현의 선택이고 계약이 아니다.

### C3. `buildStepBriefing`의 `position`

| 단계 | `position` |
|---|---|
| 워크플로의 단계, Git 단계가 아님 | `stepPosition`의 결과 — `{ index, total }` |
| 워크플로의 단계, Git 단계 | `null` |
| 팩이 끼운 단계 | `stepPosition`의 결과 — `{ index, total }` (지금은 `null`) |
| 없는 단계 | 브리핑 자체가 `null` (지금과 같다) |

`position`의 키는 `index` · `total` 둘뿐이다. 다른 필드(`capability` · `inserted` ·
`insertions` 등)는 모양도 값도 바뀌지 않는다. Git 단계인지 가리는 새 필드를 두지 않는다 —
`capability`가 이미 말한다.

### C4. 머리줄 (관찰되는 출력)

`renderStepBriefing(b)`의 첫 줄은 정확히 다음 셋 중 하나다. `단계` 뒤 공백 둘, 단계 id 뒤
공백 셋은 지금과 같다.

| 경우 | 첫 줄 |
|---|---|
| `b.inserted`가 없고 `b.position`이 있다 | `단계  <id>   (<흐름> <index>/<total>)` |
| `b.inserted`가 없고 `b.position`이 `null`이다 | `단계  <id>   (<흐름> · Git 단계)` |
| `b.inserted`가 있다 | `단계  <id>   (<흐름> <index>/<total> · 팩이 끼운 단계 — <앵커> <앞\|뒤\|와 함께>)` |

- 렌더는 Git 단계인지를 다시 계산하지 않는다. `position`이 `null`인지만 본다.
- 끼운 단계의 `position`이 `null`인 객체(바깥에서 손으로 만든 것)를 받아도 던지지 않고
  번호 없이 지금 모양(`(<흐름> · 팩이 끼운 단계 — …)`)으로 낸다.
- 둘째 줄부터는 바뀌지 않는다.

### C5. 실제 흐름에서 나와야 하는 값

팩이 없을 때(`packs: []` — 하네스 자신의 프로파일).

| 흐름 | 워크플로 단계 | Git 단계 | `total` | 예 |
|---|---|---|---|---|
| `change-light` | 20 | 6 | 14 | `logic-scaffold` → `(change-light 2/14)`, `review` → `14/14` |
| `change` | 29 | 6 | 23 | `review` → `(change 23/23)` |
| `bugfix` | 28 | 5 | 23 | |
| `review` | 7 | 2 | 5 | |

모든 흐름에서 Git 단계는 `(<흐름> · Git 단계)`다. 예: `commit` → `(change-light · Git 단계)`.

`packs: [ui]`일 때 화면 팩이 `accessibility`를 `documentation` 앞에 끼운다.

| 흐름 | `total` | `accessibility` | `documentation` |
|---|---|---|---|
| `change` | 24 | `(change 21/24 · 팩이 끼운 단계 — documentation 앞)` | `(change 22/24)` |
| `change-light` | 15 | `(change-light 12/15 · 팩이 끼운 단계 — documentation 앞)` | `(change-light 13/15)` |

### 바꾸지 않는 것

- `tooling/generators/commands.mjs`의 `stepCount`와 흐름 명령의 「단계 N개다」. 그 수는
  「워크플로 파일이 가진 것만 센다」는 따로 정한 규칙을 따른다(같은 파일의 주석). 아래
  「가정과 미해결」 3번.
- `tooling/briefing/cli.mjs`. 없는 단계일 때의 「단계 N개:」 목록(`knownStepIds`)도 그대로다.
- `docs/adr/` 아래 기존 문서. ADR-0045의 「14단계」는 이 변경으로 안내와 맞게 된다.
- 워크플로 선언(`workflows/*.yaml`)과 팩 목록.

## 작업 단위와 병렬화

컴포넌트 트리는 없다. 데이터 흐름: 워크플로 파일 · 팩 목록 → `cli.mjs`가 읽어
`buildStepBriefing({ workflow, stepId, profiles, … })` → `position` →
`renderStepBriefing`의 첫 줄.

| 단위 | 파일 | 계약 |
|---|---|---|
| W1 순서 계산 | `tooling/briefing/step.mjs` — `stepPosition` | C1 · C2 |
| W2 브리핑과 머리줄 | `tooling/briefing/step.mjs` — `buildStepBriefing` · `insertedStepBriefing` · `renderStepBriefing` | C3 · C4 |
| W3 문서 | 아래 documentation-impact | — |

W1 · W2는 같은 파일이고 W2가 W1을 부른다. 한 작업자가 차례로 한다. W3은 파일이 겹치지
않아 독립이다.

**신규 모듈은 없다.** `logic-scaffold`가 만들 파일은 없고 할 일은 하나다 —
`tooling/briefing/step.mjs`에 `stepPosition`을 C2의 시그니처로, 동작 없이(늘 `null`을
돌려주게) export해 둔다. 새 export라 이것이 없으면 테스트 파일 전체가 import 해석에서
죽고, 그것은 red가 아니다. `buildStepBriefing` · `renderStepBriefing`은 스캐폴드에서
건드리지 않는다.

### `change`의 단계와의 대응

| 단계 | 이 변경에서 하는 일 |
|---|---|
| `logic-scaffold` | `stepPosition` 빈 export 하나 (위) |
| `unit-design` · `unit-red` | U1–U16을 `tooling/validators/contracts.test.mjs`에 쓴다. red 기대는 test-plan의 unit 절 |
| `logic` | W1 · W2. `tooling/briefing/step.mjs`만 고친다 |
| `unit-green` | `test.unit` |
| `ui-scaffold` – `ui-green` | 넘어간다 (ui 해당 없음) |
| `integration-design` · `integration-red` | I5–I8을 `tooling/validators/generation-failure.test.mjs`에 쓴다. red 기대는 test-plan의 integration 절 |
| `integration-implementation` · `integration-green` | red가 `moot`이면 넘어간다 (ADR-0056). red가 났으면 `step.mjs`를 고친다 |
| `e2e-design` – `e2e-green` | 넘어간다 (e2e 해당 없음. 사람의 승인 기록이 있어야 한다 — ADR-0066) |
| `documentation` | W3 |

## test-plan

### 작업 단위별 responsibility

- W1: 흐름과 팩 선언에서 단계의 자리와 전체 개수를 낸다. Git 단계를 빼고 끼운 단계를 넣는다.
- W2: 그 결과를 브리핑 객체에 싣고 머리줄 한 줄로 찍는다.
- W3: 운영 문서가 머리줄의 숫자가 무엇을 세는지 말한다.

### pureFunctions

| 모듈 | export | 입력 | 출력 | 오류 | 부수효과 |
|---|---|---|---|---|---|
| `tooling/briefing/step.mjs` | `stepPosition` (새로) | `workflow`, `stepId`, `profiles?` | `{ index, total }` 또는 `null` (C1 · C2) | 던지지 않는다 | 없음 |
| `tooling/briefing/step.mjs` | `buildStepBriefing` | 지금과 같다 | `position`이 C3을 따른다 | 지금과 같다 | 없음 |
| `tooling/briefing/step.mjs` | `renderStepBriefing` | 브리핑 객체 | 첫 줄이 C4를 따른다 | 던지지 않는다 | 없음 |

### unit — `tooling/validators/contracts.test.mjs`

`stepPosition`

- U1: Git 단계가 없는 흐름(기존 픽스처 `워크플로`)에서 `logic` → `{ index: 2, total: 2 }`.
- U2: 비-Git 둘 사이와 뒤에 Git 단계가 섞인 흐름에서, Git 단계 뒤의 비-Git 단계는 Git을
  뺀 자리를 받고 `total`도 Git을 뺀 수다. Git 단계는 `null`.
- U3: `before`로 끼운 단계는 앵커의 자리를 받고 앵커는 하나 밀린다. `total`이 하나 는다.
- U4: `after` · `parallel-with`로 끼운 단계는 앵커 바로 다음 자리다.
- U5: `workflow: "*"`로 선언한 삽입도 센다. 다른 흐름에만 걸리는 삽입은 세지 않는다.
- U6: 앵커 조건에 단계 둘이 맞는 삽입은 한 번만 세고 첫 앵커 자리에 놓인다.
- U7: Git 단계를 앵커로 끼운 단계는 `null`이 아니고 `total`에 들어간다.
- U8: 없는 id는 `null`. `workflow`가 `undefined`, `steps`가 없음, `profiles`가 `null`이어도
  던지지 않는다.
- U9: 실제 `workflows/*.yaml` 넷을 읽어 팩 없이 `total`이 C5의 표와 같다
  (`change-light` 14 · `change` 23 · `bugfix` 23 · `review` 5). 이 파일은 이미 실제
  워크플로 파일을 읽는다(「작은 변경용 흐름」 절).

`buildStepBriefing`

- U10 (기존 유지): 「단계를 찾아 브리핑을 만든다」의 `position.index === 2` ·
  `position.total === 2`는 그대로 통과해야 한다(요구사항 4).
- U11: Git 단계의 브리핑은 `position === null`이고 `capability === 'git-operations'`,
  나머지 필드는 채워져 있다.
- U12: 끼운 단계의 브리핑은 `position`이 `{ index, total }`이고 `deepEqual`로 키가 둘뿐이다.

`renderStepBriefing`

- U13: 비-Git 단계의 첫 줄이 `/^단계 {2}logic {3}\(change 2\/2\)$/m`.
- U14: Git 단계의 첫 줄이 정확히 `단계  commit   (<흐름> · Git 단계)`이고, 출력 어디에도
  `/\d+\/\d+\)/`로 끝나는 머리줄이 없다.
- U15 (고침): 기존 「끼운 단계의 안내는 어디에 누가 끼웠는지와 적는 법을 보여 준다」의
  `/^단계 {2}accessibility {3}\(change · 팩이 끼운 단계 — documentation 앞\)/`는 C4로
  깨진다. 그 픽스처의 번호를 넣은 모양으로 고친다.
- U16: `inserted`가 있고 `position`이 `null`인 객체를 넣어도 던지지 않고 번호 없는
  모양으로 낸다.

red 기대 (`unit-red`, 스캐폴드 뒤 · `logic` 앞의 코드에서). 실패는 전부 **단언 실패**여야
한다. `SyntaxError`(없는 export)나 `TypeError`로 파일이 통째로 죽으면 red가 아니라
스캐폴드의 결함이다.

| 테스트 | 기대 | 실패하는 이유 |
|---|---|---|
| U1 | 실패 | 빈 `stepPosition`이 `null`을 낸다 |
| U2–U7 · U9 | 실패 | 같다 — `{ index, total }`이 와야 할 자리에 `null` |
| U8 | 일부 통과 | 「없는 id는 `null`」 「던지지 않는다」는 빈 export로도 성립한다. 이 테스트만으로는 red가 아니다 |
| U10 | 통과 | Git 단계 없는 흐름은 지금과 같다 (요구사항 4). 고치지 않는 기존 테스트다 |
| U11 | 실패 | Git 단계의 `position`이 `null`이 아니라 `{ index, total }`이다 |
| U12 | 실패 | 끼운 단계의 `position`이 `null`이다 |
| U13 | 통과 | 지금 코드도 `(change 2/2)`를 낸다. 회귀를 막는 테스트다 |
| U14 | 실패 | Git 단계의 머리줄에 번호가 나온다 |
| U15 | 실패 | 끼운 단계의 머리줄에 번호가 없다 |
| U16 | 통과 | 지금 코드가 이미 번호 없는 모양을 낸다. 회귀를 막는 테스트다 |

unit 계층의 red는 U1–U7 · U9 · U11 · U12 · U14 · U15가 단언에서 실패하는 것으로 성립한다.

### ui

해당 없음. 화면이 없고 프로파일에 `test.ui` 명령과 `testing.layers.ui`가 없다.

### integration — `tooling/validators/generation-failure.test.mjs`

경계: 실제 팩 목록(`packs/packs.yaml`) → `loadProfiles` → `buildStepBriefing` → CLI 표준
출력. 순수 함수 테스트는 손으로 만든 `profiles`를 넣는다. 실제 화면 팩의 선언
(`workflow: "*"` · `anchorCapability: documentation` · `mode: before`)이 개수와 자리에
들어가는지는 이 경계에서만 드러난다. 같은 파일의 I1이 이미 이 경로를 돈다.

- I5: 임시 폴더에 `packs: [ui]`인 프로파일을 두고
  `node tooling/briefing/cli.mjs change documentation --profile <그 파일>`. 종료 코드 0,
  첫 줄이 정확히 `단계  documentation   (change 22/24)`.
- I6: 같은 프로파일로 `change accessibility`. 첫 줄이
  `단계  accessibility   (change 21/24 · 팩이 끼운 단계 — documentation 앞)`.
- I7: 같은 프로파일로 `change commit`. 첫 줄이 `단계  commit   (change · Git 단계)`.
- I8: `packs: []`인 프로파일로 `change documentation`. 첫 줄이
  `단계  documentation   (change 21/23)` — 팩이 없으면 끼운 단계가 개수에 들지 않는다.

I1과 준비 과정을 나눠 써도 된다. 기존 I1–I4는 머리줄을 보지 않아 깨지지 않는다.

red 기대 (`integration-red`). `change`에서 이 단계는 `logic` · `unit-green` 뒤에 온다.
그때는 `step.mjs`가 이미 C1–C4를 따르고, `cli.mjs`는 지금도 읽은 `profiles`를
`buildStepBriefing`에 그대로 넘기므로 I5–I8은 **첫 실행부터 통과할 것으로 본다.** 그러면
`test.integration.red-proof`는 `moot`다 (ADR-0012) — 이 협력을 만든 것은 `logic` 단계의
`stepPosition`과 `buildStepBriefing`이고, 통합 계층에 따로 만들 코드가 없다. `moot`를
적을 때 그 지목을 함께 적는다. `integration-implementation` · `integration-green`은
넘어간다 (ADR-0056).

I5–I8 가운데 하나라도 실패하면 그것은 진짜 red다 — 실제 팩 목록을 읽은 `profiles`의
모양이 단위 테스트의 손으로 만든 것과 달랐다는 뜻이다. 그때는 `moot`로 적지 않고
`integration-implementation`이 `tooling/briefing/step.mjs`를 고친다. 테스트의 기대값
(C5)을 고쳐 통과시키지 않는다.

### e2e

해당 없음. 이 저장소의 e2e 계층(`tooling/validators/*.e2e.test.mjs`)은 **커밋된 생성물**을
읽는다. 생성물(`.claude/` · `.codex/`)은 `tooling/generators/`가 내고, 생성기는
`tooling/briefing/step.mjs`를 읽지 않는다(의존은 반대 방향이다). 이 변경으로 다시 나는
생성물이 없다.

### layers

| 계층 | 판정 | 사유 |
|---|---|---|
| unit | required | 순서 계산과 머리줄이 바뀌는 동작 변경이다 |
| ui | not-applicable | 화면 없음. 프로파일에 `test.ui` 명령과 계층 선언 없음 |
| integration | required | 요구사항 3이 팩이 끼운 단계를 개수에 넣는다. 그 값은 실제 팩 목록을 읽어야 정해지고, 손으로 만든 `profiles`로는 실제 선언(`workflow: "*"`)과의 어긋남이 드러나지 않는다 |
| e2e | not-applicable | 커밋된 생성물이 하나도 바뀌지 않는다 |

`change`는 네 계층의 단계를 모두 갖는다. ui와 e2e의 단계는 해당 없음 판정으로 넘어간다.
e2e의 해당 없음은 사람의 승인 기록(`approval-record = granted`)이 있어야 판정 단계를
통과한다 (ADR-0066). 승인은 이 단계가 적지 않는다.

### targets

프로파일의 어느 계층도 `commands.<key>.targets`를 선언하지 않았다. 계층마다 명령이
하나다: `test.unit` · `test.integration`.

### 요구사항과의 대응

| 요구사항 | 확인 |
|---|---|
| 1. Git을 뺀 순서와 개수 | U2 · U9 · U13 · I8 |
| 2. Git 단계는 번호 없이 | U11 · U14 · I7 |
| 3. 끼운 단계가 들어간다 | U3–U7 · U12 · U15 · I5 · I6 |
| 4. Git 단계가 없으면 지금과 같다 | U1 · U10 |
| 5. `position`의 모양 | U11 · U12 |

## documentation-impact

판정: **required**.

- `docs/operations.md` — §1.3.1 「단계 하나를 시작할 때」. 안내가 내는 것을 설명하는
  자리인데 머리줄의 숫자가 무엇을 세는지 말하지 않는다. 이 변경 뒤에는 안내의
  `2/14`와 흐름 명령의 「단계 20개다」가 서로 다른 것을 세므로, 숫자가 Git 단계를 빼고
  팩이 끼운 단계를 넣은 것이고 Git 단계는 번호가 없다는 것을 적는다. 같은 절의 「팩이 끼운
  단계도 같은 명령으로 본다」 문단에는 끼운 단계도 번호를 받는다는 것을 더한다.
- `docs/adr/0068-briefing-counts-without-git.md` — 새로 쓴다. 안내의 동작을 바꾼 결정은
  이 저장소에서 ADR로 남긴다(ADR-0065 · 0066 · 0067이 같은 축이다). 끼운 단계를 세는 것이
  흐름 명령의 「워크플로가 가진 것만 센다」와 다른 규칙이라는 점을 적는다.
- `README.md` — ADR 색인에 0068 행을 더한다.

낡지 않는 것: `docs/adr/0045-light-change-workflow.md`(「14단계」가 안내와 맞게 된다),
`docs/walkthrough.md` · `docs/vocabulary.md` · `tooling/README.md`(머리줄의 숫자를 적지
않는다), `.claude/commands/*.md`(생성물이고 이 변경으로 다시 나지 않는다).

## 시각 확인

해당 없음. 화면이 바뀌지 않는다.

## 가정과 미해결

1. **끼운 단계는 `total`에 들어가고 자기 번호도 받는다.** 들어간다는 것은 수용 기준 3이
   정했다. 자기 안내의 머리줄 모양은 요청자가 이 단계에 맡겼고, 번호를 흐름 이름 뒤에
   넣고 기존 문구를 그대로 두는 모양으로 정했다(C4의 셋째 행). 순서에 들어가는 단계가
   자기 자리를 말하지 않으면 앞뒤 단계의 번호만 하나 건너뛰어 보인다. 지금 코드는 끼운
   단계를 세지 않고 그 안내의 `position`은 `null`이므로, 이 결정으로 끼운 단계의
   `position`도 바뀐다(C3). 수용 기준 5는 `null`을 Git 단계에만 말한다 — 끼운 단계가
   `{ index, total }`을 받는 것은 그 기준과 부딪히지 않는다.
2. **요구사항 4는 「Git 단계도 끼운 단계도 없는 흐름」으로 읽었다.** Git 단계가 없고 팩이
   단계를 끼운 흐름은 3번 때문에 지금과 달라진다(`total`이 는다). 3번과 4번이 그 경우에
   부딪히고 3번을 따랐다. 실제 흐름 넷은 모두 Git 단계가 있다.
3. **흐름 명령의 「단계 20개다」는 범위 밖이다.** 요구사항은 단계 안내만 가리킨다. 이 변경
   뒤 `/change-light`는 「단계 20개다 … 워크플로 파일에 없는 단계가 1개 더 있다」고 하고
   안내는 `/14`(팩이 있으면 `/15`)라고 한다. 세는 대상이 달라 둘 다 참이지만 나란히
   보면 어긋나 보인다. 맞출지는 따로 정할 일이고, 문서(W3)가 차이를 설명한다.
4. `parallel-with`로 끼운 단계의 자리는 앵커 바로 다음으로 정했다. 순서가 없는 관계에
   번호를 주려면 어느 쪽이든 정해야 하고, 앵커가 먼저 선언된 단계다.
5. 새 ADR의 번호 0068은 지금 `docs/adr/`의 마지막(0067) 다음이다. 같은 날 다른 변경이
   먼저 쓰면 문서화 단계가 다음 번호를 쓴다.

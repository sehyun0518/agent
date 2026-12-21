# 계약: 넘어가는 단계를 묶어 안내하고, 증거를 여러 건 한 번에 적고, 쓰기 역할의 반환에 상한을 둔다

- 흐름: `change` · run `2026-12-19-lean-briefing`
- 요구사항: `requirements` 단계가 낸 작업 스펙이다(완결성 `passed`, 추론 없음). 그 파일과 근거가 된
  결정 실행(`2026-12-19-light-bugfix`, 흐름 `decide`)의 폴더는 커밋되지 않으므로 필요한 사실을 아래
  「요구사항」 · 「근거」에 옮겨 적었다.
- 앞선 계약과의 관계: [`record-template-fill.md`](record-template-fill.md)가 정한 「적는 법」 줄의 글자,
  [`record-multiple-artifacts.md`](record-multiple-artifacts.md)가 정한 `--artifact` 여럿,
  [`transcription-rule.md`](transcription-rule.md)가 정한 「옮겨 적을 때」 줄과 옮겨 적는 모양은 그대로다.
  `docs/specs/`의 다른 문서는 고치지 않는다.

## 근거

요청자(저장소 소유자)가 2026-12-19 `decide` 실행에서 선택지 0 – 6 가운데 **4a · 4b · 4d**를 골랐다(답의 원문
「진행」). 측정 근거는 SWE-bench Verified 10과제의 `bugfix` 흐름이다. 이 수치는 저장소에서 확인하지 못했다.

- 비용의 약 69%가 메인 에이전트다.
- 과제당 단계 안내 약 18번(호출당 약 1.2KB), 기록 약 18번(약 0.4KB), 역할 호출 약 11번(반환 평균 약 2.5KB).
- 메인 맥락에 쌓이는 바이트는 반환 약 50%, 안내 약 38%, 기록 약 12%.
- 선택지 문서가 4 전체로 어림한 감소는 −35 ~ 45%이고, 4d 상한을 1.2KB로 가정했다. 4c(고정 문구 접기)를
  빼므로 그 몫은 덜 준다.

ADR-0083에 옮길 버린 대안과 까닭(결정 기록의 표에서):

| 버린 것 | 무엇이었나 | 까닭 |
|---|---|---|
| 0 그대로 | `bugfix`만 둔다 | 「약 10배」가 측정 편차인지 먼저 확인하는 길이었다. 요청자는 바꾸고 다시 재는 쪽을 골랐다 |
| 1 light(unit+ui) | `change-light` 모양의 14단계 `bugfix-light` | 어림 −20 ~ 25%. 흐름이 늘면 고르는 일도 는다. 4는 흐름을 늘리지 않고 모든 흐름에 듣는다 |
| 2 light(unit) | 9단계 `bugfix-light` | 어림 −35 ~ 40%. ADR-0045 버린 대안 4와 부딪히고, 이 벤치마크(Python · 화면 없음)로는 화면 계층을 빼는 대가가 보이지 않는다. 재측정 뒤 다시 본다 |
| 3 (3a · 3b · 3c) | 테스트 실행을 메인이 직접 · 계약+테스트 묶기 · 스캐폴드 접기 | 3a −8 ~ 12%, 3b −4 ~ 6%, 3c −3 ~ 5%. red 해석의 분리, 계획과 테스트의 견제, ADR-0011의 「만들 것이 없었다/확인하지 않았다」 구분을 내려놓는다. 3b · 3c는 ADR-0004 · 0011 · 0012 개정과 모든 흐름의 단계 id 변경을 부른다 |
| 4c | 안내의 고정 문구를 두 번째부터 생략 | 같은 실행 안의 「두 번째」를 안내가 알려면 상태가 필요하다. 4a와 함께 셈한 안내 바이트 절감의 일부일 뿐이다. 재측정에서 고정 문구가 여전히 크면 다시 본다 |
| 4d의 직접 쓰기 길 | 읽기 전용 역할이 원본을 실행 폴더에 직접 써 옮겨 적기를 없앤다 | ADR-0082 버린 대안 C · ADR-0076 · ADR-0077이 버린 「역할에 쓰기 도구를 준다」를 다시 연다. 읽기 전용 경계가 판정의 독립성을 지킨다(ADR-0047 버린 대안 2) |
| 5 스킬 | 흐름 대신 스킬 하나 | 어림 −80 ~ 87%. 계약 고정 · 게이트 · 사람 승인을 내려놓아 「흐름 없이 고친 것」과 구분되지 않는다 |
| 6 섞은 안 | 2 + 3a + 4(a · b · d) | 어림 −60 ~ 70%. 2와 3a의 대가를 함께 치른다. 4를 먼저 하고 재서 정한다 |

## 요구사항

수용 기준 12개를 옮긴다.

1. (4a) 증거로 보아 넘어가는 단계(해당 없음 · moot)의 `npm run step` 출력이, 다음에 할 일이 있는 단계 앞까지
   넘어가는 단계들을 한 줄씩(단계 id · 넘어가는 까닭) 보이고 할 일이 있는 단계를 다음으로 가리킨다. 테스트가 단언한다.
2. (4a) 묶음 안에 사람 승인이 필요한 생략(해당 없음 승인 · 면제)이나 계약 이탈 알림이 있으면 그 알림이 줄지 않고
   그대로 나온다. 승인이 없어 멈춰야 하는 단계에서는 묶기가 멈추고 그 단계가 다음으로 드러난다. 테스트가 단언한다.
3. (4a) 해당 없음 · moot가 아닌 단계는 묶이지 않는다. 묶인 단계에 기록이 필요한지는 바뀌지 않는다. 기존 안내
   테스트가 그대로 통과한다.
4. (4b) 같은 흐름 · 같은 단계의 증거 여러 건을 한 번의 `npm run record`로 적으면 `evidence.yaml`에 각 건이 기존
   레코드 모양 그대로 더해지고 종료 코드는 0이다. 출력은 적은 건수와 각 건의 kind · status를 짧게 보인다.
5. (4b) 한 건이라도 거부되면 `evidence.yaml`은 호출 전과 바이트 단위로 같고 종료 코드는 0이 아니다. 거부 사유는
   거부된 건마다 따로 나온다. 테스트가 단언한다.
6. (4b) 지금의 한 건 형식 호출이 이전과 같은 결과(적힌 레코드 · 종료 코드)를 낸다. 이미 적힌 `evidence.yaml`과 호환된다.
7. (4b) 단계 안내의 「적는 법」이 여러 건 형식을 보인다. 테스트가 단언한다.
8. (4d) 쓰기 도구가 있는 역할의 문서에 반환 규칙이 있다 — 자세한 내용은 실행 폴더 원본 파일에, 반환은 상한 안의
   요약과 원본 경로만. 꼴에 결과 · 바꾼 파일 · 원본 경로 · 막힌 것이 들어간다. 상한 값은 이 계약이 정한 값이다.
9. (4d) 쓰기 도구가 없는 역할의 문서에는 상한이 적히지 않고 ADR-0082의 옮겨 적기가 그대로다. 상한을 검사하는
   코드는 없다. 읽기 전용 역할에 쓰기 도구가 주어지지 않는다.
10. `npm run generate` 뒤 `.claude/` · `.codex/`가 재생성 결과와 일치한다. 역할 문서에 이웃 capability id나 단계
    id가 새로 생기지 않는다.
11. `docs/adr/`에 ADR-0083 — 결정 · 버린 대안(위 표, 까닭 포함) · 대가 · 다시 볼 조건 · ADR-0065 · 0052 · 0047 ·
    0082와의 관계. README의 ADR 표에 0083. `docs/operations.md`의 해당 절이 새 동작과 맞다.
12. `tooling/` 코드 · 테스트 주석에 이력 서술 · PR 번호 · 결정 이유 문단이 없다. `docs/**/*.md` · `README.md` ·
    `tooling/**/*.mjs`에 리뷰 봇 업체 이름이 없다. 기존 전체 테스트와 검사가 통과한다.

하지 않는 것: 고정 문구 접기(4c), 새 흐름, 역할 묶기, 읽기 전용 역할에 쓰기 도구 주기, 반환 상한을 검사로
강제하기, 증거 레코드 모양 바꾸기, 쓰기 도구가 없는 역할의 반환에 상한 적용, 효과 측정과 재측정.

## 제약

구현 · 테스트 · 문서화 단계가 모두 지킨다.

- `tooling/` 코드와 테스트에 이력 서술 · PR 번호 · 결정 이유 문단을 주석으로 쓰지 않는다. 함수당 많아야 한 줄
  설명, 코드만으로 알 수 없는 함정 한 줄, 객체 모양을 알리는 타입 줄만 쓴다.
- 역할 문서(`capabilities/*/agents/*.md`)에 이웃 capability id와 단계 id를 적지 않는다.
- 문서(`docs/**/*.md` · `README.md`)와 `tooling/**/*.mjs`에 리뷰 봇 업체 이름을 적지 않는다.
- `.claude/` · `.codex/`는 손으로 고치지 않는다. 소스를 고치고 `npm run generate`로 다시 낸다(C9).
- 증거 레코드의 모양(`renderRecord`가 내는 필드와 순서)은 바꾸지 않는다.

## 무엇이 바뀌는가

| 곳 | 지금 | 바뀐 뒤 |
|---|---|---|
| 넘어가는 단계의 `npm run step` 출력 | 그 단계 하나만 말한다 | 「넘어간다」 묶음 바로 뒤에 뒤이어 넘어가는 단계 묶음과 「다음 단계」 줄 (C1 – C3) |
| `npm run record` | 한 호출에 한 건. 자리 인자가 넷을 넘으면 사용법 오류 | `--and <kind> <status> …`로 같은 단계의 여러 건. 하나라도 거절되면 아무것도 적지 않는다. 한 건 호출은 출력까지 그대로 (C4 – C5) |
| 「남겨야 하는 증거」 절 | 「적는 법」 줄 하나 | `kind`가 둘 이상이면 그 바로 위에 「여러 건」 줄 (C6) |
| 쓰기 도구를 선언한 역할 문서 8개 | 반환 절에 상한이 없다 | 반환 절 끝에 1,200바이트 상한 · 원본 파일 · 다섯 줄 꼴 (C7) |
| `/record` 명령(생성물) | 「한 건」 | `--and` 사용법과 설명 (C8) |
| ADR · 운영 문서 · README · 도구 안내 | — | C10 |

화면이 없다. 컴포넌트 · props · API 스키마 · 측정 이벤트는 이 변경에 없다(요구사항의 `measurement`가 「없음」).
이 저장소에는 `tsconfig`도 TypeScript 소스도 없어 타입 계약 파일을 두지 않는다(기존 `docs/specs/`의 규약과 같다).
고정하는 것은 아래 함수의 입출력(JSDoc)과 문자열이다.

## 고정하는 계약

### C1. 넘어가는 단계 묶기의 순수 함수 — `tooling/briefing/step.mjs`

새 export 다섯. 모두 부수효과가 없고 던지지 않으며 입력을 바꾸지 않는다.

```js
/**
 * 진행 순서(Git 단계를 빼고 팩이 끼운 단계를 넣은 순서, ADR-0068)에서 이 단계 뒤의 단계 id.
 * 진행 순서에 없는 단계(Git 단계 · 없는 id)면 빈 배열.
 * @returns {string[]}
 */
export function stepsAfter(workflow, stepId, profiles)

/**
 * 넘어가는 단계를 묶을 때 이 안내의 자리.
 * @param {object|null|undefined} b buildStepBriefing이 낸 안내(CLI가 exemption을 채운 뒤)
 * @returns {{role: 'work'} | {role: 'pass'} | {role: 'stop', reasons: Array<'blocked'|'approval'|'deviation'|'stale'>}}
 */
export function bundleRoleOf(b)

/**
 * 묶인 단계 아래에 그대로 낼 알림 줄. 그 단계를 따로 부른 안내가 내는 같은 줄이고, 빈 줄은 뺀다.
 * @returns {string[]}
 */
export function passThroughNoticeLines(b)

/**
 * @param {object} start 부른 단계의 안내
 * @param {object[]} following 진행 순서로 그 뒤 단계들의 안내. 첫 'pass'가 아닌 것 뒤는 보지 않는다
 * @returns {null | {steps: Array<{step: string, reason: 'not-applicable'|'moot', layer: string, notices: string[]}>, next: null | {step: string, stop: null | Array<'blocked'|'approval'|'deviation'|'stale'>}}}
 */
export function passThroughBundleOf(start, following)

/**
 * 묶음의 줄. 묶음이 없으면 빈 배열.
 * @param {ReturnType<typeof passThroughBundleOf>|undefined} bundle
 * @param {string} workflowId
 * @param {string} [selectors] recordSelectors가 낸 꼬리
 * @returns {string[]}
 */
export function renderPassThroughBundle(bundle, workflowId, selectors = '')
```

**`stepsAfter`** — 지금의 내부 함수 `progressOrder(workflow, profiles)`의 결과에서 `stepId`의 자리 다음부터 끝까지.
`stepId`가 그 안에 없으면 `[]`. `change`의 `ui-scaffold` → `ui-design`부터 `review`까지 열다섯, `review` → `[]`,
`commit`(Git 단계) → `[]`.

**`bundleRoleOf`** — 아래를 차례로 본다.

1. `b`가 객체가 아니거나 `b.passThrough`가 참이 아니면 `{ role: 'work' }`. 팩이 끼운 단계의 안내는
   `passThrough`가 없으므로 언제나 `work`다.
2. 멈출 까닭을 이 순서로 모은다.
   - `blocked` — `Array.isArray(b.blocked) && b.blocked.length > 0`.
   - `approval` — `b.approval === 'missing'`이고, 면제가 아니다. 면제는 `b.passThrough.layer === 'e2e'`이고
     `findExemption(b.exemption)?.exempt === true`일 때뿐이다.
   - `deviation` — `b.deviationNotice?.records`가 비어 있지 않은 배열이고 `b.deviationNotice.approval !== 'granted'`.
   - `stale` — `b.staleNotice`가 참.
3. 모은 것이 있으면 `{ role: 'stop', reasons }`, 없으면 `{ role: 'pass' }`.

| 입력 (요지) | 반환 |
|---|---|
| `null` · `undefined` · `{}` · `{ passThrough: null }` | `{role:'work'}` |
| `passThrough:{reason:'moot', layer:'integration'}`, `approval:null` | `{role:'pass'}` |
| `passThrough:{reason:'not-applicable', layer:'ui'}`, `approval:null` | `{role:'pass'}` |
| `passThrough:{reason:'not-applicable', layer:'integration'}`, `approval:'granted'` | `{role:'pass'}` |
| 같은 것에 `approval:'missing'` | `{role:'stop', reasons:['approval']}` |
| `layer:'e2e'`, `approval:'missing'`, 면제 성립 | `{role:'pass'}` |
| `layer:'e2e'`, `approval:'missing'`, 면제 불성립(`exempt:false`) | `{role:'stop', reasons:['approval']}` |
| `layer:'e2e'`, `approval:'granted'`, 면제 불성립 | `{role:'pass'}` |
| `pass` 조건에 `deviationNotice:{records:[{…}], approval:'missing'}` | `{role:'stop', reasons:['deviation']}` |
| `deviationNotice:{records:[{…}], approval:'granted'}` | `{role:'pass'}` |
| `deviationNotice:{records:[], resolved:[{…}], approval:'missing'}` | `{role:'pass'}` |
| `staleNotice:{rerun:['specification'], …}` | `{role:'stop', reasons:['stale']}` |
| `blocked:[{…}]` · `approval:'missing'` · `staleNotice` 함께 | `{role:'stop', reasons:['blocked','approval','stale']}` |

**`passThroughNoticeLines`** — `renderStepBriefing(b)`가 내는 두 구간의 줄을 그 순서로 이어 붙이고 `''`를 뺀 것이다.

1. 알림 구간: 지금 `renderStepBriefing`이 「⚠ 이 흐름으로는 끝까지 갈 수 없다」 구간 다음, 「넘어간다」 구간 앞에서
   내는 줄 전부(`renderCrossCheck` · 승인 묶음과 그 면제 거절 줄 · `renderExemptionNotice` · `renderDeviationNotice` ·
   `renderStaleNotice`, 지금 `step.mjs:1093-1105`).
2. 넘어감의 승인 구간: 「넘어간다」 구간의 고정 두 줄(까닭 · 「역할을 부르지 않고 …」) 뒤에 내는 줄 전부(면제 줄 ·
   ✓ 승인 줄 · ⚠ 승인 없음 두 줄 · 면제 거절 줄, 지금 `step.mjs:1115-1129`). 들여쓰기 두 칸은 그대로다.

`b.passThrough`가 없으면 2는 비어 있다. 구현은 두 구간을 내부 함수로 떼어 `renderStepBriefing`과 이 함수가 함께
부른다. **`passThroughBundle`이 없는 안내의 `renderStepBriefing` 출력은 지금과 한 글자도 다르지 않아야 한다.**

| 입력 | 반환 |
|---|---|
| moot로 넘어가고 알림이 없는 안내 | `[]` |
| 해당 없음 · 승인 있음 | `['  ✓ 사람의 승인 기록이 있다 (approval-record = granted)']` |
| e2e 해당 없음 · 면제 성립(바뀐 파일 2개) | 면제 묶음 네 줄(제목 · ✓ · 선언 · 작업 트리) 다음에 `'  ✓ 사람의 승인을 요구하지 않는다 — 바뀐 파일 2개가 전부 프로파일이 선언한 경로 안이다 (ADR-0081)'` |
| 해당 없음 · 승인 있음 · 승인된 계약 이탈 1건 | 이탈 묶음 넷(제목 · 기록 · 규칙 · ✓) 다음에 ✓ 승인 줄 |

**`passThroughBundleOf`** —

1. `bundleRoleOf(start).role !== 'pass'`이면 `null`. 부른 단계 자신이 멈출 단계거나 할 일이 있는 단계면 묶지 않는다.
2. `following`을 앞에서부터 본다. `role`이 `pass`면 `{ step: f.step, reason: f.passThrough.reason, layer: f.passThrough.layer, notices: passThroughNoticeLines(f) }`를
   `steps`에 넣고 계속한다. `work`면 `next = { step: f.step, stop: null }`, `stop`이면 `next = { step: f.step, stop: reasons }`로 두고 멈춘다.
3. 끝까지 `pass`뿐이면(또는 `following`이 비었거나 배열이 아니면) `next = null`이다.
4. `{ steps, next }`를 돌려준다. `steps`는 비어 있을 수 있다.

**`renderPassThroughBundle`** — `bundle`이 객체가 아니면 `[]`. 아니면 빈 줄 하나로 시작한다.

- `steps`가 하나 이상이면 제목 `이어서 넘어가는 단계  (<N>개)`, 그리고 단계마다 `  <id> — <까닭>`, 그 아래 `notices`의
  줄마다 앞에 공백 네 칸을 붙인 줄.
- 이어서 「다음 단계」 줄과, `next`가 있으면 그 단계를 여는 명령 줄.

| 값 | 글자 |
|---|---|
| 까닭 · `not-applicable` | `<layer> 계층 해당 없음 (ADR-0038)` |
| 까닭 · `moot` | `<layer> 계층의 테스트가 처음부터 통과했다 (ADR-0056)` |
| `next.stop === null` | `다음 단계  <id> — 할 일이 있다` |
| `next.stop`이 배열 | `다음 단계  <id> — 넘어가는 단계이지만 여기서 멈춘다: <까닭들을 ' · '로>` |
| 멈춤 `blocked` | `판정이 이 흐름의 뒤 단계와 어긋난다 (ADR-0067)` |
| 멈춤 `approval` | `사람의 승인 기록이 없다 (ADR-0066)` |
| 멈춤 `deviation` | `승인되지 않은 계약 이탈 기록이 있다 (ADR-0078)` |
| 멈춤 `stale` | `앞 단계를 다시 한 뒤로 이 단계의 근거가 낡았을 수 있다 (ADR-0080)` |
| `next === null` | `다음 단계  없다 — 진행 순서가 여기서 끝난다. Git 단계는 따로 부른다` |
| 여는 명령 | `  npm run step -- <workflowId> <id><selectors>` |

예 — 여덟 단계를 묶고 할 일이 있는 단계를 가리킬 때(선택자 ` --profile p --run r1`):

```text

이어서 넘어가는 단계  (8개)
  ui-design — ui 계층 해당 없음 (ADR-0038)
  ui-red — ui 계층 해당 없음 (ADR-0038)
  ui-implementation — ui 계층 해당 없음 (ADR-0038)
  ui-green — ui 계층 해당 없음 (ADR-0038)
  integration-design — integration 계층 해당 없음 (ADR-0038)
      ✓ 사람의 승인 기록이 있다 (approval-record = granted)
  integration-red — integration 계층 해당 없음 (ADR-0038)
      ✓ 사람의 승인 기록이 있다 (approval-record = granted)
  integration-implementation — integration 계층 해당 없음 (ADR-0038)
      ✓ 사람의 승인 기록이 있다 (approval-record = granted)
  integration-green — integration 계층 해당 없음 (ADR-0038)
      ✓ 사람의 승인 기록이 있다 (approval-record = granted)
다음 단계  e2e-design — 할 일이 있다
  npm run step -- change e2e-design --profile p --run r1
```

묶을 단계가 없을 때(`steps: []`, 다음이 멈출 단계):

```text

다음 단계  integration-design — 넘어가는 단계이지만 여기서 멈춘다: 사람의 승인 기록이 없다 (ADR-0066)
  npm run step -- change integration-design --profile p --run r1
```

### C2. 단계 안내의 배선 — `renderStepBriefing`

- 「넘어간다」 구간(지금 `step.mjs:1107-1130`)을 다 낸 바로 뒤에 `renderPassThroughBundle(b.passThroughBundle, b.workflow, recordSelectors(b))`의 줄을 낸다.
  그 다음은 지금처럼 「계약이 있는 곳」 등이다.
- `b.passThroughBundle`이 없으면(지금의 모든 단위 테스트의 안내 객체) 출력은 지금과 같다.
- `buildStepBriefing` · `insertedStepBriefing`의 반환 모양은 바뀌지 않는다. 묶음은 CLI가 붙인다.

### C3. CLI의 배선 — `tooling/briefing/cli.mjs`

지금의 보강(실행 · 프로파일 · `existingArtifacts` · 트리 · 사후 대조 · 면제)을 마친 뒤, 렌더 전에:

1. `bundleRoleOf(briefing).role === 'pass'`일 때만 한다. 증거를 대조하지 않은 안내는 `passThrough`가 없으므로 하지 않는다.
2. `stepsAfter(workflow, stepId, profiles)`의 id마다 지금과 같은 입력(`workflow` · `capabilities` · `profiles` · `gates` ·
   `evidence` · `evidencePositions` · `evidenceVocabulary`)으로 `buildStepBriefing`을 부른다. 결과가 없으면 멈춘다.
3. 그 안내에 부른 단계와 같은 `profilePaths` · `runId`를 붙이고, `exemption`이 있으면 부른 단계와 같은 방법으로
   `profileFiles` · `changes` · `head`를 채운다. `workingTreeChanges` · `headFacts`는 한 번만 구해 다시 쓴다.
4. 목록에 넣고, `bundleRoleOf`가 `pass`가 아니면 멈춘다.
5. `briefing.passThroughBundle = passThroughBundleOf(briefing, 목록)`.

표준 오류 · 종료 코드 · `--strict`의 동작 · 증거 파일은 바뀌지 않는다. 묶인 단계에는 기록을 요구하지 않는다 —
지금처럼 「역할을 부르지 않고 증거도 남기지 않는다」다.

### C4. 여러 건 기록의 순수 함수 — `tooling/briefing/record.mjs`

새 export 다섯. 부수효과가 없고 던지지 않는다.

```js
/**
 * 기록 명령의 인자를 건으로 나눈다. `used`의 자리(프로파일 인자)는 건너뛴다.
 * @param {string[]} args process.argv.slice(2)
 * @param {Set<number>} [used]
 * @returns {{workflowId: string, stepId: string, entries: Array<{kind: string, status: string, summary?: string, artifacts: string[], producedBy?: string}>, run?: string, dryRun: boolean}
 *   | {error: 'missing-value', flag: string} | {error: 'unknown-flag', flag: string} | {error: 'usage'}}
 */
export function parseRecordArgs(args, used)

/**
 * 레코드 여럿을 차례로 덧붙인 본문. 한 건마다 appendRecord와 같은 확인을 거친다.
 * @param {string|null} text
 * @param {object[]} records
 * @param {(text: string) => unknown} parse
 * @returns {{text: string, count: number} | {error: string, detail?: string, index?: number}}
 */
export function appendRecords(text, records, parse)

/** @param {{shown: string, records: object[], count: number}} input @returns {string[]} */
export function batchWrittenLines(input)

/** @param {{shown: string, records: object[]}} input @returns {string[]} */
export function batchDryRunLines(input)

/** @param {{total: number, refused: Array<{index: number, kind: string, status: string, problems: Array<{problem: string, detail?: string}>}>}} input @returns {string[]} */
export function batchRefusalLines(input)
```

**입력 형식 (`parseRecordArgs`)** — 첫 건은 지금 그대로이고, 둘째 건부터 `--and`로 시작한다.

```text
npm run record -- <workflow> <step> <kind> <status> [--summary "<한 줄>"] [--artifact <경로>]... [--produced-by <…>]
                  [--and <kind> <status> [--summary "<한 줄>"] [--artifact <경로>]... [--produced-by <…>]]...
                  [--profile <경로>] [--run <runId>] [--dry-run]
```

- `--and`는 값을 받지 않는 구분자다. `--and`로 나뉜 구간 하나가 한 건이다. 첫 구간의 자리 인자는 넷(흐름 · 단계 ·
  kind · status), 둘째 구간부터는 둘(kind · status)이다.
- `--summary` · `--artifact` · `--produced-by`는 **그것이 놓인 구간의 건**의 것이다. 한 구간 안에서 `--summary` ·
  `--produced-by`는 마지막 값, `--artifact`는 준 순서대로 모은다(지금과 같다).
- `--run` · `--dry-run` · `--profile`은 **호출 전체**의 것이고 어느 구간에 있어도 된다. `--run`은 마지막 값이다.
- 오류는 지금의 순서로 가린다. ① 값 플래그(`--summary` · `--artifact` · `--produced-by` · `--run`) 뒤에 값이 없거나
  `--`로 시작하면, 왼쪽에서 첫 그것에 `{error:'missing-value', flag}`. ② 남은 인자 가운데 `--`로 시작하고 `--and` ·
  `--dry-run`이 아닌 첫 것에 `{error:'unknown-flag', flag}`. ③ 첫 구간의 자리 인자가 넷이 아니거나, 뒤 구간의 자리
  인자가 둘이 아니거나(끝에 `--and`만 있는 것 포함), 자리 인자가 빈 문자열이면 `{error:'usage'}`.
- 반환의 `run`은 `--run`이 없으면 키가 없다. `summary` · `producedBy`는 주지 않았으면 키가 없다.

| `args` (프로파일 인자 없음) | 반환 |
|---|---|
| `change unit-red test.unit.red-proof confirmed --summary s --artifact a.txt` | `{workflowId:'change', stepId:'unit-red', entries:[{kind:'test.unit.red-proof', status:'confirmed', summary:'s', artifacts:['a.txt']}], dryRun:false}` |
| `change specification k1 s1 --artifact a --and k2 s2 --summary t --artifact b --artifact c --and k3 s3 --produced-by user --run r1 --dry-run` | 세 건 — `{k1,s1,artifacts:['a']}`, `{k2,s2,summary:'t',artifacts:['b','c']}`, `{k3,s3,artifacts:[],producedBy:'user'}`; `run:'r1'`, `dryRun:true` |
| `--run r1 change s k st --and k2 s2 --run r2` | `run:'r2'`, 두 건 |
| `change s k st --summary` | `{error:'missing-value', flag:'--summary'}` |
| `change s k st --artifact --and k2 s2` | `{error:'missing-value', flag:'--artifact'}` |
| `change s k st --bogus` | `{error:'unknown-flag', flag:'--bogus'}` |
| `change s k` · `change s k st extra` · `change s k st --and k2` · `change s k st --and` · `change s k st --and k2 s2 x` | `{error:'usage'}` |

**덧붙이기 (`appendRecords`)** — `records`가 비었거나 배열이 아니면 `{error:'no-records'}`. 아니면 `text`에서
시작해 `appendRecord(지금 본문, records[i], parse)`를 차례로 부른다. 하나라도 `error`를 내면 그 결과에
`index: i + 1`을 더해 돌려주고 멈춘다. 다 되면 마지막 본문과 그 `count`다. 결과 본문은
`appendRecord(appendRecord(text, a).text, b).text`와 바이트로 같다.

**CLI (`record-cli.mjs`)** —

1. `parseRecordArgs(args, used)`. `missing-value`는 `${flag} 뒤에 값이 없다.`, `unknown-flag`는
   `모르는 옵션: ${flag}\n${USAGE}`, `usage`는 `USAGE`와 워크플로 목록 줄 — 셋 다 표준 오류, 종료 코드 2(지금과 같다).
2. 흐름 · 단계 확인(종료 코드 2), 선언 · 어휘 읽기는 지금과 같고 한 번이다.
3. 건마다 레코드를 만든다. `producedBy`는 그 건의 `--produced-by`가 없으면 지금 규칙(흐름 밖 증거면 없음, 아니면
   단계의 capability · 끼운 단계의 실행자)을 **그 건의 kind로** 적용한다. `tree`는 `TREE_KINDS`에 든 kind의 건에만,
   `workingTreeSha`는 한 번만 구한다. `artifact`는 지금처럼 하나면 문자열, 둘 이상이면 배열을 `buildRecord`에 준다.
4. 건마다 `checkArtifactValues` · `checkRecord`로 본다. **어느 건이든 문제가 있으면 아무것도 쓰지 않는다.**
5. 실행 결정(`resolveRun`, 오류면 종료 코드 2)과 파일 읽기는 지금과 같다. `appendRecords`가 `error`면 지금의
   `적지 않았다 — <파일>` 두 줄(표준 오류, 종료 코드 1)이고 쓰지 않는다.
6. 다 맞으면 **한 번에** 쓴다(`writeFileSync` 한 번). `--dry-run`이면 쓰지 않는다.
7. 알림은 건의 순서대로: 트리를 구하지 못했으면 그 알림 한 번, 흐름 밖 증거 · 선언하지 않은 kind 알림은 건마다,
   팩이 끼운 단계 알림은 한 번, 통합 · E2E 해당 없음 알림은 그 건마다(승인 유무는 **덧붙인 뒤의 본문** 기준이다 —
   같은 호출에 `approval-record granted`가 있으면 ✓다).

**한 건이면 지금과 같다.** 건이 하나인 호출은 표준 출력 · 표준 오류 · 종료 코드 · 적힌 바이트가 지금과 한 글자도
다르지 않다(「적었다 — <파일>  (N번째)」와 레코드 블록, 거절이면 「적지 않았다.」와 사유 줄, `declaredOnRefusal`).

**여러 건의 출력** (건이 둘 이상일 때만):

| 경우 | 줄 (표준 출력 또는 표준 오류) |
|---|---|
| 적었다 (`batchWrittenLines`, 표준 출력) | `적었다 — <shown>  <N>건 (<a> – <b>번째)` 다음에 건마다 `  <kind> <status>`. `b`는 덧붙인 뒤의 건수, `a = b - N + 1` |
| `--dry-run` (`batchDryRunLines`, 표준 출력) | `적지 않았다 (--dry-run). <shown>에 <N>건이 이렇게 덧붙는다:`, 빈 줄, 그리고 건마다 `renderRecord(r).trimEnd()`를 줄로 나눈 것 |
| 거절 (`batchRefusalLines`, 표준 오류, 종료 코드 1) | `적지 않았다 — <total>건 가운데 <M>건이 맞지 않아 아무것도 적지 않았다.` 다음에 거절된 건마다 `  <i>번째  <kind> <status>`와 그 사유마다 `    <describeRefusal(problem)>`. 그 뒤에 `declaredOnRefusal`(모든 거절 사유를 합쳐 한 번) |

예 — 셋째 건이 원본 없이 왔고 둘째 건의 status가 틀렸을 때:

```text
적지 않았다 — 3건 가운데 2건이 맞지 않아 아무것도 적지 않았다.
  2번째  test.integration.applicability nope
    허용되지 않는 status — test.integration.applicability: nope (허용: applicable · not-applicable)
  3번째  changed-files recorded
    changed-files 는 원본 경로가 필수다 — --artifact <경로>

specification 단계가 남기는 증거  (kind = status 후보)
  …
```

예 — 세 건을 적었을 때(파일에 이미 4건):

```text
적었다 — .harness/runs/r1/evidence.yaml  3건 (5 – 7번째)
  test.ui.applicability not-applicable
  test.integration.applicability applicable
  approval-record granted
```

`USAGE`는 위 「입력 형식」의 세 줄을 `사용법: npm run record -- …`로 시작해 지금처럼 줄을 맞춘다. 파일 머리 주석은
「증거 레코드를 적는다」로 고친다.

### C5. 위임 항목과 경계 사례의 결정

| 항목 | 정한 것 | 까닭 |
|---|---|---|
| 여러 건 입력 형식 | 한 명령줄 안에서 `--and <kind> <status>`로 건을 잇는다. 흐름 · 단계는 한 번 | 「같은 흐름 · 같은 단계」를 모양이 강제한다. 표준 입력이나 파일로 받으면 부른 쪽이 임시 파일을 쓰거나 리다이렉트를 써야 하고, 둘 다 실행 환경의 셸 권한 확인에 걸리기 쉽다(ADR-0077 · ADR-0082 버린 대안 B). 지금 한 건 형식이 그대로 첫 건이라 6을 지키기 쉽다 |
| 한 건이 거절될 때 | 전부 거절 — 아무것도 쓰지 않는다 | 요구사항 5. 일부만 적히면 부른 쪽이 어느 건이 적혔는지 다시 읽어야 하고, 같은 호출을 고쳐 다시 부르면 앞 건이 두 번 적힌다 |
| 반환 상한 값 | **1,200바이트(UTF-8)**. 역할 문서에는 「한글 한 글자는 3바이트 — 한글로만 400자 남짓」을 함께 적는다 | 선택지 문서가 어림에 쓴 값이고 측정 평균(2.5KB)의 절반이다. 측정이 바이트였으므로 같은 단위로 둔다. 다시 잴 때 이 값으로 대조한다 |
| 반환의 꼴 | 다섯 줄 — 결과 · 바꾼 파일 · 원본 · 증거 · 막힌 것 (C7) | 요구사항이 꼭 넣으라는 넷(결과 · 바꾼 파일 · 원본 경로 · 막힌 것)에, 부른 쪽이 기록 명령을 부르는 데 쓰는 증거를 더했다. ADR-0047 결정 1의 넷과 어긋나지 않는다 — 그 둘째(파일 경로)를 바꾼 파일과 원본으로 나눈 것이다. 그래서 역할 문서의 「반환에 넣는 것은 넷입니다.」 목록은 그대로 둔다 |
| 묶음 출력의 모양 | C1의 표와 예. 「넘어간다」 구간 바로 뒤에 둔다 | 넘어간다는 말 바로 뒤에 어디까지 넘어가는지가 와야 읽는 쪽이 안내를 더 열지 않는다. 묶인 단계의 알림을 그 단계의 안내와 **같은 함수의 같은 글자**로 내면, 줄이지 않았다는 것을 테스트가 글자로 견줄 수 있다 |
| 「여러 건」 줄의 자리 | 「적는 법」 줄 **바로 위** | 기존 테스트 둘(I87 · `renderStepBriefing U16`)이 「적는 법」 줄 바로 다음 줄들의 자리를 단언한다. 위에 두면 그 단언과 「적는 법」 줄의 선택자(`  적는 법    npm run record -- `로 시작하는 첫 줄)가 그대로다 |
| 경계 사례 1 — 흐름 끝 | 묶은 뒤 진행 순서에 단계가 남지 않으면 `next = null`이고 `다음 단계  없다 — 진행 순서가 여기서 끝난다. Git 단계는 따로 부른다` 한 줄. 여는 명령 줄은 없다 | 지금의 흐름은 모두 `review`(할 일이 있는 단계)로 끝나 실제로는 나오지 않는다. 팩이 끼운 단계가 끝에 오거나 흐름이 바뀌어도 「다음」을 지어내지 않게 정해 둔다. Git 단계는 진행 순서에 없고 수동이다(ADR-0068) |
| 경계 사례 2 — 승인 대기와 moot가 한 단계에 함께 | **승인 대기가 먼저다.** 그 단계는 멈출 단계(`stop`, `approval`)이고 「다음 단계」로 드러난다 | 지금 `passThroughOf`가 해당 없음 묶음을 moot보다 먼저 고른다(`step.mjs:56-70`). 그러면 `approvalOf`가 승인을 요구한다. moot 묶음이 함께 성립한다고 승인이 면제되지 않는다 — 우선순위(보증 > 절감)와 같다 |
| 멈출 단계 | 승인 없음 외에 승인되지 않은 계약 이탈 · 낡은 근거 · 판정 어긋남에서도 멈춘다 | 셋 다 그 단계의 안내가 「⚠」로 사람의 확인을 요구하는 것이다. 묶음 안의 한 줄로 지나가면 묻힌다(요구사항의 알려진 위험). 묶음을 줄일 뿐 알림을 줄이지 않는다 |
| 부른 단계 자신이 멈출 단계 | 묶지 않는다. 그 단계의 안내는 지금과 같다 | 승인 줄과 적는 법이 그 안내에 이미 있다. 그 뒤를 묶어 보이면 「멈춰야 하는 단계」를 넘어 진행하라는 말이 된다 |
| 「쓰기 도구가 있는 역할」을 가리는 법 | 역할 선언(`entrypoints.agents[].tools`)에 `Write` 또는 `Edit`이 있는 역할. 메모리 때문에 실행 환경이 쓰기 도구를 더하는 역할(Git · 배포)은 넣지 않는다 | 요구사항이 「선언으로 가린다」고 했다. 단계 안내의 쓰는 도구 줄도 선언만 본다(ADR-0075 · ADR-0076) |

### C6. 「여러 건」 줄 — `renderStepBriefing`의 「남겨야 하는 증거」 절

`b.evidence`에서 비어 있지 않은 문자열 `kind`가 **서로 다른 것이 둘 이상**이면, 「적는 법」 줄을 내기 바로 전에
한 줄을 낸다. 「완료 조건」 줄이 있으면 그 뒤다.

```js
`  여러 건    npm run record -- ${b.workflow} ${b.step} <kind> <status> --summary "<한 줄>" ${one} --and <kind> <status> --summary "<한 줄>" ${one}${recordSelectorsOrSlots(b)}`
```

- `one`은 선언한 kind가 모두 `artifactRequired`면 `--artifact <경로>`, 아니면 `[--artifact <경로>]`다(「적는 법」 줄의
  규칙과 같고, 계층별 `--artifact` 여럿은 쓰지 않는다).
- kind가 하나인 단계(`documentation` · `final-verification` · `decide options` 등)와 넘어가는 단계에는 줄이 없다.
- 「적는 법」 줄과 그 아래 줄은 한 글자도 바뀌지 않는다.

`change specification --profile .agent-harness/profile.yaml --run 2026-12-19-lean-briefing`의 지금 「적는 법」 줄(이
저장소에서 돌려 받은 글자):

```text
  적는 법    npm run record -- change specification <kind> <status> --summary "<한 줄>" --artifact <경로> --profile .agent-harness/profile.yaml --run 2026-12-19-lean-briefing
```

바뀐 뒤 그 바로 위에:

```text
  여러 건    npm run record -- change specification <kind> <status> --summary "<한 줄>" --artifact <경로> --and <kind> <status> --summary "<한 줄>" --artifact <경로> --profile .agent-harness/profile.yaml --run 2026-12-19-lean-briefing
```

### C7. 쓰기 역할 문서의 반환 규칙 — `capabilities/*/agents/*.md`

대상은 선언으로 정해진다. 지금의 선언으로는 여덟이다.

| capability | 역할 문서 |
|---|---|
| decision | `capabilities/decision/agents/decision-facilitator.md` |
| documentation | `capabilities/documentation/agents/documentation.md` |
| implementation | `capabilities/implementation/agents/implementation.md` |
| incident | `capabilities/incident/agents/incident-responder.md` |
| investigation | `capabilities/investigation/agents/investigator.md` |
| performance | `capabilities/performance/agents/performance-analyst.md` |
| specification | `capabilities/specification/agents/spec.md` |
| test-design | `capabilities/test-design/agents/tester.md` |

대상이 아닌 다섯: `discussion`(도구 없음) · `review` · `test-runner`(읽기 전용) · `git-operator` · `rollout-operator`
(`Write` · `Edit` 미선언, 메모리 선언). 이 다섯의 문서와 모든 `capability.yaml`의 `tools` · `readonly` · `memory`는
바꾸지 않는다.

여덟 문서 모두 「반환 — 짧게 돌려줍니다 (ADR-0047)」 절의 「넣지 않는 것: …」 문단 **바로 뒤**(다음 `## ` 제목 앞
또는 파일 끝)에 아래 글자를 그대로 더한다. 여덟 문서에서 같은 글자다. 줄바꿈은 문서 폭에 맞게 바꿔도 되지만 코드
블록 다섯 줄은 그대로다. 절의 다른 글자(머리 문단 · 「반환에 넣는 것은 넷입니다.」와 그 목록 · 「넣지 않는 것」)는
고치지 않는다.

````markdown
**반환은 1,200바이트를 넘기지 않습니다** (ADR-0083). 한글 한 글자는 3바이트라 한글로만 쓰면 400자 남짓입니다. 넘칠 내용은 줄여 버리지 않고 실행 폴더(`.harness/runs/<runId>/`)의 원본 파일에 적고, 반환에는 그 경로를 적습니다. 원본 파일은 이 문서가 실행 폴더 안에 정한 파일이 있으면 그 파일이고, 없으면 `<단계 id>-report.md`입니다. 같은 이름이 이미 있으면 덮어쓰지 않고 `-2`부터 번호를 붙입니다. 증거 레코드가 상한 안에 다 들어가지 않으면 원본 파일의 「증거」 절에 적고, 반환의 증거 칸에는 그 절과 건수만 적습니다. 파일 쓰기가 거부돼 원본을 쓰지 못했으면 이 상한을 따르지 않고 넘칠 내용을 반환에 그대로 두고, 막힌 것 칸에 쓰지 못했다고 적습니다.

반환의 꼴은 아래 다섯 칸입니다. 위 넷 가운데 파일 경로는 바꾼 파일과 원본 두 칸으로 나누고, 넷째는 막힌 것 칸에 적습니다.

```text
결과       됐다 — <한 줄>
바꾼 파일  <경로> · <경로>
원본       .harness/runs/<runId>/<파일>
증거       <kind> <status> — <summary> · <artifact>
막힌 것    없음
```

증거 칸은 한 건에 한 줄이라, 여러 건이면 그 칸이 여러 줄이 됩니다. 바꾼 파일 · 원본 · 막힌 것은 없으면 「없음」이라고 적습니다 — 원본이 「없음」이면 넘칠 내용이 없었다는 뜻입니다. 실행 id를 받지 못했으면 지어내지 않습니다. 이 문서가 그때 할 일을 따로 정했으면 그것을 따르고, 아니면 원본을 쓰지 않고 넘칠 내용을 반환에 그대로 둔 채 막힌 것 줄에 「원본 없음 — 실행 id를 받지 못했다」를 적습니다.
````

이 글자에는 capability id도 단계 id도 없다(`<단계 id>`는 자리표다). 「이 문서가 실행 폴더 안에 정한 파일」은 지금
테스트 작성 역할의 `<단계 id>-changed-files.md`와 조사 역할의 `question.md` · `findings.md`이고, 「그때 할 일을 따로
정했으면」은 그 둘의 「받지 못했으면 … 막혔다고 반환」 문장이다. 그 문장들은 고치지 않는다.

### C8. `/record` 명령 — `tooling/generators/commands.mjs`의 `TOOL_COMMANDS` `record`

```js
script:
  'npm run record -- <workflow> <step> <kind> <status> [--summary "<한 줄>"] [--artifact <경로>]... [--and <kind> <status> ...]... [--profile <경로>] [--run <runId>]',
description:
  '증거 레코드를 모양을 확인한 뒤 그 흐름의 증거 파일 끝에 덧붙인다. --and로 같은 단계의 여러 건을 한 번에 받고, 하나라도 맞지 않으면 아무것도 적지 않는다.',
```

`note`는 그대로다. 생성물 `.claude/commands/record.md`는 `npm run generate`가 바꾼다.

### C9. 생성물

생성기 입력 가운데 바뀌는 것은 C7의 역할 문서 여덟과 C8의 `commands.mjs`다. 손으로 고치지 않고
`npm run generate`로 다시 낸 뒤 `node tooling/generators/generate.mjs --check`가 어긋남이 없어야 한다. 바뀌는
생성물은 그 여덟 역할의 `.claude/agents/*.md`(와 Codex 쪽에서 그 역할 본문을 싣는 파일이 있으면 그것), 그리고
`.claude/commands/record.md`다. 그 밖의 생성물이 바뀌면 멈추고 알린다.

### C10. 문서 — `documentation` 단계

아래 글자 그대로 쓴다(줄바꿈은 문서 폭에 맞게 바꿔도 된다). ADR-0083만 요지를 정하고 문장은 그 단계가 쓴다.

**`docs/adr/0083-lean-briefing-record-returns.md`** (새 파일) — 머리(상태 채택 · 날짜 2026-12-19 · 다루는 축 단계 안내 ·
증거 기록 · 역할 문서 · 관련 ADR-0047 · 0052 · 0065 · 0066 · 0078 · 0082)와 다음 절을 둔다.

- **맥락** — 이 문서 「근거」의 측정 수치와 결정 실행의 사실(누가 · 언제 · 무엇을 보고 · 「진행」). 결정 실행
  폴더가 커밋되지 않아 사실을 옮긴다는 것.
- **결정 1 (4a)** — C1 – C3의 요지: 넘어가는 단계의 안내가 뒤이어 넘어가는 단계를 묶어 보이고 「다음 단계」를
  가리킨다. 묶인 단계의 알림은 그 단계 안내와 같은 글자. 승인 없음 · 승인되지 않은 이탈 · 낡은 근거 · 판정
  어긋남에서 멈춘다. 경계 사례 둘의 결정(C5).
- **결정 2 (4b)** — C4 · C6의 요지: `--and`, 전부 아니면 전무, 한 건 호출은 그대로, 안내의 「여러 건」 줄.
- **결정 3 (4d)** — C7의 요지: 선언으로 가린 쓰기 역할 여덟, 1,200바이트, 원본 파일, 다섯 줄 꼴, 검사하지 않는다.
- **버린 대안** — 「근거」의 표 여덟 행을 까닭과 함께.
- **대가** — 묶음 안내가 길어질 수 있다(묶인 단계마다 알림을 되풀이한다 — 줄이지 않기로 했다) · 멈출 단계가 있으면
  절감이 없다(승인을 받지 못한 무인 실행) · CLI 출력을 파싱하는 사람 쪽 스크립트가 있으면 영향을 받는다(확인 못 함) ·
  상한은 지켰는지 아무도 보지 않는다(ADR-0047 대가와 같다) · 역할이 원본 파일을 하나 더 쓴다 · 측정 수치는 저장소에서
  확인하지 못했다.
- **다시 볼 조건** — 「이 변경 뒤 같은 10과제로 다시 재서 남은 비용이 여전히 크면 2를, 고정 문구가 여전히 크면 4c를
  다시 본다」. 그리고 기준값(「여전히 크다」)은 정하지 않았다는 것.
- **ADR-0065 · 0052 · 0047 · 0082와의 관계** — 0065 결정 1(넘어가는 단계는 안내가 말한다)을 뒤 단계까지 넓힌다.
  「자기 계층의 판정만 본다」는 단계마다 그대로다. 0052 결정 1(한 건을 확인한 뒤 덧붙인다)을 여러 건으로 넓힌다 —
  결정 2 · 3은 건마다 그대로이고 파일은 한 번 쓴다. 0047 결정 1의 넷은 그대로이고 꼴이 둘째를 둘로 나눈다. 0047
  버린 대안 1(반환의 줄 수를 정한다)은 쓰기 역할에만 바이트 상한으로 다시 열린다 — 넘칠 내용이 갈 원본 파일이
  있어 버리는 것이 없다. 반환이 곧 원본인 역할에는 여전히 상한이 없다. 0082의 옮겨 적기는 그대로이고, 그 버린
  대안 C(역할에 쓰기 도구를 준다)도 그대로 버린다.
- **다루지 않는 것** — 효과 측정과 재측정 · 상한 검사 · 고정 문구 접기.

**`README.md`** — ADR 표의 0082 행 바로 뒤에 한 행:

```markdown
| [ADR-0083](docs/adr/0083-lean-briefing-record-returns.md) | 넘어가는 단계의 안내가 뒤이어 넘어가는 단계를 묶어 보이고 승인이 없는 단계에서 멈춥니다. 기록 명령이 같은 단계의 여러 건을 `--and`로 한 번에 받고 하나라도 맞지 않으면 아무것도 적지 않습니다. 쓰기 도구를 선언한 역할의 반환은 1,200바이트 안이고 넘칠 내용은 원본 파일에 둡니다. |
```

**`docs/adr/0047-short-returns-one-session.md`** — 「버린 대안」의 1번 문단(「… 무엇을 넣지 않는지를 정한다.」로 끝난다)
바로 뒤에 한 문단:

```markdown
쓰기 도구를 선언한 역할에는 ADR-0083이 1,200바이트 상한을 둔다. 넘칠 내용이 갈 원본 파일이 있어 줄여서 버리는 것이 없기 때문이다. 반환이 곧 원본인 역할에는 여전히 상한이 없다.
```

**`docs/adr/0052-evidence-record-command.md`** — 결정 1의 글머리표 목록 끝에 한 줄:

```markdown
- 같은 단계의 여러 건은 `--and <kind> <status>`로 이어 한 번에 받는다. 결정 2 · 3을 건마다 적용하고, 하나라도 맞지 않으면 아무것도 적지 않는다 (ADR-0083).
```

**`docs/adr/0065-briefing-says-pass-through.md`** — 결정 1의 「**자기 계층의 판정만 본다.** …」 문단 바로 뒤에 한 문단:

```markdown
증거를 대조한 안내는 뒤이어 넘어가는 단계까지 한 번에 보이고 할 일이 있는 단계를 가리킨다. 승인 기록이 없는 단계에서는 묶기를 멈춘다 (ADR-0083).
```

**`docs/operations.md`** 네 자리:

1. §1.3.1의 「**넘어가는 단계는 안내가 그렇다고 말한다** (ADR-0065).」 문단(「… 성립한 묶음에만 ✓가 붙는다.」로 끝난다)
   바로 뒤에:

   ```markdown
   **넘어가는 단계의 안내는 뒤이어 넘어가는 단계를 묶어 보인다** (ADR-0083). 부른 단계가 넘어가면 진행 순서로 그 뒤 단계를 같은 증거로 대조해, 할 일이 있는 단계 앞까지 넘어가는 단계를 「이어서 넘어가는 단계」 묶음에 한 줄씩(단계 id · 까닭) 보이고, 「다음 단계」 줄과 그 단계를 여는 명령을 낸다. 묶인 단계의 안내는 따로 열지 않아도 된다. 묶인 단계의 면제 · 승인 · 계약 이탈 줄은 그 단계의 안내와 같은 글자로 그 줄 아래에 나온다. 승인 기록이 없는 해당 없음, 승인되지 않은 계약 이탈, 앞 단계를 다시 한 뒤의 낡은 근거가 걸린 단계에서는 묶기를 멈추고 그 단계를 「다음 단계」로 가리킨다 — 그 단계의 안내를 열어 본다. 부른 단계 자신이 그렇거나 판정이 흐름과 어긋나면 묶음이 없다. 묶인 단계에도 역할을 부르지 않고 증거를 남기지 않는다.
   ```

2. §1.3.1의 「*남겨야 하는 증거* 절에 `kind`마다 허용되는 `status`와 그 단계에서 부를 `npm run record` 줄이
   나온다(ADR-0052).」 문장 바로 뒤에 한 문장:

   ```markdown
   남길 증거의 `kind`가 둘 이상이면 그 줄 바로 위에 「여러 건」 줄이 `--and`로 이은 모양을 보인다 (ADR-0083).
   ```

3. §1.4.2의 「**레코드는 명령으로 적는다** (ADR-0052).」 예와 그 뒤 문단(「… 여전히 게이트와 사람이 본다.」로 끝난다)
   바로 뒤에:

   ````markdown
   **같은 단계의 증거 여럿은 한 번에 적는다** (ADR-0083). 둘째 건부터 `--and <kind> <status>`로 시작하고, `--summary` · `--artifact` · `--produced-by`는 그것이 놓인 건의 것이다. `--profile` · `--run` · `--dry-run`은 호출 전체의 것이다.

   ```bash
   npm run record -- change specification test.ui.applicability not-applicable \
     --summary "화면 없음" --artifact .harness/runs/<runId>/specification-applicability.md \
     --and test.integration.applicability applicable \
     --summary "CLI 출력이 경계" --artifact .harness/runs/<runId>/specification-applicability.md \
     --profile <프로파일> --run <runId>
   ```

   - 한 건이라도 거절되면 **아무것도 적지 않는다.** 거절 사유는 거절된 건마다 몇 번째 건인지와 함께 나오고 종료 코드는 1이다.
   - 다 맞으면 한 번에 덧붙이고, 적은 건수와 각 건의 `kind` · `status`만 한 줄씩 보인다. 레코드 모양은 한 건씩 적은 것과 같다.
   - 한 건만 적으면 출력도 전과 같다.
   ````

4. §1.4.2.1의 「**역할의 반환을 그대로 쌓지 않는다.** …」 문단 바로 뒤(「이 둘을 강제하는 것은 없다.」 앞)에:

   ```markdown
   **쓰기 도구를 선언한 역할의 반환은 1,200바이트 안이다** (ADR-0083). 넘칠 내용은 그 역할이 실행 폴더의 원본 파일에 적고 반환에는 그 경로를 적는다. 반환의 꼴은 결과 · 바꾼 파일 · 원본 · 증거 · 막힌 것 다섯 줄이다. 쓰기 도구를 선언하지 않은 역할(요구사항 논의 · 판정 · 테스트 실행 · Git · 배포)의 반환에는 상한이 없다 — 그 반환이 원본으로 옮겨 적히기 때문이다(§1.4.2). 상한은 역할 문서의 규칙이고 검사하지 않는다.
   ```

**`tooling/README.md`** 두 자리:

- 93행 `npm run record` 행의 오른쪽 칸을:
  `증거 레코드를 모양을 확인한 뒤 덧붙인다. 맞지 않으면 적지 않는다 (ADR-0052). \`--artifact\`를 여러 번 받아 원본 여럿을 한 건에 적는다 (ADR-0079). \`--and\`로 같은 단계의 여러 건을 한 번에 받고, 하나라도 맞지 않으면 아무것도 적지 않는다 (ADR-0083)`
- 97행 「`record`는 파일 하나에 한 건을 덧붙일 뿐이다.」를 「`record`는 파일 하나에 레코드를 덧붙일 뿐이다.」로.

### 다루지 않는 것

- 고정 문구 접기 · 안내 전체의 다른 줄 줄이기.
- 묶인 단계를 기록하거나 넘어간 것을 증거로 남기는 것(ADR-0065 버린 대안 2 그대로).
- 기록 명령이 여러 흐름 · 여러 단계를 한 호출에 받는 것.
- 반환 길이를 재거나 막는 코드.
- 쓰기 도구가 없는 역할의 문서 · 선언.

## 단계별 분할

확인한 사실: 역할 문서 **소스**는 `test.unit`(`contracts.test.mjs`)이 읽고(4831행 · 10942행), 커밋된 생성물은
`test.e2e`(`mirror.e2e.test.mjs`)만 읽는다(E13 · E14 · E17 · E20). `test.integration`은 CLI를 자식 프로세스로 돌리고
생성기를 임시 폴더로 돌린다. 그러므로 역할 문서 소스와 `commands.mjs`는 unit green 전에, 재생성은 E2E red 뒤에 한 번이다.

| 단계 | 고치는 것 | 고치지 않는 것 |
|---|---|---|
| `logic-scaffold` | `step.mjs`에 C1의 export 다섯 자리 — `stepsAfter` → `[]`, `bundleRoleOf` → `{role:'work'}`, `passThroughNoticeLines` → `[]`, `passThroughBundleOf` → `null`, `renderPassThroughBundle` → `[]`. `record.mjs`에 C4의 export 다섯 자리 — `parseRecordArgs` → `{error:'usage'}`, `appendRecords` → `{error:'no-records'}`, 세 렌더 → `[]`. 렌더 · CLI는 건드리지 않는다 | 그 밖 전부 |
| `unit-design` | `contracts.test.mjs`에 lean U1 – U17 | 제품 코드 |
| `logic` | C1 · C2 · C6(`step.mjs`) · C4의 순수 함수(`record.mjs`) · **C7(역할 문서 여덟)** · **C8(`commands.mjs`)** | CLI 둘 · 생성물 · 문서 |
| `integration-design` | `generation-failure.test.mjs`에 I104 – I117 | 제품 코드 |
| `integration-implementation` | C3(`cli.mjs`) · C4의 CLI(`record-cli.mjs`) | 생성물 · 문서 |
| `e2e-design` | `mirror.e2e.test.mjs`에 E21 · E22 | 제품 코드 · 생성물 |
| `e2e-implementation` | **`npm run generate`만 돌린다.** 그 뒤 `npm run validate`와 `node tooling/generators/generate.mjs --check` | 소스 · 생성물을 손으로 고치지 않는다 |
| `documentation` | C10의 파일 여섯 | 코드 · 테스트 · 생성기 입력 |

## 작업 단위와 병렬화

| 단위 | 책임 | 파일 | 단계 | 독립성 |
|---|---|---|---|---|
| W1 | 넘어가는 단계를 묶는다 | `step.mjs` — C1 · C2 | `logic` | 독립 |
| W2 | 「여러 건」 줄 | `step.mjs` — C6 | `logic` | 독립 (같은 파일, `renderStepBriefing`의 다른 구간) |
| W3 | 여러 건 기록의 순수 함수 | `record.mjs` — C4 | `logic` | 독립 |
| W4 | 쓰기 역할 문서 · 명령 설명 | C7 · C8 | `logic` | 독립 |
| W5 | 단계 안내 CLI | `cli.mjs` — C3 | `integration-implementation` | W1 뒤 |
| W6 | 기록 CLI | `record-cli.mjs` — C4 CLI | `integration-implementation` | W3 뒤 |
| W7 | 문서 | C10 | `documentation` | 글자는 C10에 고정 — 코드와 독립 |

W1 – W4는 서로 기다리지 않는다. W5 · W6도 서로 독립이다.

## test-plan

### layers

| 계층 | 판정 | 사유 |
|---|---|---|
| `unit` | required | 새 순수 함수 열과 렌더 두 구간, 역할 문서 소스의 문단이 바뀐다. 동작 변경이라 생략할 수 없다 |
| `ui` | not-applicable | 아래 「화면 계층」 |
| `integration` | required | 아래 「통합 계층 판정」 |
| `e2e` | required | 아래 「E2E 계층 판정」 |

`targets`: 프로파일이 계층 명령을 대상별로 선언하지 않았다(`commands.<key>.targets` 없음). 적을 것이 없다.

### pureFunctions

| 모듈 | export | 입력 | 출력 | 오류 | 부수효과 |
|---|---|---|---|---|---|
| `tooling/briefing/step.mjs` | `stepsAfter` (새) | 흐름 · 단계 id · 프로파일 | 진행 순서의 뒤 id (C1) | 던지지 않는다 | 없음 |
| 같은 곳 | `bundleRoleOf` (새) | 안내 | `work` · `pass` · `stop`+까닭 (C1 표) | 던지지 않는다 | 없음 |
| 같은 곳 | `passThroughNoticeLines` (새) | 안내 | 알림 줄 (C1 표) | 던지지 않는다 | 없음 |
| 같은 곳 | `passThroughBundleOf` (새) | 부른 안내 · 뒤 안내들 | 묶음 또는 `null` (C1) | 던지지 않는다 | 없음 |
| 같은 곳 | `renderPassThroughBundle` (새) | 묶음 · 흐름 · 선택자 | 줄 배열 (C1 표 · 예) | 던지지 않는다 | 없음 |
| 같은 곳 | `renderStepBriefing` (기존) | 안내 | 묶음 구간(C2) · 「여러 건」 줄(C6)이 더해진다. 그 밖은 같다 | 기존과 같다 | 없음 |
| `tooling/briefing/record.mjs` | `parseRecordArgs` (새) | 인자 · 쓴 자리 | 건들 또는 오류 (C4 표) | 던지지 않는다 | 없음 |
| 같은 곳 | `appendRecords` (새) | 본문 · 레코드들 · 파서 | 본문 · 건수 또는 오류+`index` | 던지지 않는다 | 없음 |
| 같은 곳 | `batchWrittenLines` · `batchDryRunLines` · `batchRefusalLines` (새) | C4 | 줄 배열 (C4 표) | 던지지 않는다 | 없음 |

### unit — `tooling/validators/contracts.test.mjs`

기존 테스트는 고치지 않고 그대로 통과해야 한다. 특히 「모든 역할 문서에 반환 규칙이 있다」(4831행) · transcription
U15 · U16 · template-fill U1 – U8 · multi-artifact U14 · `renderStepBriefing U16`(10705행)과 승인 · 이탈 · 면제 렌더
테스트다. 손으로 만든 안내 객체에는 `passThroughBundle`이 없으므로 그 렌더는 바뀌지 않는다.

「도착 때」 열은 **예상**이다. 계약의 고정 내용이 아니고, 예상과 다르다는 것만으로는 계약 고정으로 되돌릴 까닭이
아니다. red인지의 판정은 테스트를 실행하는 쪽이 한다.

| id | 단언 | 도착 때 (예상) |
|---|---|---|
| lean U1 | `stepsAfter`: 실제 `change`의 `ui-scaffold` → `ui-design`부터 `review`까지(15개, Git 단계 없음), `review` → `[]`, `commit` → `[]`, 없는 id → `[]`. 팩이 `documentation` 앞에 단계를 끼운 프로파일이면 그 id가 `e2e-green`과 `documentation` 사이에 있다 | red |
| lean U2 | `bundleRoleOf`가 C1 표의 모든 행과 같다 | red |
| lean U3 | `passThroughNoticeLines`가 C1 표의 넷과 같고, 각 경우 `renderStepBriefing(b)`의 줄 가운데 해당 구간의 비지 않은 줄과 같다 | red (알림 있는 쪽) |
| lean U4 | `passThroughBundleOf`: 부른 안내가 `work`·`stop`이면 `null`. `pass` + `[pass, pass, work]` → 단계 둘 · `next.stop === null`. `pass` + `[pass, stop(approval)]` → 단계 하나 · `next.stop` `['approval']`. `pass` + `[]` → `{steps:[], next:null}`. `pass` + `[pass, pass]` → 단계 둘 · `next:null`. 첫 `work` 뒤의 안내는 결과에 영향이 없다 | red |
| lean U5 | `renderPassThroughBundle`: C1의 두 예와 글자가 같다. `next:null`이고 단계가 있으면 마지막 줄이 `다음 단계  없다 — 진행 순서가 여기서 끝난다. Git 단계는 따로 부른다`이고 여는 명령 줄이 없다. 단계가 없고 `next:null`이면 `['', 그 줄]`. 멈춤 까닭이 여럿이면 C1 표의 글자를 ` · `로 잇는다. `moot` 까닭의 글자. 알림 줄은 앞에 공백 넷. `null` · `undefined` → `[]` | red |
| lean U6 | `renderStepBriefing`: 넘어가는 안내에 `passThroughBundle`을 붙이면 묶음 줄이 「넘어간다」 구간의 마지막 줄 바로 다음에 놓이고, 그 줄들을 지우면 키 없는 렌더와 바이트로 같다. 키가 없으면 지금과 같다 | red |
| lean U7 | 실제 선언 · 흐름 · 어휘로: 증거 `ui n/a · integration n/a · e2e applicable · approval granted`에서 `change ui-scaffold`의 안내와 `stepsAfter`로 만든 뒤 안내들 → `passThroughBundleOf`의 단계가 `ui-design … integration-green` 여덟, `next` `{step:'e2e-design', stop:null}`. 승인을 빼면 단계 넷(`ui-design … ui-green`), `next` `{step:'integration-design', stop:['approval']}`. `bugfix`에서 같은 증거면 `ui-reproduction · ui-red · ui-fix · ui-green · integration-reproduction · integration-red · integration-fix · integration-green`, `next` `e2e-reproduction`. `change-light`에서 `ui n/a`면 단계 넷, `next` `documentation` | red |
| lean U8 | 경계 사례 2: `integration n/a`와 `integration-red`의 `red-proof moot`(+`result passed`)가 함께 있고 승인이 없는 증거에서 `change integration-implementation`의 안내 → `passThrough.reason === 'not-applicable'`, `bundleRoleOf` → `{role:'stop', reasons:['approval']}` | red |
| lean U9 | `parseRecordArgs`가 C4 표의 모든 행과 같다. `used`에 든 자리(예: `--profile p`의 두 자리)는 건너뛴다 | red |
| lean U10 | `appendRecords`: `null` 본문에 두 건 → `renderRecord(a) + renderRecord(b)`, `count` 2. `evidence:` 아래 들여쓴 파일이면 그 들여쓰기. 결과가 `appendRecord`를 두 번 부른 것과 바이트로 같다. 깨진 본문 → `{error:'unreadable', index:1, …}`. `[]` → `{error:'no-records'}`. 둘째 건에서 `appendRecord`가 오류를 내는 파서(둘째 호출부터 다른 값을 돌려주는 가짜)면 `index: 2` | red |
| lean U11 | `batchWrittenLines` · `batchDryRunLines` · `batchRefusalLines`가 C4 표와 두 예의 글자와 같다(거절 예의 `declaredOnRefusal` 줄은 이 함수의 몫이 아니다) | red |
| lean U12 | `renderStepBriefing` 「여러 건」 줄: kind 둘(둘 다 `artifactRequired`) → 「적는 법」 줄 바로 위에 C6 글자, `--artifact <경로>`. 하나라도 아니면 `[--artifact <경로>]`. kind 하나 · 같은 kind 둘 · 넘어가는 안내 → 줄 없음. 그 줄을 지우면 지금의 렌더와 바이트로 같다 | red |
| lean U13 | 실제 선언: `change specification`에 「여러 건」 줄이 있고 C6의 바뀐 뒤 글자와 같은 모양이다(선택자는 자리표). `change documentation` · `change final-verification` · `decide options`에는 없다 | red |
| lean U14 | 역할 문서 소스: `loadCapabilities()`에서 `tools`에 `Write` 또는 `Edit`이 있는 역할의 문서 집합이 C7 표의 여덟과 같다. 그 여덟 모두에서(공백을 접어) C7 글자의 세 문단과 코드 블록 다섯 줄이 이 순서로 있고, 그 시작이 반환 절의 「넣지 않는 것:」 뒤 · 다음 `## ` 제목 앞이다 | red |
| lean U15 | 나머지 역할 문서(`discussion` · `review` · `test-runner` · `git-operator` · `rollout-operator`)에 `1,200바이트` · `ADR-0083`이 없다. `test-execution` · `review`의 역할 선언 `tools`에 `Write` · `Edit`이 없고 `test-execution`은 `readonly: true`, `requirements`는 `tools: []`다 | green — 보호 단언 |
| lean U16 | C7의 글자(테스트가 상수로 둔 것)에 백틱 친 capability id가 없고 `\b(unit\|ui\|integration\|e2e)-(red\|green\|design\|scaffold)\b`가 없다. `tooling/` 아래 테스트 아닌 `*.mjs`에 `1,200` · `1200`이 들어간 줄이 없다 | green — 보호 단언 |
| lean U17 | `TOOL_COMMANDS`의 `record`: `script`가 `[--and <kind> <status> ...]...`와 `[--artifact <경로>]...`를 담고, `description`에 `한 건`이 없고 `--and`가 있다 | red |

### ui

없다. 화면 컴포넌트 · props · test-id가 이 변경에 없다.

### integration — `tooling/validators/generation-failure.test.mjs`

함께 도는 것: 단계 안내 CLI(실행 결정 → 증거 읽기 → 실제 선언 · 흐름 → 단계마다 `buildStepBriefing` → git 사실 보강 →
`passThroughBundleOf` → `renderStepBriefing` → 표준 출력 · 종료 코드)와 기록 CLI(인자 → 선언 · 어휘 → 건마다 확인 →
파일 한 번 쓰기 → 출력). 픽스처는 기존 `evidenceRepo` · `exemptRepo` · `changeInside` · `stepAt` · `recordAt` ·
`selectorsOf` · `blockFrom`을 쓴다. 이 파일은 약 15분 걸린다.

| id | 시작점 · 행동 | 단언 | 도착 때 (예상) |
|---|---|---|---|
| I104 | 증거 `ui n/a · integration n/a · e2e applicable · approval granted`로 `change ui-scaffold` (`--strict` 포함) | 종료 코드 0 · 표준 오류 빈 문자열 · 증거 파일 그대로. 「넘어간다」 구간 세 줄 뒤에 C1의 첫 예와 같은 줄(선택자는 `selectorsOf(dir)`)이 빈 줄로 시작해 이어진다 | red |
| I105 | 같은 증거에서 승인을 빼고 `change ui-scaffold`, 그리고 `change integration-design` | 앞의 것: 묶음 단계 넷(`ui-design … ui-green`) 뒤에 `다음 단계  integration-design — 넘어가는 단계이지만 여기서 멈춘다: 사람의 승인 기록이 없다 (ADR-0066)`와 여는 명령. 뒤의 것: `이어서 넘어가는 단계` · `다음 단계  ` 줄이 없고 「넘어간다」 구간이 지금처럼 승인 없음 두 줄(`PASS_MISSING` · 적는 법)로 끝난다. 둘 다 종료 코드 0 | red (앞) · green (뒤 — 보호) |
| I106 | `exemptRepo()` + `changeInside`로 `change e2e-design` | 묶음 단계가 `e2e-red · e2e-implementation · e2e-green`이고 다음이 `documentation — 할 일이 있다`. 각 묶인 단계 아래 줄이, 그 단계를 따로 부른 출력의 면제 묶음 비지 않은 넷과 「넘어간다」 구간의 면제 줄에 공백 넷을 붙인 것과 같다. 출력에 `사람의 승인 기록`이 없다(I71과 같다) | red |
| I107 | 증거 `ui n/a · integration applicable · e2e applicable` + `logic`에 적힌 `contract-deviation` 1건 + (가) `approval-record granted` (나) 승인 없음으로 `change ui-scaffold` | (가) 묶인 `ui-design … ui-green`마다 아래 줄이, 그 단계를 따로 부른 출력의 「계약 이탈 기록  (1건)」 묶음의 비지 않은 줄에 공백 넷을 붙인 것과 같다. 다음은 `integration-design — 할 일이 있다`. (나) `이어서 넘어가는 단계` · `다음 단계  ` 줄이 없고, 맨 위의 이탈 묶음(승인 없음 경고와 적는 법)과 「넘어간다」 구간은 있다 | red ((가)) · green ((나)) |
| I108 | 증거 `ui n/a · integration applicable · e2e applicable`, `integration-red`의 `red-proof moot` · `result passed`로 `change integration-implementation` | 묶음 단계 하나 `integration-green — integration 계층의 테스트가 처음부터 통과했다 (ADR-0056)`, 다음 `e2e-design — 할 일이 있다` | red |
| I109 | 경계 사례 2: `integration n/a` + `integration-red`의 `red-proof moot`, 승인 없음으로 `change integration-implementation` | 「넘어간다」 구간의 까닭이 `integration 계층이 이 변경에 해당 없다고 판정됐다 (ADR-0038)`이고 승인 없음 두 줄이 있다. `이어서 넘어가는 단계` · `다음 단계  ` 줄이 없다 | green — 보호 단언 |
| I110 | I23과 같은 증거(`test.e2e.applicability not-applicable`, `workflow: review`)에 `approval-record granted`(`step: e2e`)를 더하고 `review e2e` | 묶음 단계 없음 — 빈 줄 · `다음 단계  review — 할 일이 있다` · `  npm run step -- review review${selectorsOf(dir)}` | red |
| I111 | (가) 넘어가지 않는 `change unit-red` · `change specification` · `change review` (나) `.harness/runs/`에 `r1` · `r2`를 두고 `--run` 없이 `change ui-scaffold` | 어느 출력에도 `이어서 넘어가는 단계` · `다음 단계  `로 시작하는 줄이 없다. 종료 코드 0 | green — 보호 단언 |
| I112 | `evidenceRepo({records: []})`에 `change specification`으로 세 건(`test.ui.applicability not-applicable --summary 화면 없음 --artifact a.md --and test.integration.applicability applicable --summary 경계 --artifact a.md --and approval-record granted --summary 사람 --artifact b.md`) | 종료 코드 0. 표준 출력 첫 넷이 `적었다 — .harness/runs/r1/evidence.yaml  3건 (1 – 3번째)`와 세 `kind status` 줄. 파일 바이트가, 같은 세 건을 한 건씩 세 번 `recordAt`한 다른 저장소의 파일과 같다 | red |
| I113 | 같은 저장소에 (가) 둘째 건 status `nope` (나) 둘째 · 셋째 건이 거절(status `nope` · 원본 없음) (다) 증거 파일이 없는 저장소에서 (가) | 셋 다 종료 코드 1, 파일이 호출 전과 바이트로 같다((다)는 파일이 여전히 없다). 표준 오류 첫 줄이 `적지 않았다 — 3건 가운데 <M>건이 맞지 않아 아무것도 적지 않았다.`이고 거절된 건마다 `  <i>번째  <kind> <status>`와 사유 줄이 있다. 거절되지 않은 건의 줄은 없다. 「specification 단계가 남기는 증거」 묶음이 한 번 있다 | red |
| I114 | 한 건 호출 — 지금의 성공 · `--dry-run` · status 거절 · 원본 없음 거절 · 자리 인자 다섯 · 값 없는 `--summary` · 모르는 옵션 | 표준 출력 · 표준 오류 · 종료 코드가 지금과 같다(성공은 `적었다 — <파일>  (1번째)`와 레코드 블록, 다섯 인자는 사용법과 종료 코드 2). 출력에 `건 (`이 없다 | green — 수용 기준 6의 보호 단언 |
| I115 | `change specification` 안내(`evidenceRepo({records: []})`) | 「적는 법」 줄 바로 위 줄이 정확히 `  여러 건    npm run record -- change specification <kind> <status> --summary "<한 줄>" --artifact <경로> --and <kind> <status> --summary "<한 줄>" --artifact <경로>${selectorsOf(dir)}`. `change documentation` · `change final-verification`에는 `  여러 건    `으로 시작하는 줄이 없다 | red |
| I116 | I115의 줄에서 `<kind> <status>`를 `test.ui.applicability not-applicable` · `test.e2e.applicability applicable`로, `<한 줄>` · `<경로>`를 값으로 바꿔 그대로 친다(I25와 같은 방법) | 종료 코드 0, 증거 파일에 두 건이 늘고 둘 다 `step: specification` · `workflow: change` | red |
| I117 | `test.integration.applicability not-applicable --and test.e2e.applicability not-applicable`(승인 없음) · 같은 것에 `--and approval-record granted`를 더한 것 | 앞의 것: 표준 출력에 integration · e2e 알림 묶음이 이 순서로 하나씩, 각각 승인 없음 줄과 적는 법. 뒤의 것: 두 알림 모두 `RECORD_GRANTED`. 종료 코드 0 | red |

기존 I16 – I103은 고치지 않고 그대로 통과해야 한다. 넘어가는 단계를 부르는 기존 테스트 가운데 I23 · I24 · I71 · I72 ·
I87을 읽어 확인했다 — 그 단계 자신이 멈출 단계라 묶음이 없거나(I24 · I72 · I23의 첫 호출), 묶음이 생겨도 단언이 첫
번째로 나오는 제목 · 줄을 보거나 포함 여부를 본다(I23의 둘째 호출 · I71). 묶음의 알림 줄은 앞에 공백 넷이 더 붙어
그 제목 · 줄과 글자가 다르다. 다른 기존 테스트가 깨지면 고치지 않고 그 까닭을 계약과의 어긋남으로 반환한다.

### e2e — `tooling/validators/mirror.e2e.test.mjs`

사용자가 시작하는 자리는 흐름 명령(`/change` 등)과 그 명령이 부르는 역할이고, 끝은 실행 환경이 읽는 커밋된 역할
정의와 `/record` 명령이다.

| id | 단언 | 도착 때 (예상) |
|---|---|---|
| E21 | 커밋된 `.claude/agents/<id>.md`가 C7 표의 여덟 역할 모두에서 C7 글자의 세 문단과 코드 블록 다섯 줄을 이 순서로 담는다(`phrase`로 공백을 접는다). 그 여덟의 Codex 래퍼(`.codex/agents/<id>.md` · `.toml`)가 소스 경로를 담는다. `.claude/agents/`의 `review.md` · `test-runner.md` · `discussion.md` · `git-operator.md` · `rollout-operator.md`에 `1,200바이트`가 없다 | red |
| E22 | 커밋된 `.claude/commands/record.md`가 `[--and <kind> <status> ...]...`와 `[--artifact <경로>]...`를 담고 `description:` 줄에 `--and`가 있고 `한 건`이 없다 | red |

기존 E1 – E20은 고치지 않고 그대로 통과해야 한다 — C7은 반환 절 끝에 더할 뿐이라 E17 · E20의 순서 단언과 E13의
금지 낱말에 닿지 않는다.

### 수용 기준과 계층

| 수용 기준 | 보는 곳 |
|---|---|
| 1 | U1 – U7 · I104 · I108 · I110 |
| 2 | U2 · U3 · U4 · U8 · I105 · I106 · I107 · I109 |
| 3 | U6 · I105(뒤) · I107(나) · I111 · 기존 테스트 전부 |
| 4 | U9 · U10 · U11 · I112 · I117 |
| 5 | U10 · U11 · I113 |
| 6 | I114 · 기존 기록 테스트 전부 |
| 7 | U12 · U13 · I115 · I116 |
| 8 | U14 · E21 |
| 9 | U15 · U16 · E21 |
| 10 | E21 · E22 · `generate --check` (C9) |
| 11 | 문서화 단계(C10) · 판정 |
| 12 | 전체 검사(`npm run check`) · 판정 |

## 계층 해당 여부 판정

### 화면 계층 — 해당 없음

`.agent-harness/profile.yaml`에 `commands.test.ui`가 없고 `testing.layers`에 `ui`가 없으며 `packs: []`다. 바뀌는 것은
CLI의 표준 출력 · 증거 파일 · 역할 문서 · 생성물 · 문서다.

### 통합 계층 판정 — 해당 있음

1. **관찰 지점이 둘 이상의 실제 모듈 또는 프로세스 경계 뒤에 있고 unit이 그 경로를 보지 못하는가 — 참.**
   수용 기준 1 · 2의 관찰 지점은 `npm run step`의 표준 출력이다. 묶음은 CLI가 실행을 정하고(`load.mjs` `resolveRun`)
   증거를 읽고 단계마다 `buildStepBriefing`을 부르고, 면제면 git으로 작업 트리 변경과 HEAD를 구해(`tree.mjs`)
   채운 뒤에야 정해진다(C3). 수용 기준 4 · 5의 관찰 지점은 기록 CLI가 쓴 `evidence.yaml`의 바이트와 종료 코드다.
   단위 테스트는 안내 객체와 본문 문자열을 손으로 만들므로 이 경로를 보지 못한다. `cli.mjs` · `record-cli.mjs` 전체를
   읽고, 임시 저장소에서 `change ui-scaffold` · `change integration-design`을 돌려 지금 출력을 확인했다.
2. **통합 계층에 배정한 파일이 이 변경이 바꾸는 값 · 동작을 이미 단언하는가 — 참.**
   `generation-failure.test.mjs`의 I71 · I72 · I24(넘어가는 e2e 단계의 출력), I87(「적는 법」 줄과 그 뒤 줄의 자리),
   I25 · I61 · I78(안내가 찍은 기록 명령을 그대로 쳐 적는다), `recordAt`을 쓰는 기록 테스트들이 이 변경이 더하는
   출력 · 바꾸는 인자 해석과 같은 대상을 단언한다. 그 파일에서 `PASS_TITLE` · `적는 법` · `record-cli` · `recordAt`을
   검색해 확인했다.

### E2E 계층 판정 — 해당 있음

1. **관찰 지점이 사용자가 시작하는 자리부터 최종 결과까지 간 끝에 있고 앞 계층이 그 끝을 보지 못하는가 — 참(4d).**
   수용 기준 8 · 10의 끝은 실행 환경이 역할을 부를 때 읽는 **커밋된** `.claude/agents/*.md` · `.codex/agents/*`와
   `/record` 명령이다. unit은 소스를, integration은 임시 폴더로 낸 생성물을 볼 뿐 커밋된 생성물을 보지 않는다.
2. **E2E 계층에 배정한 파일이 이 변경이 바꾸는 값을 단언하거나 그것이 읽는 입력이 달라지는가 — 참.**
   프로파일의 E2E 파일은 `tooling/validators/*.e2e.test.mjs`(`mirror.e2e.test.mjs` 하나)이고 수동 절차 · 사람 확인은
   선언되지 않았다. 그 파일의 E17 · E20이 `.claude/agents/spec.md` · `tester.md`를, E13이 `implementation.md`를,
   E14가 `.claude/commands/record.md`를 읽는다(`agents/` · `commands/` 검색으로 확인). C7 · C8이 그 소스를 바꾸고
   재생성이 그 파일들을 바꾼다. 또 바뀌는 파일(`capabilities/**` · `tooling/generators/commands.mjs` · `.claude/**` ·
   `.codex/**`)은 프로파일의 `e2eExemptPaths` 밖이다.

## documentation-impact

판정: **required.** 단계 안내 · 기록 명령의 동작과 역할 문서의 규칙이 바뀌어, 그것을 설명하는 운영 문서 · 도구 안내 ·
ADR 셋과 README의 ADR 표가 낡고 새 ADR이 필요하다.

| 문서 | 무엇을 | 단계 |
|---|---|---|
| `docs/adr/0083-lean-briefing-record-returns.md` (새) | C10의 절들 | `documentation` |
| `README.md` | ADR 표에 0083 행 (C10) | `documentation` |
| `docs/operations.md` | §1.3.1 두 자리 · §1.4.2 한 자리 · §1.4.2.1 한 자리 (C10) | `documentation` |
| `docs/adr/0047-short-returns-one-session.md` | 버린 대안 1 뒤 한 문단 (C10) | `documentation` |
| `docs/adr/0052-evidence-record-command.md` | 결정 1 목록 끝 한 줄 (C10) | `documentation` |
| `docs/adr/0065-briefing-says-pass-through.md` | 결정 1 뒤 한 문단 (C10) | `documentation` |
| `tooling/README.md` | `npm run record` 행 · 97행 (C10) | `documentation` |

생성기 입력이라 구현 단계가 고치는 문서: 역할 문서 여덟(C7)과 `/record` 명령 설명(C8) — 그 생성물은 재생성으로 바뀐다.

낡지 않는 것으로 확인한 문서:

- `README.md` 204 – 207행 — 「`npm run record`는 증거 레코드를 모양을 확인한 뒤 적고」는 여러 건에도 참이다.
  0047 · 0052 · 0065 · 0082 행은 결정의 요지로 여전히 참이다.
- `docs/adr/0082-role-return-transcription.md` — 옮겨 적기와 그 대상(쓰기 도구가 없는 역할)이 그대로다. 관계는 0083이 적는다.
- `docs/vocabulary.md` — 어휘 · 레코드 모양이 그대로다(245행 「`npm run record`로 적는다」는 참).
- `docs/walkthrough.md` · `capabilities/*/README.md` — `npm run record` · 넘어가는 단계 · 반환 규칙을 말하지 않는다(검색 0건,
  `implementation/README.md`의 「반환」은 반환값 계산이다).
- `.claude/commands/step.md`의 설명 — 「단계 하나에 필요한 것을 한 화면으로 모은다」는 그대로 참이다.
- `docs/specs/`의 앞선 계약들 — 각 실행의 고정본이다.

## 시각 확인

해당하지 않는다. 화면이 바뀌지 않는다.

## 가정과 미해결

- **가정 — 멈출 단계에는 승인 없음 외에 승인되지 않은 계약 이탈 · 낡은 근거 · 판정 어긋남을 넣었다.** 요구사항은
  승인만 말했다. 셋을 넣는 것은 묶음을 줄일 뿐 알림을 줄이지 않으므로 「보증 우선」과 맞다고 봤다.
- **가정 — 승인을 받지 못한 무인 실행에서는 4a의 절감이 해당 없음 계층에서 사라진다.** 승인 없는 해당 없음 단계가
  저마다 멈출 단계이기 때문이다. 요구사항의 「승인이 없어 멈춰야 하는 단계」를 그대로 따랐다.
- **가정 — 묶인 단계의 알림은 단계마다 되풀이한다.** 면제 묶음 · 승인된 이탈 묶음이 걸린 흐름에서는 묶음이 길어진다.
  요구사항의 「줄이지 않고 그대로」와 우선순위를 글자대로 따랐다.
- **가정 — 「원본」 파일 이름은 `<단계 id>-report.md`.** 실행 도구 · 역할이 쓰는 원본이 단계 id로 시작한다는 규칙
  (ADR-0082 결정 1)과 부른 쪽이 옮겨 적는 `return-<단계 id>.md`와 겹치지 않게 골랐다.
- 미해결 — 없음. 위임 항목 셋과 경계 사례 둘은 C5에서 모두 정했다.

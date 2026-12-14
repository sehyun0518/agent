# 계약: 통합 · E2E red 단계 안내가 `moot`의 근거로 지목할 앞 단계 후보를 보인다

- 흐름: `change` · 실행: `2026-12-14-moot-predecessors`
- 요구사항: `.harness/runs/2026-12-14-moot-predecessors/requirements-spec.md`
- 관련 결정: ADR-0012(`moot`의 성립 조건 2 — 이름을 댈 수 있는 선행 단계) · ADR-0033(증거 파일 ·
  「마지막 기록」) · ADR-0044(대조될 수 없는 레코드 `#N`) · ADR-0056 · ADR-0065(「넘어간다」) ·
  ADR-0078 · ADR-0079(원본이 여럿인 기록의 「외 N개」) · ADR-0080(단계의 앞뒤).
- 결정 기록: **새 ADR을 쓰지 않는다.** ADR-0012에 한 절을 더한다(「documentation-impact」).
  이 변경은 조건 2를 바꾸지 않고, 그 조건을 채울 때 볼 기록을 안내가 모아 보일 뿐이다. 판정 ·
  전이 · 어휘 · 종료 코드가 그대로다.

화면이 없다. 컴포넌트 · props · test-id · API 스키마 · TypeScript 타입이 없고, 고정하는 것은
**순수 함수의 시그니처 · 출력 글자(줄 단위) · 그 줄이 나오는 자리 · CLI가 넘기는 값 하나**다.
저장소에 TypeScript가 없어(`tooling/**/*.mjs`, `tsconfig` 없음) 타입은 JSDoc 줄로 적는다.
`tsc --noEmit`의 대상이 없다.

## 요구사항

수용 기준 여섯(요구사항 파일의 번호 그대로)을 줄여 적는다.

1. 증거를 대조한 `integration-red` · `e2e-red` 안내에 앞 단계의 `changed-files`가 하나 이상
   있으면 후보 묶음이 나온다 — 기록마다 단계 id · 요약 · 원본 경로 · 증거 파일 안의 순번, 제목과
   한 줄 설명에 「통과를 만든 것을 지목한다 — 고르는 것은 역할이다」.
2. 후보 순서는 `fileOrderWithInsertions`. 앞이 아닌 단계의 기록은 없다. 같은 단계가 여러 번
   적었으면 마지막 것만.
3. 후보가 없으면 묶음 없이 「지목할 앞 단계가 없다 — 첫 실행부터 통과하면 `moot`가 성립하지
   않는다」 한 줄.
4. (a) 대조하지 않은 안내, (b) 단위 · 화면 red, (c) red가 아닌 단계의 표준 출력이 바이트로 같다.
   종료 코드는 전부 그대로(`--strict` 포함).
5. 「적는 법」과 기록 명령이 그대로다. 역할 문서 · 게이트 문서 · 흐름 선언이 그대로다.
6. 자동 테스트: 후보 있음 · 후보 없음 · 중복은 마지막만 · (a)(b)(c)의 바이트 동일.

## 무엇이 바뀌는가

| 지금 | 바뀐 뒤 |
|---|---|
| `integration-red` · `e2e-red` 안내는 `moot`를 status로만 보인다. 어느 앞 단계를 지목할지는 증거 파일을 열어 찾아야 한다 | 「남겨야 하는 증거」 바로 뒤에 후보 묶음(또는 없음 한 줄)이 나온다 (C2 · C5 · C6) |
| `npm run step`은 대조한 레코드가 증거 파일의 몇 번째인지 안내에 넘기지 않는다 | CLI가 레코드마다 파일 안의 자리를 함께 넘긴다 (C3 · C7) |

대조(`matchExpectations` · 「마지막 기록」) · 「넘어간다」 · 다른 묶음 · 종료 코드는 바뀌지 않는다.

## 고정하는 계약

낱말을 먼저 정한다.

- **`moot`를 받는 red 단계**: 같은 흐름의 어느 단계의 조건(`expect` 또는 `expectAnyOf`의
  `conditions`)이 `{ evidence: test.<계층>.red-proof, status: moot, from: <그 단계> }`인 단계.
  지금 선언으로는 `change` · `bugfix`의 `integration-red` · `e2e-red` 넷뿐이다(돌려 확인했다 —
  `change-light`과 나머지 흐름에는 그런 조건이 없다). 어느 계층이 `moot`를 허용하는지는 어휘가,
  그 분기가 있어야 하는지는 `findMissingMootBranches`가 이미 지킨다 — 이 계약은 흐름 선언만 읽는다.
- **앞 단계**: `order = fileOrderWithInsertions(workflow, profiles)`에서 처음 나오는 자리가 그
  red 단계의 처음 자리보다 앞인 단계. 같은 단계 · 뒤 단계 · `order`에 없는 단계는 앞이 아니다.
- **증거 파일 안의 순번**: 증거 파일의 목록(최상위 목록 또는 `evidence:` 아래 목록)에서 1부터 센
  자리. 모양이 틀려 대조에서 빠진 항목도 센다 — ADR-0044의 「대조될 수 없는 레코드」가 쓰는
  `#N`과 같은 수다.

### C1. `isMootRedStep` — `tooling/briefing/step.mjs`

```js
/** 흐름의 어느 조건이 이 단계에서 `test.<계층>.red-proof = moot`를 기대하는가. @returns {boolean} */
export function isMootRedStep(workflow, stepId)
```

1. `stepId`가 비어 있지 않은 문자열이 아니거나 `workflow.steps`가 배열이 아니면 `false`.
2. `workflow.steps`의 단계마다 조건 목록 = `expect`(배열이면) + `expectAnyOf`의 각 묶음의
   `conditions`(배열이면). 배열이 아닌 것 · 객체가 아닌 조건은 건너뛴다.
3. 조건 하나라도 `from === stepId` 이고 `status === 'moot'` 이고 `evidence`가
   `/^test\.[a-z][a-z0-9-]*\.red-proof$/`에 맞으면 `true`. 아니면 `false`.

던지지 않는다. 부수효과가 없다. 단계 id의 글자(`-red`)나 계층 이름을 보지 않는다.

### C2. `mootCandidatesOf` — `tooling/briefing/step.mjs`

```js
/**
 * moot의 근거로 지목할 수 있는 앞 단계의 `changed-files` 기록. 단계마다 마지막 것 하나.
 * @param {{order?: Array<string|undefined>|null, stepId?: string|null, evidence?: object[]|null, positions?: number[]|null}} input
 * @returns {null | {candidates: Array<{step: string, summary: string|null, artifact: string|null, others?: number, position: number}>}}
 */
export function mootCandidatesOf(input)
```

규칙. 위에서부터 본다.

1. `order` · `evidence` · `positions`가 배열이 아니거나 `positions.length !== evidence.length`면
   `null`.
2. `here = order.indexOf(stepId)`가 `-1`이면 `null`.
3. `j = 0 … evidence.length - 1`마다 `r = evidence[j]`가 아래를 **전부** 만족하면 그 단계의 후보로
   삼는다. 같은 단계의 후보가 이미 있으면 **뒤의 것으로 바꾼다**(마지막 것만).
   - `r`가 객체이고 `r.kind === 'changed-files'`.
   - `r.step`이 문자열이고 `q = order.indexOf(r.step)`가 `0 <= q < here`.
   `status` · `workflow` · `producedBy` · `tree`는 보지 않는다.
4. 후보를 `q`(= `order`의 처음 자리)의 오름차순으로 늘어놓는다 — 파일 순서가 아니다.
5. 후보 하나의 모양:
   - `step`: `r.step`.
   - `summary`: `r.summary`가 문자열이면 첫 줄을 `trim()`한 것, 그것이 빈 문자열이거나 문자열이
     아니면 `null`. (`deviationNoticeOf`와 같은 규칙.)
   - `artifact`: `artifactsOf(r)[0] ?? null`.
   - `others`: `artifactsOf(r).length > 1`일 때만 두는 키, 값은 `length - 1`. 하나 이하면 **키가
     없다**. (`deviationNoticeOf`와 같은 규칙.)
   - `position`: `positions[j]`(검사하지 않고 그대로).
6. 반환은 `{ candidates }`. 후보가 없으면 `{ candidates: [] }` — `null`이 아니다.

던지지 않는다. 인자가 없거나 `{}`면 `null`. 부수효과가 없다.

### C3. `recordPositions` — `tooling/briefing/evidence.mjs`

```js
/** `readEvidenceRecords`가 남기는 레코드마다 증거 파일 목록 안의 자리(1부터). @returns {number[]} */
export function recordPositions(doc)
```

1. 목록은 `readEvidenceRecords`와 같다 — `doc`이 배열이면 그것, `doc.evidence`가 배열이면 그것,
   아니면 `[]`.
2. 목록의 `i`번째 항목이 `readEvidenceRecords`가 남기는 항목이면(같은 판정 —
   `r && typeof r === 'object' && r.kind && r.status`) `i + 1`을 담는다.
3. **불변식**: 어떤 `doc`에서든 `recordPositions(doc).length === readEvidenceRecords(doc).records.length`
   이고, `k`번째 값이 `records[k]`의 자리다. 두 함수가 판정을 함께 쓰게 구현해도 되고 각자 둬도
   되지만 판정이 갈라지면 안 된다.

`readEvidenceRecords`의 반환 모양(`{ records, malformed }`)은 바꾸지 않는다 — 기존 단위 테스트가
`deepEqual`로 견준다. 던지지 않는다. 부수효과가 없다.

### C4. `buildStepBriefing` — 묶음을 싣는 곳

- 입력에 선택 키 **`evidencePositions`**(`number[]`)를 더한다. 뜻은 「`evidence`의 원소마다 증거
  파일 안의 자리」다. 다른 입력은 그대로다.
- 워크플로의 단계(`index !== -1`)에서, 아래가 **전부** 참일 때만
  `mootCandidatesOf({ order: fileOrderWithInsertions(workflow, profiles), stepId: step.id, evidence, positions: evidencePositions })`를
  부른다.
  - `passThrough`가 `null`이다. (넘어가는 red 단계 — 그 계층이 해당 없음 — 에서는 내지 않는다.)
  - `isMootRedStep(workflow, step.id)`가 `true`다.
- 결과가 `null`이 아니면 반환에 **`mootCandidates`** 키로 싣는다. `null`이면 **키를 두지 않는다**
  (`deviationNotice` · `staleNotice`와 같다). 자리는 `staleNotice` 바로 뒤다.
- `evidencePositions`를 넘기지 않으면(또는 길이가 맞지 않으면) C2가 `null`이라 키가 없다. 증거
  배열만 넘기던 기존 호출자의 반환은 그대로다.
- 팩이 끼운 단계의 안내(`insertedStepBriefing`)는 바꾸지 않는다 — 키를 싣지 않는다.
- 다른 키의 값과 순서는 바뀌지 않는다. `recordStep`을 구하는 조건에 이것을 넣지 않는다.

### C5. 줄의 글자 — `renderMootCandidates`

```js
/** moot 후보 묶음의 줄. @param {{candidates: Array<{step: string, summary: string|null, artifact: string|null, others?: number, position: number}>} | null | undefined} notice @returns {string[]} */
export function renderMootCandidates(notice)
```

`notice`가 없거나 `notice.candidates`가 배열이 아니면 `[]`.

후보가 **하나 이상**이면 아래 줄을 이 순서로 낸다. `<N>`은 후보 수다.

| # | 줄 |
|---|---|
| 1 | `` (빈 문자열) |
| 2 | `moot의 근거로 지목할 수 있는 앞 단계  (<N>개)` |
| 3 | `  모든 테스트가 첫 실행부터 통과하면 moot의 근거로 이 가운데 통과를 만든 것을 지목한다 — 고르는 것은 역할이고, 이 목록은 판정이 아니다 (ADR-0012)` |
| 4… | 후보마다 한 줄: `  <step> — <요약>  (증거 파일 #<position> · <원본>)` |

- `<요약>`은 `summary`, `null`이면 `요약 없음`.
- `<원본>`은 `artifact`가 있으면 `원본 <artifact>`에 `others >= 1`이면 ` 외 <others>개`를 붙인
  것, 없으면 `원본 경로 없음`. (계약 이탈 묶음의 줄과 같은 표기.)

후보가 **없으면**(`candidates.length === 0`) 줄 둘만 낸다.

| # | 줄 |
|---|---|
| 1 | `` (빈 문자열) |
| 2 | `지목할 앞 단계가 없다 — 첫 실행부터 통과하면 moot가 성립하지 않는다 (ADR-0012)` |

던지지 않는다. 부수효과가 없다. 위 표의 글자가 표준 출력의 글자다(`bullet`을 거치지 않는다).

보기 — `change`의 `integration-red`, 증거 파일: `logic` 변경 파일 · `ui-implementation` 변경 파일
· `integration-design` 변경 파일 · `integration-implementation` 변경 파일 · `logic` 변경 파일(다시)
· `e2e-design` 변경 파일.

```text
  적는 법    npm run record -- change integration-red <kind> <status> --summary "<한 줄>" --artifact <경로> --profile <프로파일> --run r1

moot의 근거로 지목할 수 있는 앞 단계  (3개)
  모든 테스트가 첫 실행부터 통과하면 moot의 근거로 이 가운데 통과를 만든 것을 지목한다 — 고르는 것은 역할이고, 이 목록은 판정이 아니다 (ADR-0012)
  logic — 로직 다시  (증거 파일 #5 · 원본 .harness/runs/r1/logic-2.md)
  ui-implementation — 화면 배선  (증거 파일 #2 · 원본 .harness/runs/r1/ui-impl.md)
  integration-design — 통합 테스트  (증거 파일 #3 · 원본 .harness/runs/r1/int-design.md)

내는 토큰
  test.integration.red-confirmed
```

### C6. `renderStepBriefing` — 줄을 내는 자리

「남겨야 하는 증거」 블록(`if (b.evidence.length && !b.passThrough) { … }`)이 **끝난 바로 뒤**,
「내는 토큰」 블록(`if (b.produces.length)`) **바로 앞**에
`out.push(...renderMootCandidates(b.mootCandidates))`를 둔다. 「남겨야 하는 증거」 블록이 나오지
않는 브리핑이어도 키가 있으면 같은 자리에 낸다. 「⚠ 이 흐름으로는 끝까지 갈 수 없다」가 나오는
안내에서도 키가 있으면 낸다.

`b.mootCandidates`가 없으면 한 글자도 더하지 않는다. 이 자리 밖의 줄은 그대로다 — 「적는 법」 줄을
포함해서.

### C7. `tooling/briefing/cli.mjs` — 자리를 넘긴다

- `buildStepBriefing`에 `evidencePositions`를 넘긴다. 값은 증거 파일을 **읽어 해석했을 때만**
  `recordPositions(evidence.doc)`이고, 그 밖에는 `undefined`다. 「읽어 해석했다」는
  `loadEvidence`가 `missing`도 `broken`도 아닌 객체를 돌려준 경우다(파일이 비어 `doc`이 `null`인
  경우도 읽은 것이다 — 그때 자리는 `[]`).
- 그 결과: `--run`이 없고 흐름이 여럿이거나 없는 경우(`evidence`가 `null`), 증거 파일이 없는 경우,
  읽지 못한 경우에는 키가 없고 출력이 그대로다. 증거 파일이 없을 때 CLI가 대조에 빈 배열을 넘기는
  지금의 동작은 바꾸지 않는다 — 그래서 자리를 따로 넘긴다.
- 다른 줄은 바꾸지 않는다. 종료 코드를 정하는 줄(`--strict`)도, 대조 · 린트 · 트리 대조 · 면제의
  흐름도 그대로다.

### 바꾸지 않는 것

- `tooling/briefing/record*.mjs` · `exec*.mjs` · `load.mjs` · `tree.mjs` · `cross-check.mjs` ·
  `exemption.mjs`, `evidence.mjs`의 기존 export(`readEvidenceRecords` 포함)의 동작과 반환 모양.
- 증거 파일의 형식 · 기록 명령 · 증거 어휘 · 흐름 선언(`workflows/**`) · 게이트 문서 · capability
  선언 · 역할 문서 · 생성기와 생성물(`.claude/` · `.codex/`).
- 「적는 법」 줄 · 「넘어간다」 묶음 · 승인 · 면제 · 계약 이탈 · 낡음 묶음의 글자와 조건.
- 안내는 후보 가운데 무엇이 원인인지 고르지 않고, `moot`를 막지도 기록하지도 않는다.

### 코드 규칙 (새 `tooling/` 코드와 테스트에 함께 적용)

- `tooling/` 코드와 테스트에 이력 서술 · PR 번호 · 결정 이유 문단을 주석으로 쓰지 않는다. 이유는
  ADR-0012의 새 절에 있다.
- 주석은 함수당 많아야 한 줄 설명, 코드만으로 알 수 없는 함정 한 줄, 객체 모양을 알리는 타입
  줄(`@param` · `@returns`)만 쓴다.
- 문서(`docs/**/*.md` · `README.md`)와 `tooling/**/*.mjs`에 리뷰 봇 업체 이름을 적지 않는다
  (`npm run validate`가 막는다).
- `.claude/` · `.codex/`를 손으로 고치지 않는다. 이 변경은 `npm run generate`를 돌릴 일이 없다.

## 작업 단위와 병렬화

컴포넌트 트리는 없다. 데이터 흐름:

```text
evidence.yaml ─ cli.mjs ─┬─ readEvidenceRecords ─→ evidence
                         └─ recordPositions ────→ evidencePositions          (C3 · C7)
워크플로 ─┬─ isMootRedStep ─────────────────────→ 이 단계가 moot를 받는가     (C1)
프로파일 ─┴─ fileOrderWithInsertions ───────────→ order
buildStepBriefing ─ mootCandidatesOf(order, stepId, evidence, positions) ─→ briefing.mootCandidates (C2 · C4)
renderStepBriefing ─ renderMootCandidates ─→ 「남겨야 하는 증거」 뒤 · 「내는 토큰」 앞     (C5 · C6)
```

| 단위 | 책임 | 파일 | 계약 | 단계 | 서로 기다리는가 |
|---|---|---|---|---|---|
| W1 | 단계가 `moot`를 받는 red 단계인지 가린다 | `tooling/briefing/step.mjs` | C1 | `logic` | 독립 |
| W2 | 앞 단계의 `changed-files` 후보를 고른다 | 같다 | C2 | `logic` | 독립 |
| W3 | 대조한 레코드마다 파일 안의 자리를 센다 | `tooling/briefing/evidence.mjs` | C3 | `logic` | 독립 |
| W4 | 줄의 글자를 만든다 | `tooling/briefing/step.mjs` | C5 | `logic` | 독립 |
| W5 | 묶음을 브리핑에 싣고 정해진 자리에 낸다 | 같다 | C4 · C6 | `logic` | W1 · W2 · W4 뒤 |
| W6 | CLI가 자리를 넘긴다 | `tooling/briefing/cli.mjs` | C7 | `integration-implementation` | W3 · W5 뒤 |
| W7 | 문서 | 아래 documentation-impact | — | `documentation` | 독립 |

W1 – W5는 두 파일이라 한 사람이 차례로 한다. 함수 경계는 서로 독립이라 테스트는 함수별로 쓴다.
W6은 프로세스 경계(`cli.mjs`)의 배선이라 통합 계층의 구현 단계에 둔다 — 단위 테스트는 그것 없이
돈다.

### `logic-scaffold`가 만들 껍데기

테스트 파일이 `import` 해석에서 죽지 않게 export만 둔다. `buildStepBriefing` · `renderStepBriefing`
· `cli.mjs`는 건드리지 않는다.

| 모듈 | export | 껍데기가 돌려주는 값 |
|---|---|---|
| `tooling/briefing/step.mjs` | `isMootRedStep` | `false` |
| 같다 | `mootCandidatesOf` | `null` |
| 같다 | `renderMootCandidates` | `[]` |
| `tooling/briefing/evidence.mjs` | `recordPositions` | `[]` |

### `change`의 단계와의 대응

| 단계 | 이 변경에서 하는 일 |
|---|---|
| `logic-scaffold` | 위 껍데기 넷 |
| `unit-design` · `unit-red` | U1 – U17을 `tooling/validators/contracts.test.mjs`에 쓴다 |
| `logic` | W1 – W5 |
| `unit-green` | `test.unit` |
| `ui-scaffold` – `ui-green` | 넘어간다 (ui 해당 없음) |
| `integration-design` · `integration-red` | I87 – I94를 `tooling/validators/generation-failure.test.mjs`에 쓰고 I59의 둘째 테스트를 고친다 |
| `integration-implementation` | W6 |
| `integration-green` | `test.integration` |
| `e2e-design` – `e2e-green` | 넘어간다 (e2e 해당 없음 — 아래 「E2E 계층의 판정」) |
| `documentation` | W7 |

## test-plan

### 작업 단위별 responsibility

W1 – W7의 「책임」 열이다.

### pureFunctions

| 모듈 | export | 입력 | 출력 | 오류 | 부수효과 |
|---|---|---|---|---|---|
| `tooling/briefing/step.mjs` | `isMootRedStep` (새로) | `workflow`, `stepId` | `boolean` (C1) | 던지지 않는다 | 없음 |
| 같다 | `mootCandidatesOf` (새로) | `{ order, stepId, evidence, positions }` | `{ candidates }` 또는 `null` (C2) | 던지지 않는다 | 없음 |
| 같다 | `renderMootCandidates` (새로) | 묶음 | `string[]` (C5) | 던지지 않는다 | 없음 |
| 같다 | `buildStepBriefing` | 지금 + `evidencePositions` | 조건이 서면 `mootCandidates` 키가 더해진다 (C4) | 지금과 같다 | 없음 |
| 같다 | `renderStepBriefing` | 브리핑 객체 | C6의 자리에 C5의 줄 | 던지지 않는다 | 없음 |
| `tooling/briefing/evidence.mjs` | `recordPositions` (새로) | 증거 파일을 해석한 값 | `number[]` (C3) | 던지지 않는다 | 없음 |

### unit — `tooling/validators/contracts.test.mjs`

파일 끝에 묶음 하나(`{ … }`)로 더한다. 실제 선언은 같은 파일이 이미 쓰는 방식으로 읽는다 —
`parseYaml(readFileSync(new URL('../../workflows/<흐름>.yaml', import.meta.url), 'utf8'))`와
`loadCapabilities()`. 테스트 이름은 함수 이름으로 시작한다. 글자 단언은 C5의 줄을 상수로 적어
`deepEqual` · `===`로 견준다. 기존 테스트는 고치지 않는다.

`isMootRedStep` (C1)

- U1 (기준 1 · 4b · 4c): 실제 `change` · `bugfix`에서 `integration-red` · `e2e-red`만 `true`다. 두
  흐름의 나머지 단계 id 전부(`unit-red` · `ui-red` · `integration-design` ·
  `integration-implementation` · `integration-green` · `e2e-green` · bugfix의 `integration-fix` 등)와
  없는 id는 `false`. 실제 `change-light`의 단계 id 전부가 `false`.
- U2: 손으로 만든 흐름으로 — `expect`에 있는 조건도 센다 · `status: confirmed`만 있으면 `false` ·
  `moot`인데 `evidence`가 `changed-files`면 `false` · `from`이 없거나 다른 단계면 `false` · 조건이
  `null`이거나 `conditions`가 배열이 아닌 묶음은 건너뛴다. `workflow`가 없다 · `steps`가 배열이
  아니다 · `stepId`가 `''` · `undefined`면 `false`. 던지지 않는다.

`mootCandidatesOf` (C2)

준비: `ORDER = ['a', 'b', 'c', 'red', 'd']`. `cf(step, summary, extra)`는 `changed-files` 기록,
`positions`는 따로 준 수(예: `[11, 12, …]`)로 파일 자리와 배열 자리가 다름을 드러낸다.

- U3 (기준 1 · 2): 증거 `[cf('b'), cf('a'), cf('d'), cf('red'), {kind: 'test.unit.result', step: 'c'}]`
  → 후보가 `a`, `b` 순서(파일 순서가 아니라 `ORDER` 순서)이고 각 `position`이 `positions`의 그
  자리 값이다. `d`(뒤) · `red`(자기) · 다른 kind는 없다.
- U4 (기준 2 — 마지막만): `[cf('a', '첫'), cf('b'), cf('a', '다시')]` → `a`의 후보가 하나이고
  `summary: '다시'`, `position`이 셋째 자리 값이다. 후보 순서는 `a`, `b`.
- U5 (모양): 여러 줄 요약은 첫 줄을 `trim()` · 공백뿐이거나 문자열이 아닌 요약은 `null` · 원본이
  없으면 `artifact: null`이고 `others` 키가 없다 · `artifacts`가 둘이면 `artifact`가 첫째이고
  `others: 1` · 하나면 `others` 키가 없다(`'others' in c === false`). 후보 전체를 `deepEqual`로 견준다.
- U6 (기준 3 — 후보 없음): 증거가 `[]` · 뒤 단계 것뿐 · 자기 것뿐 · `step`이 없거나 `ORDER`에
  없는 것뿐 · 다른 kind뿐이면 `{ candidates: [] }`(`deepEqual`, `null`이 아니다).
- U7 (보지 않는 것): `status`가 `recorded`가 아닌 `changed-files`도, `workflow`가 다른 기록도
  후보다.
- U8: `order` · `evidence` · `positions` 가운데 하나가 배열이 아니다 · `positions` 길이가 다르다 ·
  `stepId`가 `ORDER`에 없다 · 인자 없음 · `{}` → `null`. 던지지 않는다.

`recordPositions` (C3)

- U9 (기준 1 — 순번): `{ evidence: [null, { kind: 'k' }, R1, 'x', R2] }`(`R1` · `R2`는 kind ·
  status가 있는 기록) → `[3, 5]`. 같은 목록을 최상위 배열로 줘도 같다. `undefined` · `null` · `{}` ·
  `{ evidence: 'x' }` → `[]`. 위 다섯 입력과 모양이 다 맞는 목록 하나에서 길이가
  `readEvidenceRecords(doc).records.length`와 같다. `readEvidenceRecords`의 반환은 여전히
  `{ records, malformed }` 두 키다.

`renderMootCandidates` (C5)

- U10 (기준 1): 후보 셋(그중 하나는 `others: 2`, 하나는 `summary: null` · `artifact: null`)의 줄이
  C5의 표와 `deepEqual` — 빈 줄 · 제목 `(3개)` · 설명 · 후보 세 줄. 셋째 줄에 `통과를 만든 것을
  지목한다`와 `고르는 것은 역할`이 들어 있다.
- U11 (기준 3): `{ candidates: [] }` → `['', '지목할 앞 단계가 없다 — 첫 실행부터 통과하면 moot가
  성립하지 않는다 (ADR-0012)']`. `null` · `undefined` · 인자 없음 · `{}` · `{ candidates: 'x' }` → `[]`.

`buildStepBriefing` · `renderStepBriefing` (C4 · C6) — 실제 `change` · `bugfix`와 `loadCapabilities()`

준비 `EVIDENCE`: `logic` 변경 파일('첫 로직') · `ui-implementation` 변경 파일('화면 배선') ·
`integration-design` 변경 파일('통합 테스트') · `integration-implementation` 변경 파일('통합 구현') ·
`logic` 변경 파일('로직 다시') · `e2e-design` 변경 파일('E2E 테스트'). `POS = [1, 2, 3, 4, 5, 6]`.

- U12 (기준 1 · 2): `change integration-red`에 `EVIDENCE` · `POS`를 주면 `mootCandidates`가
  `logic`(#5 · '로직 다시') · `ui-implementation`(#2) · `integration-design`(#3) 세 후보와
  `deepEqual`. `e2e-red`는 다섯 후보 — `logic` · `ui-implementation` · `integration-design` ·
  `integration-implementation` · `e2e-design`. `bugfix integration-red`에 `logic-fix` ·
  `integration-reproduction` 변경 파일을 주면 그 둘이 그 순서다.
- U13 (기준 3): `change integration-red`에 `[specification의 test.integration.applicability applicable]`
  · `[1]`을 주면 `mootCandidates`가 `{ candidates: [] }`다.
- U14 (기준 4 — 키 없음): `'mootCandidates' in briefing === false` — `integration-red`에
  `evidencePositions`를 주지 않았을 때 · 증거를 주지 않았을 때 · `POS`의 길이가 다를 때; `EVIDENCE` ·
  `POS`를 준 `change`의 `unit-red` · `ui-red` · `integration-design` · `integration-implementation` ·
  `integration-green` · `e2e-green` · `specification` · `review`와 `bugfix`의 `unit-red` · `ui-red`;
  `EVIDENCE`에 `specification`의 `test.integration.applicability` = `not-applicable`을 더한
  `integration-red`(넘어간다); 팩이 끼운 단계의 브리핑.
- U15 (기준 4 — 다른 키 그대로): 같은 단계 · 같은 증거로 `evidencePositions`를 준 브리핑에서
  `mootCandidates` 키를 지운 것과 주지 않은 브리핑이 `deepEqual`이다(`integration-red` · `e2e-red`).
- U16 (기준 1 · 4 · 5 — 자리와 바이트): U12의 `integration-red` 브리핑의 렌더에서
  `renderMootCandidates(briefing.mootCandidates)`가 낸 줄 묶음을 앞의 `\n`과 함께 한 번 지우면 키를
  지운 브리핑의 렌더와 `===`다. 렌더에서 제목 줄의 바로 앞 줄이 빈 줄이고 그 앞 줄이 `  적는 법    `로
  시작하며, 마지막 후보 줄 바로 다음이 빈 줄 · 그다음이 `내는 토큰`이다.
- U17 (기준 3 · 4): U13의 브리핑 렌더에서 없음 줄 바로 앞이 빈 줄이고, 그 두 줄을 지우면 키를 지운
  브리핑의 렌더와 `===`다.

예상 — 고정 내용이 아니다. 껍데기가 `false` · `null` · `[]` · `[]`를 내므로 U1의 `true` 단언 ·
U2의 `true` 단언 · U3 – U7 · U9의 첫 단언 · U10 · U11의 첫 단언 · U12 · U13 · U15(키가 있음을
먼저 단언해야 한다) · U16 · U17이 단언 실패로 red일 것으로 본다. U8 · U14 등은 처음부터 통과할 수
있다. 예상과 다르다는 것만으로는 계약 고정으로 되돌릴 까닭이 아니다 — red인지는 테스트를 실행하는
쪽이 판정한다. 껍데기의 반환 속성을 바로 읽지 않는다 — 반환 전체를 `deepEqual`로 견주거나 `null`이
아님을 먼저 단언한다.

이 변경으로 기존 단위 테스트가 실패하면 기대값을 고치지 않고 이 계약으로 되돌린다. 기존 단위
테스트는 `evidencePositions`를 넘기지 않으므로 키가 생기지 않는다.

### ui

해당 없음. 화면이 없고 프로파일에 `test.ui` 명령과 `testing.layers.ui`가 없다. 컴포넌트 · 상태 ·
상호작용 · test-id가 없다.

### integration — `tooling/validators/generation-failure.test.mjs`

경계: 프로파일 경로 · 증거 파일 · 실제 흐름 선언 · capability → `cli.mjs` 프로세스(인자 해석 →
YAML 읽기 → `readEvidenceRecords` · `recordPositions` → 조립 → 렌더 → 린트 → `--strict`) → 표준
출력 · 종료 코드 · 증거 파일.

준비: 같은 파일의 `evidenceRepo` · `evidenceText` · `stepAt` · `blockFrom` · `evidenceFileOf` ·
`profileOf` · `lineAt`을 다시 쓴다. 기존 도우미는 고치지 않는다. 번호는 I86 뒤를 잇는다. 글자는
C5를 상수로 적는다. `evidenceText`의 기록에는 `artifact`를 따로 준다.

```js
const cf = (step, summary, artifact, workflow) => ({ kind: 'changed-files', status: 'recorded', step, summary, artifact, ...(workflow ? { workflow } : {}) })
const MOOT_EVIDENCE = [
  cf('logic', '첫 로직', '.harness/runs/r1/logic-1.md'),
  cf('ui-implementation', '화면 배선', '.harness/runs/r1/ui-impl.md'),
  cf('integration-design', '통합 테스트', '.harness/runs/r1/int-design.md'),
  cf('integration-implementation', '통합 구현', '.harness/runs/r1/int-impl.md'),
  cf('logic', '로직 다시', '.harness/runs/r1/logic-2.md'),
  cf('e2e-design', 'E2E 테스트', '.harness/runs/r1/e2e-design.md'),
]
```

- I87 (기준 1 · 2 · 5): `MOOT_EVIDENCE`로 `change integration-red`를 `--strict` 없이 · 있이
  돌린다. 둘 다 종료 코드 0이고 표준 오류가 비었다. `blockFrom(out, 제목(3), 5)`가 C5의 보기 다섯
  줄(제목 · 설명 · `logic` #5 · `ui-implementation` #2 · `integration-design` #3)과 `deepEqual`이다.
  제목 앞 줄이 빈 줄, 그 앞 줄이 지금의 「적는 법」 줄
  `  적는 법    npm run record -- change integration-red <kind> <status> --summary "<한 줄>" --artifact <경로>`
  + `selectorsOf(dir)`와 `===`, 마지막 후보 다음 줄이 빈 줄 · 그다음이 `내는 토큰`이다. 돌리기 전후의
  `evidence.yaml`이 바이트로 같다.
- I88 (기준 1 · 2 — e2e): 같은 증거로 `change e2e-red` — 제목 `(5개)`와 후보 다섯이
  `logic` #5 · `ui-implementation` #2 · `integration-design` #3 · `integration-implementation` #4 ·
  `e2e-design` #6 순서다. 종료 코드 0.
- I89 (기준 1 · 2 — 다른 흐름): `workflow: bugfix`로 적은 `logic-fix`('고침') · `integration-reproduction`
  ('재현 테스트') 변경 파일로 `bugfix integration-red` — 제목 `(2개)`, 그 순서, #1 · #2.
- I90 (기준 1 — 파일 안의 순번): 증거 파일 맨 앞에 `status`가 없는 항목 하나
  (`- kind: changed-files` · `step: logic` · `workflow: change` · `summary: "상태 없음"`)를 손으로 적고
  그 뒤에 `evidenceText([cf('logic', '로직', '.harness/runs/r1/logic.md')])`를 이어 쓴다. `--strict`
  없이 돌린 `change integration-red`의 후보 줄이
  `  logic — 로직  (증거 파일 #2 · 원본 .harness/runs/r1/logic.md)`다. 종료 코드 0. (`--strict`는 모양이
  틀린 항목 때문에 변경 전부터 1이다 — 단언하지 않는다.)
- I91 (기준 3): 아래 증거로 `--strict` 없이 · 있이 돌린다. 출력에 제목 글자
  `moot의 근거로 지목할 수 있는 앞 단계`가 없고, 없음 줄이 있으며 그 앞 줄이 빈 줄이다. 종료 코드 0.
  - `[specification의 test.integration.applicability = applicable]`로 `change integration-red`.
  - `[specification의 test.e2e.applicability = applicable]`로 `change e2e-red`.
  - `[cf('integration-red', …), cf('integration-implementation', …), cf('e2e-design', …)]`로
    `change integration-red`(자기 · 뒤 단계뿐).
- I92 (기준 4a): 아래에서 출력에 제목 글자도 `지목할 앞 단계가 없다`도 없다.
  - 증거 파일이 없다(`evidenceRepo({ records: null })`) — `change integration-red` · `change e2e-red`.
    `--strict` 없이 종료 코드 0, 있이 1(ADR-0044 — 변경 전과 같다).
  - `--run` 없이 흐름이 둘이다 — `evidenceRepo({ records: MOOT_EVIDENCE })`에 `.harness/runs/r2`를 더
    만들고 `cli.mjs`를 `--profile`만 주어 `spawnSync`로 돌린다. 출력에 `흐름이 여럿이라`가 있고
    종료 코드 0.
- I93 (기준 4b · 4c): `MOOT_EVIDENCE`로 `change`의 `unit-red` · `ui-red` · `unit-green` ·
  `integration-design` · `integration-implementation` · `integration-green` · `e2e-implementation` ·
  `e2e-green` · `specification` · `review`를 `--strict` 없이 · 있이 돌린다 — 출력에 두 글자가 없고
  종료 코드 0 · 표준 오류가 비었다. `workflow: bugfix` 기록으로 `bugfix`의 `unit-red` · `ui-red`도
  같다.
- I94 (넘어가는 red): `MOOT_EVIDENCE`에 `specification`의 `test.integration.applicability` =
  `not-applicable`을 더하면 `change integration-red`의 출력에 「넘어간다 — 이 단계는 하지 않는다」가
  있고 두 글자가 없다. 종료 코드 0.

**고치는 기존 테스트 — I59의 둘째 테스트**(「여럿인 기록의 안내는 같은 기록에서 artifacts만 뺀 것의
안내와 계약 이탈 줄 말고는 같다」). 그 증거(`multiEvidenceText`)에는 `integration-design`의 변경
파일이 원본 둘로 적혀 있어, `integration-red` 안내의 후보 줄이 ` 외 1개`만큼 달라진다(C2 · C5가
ADR-0079의 표기를 따르므로). `body`의 거름에 `  integration-design — `로 시작하는 줄을 더하고
테스트 이름의 「계약 이탈 줄 말고는」을 「계약 이탈 줄과 moot 후보 줄 말고는」으로 고친다. 다른
단언 · 도우미 · 증거는 고치지 않는다. 그 밖의 기존 통합 테스트는 고치지 않고 통과해야 한다.

예상 — 고정 내용이 아니다. `integration-red`는 `logic` · `unit-green` 뒤에 오고, `cli.mjs`가 자리를
넘기는 것(W6)은 `integration-implementation`의 일이다. 그래서 I87 – I91 · I59의 둘째가 첫 실행에서
실패할 것으로 본다(I92 – I94는 통과할 수 있다). 예상과 다르다는 것만으로는 계약 고정으로 되돌릴
까닭이 아니다 — red인지는 테스트를 실행하는 쪽이 판정한다. 기대값(C5의 글자)을 고쳐 통과시키지
않는다.

### e2e

해당 없음. 근거는 아래 「E2E 계층의 판정」.

### layers

| 계층 | 판정 | 사유 |
|---|---|---|
| unit | required | 후보 고르기 · 단계 가리기 · 순번 세기 · 줄의 글자와 자리가 새로 생기는 동작 변경이다 |
| ui | not-applicable | 화면 없음. 프로파일에 `test.ui` 명령과 계층 선언이 없고 `packs: []`다 |
| integration | required | 아래 「통합 계층의 판정」 — 두 질문이 다 참이다 |
| e2e | not-applicable | 아래 「E2E 계층의 판정」 — 두 질문이 다 거짓이다 |

증거로 남기는 값은 `ui` not-applicable · `integration` applicable · `e2e` not-applicable이다.

**e2e의 해당 없음은 사람의 승인 기록(`approval-record = granted`)이 있어야 판정 단계를 통과한다**
(ADR-0066) — 단, 프로파일의 `e2eExemptPaths`로 면제되면 요구하지 않는다(ADR-0081). 이 계약이
고치려는 파일(`tooling/briefing/**` · `tooling/validators/contracts.test.mjs` ·
`tooling/validators/generation-failure.test.mjs` · `docs/**`)은 전부 그 선언 안이지만, 면제인지는
기록 명령과 단계 안내가 변경 파일을 대조해 알린다. 이 단계는 승인을 적지 않는다.

#### 화면 계층의 판정

- `.agent-harness/profile.yaml`을 읽었다. `commands`에 `test.ui`가 없고 주석이 「화면이 없어 그
  계층은 계약 고정 단계가 해당 없음으로 판정한다」고 적는다. `testing.layers`에 `ui`가 없고
  `packs: []`다.
- 이 변경이 고치는 파일에 컴포넌트가 없다.

#### 통합 계층의 판정 — 두 질문 (ADR-0072)

**Q1. 수용 기준의 관찰 지점이 둘 이상의 실제 모듈 또는 프로세스 경계를 지난 뒤에 있고, unit · ui
테스트가 그 경로를 보지 못하는가 — 참.**

- 기준 1 – 5의 관찰 지점은 `npm run step`의 표준 출력과 종료 코드다. 그 앞에 `cli.mjs` 프로세스가
  있다 — 인자 해석 · 흐름 고르기(`resolveRun`) → 증거 파일의 YAML 읽기 → `readEvidenceRecords` ·
  `recordPositions` → `step.mjs`의 조립과 렌더 → 린트 → `--strict`의 종료 코드.
- 단위 계층은 그 경로를 보지 못한다. `tooling/briefing/cli.mjs`를 끝까지 읽었다 — 불러오면 곧바로
  실행되고 `process.exit`를 부르며 export가 없다.
- 그 경로가 결과를 가른다. 증거 파일이 없을 때 `cli.mjs`는 대조에 빈 배열을 넘긴다
  (`loadEvidence`의 `missing` 갈래) — 자리를 잘못 넘기면 기준 4(a)를 어기고 「없음」 줄이 나온다.
  파일 안의 순번이 모양이 틀린 항목을 세는지(기준 1)도 YAML을 실제로 읽어야 보인다.

**Q2. 프로파일이 통합 계층에 배정한 파일이 이 변경이 바꾸는 값 · 동작을 이미 단언하는가 — 참.**

- 배정된 파일은 `tooling/validators/generation-failure.test.mjs` 하나다(프로파일의
  `testing.layers.integration.filePatterns`). 수동 절차는 없다.
- `integration-red` · `e2e-red`를 돌리는 테스트를 찾았다(`(integration|e2e)-red` 검색). I59의 둘째
  테스트가 `integration-red` 안내의 표준 출력 전체를 원본이 여럿인 증거와 하나인 증거 사이에서
  `===`로 견준다 — 이 변경이 그 출력에 후보 줄을 더하고 그 줄이 ` 외 1개`만큼 갈린다. I71 · I84는
  넘어가는 `e2e-red`라 바뀌지 않는다.

하나만 참이어도 해당 있음이다. 승인이 필요한 판정이 아니다.

#### E2E 계층의 판정 — 두 질문 (ADR-0081)

**Q1. 수용 기준의 관찰 지점이 사용자가 시작하는 자리부터 최종 결과까지 간 끝에 있고, unit · ui ·
integration 테스트가 그 끝을 보지 못하는가 — 거짓.** 사용자가 시작하는 자리는 `npm run step`이고
최종 결과는 그 표준 출력과 종료 코드다. 통합 계층이 실제 `cli.mjs` 프로세스를 띄워 그 끝을 본다
(I87 – I94). 생성물 · 다른 명령 · 화면 같은 더 먼 끝이 없다.

**Q2. E2E 계층에 배정한 파일 · 수동 절차 · 사람 확인이 이 변경이 바꾸는 값 · 동작을 이미 단언하거나,
그것들이 읽는 입력이 이 변경으로 달라지는가 — 거짓.**

- 프로파일이 배정한 것은 `tooling/validators/*.e2e.test.mjs`이고 수동 절차 · 사람 확인은 없다. 맞는
  파일은 `mirror.e2e.test.mjs` 하나다. 그 파일이 읽는 경로를 전부 뽑았다(`read(` 검색) —
  `.claude/commands/*.md` · `.claude/agents/*.md` · `.codex/AGENTS.md` · `.codex/agents/*`. 커밋된
  생성물만 읽고 생성기도 CLI도 돌리지 않는다.
- 이 변경은 생성기의 입력을 고치지 않는다. 역할 문서(`test-runner.md` 포함) · capability 선언 ·
  흐름 · 게이트 · 팩은 범위 밖이다. `tooling/generators/`는 `docs/`를 읽지 않는다(`operations.md` ·
  `docs/adr` 검색 — 맞는 것 없음). 다시 나는 생성물이 없다.
- `e2eExemptPaths`도 같은 답을 미리 적어 두었다 — 위 판정을 대신하지 않는다.

둘 다 거짓이므로 해당 없음이다.

### targets

프로파일의 어느 계층도 `commands.<key>.targets`를 선언하지 않았다. 계층마다 명령이 하나다:
`test.unit` · `test.integration`.

### 수용 기준과의 대응

| 수용 기준 | 확인 |
|---|---|
| 1. 후보 묶음 · 담는 것 · 제목과 설명 | U3 · U5 · U9 · U10 · U12 · U16 · I87 – I90 |
| 2. 순서 · 앞만 · 마지막만 | U3 · U4 · U12 · I87 – I89 |
| 3. 없음 한 줄 | U6 · U11 · U13 · U17 · I91 |
| 4. 바이트 · 종료 코드 | (a) U14 · I92 (b)(c) U1 · U14 · I93 · 넘어가는 red U14 · I94 · 그 밖 U15 – U17 · 고치지 않은 기존 테스트 전부(unit · integration). 종료 코드는 I87 · I91 – I94, `--strict`를 정하는 줄이 그대로인지는 판정이 `git diff tooling/briefing/cli.mjs`로 읽는다 |
| 5. 「적는 법」 · 기록 명령 · 문서 · 선언 그대로 | I87의 「적는 법」 줄. `git diff`에 `tooling/briefing/record*.mjs` · `capabilities/**` · `workflows/**`가 없는지 판정이 읽는다 |
| 6. 자동 테스트 | 위 전부 |

## documentation-impact

판정: **required**. 단계 안내에 새 묶음이 생기고, `moot`의 조건 2를 채울 때 볼 곳이 생긴다. 결정
기록과 안내를 늘어놓는 운영 문서가 그것을 말하지 않는다. 전부 문서화 단계가 고친다.

| 문서 | 무엇을 고치는가 |
|---|---|
| `docs/adr/0012-red-proof-moot.md` | 「결정」 안의 「`moot`가 우회 통로가 되지 않게 하는 것」 절 끝(「조건 2가 핵심이다 …」 문단 뒤, 「버린 대안」 앞)에 절 하나 — `### 지목할 후보는 단계 안내가 보인다 (2026-12-14)`. 담을 것: (1) 흐름의 조건이 그 단계에서 `red-proof = moot`를 기대하는 red 단계(지금 `integration-red` · `e2e-red`)의 안내가, 증거를 대조했을 때 흐름 순서(`fileOrderWithInsertions`)상 앞 단계가 남긴 `changed-files`를 단계마다 마지막 하나씩 단계 id · 요약 · 원본 · 증거 파일 안의 순번과 함께 묶음으로 보인다, (2) 없으면 「지목할 앞 단계가 없다 — 첫 실행부터 통과하면 `moot`가 성립하지 않는다」 한 줄, (3) 판정이 아니다 — 어느 것이 통과를 만들었는지 고르는 것은 역할이고 안내는 막지도 기록하지도 않는다, (4) 넘어가는 red 단계와 대조하지 않은 안내에서는 내지 않고 종료 코드는 그대로다, (5) 계기 — 후보가 보이지 않아 역할이 선행 단계 이름을 대지 못한 두 실행. 머리말의 다른 줄은 바꾸지 않는다 |
| `docs/operations.md` | §1.3.1의 「**넘어가는 단계는 안내가 그렇다고 말한다** (ADR-0065). …」 문단 바로 뒤에 한 문단 — `moot`를 받는 red 단계(`integration-red` · `e2e-red`)의 안내는 `--run`으로 증거를 대조하면 「남겨야 하는 증거」 뒤에 「moot의 근거로 지목할 수 있는 앞 단계」 묶음(앞 단계마다 마지막 `changed-files` — 단계 · 요약 · 증거 파일 `#N` · 원본)을, 없으면 「지목할 앞 단계가 없다」 한 줄을 낸다, 고르는 것은 역할이다, 알리기만 하고 막지 않는다 (ADR-0012) |

새 ADR을 쓰지 않으므로 `README.md`의 「결정 기록」 표는 고치지 않는다. ADR-0012의 행(「red가 애초에
없는 계층을 `moot`으로 기록합니다.」)은 그대로 참이다.

낡지 않는 것(`moot` · `계약 이탈 기록` · `다시 돌려야 할 수 있는` · `단계 안내` · `npm run step`을
`README.md` · `docs/*.md` · `tooling/README.md` · `AGENT.md`에서 찾았다):

- `README.md` 46 – 47행 · ADR 표의 0012 · 0056 행 — `moot`를 기록한다는 말이 그대로 참이다.
- `docs/vocabulary.md` 115 · 145 – 155 · 181행 — 증거 종류 · 상태 · 성립 조건의 자리가 그대로다.
- `docs/walkthrough.md` §3(149 – 151행) — `moot`로 남기고 넘어간다는 흐름이 그대로다. 안내의 줄을
  하나하나 적는 문서가 아니다.
- `docs/operations.md` §1.4.1 · §7(681 – 682행) — 되돌림과 검사 목록이고 이 변경과 닿지 않는다.
- `tooling/README.md` 34 – 35행 — 검사기 목록이다. 검사가 늘지 않는다.
- `workflows/gates/require-red-evidence.md` · `capabilities/test-execution/agents/test-runner.md` —
  요구사항이 범위 밖으로 정했다. 조건 2와 역할의 절차는 그대로 참이다(「가정과 미해결」).
- `docs/adr/0056` · `0078` · `0080` — 그때의 결정 기록이다.
- `.claude/` · `.codex/` — 다시 나는 생성물이 없다.

## 시각 확인

해당 없음. 화면이 바뀌지 않는다.

## 가정과 미해결

### 요구사항이 이 계약에 맡긴 것

- **ADR** — 새로 쓰지 않고 ADR-0012에 절 하나를 더한다(맨 위 「결정 기록」).
- **계층 해당 여부** — 「layers」.

### 계약이 스스로 정한 것

요구사항이 말하지 않아 이 계약이 정했다. 부른 쪽이 뒤집을 수 있다.

1. **`moot`를 받는 red 단계는 흐름 선언으로 가린다(C1).** 단계 id의 글자(`-red`)나 계층 이름이
   아니라, 흐름의 어느 조건이 그 단계에서 `red-proof = moot`를 기대하는지로 본다. 같은 변형을 쓰는
   green 단계와 갈라지고, `bugfix`의 같은 id에도 그대로 붙는다.
2. **같은 계층의 테스트 작성 단계도 후보다(C2).** `integration-red`의 후보에 `integration-design`이,
   `e2e-red`의 후보에 `e2e-design`이 든다. 요구사항의 「앞에 있는 단계」를 글자대로 읽었고, 무엇이
   통과를 만들었는지 고르는 것은 역할이다.
3. **`changed-files`의 `status`와 `workflow`는 보지 않는다(C2).** 어휘상 `status`는 `recorded`
   하나이고, 대조(`matchExpectations`)도 `workflow`를 보지 않는다.
4. **순번은 증거 파일 목록 안의 자리이고 모양이 틀린 항목도 센다(C3).** ADR-0044의 `#N`과 같은
   수라서 역할이 파일을 열어 셀 때와 린트 줄을 볼 때 같은 수를 본다. 그래서 `cli.mjs`가 자리를 따로
   넘긴다(C7).
5. **대조하지 않은 안내는 「자리를 넘기지 않은 안내」다(C4 · C7).** 증거 파일이 없을 때 CLI가 대조에
   빈 배열을 넘기는 지금 동작을 그대로 두고, 자리가 있을 때만 묶음을 계산한다. 요구사항의 「`--run`
   없음」은 대조하지 않은 경우로 읽었다 — `--run` 없이 흐름이 하나뿐이라 `resolveRun`이 그것을 골라
   대조한 안내에는 묶음이 나온다.
6. **넘어가는 red 단계(그 계층이 해당 없음)에는 내지 않는다(C4).** 테스트를 돌리지 않는 단계에서
   `moot`의 근거를 말할 일이 없다.
7. **줄의 글자 · 들여쓰기 · 제목의 개수 표기 · 자리(C5 · C6).** 요구사항은 담을 것과 뜻만 정했다.
   후보 줄은 계약 이탈 묶음의 줄 모양(`<단계> — <요약>  (… 원본 …)`, 「외 N개」)을 따랐고, 자리는
   `red-proof`의 `moot` status가 보이는 「남겨야 하는 증거」 바로 뒤다. 설명 줄은 후보 앞에 둔다.
8. **이름 — `isMootRedStep` · `mootCandidatesOf` · `renderMootCandidates` · `recordPositions`, 브리핑의
   키 `mootCandidates`, 입력 키 `evidencePositions`.**
9. **CLI 배선(W6)은 `integration-implementation`이 한다.** 프로세스 경계의 일이라 통합 계층의 구현
   단계에 두었다.
10. **기존 테스트 하나(I59의 둘째)를 고친다.** 후보 줄이 ADR-0079의 「외 N개」를 따르기 때문이다.
    첫 원본만 보이게 하면 고치지 않아도 되지만, 같은 안내 안에서 원본 표기가 둘이 된다.

### 미해결

- **역할 문서는 이 묶음을 말하지 않는다.** `capabilities/test-execution/agents/test-runner.md`의
  「첫 실행부터 전부 통과하면」 절은 범위 밖이라 고치지 않는다. 역할이 안내를 받으면 묶음이 보이므로
  요구사항의 목적은 선다. 역할이 묶음을 보고도 이름을 대지 못하는 일이 되풀이되면 역할 문서를 고치는
  변경을 따로 연다.
- **팩이 끼운 단계가 `moot`를 받는 경우는 없다.** 끼운 단계의 안내는 바꾸지 않는다(C4). 끼운 단계가
  남긴 `changed-files`는 그 자리가 앞이면 후보다.

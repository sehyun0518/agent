# 계약: 계약 이탈 기록을 단계 안내에 드러내고, 기록 거절 때 그 단계가 남길 증거를 보여 준다

- 흐름: `change` · 실행: `2026-12-10-contract-deviation-surfaced`
- 요구사항: `.harness/runs/2026-12-10-contract-deviation-surfaced/requirements.md`
- 관련 결정: ADR-0014(계약 이탈) · ADR-0052(기록 명령) · ADR-0066 · ADR-0075(승인 묶음) ·
  ADR-0077. 이 변경의 결정 기록은 문서화 단계가 `docs/adr/0078-contract-deviation-surfaced.md`로
  쓴다.

화면이 없다. 컴포넌트 · props · test-id · API 스키마 · TypeScript 타입이 없고, 고정하는 것은
**순수 함수의 시그니처 · 출력 글자(줄 단위) · 두 CLI가 그 함수를 부르는 자리 · 역할 문서의 문장**이다.
저장소에 TypeScript가 없어(`tooling/**/*.mjs`) 타입은 JSDoc 줄로 적는다. `tsc --noEmit`의 대상이
없다.

## 요구사항

수용 기준 여덟(요구사항 파일의 번호 그대로)을 줄여 적는다.

1. `contract-deviation` 기록이 있는 실행에서, 기록이 적힌 단계와 그 뒤 단계의 `npm run step`
   출력에 기록당 한 줄 · 규칙 줄 · 승인 기록 유무가 나온다. 판정 단계의 출력은 이 묶음을 판정
   역할에게 넘기라고 말한다. 종료 코드는 그대로다.
2. 기록이 없거나 증거를 대조하지 않은 출력, 기록이 적힌 단계보다 앞 단계의 출력에는 계약 이탈
   줄이 하나도 없고 기존 출력과 바이트로 같다.
3. 해당 없음 판정의 승인 묶음(ADR-0075)과 함께 나오면 두 묶음은 별개 블록이다. 승인을 적는 명령은
   그 묶음과 같은 규칙으로 찍힌다.
4. `npm run record`가 kind · status 때문에 거절할 때 거절 문장 아래에 그 단계가 선언한 증거가
   `kind = status 후보` 모양으로 나온다. 흐름이나 단계를 찾지 못한 거절에는 나오지 않는다. 거절되는
   입력 집합과 종료 코드는 그대로다.
5. 구현 역할 · 테스트 작성 역할 문서 소스에 「계약과 어긋남을 발견하면 스스로 맞추지 않고 반환해
   계약 고정으로 되돌린다」는 문장이 있고, 이웃 capability 이름이 없고, 생성물이 소스와 일치한다.
6. ADR-0078 · README의 ADR 표 · `docs/operations.md` §1.4.1.
7. 주석 규칙과 업체 이름.
8. 테스트가 더해지고 기존 테스트와 생성물 대조가 통과한다.

## 무엇이 바뀌는가

| 지금 | 바뀐 뒤 |
|---|---|
| `contract-deviation` 기록은 `evidence.yaml`에만 있다. 어느 단계의 안내도 그것을 말하지 않는다 | 기록이 적힌 단계와 그 뒤 단계의 안내가 「계약 이탈 기록」 묶음을 낸다 (C1 – C3) |
| 기록 명령이 kind · status로 거절하면 틀린 것만 말한다 | 거절 문장 아래에 그 단계가 남기는 증거와 status 후보를 낸다 (C4 · C5) |
| 구현 · 테스트 작성 역할 문서가 계약과 어긋남을 발견했을 때 되돌리라고 말하지 않는다 | 한 문장씩 더한다 (C6) |

## 고정하는 계약

### C1. `deviationNoticeOf` — 이 안내가 계약 이탈을 말해야 하는가 (`tooling/briefing/step.mjs`)

```js
/**
 * 이 안내가 말할 계약 이탈 기록.
 * @param {{order?: Array<string|undefined>|null, stepId?: string|null, capability?: string|null, evidence?: object[]|null}} input
 * @returns {null | {records: Array<{step: string|null, summary: string|null, artifact: string|null}>, approval: 'granted' | 'missing', judge: boolean}}
 */
export function deviationNoticeOf(input)
```

규칙. 위에서부터 본다.

1. `evidence`가 배열이 아니면 `null`. (증거를 대조하지 않은 안내다.)
2. `order`가 배열이 아니거나 `stepId`가 `order`에 없으면 `null`.
3. `evidence`에서 `kind === 'contract-deviation'`인 레코드를 **적힌 순서대로** 모은다. `status` ·
   `workflow` · `producedBy`는 보지 않는다. 같은 단계에 여러 번 적혔어도 전부 센다.
4. 모은 레코드 가운데 **보이는 것**만 남긴다. 레코드의 `step`이 `order`에서 처음 나오는 자리를
   `at`, `stepId`가 처음 나오는 자리를 `here`라 할 때
   - `at === -1`(레코드에 `step`이 없거나, 문자열이 아니거나, `order`에 없는 단계)이면 보인다.
   - `at <= here`이면 보인다. `at > here`이면 보이지 않는다.
5. 보이는 것이 없으면 `null`.
6. 반환의 `records`는 보이는 레코드마다 하나씩, 순서 그대로다.
   - `step`: 비어 있지 않은 문자열이면 그 값, 아니면 `null`.
   - `summary`: 문자열이면 첫 줄을 `trim`한 값. 그 값이 빈 문자열이거나 문자열이 아니면 `null`.
   - `artifact`: 문자열이고 `trim`한 값이 비어 있지 않으면 `trim`한 값, 아니면 `null`.
7. `approval`은 **`approvalNoticeOf` · `approvalOf`와 같은 함수**(`step.mjs`의 `approvalState`)로
   정한다 — 증거 전체에서 마지막 `approval-record`가 `granted`이면 `'granted'`, 아니면
   `'missing'`. 레코드의 `step`은 보지 않는다.
8. `judge`는 `capability === 'review'`. (ADR-0075가 판정 단계를 가리는 규칙과 같다.)

던지지 않는다. 인자가 없거나 `{}`여도 `null`이다. 부수효과가 없다.

### C2. `renderDeviationNotice` — 묶음의 글자 (`tooling/briefing/step.mjs`)

```js
/**
 * 계약 이탈 묶음의 줄.
 * @param {{records: Array<{step: string|null, summary: string|null, artifact: string|null}>, approval: 'granted' | 'missing', judge: boolean, recordStep: string} | null | undefined} notice
 * @returns {string[]}
 */
export function renderDeviationNotice(notice, workflowId, selectors = '')
```

`notice`가 없으면 `[]`. 있으면 아래 줄을 이 순서로 낸다. 첫 원소는 빈 문자열(묶음 앞의 빈 줄)이다.
각 줄의 글자는 아래 그대로다 — 칸 사이의 빈칸 두 개, 들여쓰기 두 칸 · 네 칸을 지킨다.

| # | 줄 | 언제 |
|---|---|---|
| 1 | `` (빈 문자열) | 항상 |
| 2 | `계약 이탈 기록  (<N>건)` | 항상. `<N>`은 `records.length` |
| 3 | `  <step> — <summary>  (원본 <artifact>)` | 레코드마다 한 줄 |
| 4 | `  기록만으로는 진행할 수 없다 — 사람의 승인(approval-record = granted)을 받거나 계약 고정 단계로 되돌린다 (ADR-0014)` | 항상 |
| 5a | `  ✓ 사람의 승인 기록이 있다 (approval-record = granted)` | `approval === 'granted'` |
| 5b | `  ⚠ 사람의 승인 기록이 없다 — 계약 이탈은 approval-record = granted가 있어야 진행한다` | `approval`이 `'granted'`가 아닐 때 |
| 5c | `    적는 법  npm run record -- <workflowId> <recordStep> approval-record granted --summary "<누가 언제 승인했나>" --artifact <경로><selectors>` | 5b 바로 아래 |
| 6 | `  판정 단계다 — 이 묶음을 판정 역할에게 그대로 넘긴다` | `judge`가 참일 때만. 맨 끝 |

3번 줄에서 값이 `null`인 칸은 이렇게 채운다: `step` → `?`, `summary` → `요약 없음`,
`artifact` → `원본 경로 없음`을 괄호 안에 그대로(`(원본 경로 없음)`, 앞의 `원본 ` 없이).

5a는 ADR-0075 승인 묶음의 ✓ 줄과 글자가 같다. 5c는 그 묶음의 적는 법 줄과 글자가 같다 — 같은
`workflowId` · `recordStep` · `selectors`면 두 줄이 한 글자도 다르지 않다.

보기 — 승인이 없는 판정 단계, 기록 둘:

```text

계약 이탈 기록  (2건)
  logic — 계약 C2의 반환 모양이 모순이라 배열을 택함  (원본 .harness/runs/r1/deviation-logic.md)
  unit-design — 요약 없음  (원본 경로 없음)
  기록만으로는 진행할 수 없다 — 사람의 승인(approval-record = granted)을 받거나 계약 고정 단계로 되돌린다 (ADR-0014)
  ⚠ 사람의 승인 기록이 없다 — 계약 이탈은 approval-record = granted가 있어야 진행한다
    적는 법  npm run record -- change specification approval-record granted --summary "<누가 언제 승인했나>" --artifact <경로> --run r1
  판정 단계다 — 이 묶음을 판정 역할에게 그대로 넘긴다
```

보기 — 승인이 있는 `logic` 단계, 기록 하나:

```text

계약 이탈 기록  (1건)
  logic — 계약 C2의 반환 모양이 모순이라 배열을 택함  (원본 .harness/runs/r1/deviation-logic.md)
  기록만으로는 진행할 수 없다 — 사람의 승인(approval-record = granted)을 받거나 계약 고정 단계로 되돌린다 (ADR-0014)
  ✓ 사람의 승인 기록이 있다 (approval-record = granted)
```

던지지 않는다. 부수효과가 없다.

### C3. `step.mjs` — 묶음을 싣고 내는 곳

**`buildStepBriefing`** (워크플로 파일에 있는 단계의 안내만).

- `deviationNoticeOf({ order, stepId: step.id, capability: step.capability, evidence })`를 부른다.
  `order`는 `workflow.steps`의 `id`를 **파일에 적힌 순서대로** 늘어놓은 것이다. Git 단계도 든다.
  팩이 끼운 단계는 들지 않는다.
- 결과가 `null`이 아니면 반환 객체에 `deviationNotice: { ...결과, recordStep }` 키를 더한다.
  `null`이면 **키를 두지 않는다**(`approvalNotice`와 같다).
- `recordStep`은 ADR-0075와 같은 규칙이다 — `applicabilityJudgeStep(steps, capabilities) ?? step.id`.
  `change` · `change-light` · `bugfix`에서는 `specification`이고, 그 단계가 없는 흐름에서는 안내를
  낸 단계 자신이다.
- 다른 키의 값과 순서는 바뀌지 않는다. `approvalNotice` · `approval` · `approvalRecordStep`의
  조건과 값도 그대로다.

`insertedStepBriefing`(팩이 끼운 단계의 안내)은 고치지 않는다. 그 안내에는 키가 없다.

**`renderStepBriefing`.**

- `out.push(...renderApprovalNotice(…))` 줄 **바로 다음**에
  `out.push(...renderDeviationNotice(b.deviationNotice, b.workflow, recordSelectors(b)))`를 둔다.
  자리는 「해당 없음 판정의 승인」 묶음 바로 뒤, 「넘어간다」 묶음 바로 앞이다.
- 두 묶음이 함께 나오면 각각 자기 빈 줄과 제목으로 시작하는 별개 블록이다. 줄을 합치지 않는다.
- 「넘어간다」 · 「⚠ 이 흐름으로는 끝까지 갈 수 없다」가 나오는 안내에도 조건이 서면 낸다.
- `b.deviationNotice`가 없으면 한 글자도 더하지 않는다.

**`tooling/briefing/cli.mjs`는 고치지 않는다.** `--profile` · `--run`은 이미
`briefing.profilePaths` · `briefing.runId`로 실려 `recordSelectors(b)`가 읽는다. 종료 코드를 정하는
줄(`--strict`)도 그대로다.

### C4. `declaredOnRefusal` — 거절 아래에 낼 줄 (`tooling/briefing/record.mjs`)

```js
/**
 * kind · status 때문에 거절할 때 그 단계가 남기는 증거를 보이는 줄.
 * @param {{problems?: Array<{problem?: string}>|null, stepId?: string, declared?: Array<{kind?: string}>|null, evidenceVocabulary?: Record<string, {statuses?: string[]}>|null}} input
 * @returns {string[]}
 */
export function declaredOnRefusal(input)
```

규칙.

1. `problems`에 `problem`이 `'unknown-kind'` 또는 `'status-not-allowed'`인 것이 하나도 없으면
   `[]`. (`artifact-required` · `missing-*` · `unknown-step`만 있는 거절에는 내지 않는다.)
2. `declared`에서 `kind`가 비어 있지 않은 문자열인 것만 남기고, 같은 `kind`는 처음 것만 남긴다.
   남은 것이 없으면 `[]`.
3. 아니면 아래 줄을 낸다. 첫 원소는 빈 문자열이다.

| # | 줄 |
|---|---|
| 1 | `` (빈 문자열) |
| 2 | `<stepId> 단계가 남기는 증거  (kind = status 후보)` |
| 3 | 선언 순서대로 증거마다 한 줄: `  <kind> = <status 후보>` |

3번 줄의 `<status 후보>`:

- `evidenceVocabulary[kind].statuses`가 비어 있지 않은 배열이면 그 값을 ` · `로 이은 것
  (어휘에 적힌 순서 그대로).
- 아니면(네임스페이스 kind처럼 어휘가 status를 정하지 않는 것) 글자 `(어휘가 status를 정하지 않는다)`.
- `kind`가 `approval-record`면 줄 끝에 `  (사람이 준다 — 역할이 만들지 않는다)`를 붙인다
  (앞에 빈칸 두 개).

보기 — `change specification bogus-kind recorded`의 표준 오류 전체:

```text
적지 않았다.
  kind: bogus-kind 는 어휘에 없다

specification 단계가 남기는 증거  (kind = status 후보)
  changed-files = recorded
  contract-diff = recorded · violated
  documentation-impact = required · not-applicable
  test.ui.applicability = applicable · not-applicable
  test.integration.applicability = applicable · not-applicable
  test.e2e.applicability = applicable · not-applicable
  approval-record = granted · refused  (사람이 준다 — 역할이 만들지 않는다)
```

던지지 않는다. 인자가 없어도 `[]`다. 부수효과가 없다.

### C5. `record-cli.mjs` — 줄을 내는 곳

`checkRecord`가 문제를 돌려준 갈래(`if (problems.length > 0)`) **한 곳만** 고친다.

- 지금의 두 출력(`적지 않았다.`와 문제마다 `  <describeRefusal>`)을 그대로 낸 **뒤**,
  `declaredOnRefusal({ problems, stepId, declared, evidenceVocabulary })`의 줄을 한 줄씩
  `console.error`로 낸다. 그 다음 `process.exit(1)` — 종료 코드는 그대로 1이다.
- `declared`는 그 파일이 이미 구한 값(워크플로의 단계면 capability · 변형의 `evidence`, 팩이 끼운
  단계면 팩 목록의 `evidence`)이다. `expected`(끼운 단계의 `produces`를 더한 것)가 아니다.
- `evidenceVocabulary`는 `checkRecord`에 넘긴 것과 같은 값이다(한 번 읽어 둘 다에 쓴다).

그 밖의 갈래는 출력 · 종료 코드가 바이트로 그대로다.

- 사용법 · 모르는 옵션 · 없는 워크플로 · 없는 단계(종료 코드 2): 목록을 내지 않는다.
- 증거 파일을 읽지 못함 · 덧붙일 수 없음 · 흐름이 여럿 · runId(종료 코드 1 · 2): 목록을 내지 않는다.
- **그 단계가 선언하지 않은 kind는 지금도 거절이 아니다.** 적은 뒤 표준 출력에 「알림: … 선언한
  증거가 아니다」와 「선언된 것: …」 두 줄을 낸다(종료 코드 0). 이 갈래를 고치지 않는다 — 「가정과
  미해결」 1번.
- `checkRecord` · `describeRefusal` · `undeclaredKind` · `lintEvidenceRecords`의 시그니처와 반환은
  그대로다. 거절 조건을 더하지 않는다.

### C6. 역할 문서의 문장

두 소스에 **같은 불릿 한 줄**을 더한다. 글자는 아래 그대로다(굵은 글씨 · 백틱 없이).

```text
- 계약과 어긋나는 것을 발견하면 스스로 맞추지 않습니다. 그 사실을 반환해 계약 고정 단계로 되돌리게 합니다.
```

| 소스 | 자리 |
|---|---|
| `capabilities/implementation/agents/implementation.md` | 「## 제약 (반드시 지킬 것)」의 불릿 「계약을 재정의하지 않고 디자인 토큰을 정의하지 않습니다. 둘 다 소비만 합니다.」 바로 다음 |
| `capabilities/test-design/agents/tester.md` | 「## 1. 경계 (역할 충돌 방지)」의 불릿 목록 맨 끝(「제품 코드를 고치지 않습니다.」 다음) |

- 지금 두 문서에 같은 뜻의 문장이 없다는 것을 읽어 확인했다. 구현 역할 문서의 「계약을 재정의하지
  않고 …」와 「발견한 계약·토큰의 누락이나 모순」(요약에 넣을 것)은 되돌리라는 말이 아니다. 테스트
  작성 역할 문서에는 `어긋` · `되돌` 가운데 계약에 대한 것이 없다.
- 이웃 capability 이름을 백틱으로 적지 않는다(`npm run validate`의 레이어 독립 검사가 막는다).
  「계약 고정 단계」는 다른 역할 문서가 이미 쓰는 말이다.
- 다른 줄은 고치지 않는다. `capability.yaml`은 고치지 않는다.
- `.claude/` · `.codex/`는 손으로 고치지 않는다. **`npm run generate`는 E2E red를 확인한 뒤
  `e2e-implementation` 단계에서만 돌린다.** 다시 나는 생성물은 `.claude/agents/implementation.md`와
  `.claude/agents/tester.md` 둘뿐이어야 한다(Codex 래퍼는 소스 경로만 가리킨다). 그 밖의 생성물이
  달라지면 이 계약으로 되돌린다.

### 바꾸지 않는 것

- `tooling/briefing/cli.mjs` · `evidence.mjs` · `tree.mjs` · `cross-check.mjs` · `exec*.mjs` ·
  `reviews*.mjs` · `load.mjs`.
- `approvalNoticeOf` · `approvalOf` · `applicabilityJudgeStep` · `renderApprovalNotice` ·
  `recordSelectors`의 시그니처 · 반환 · 글자. 「넘어간다」 묶음의 글자.
- `workflows/`(흐름의 단계 · 게이트) · `capabilities/*/capability.yaml` · `packs/` · 증거 어휘 ·
  `tooling/generators/` · 검증기.
- 안내와 기록 명령의 종료 코드. 안내는 계약 이탈을 이유로 막지 않는다.
- 승인 기록의 모양 — 「무엇의 승인인지」를 가르는 필드를 두지 않는다.

### 코드 규칙 (새 `tooling/` 코드와 테스트 파일에 함께 적용)

- 주석은 함수당 많아야 한 줄 설명, 코드만으로 알 수 없는 함정 한 줄, 객체 모양을 알리는 타입
  줄(`@param` · `@returns`)만 쓴다.
- 이력 서술 · PR 번호 · 결정 이유 문단을 주석으로 쓰지 않는다. 이유는 ADR-0078에 있다.
- `docs/**/*.md` · `README.md` · `tooling/**/*.mjs`에 리뷰 봇 업체 이름을 적지 않는다
  (`npm run validate`가 막는다).

## 작업 단위와 병렬화

컴포넌트 트리는 없다. 데이터 흐름:

```text
evidence.yaml ─┐
워크플로 ──────┼─ cli.mjs ─ buildStepBriefing ─ deviationNoticeOf · applicabilityJudgeStep ─→ briefing.deviationNotice
capability ────┘                 └─ renderStepBriefing ─ renderDeviationNotice(…, recordSelectors) ─→ 표준 출력

인자 ─ record-cli.mjs ─ checkRecord ─(문제 있음)─ describeRefusal · declaredOnRefusal ─→ 표준 오류 · 종료 코드 1

역할 문서 소스 ─ npm run generate ─→ .claude/agents/{implementation,tester}.md
```

| 단위 | 파일 | 계약 | 단계 | 서로 기다리는가 |
|---|---|---|---|---|
| W1 계약 이탈 묶음 | `tooling/briefing/step.mjs` | C1 – C3 | `logic` | 독립 |
| W2 거절 아래의 줄 | `tooling/briefing/record.mjs` | C4 | `logic` | 독립 |
| W3 역할 문서 문장 | `capabilities/implementation/agents/implementation.md` · `capabilities/test-design/agents/tester.md` | C6 | `logic` | 독립 |
| W4 기록 명령의 입구 | `tooling/briefing/record-cli.mjs` | C5 | `integration-implementation` | W2 뒤 |
| W5 생성물 | `npm run generate` | C6 | `e2e-implementation` | W3 뒤 |
| W6 문서 | 아래 documentation-impact | — | `documentation` | 독립 |

W1 · W2 · W3은 파일이 겹치지 않아 병렬로 할 수 있다.

**`logic` 단계는 `record-cli.mjs`를 고치지 않는다.** 불러오는 순간 실행되는 스크립트라 단위
테스트가 닿지 않는다. 그 몇 줄(C5)은 통합 계층의 red가 요구하고 `integration-implementation`이
넣는다.

### `logic-scaffold`가 만들 껍데기

테스트 파일이 `import` 해석에서 죽지 않게 export만 둔다. `buildStepBriefing` · 렌더 · 두 CLI ·
역할 문서는 건드리지 않는다.

| 파일 | export | 껍데기가 돌려주는 값 |
|---|---|---|
| `tooling/briefing/step.mjs` | `deviationNoticeOf` | `null` |
| 같다 | `renderDeviationNotice` | `[]` |
| `tooling/briefing/record.mjs` | `declaredOnRefusal` | `[]` |

### `change`의 단계와의 대응

| 단계 | 이 변경에서 하는 일 |
|---|---|
| `logic-scaffold` | 위 껍데기 셋 |
| `unit-design` · `unit-red` | U1 – U25를 `tooling/validators/contracts.test.mjs`에 쓴다 |
| `logic` | W1 · W2 · W3 |
| `unit-green` | `test.unit` |
| `ui-scaffold` – `ui-green` | 넘어간다 (ui 해당 없음) |
| `integration-design` · `integration-red` | I44 – I53을 `tooling/validators/generation-failure.test.mjs`에 쓴다 |
| `integration-implementation` · `integration-green` | W4 |
| `e2e-design` · `e2e-red` | E10 · E11을 `tooling/validators/mirror.e2e.test.mjs`에 쓴다 |
| `e2e-implementation` · `e2e-green` | W5 — **`npm run generate`만 돌린다.** 그 뒤 `npm run validate`와 `node tooling/generators/generate.mjs --check`로 확인한다. 소스 · 생성물을 손으로 고치지 않는다 |
| `documentation` | W6 |

`logic` 뒤부터 `e2e-implementation` 앞까지 `generate.mjs --check`는 어긋남을 보고한다. 예정된
상태이고 그 사이 단계가 고치지 않는다.

## test-plan

### 작업 단위별 responsibility

- W1: 이 안내에서 보이는 계약 이탈 기록을 고르고, 승인이 있는지 가리고, 판정 단계인지 가리고,
  묶음의 줄을 만들어 정해진 자리에 낸다.
- W2: kind · status 때문에 거절할 때 그 단계가 남기는 증거와 status 후보의 줄을 만든다.
- W3: 두 역할 문서가 계약과 어긋남을 발견하면 되돌리라고 말한다.
- W4: 기록 명령이 거절 문장 아래에 W2의 줄을 표준 오류로 낸다.
- W5: 생성물이 W3의 소스와 일치한다.
- W6: 결정 기록과 운영 문서가 새 묶음 · 거절 아래의 줄과 그 한계를 말한다.

### pureFunctions

| 모듈 | export | 입력 | 출력 | 오류 | 부수효과 |
|---|---|---|---|---|---|
| `tooling/briefing/step.mjs` | `deviationNoticeOf` (새로) | `{ order, stepId, capability, evidence }` | `{ records, approval, judge }` 또는 `null` (C1) | 던지지 않는다 | 없음 |
| 같다 | `renderDeviationNotice` (새로) | `notice`, `workflowId`, `selectors` | `string[]` (C2) | 던지지 않는다 | 없음 |
| 같다 | `buildStepBriefing` | 지금과 같다 | 조건이 서면 `deviationNotice` 키가 더해진다 (C3) | 지금과 같다 | 없음 |
| 같다 | `renderStepBriefing` | 브리핑 객체 | C3의 자리에 C2의 줄 | 던지지 않는다 | 없음 |
| `tooling/briefing/record.mjs` | `declaredOnRefusal` (새로) | `{ problems, stepId, declared, evidenceVocabulary }` | `string[]` (C4) | 던지지 않는다 | 없음 |

### unit — `tooling/validators/contracts.test.mjs`

파일 끝에 묶음 하나(`{ … }`)로 더한다. 준비 자료는 같은 파일의 승인 묶음 테스트(「단계 안내의 승인
묶음 …」 블록)의 모양을 따른다 — 손으로 만든 흐름과 `buildStepBriefing` · `renderStepBriefing`.
그 블록의 지역 상수는 블록 밖에서 보이지 않으므로 필요한 것은 새 블록에 다시 둔다. 테스트 이름은
함수 이름으로 시작한다. 글자 단언은 C2 · C4의 줄을 상수로 적어 `deepEqual`로 견준다.

준비 흐름(이름은 예): `flow-x` = `contract`(해당 여부를 선언한 capability) → `build` → `tests` →
`review`(capability `review`) → `ship`. 이탈 레코드 도우미:
`deviation(step, summary, artifact)`.

`deviationNoticeOf` (C1)

- U1 (기준 1): `build`에 적힌 기록 하나, `stepId`가 `build` → `records`가 그 하나
  (`step` · `summary` · `artifact` 그대로), `approval: 'missing'`, `judge: false`.
- U2 (기준 1): 같은 증거로 `stepId`가 `tests` · `ship`(뒤 단계) → 같은 `records`.
- U3 (기준 2): 같은 증거로 `stepId`가 `contract`(앞 단계) → `null`.
- U4 (기준 1): `capability: 'review'`면 `judge: true`, 다른 값 · 없음이면 `false`.
- U5 (기준 1): 기록이 `build`와 `tests`에 하나씩. `stepId`가 `build`면 `build` 것만, `tests`면 둘
  다 적힌 순서로. 같은 단계에 두 번 적힌 기록은 둘 다 나온다.
- U6: `step`이 없는 레코드 · `order`에 없는 단계의 레코드는 어느 `stepId`에서도 보인다. 반환의
  `step`은 없으면 `null`, `order`에 없는 문자열이면 그 문자열이다.
- U7: `summary`가 여러 줄이면 첫 줄을 `trim`한 값. 빈 문자열 · 공백뿐 · 문자열 아님 → `null`.
  `artifact`가 없거나 공백뿐 → `null`.
- U8 (기준 1): 승인 — `approval-record`가 없다 → `missing`. 마지막이 `granted` → `granted`.
  `granted` 뒤에 `refused` → `missing`. 승인 레코드의 `step`이 무엇이든 같다.
- U9 (기준 2): `evidence`가 `null` · `undefined` · 문자열 → `null`. `[]` → `null`. 이탈 기록이
  없는 증거 → `null`. `kind`가 비슷한 다른 것(`contract-diff`)만 있다 → `null`.
- U10: `order`가 배열이 아니다 · `stepId`가 `order`에 없다 → `null`. 인자 없음 · `{}` → `null`.
  던지지 않는다.
- U11: `status`가 `recorded`가 아닌 `contract-deviation` 레코드도 센다.

`renderDeviationNotice` (C2)

- U12 (기준 1): 승인 없음 · 기록 하나 · `judge: false` → 줄 여섯(빈 줄 · 제목 `(1건)` · 기록 ·
  규칙 · ⚠ · 적는 법)을 `deepEqual`로.
- U13 (기준 1): 승인 있음 → 줄 다섯(빈 줄 · 제목 · 기록 · 규칙 · ✓). `적는 법`이 없다.
- U14 (기준 1): `judge: true`면 맨 끝에 판정 줄이 하나 더 있다. 승인이 있든 없든 맨 끝이다.
- U15: 기록 둘이면 제목이 `(2건)`이고 기록 줄이 순서대로 둘이다. `null` 칸은 `?` · `요약 없음` ·
  `(원본 경로 없음)`으로 채운다.
- U16 (기준 3): `selectors`를 주면 적는 법 줄 끝에 그대로 붙는다. 같은 `workflowId` ·
  `recordStep` · `selectors`로 낸 `renderApprovalNotice`의 적는 법 줄과 **글자가 같다**.
- U17 (기준 2): `null` · `undefined` · 인자 없음 → `[]`.

`buildStepBriefing` · `renderStepBriefing` (C3)

- U18 (기준 1): `build`에 기록이 있는 증거로 `build` · `tests` · `review` · `ship`의 브리핑에
  `deviationNotice` 키가 있고 `recordStep`이 `contract`다. `review`만 `judge: true`다.
- U19 (기준 2): 같은 증거로 `contract`의 브리핑에는 키가 없다. 증거를 넘기지 않은 브리핑 · 이탈
  기록이 없는 증거의 브리핑에도 어느 단계든 키가 없다(`'deviationNotice' in briefing === false`).
- U20 (기준 2 — 바이트): 이탈 기록이 있는 증거로 낸 `contract`(앞 단계)의 렌더가, 그 레코드를
  뺀 증거로 낸 렌더와 `===`다. 이탈 기록이 있는 `build`의 렌더에서 `renderDeviationNotice`가 낸
  줄 묶음(`\n`으로 이은 것)을 한 번 지우면, 브리핑에서 `deviationNotice` 키를 뺀 렌더와 `===`다.
- U21 (기준 3): 통합 · E2E가 해당 없음이고 이탈 기록도 있는 증거로 낸 `review`의 렌더에 두 제목
  (`해당 없음 판정의 승인  (` · `계약 이탈 기록  (`)이 각각 한 번 있고, 승인 묶음의 제목이 먼저이고,
  계약 이탈 제목 바로 앞 줄이 빈 줄이다. 승인이 없으면 `적는 법` 줄이 둘이고 서로 글자가 같다.
  `approval-record granted` 하나를 더하면 ✓ 줄이 둘이고 `사람의 승인 기록이 없다`가 없다.
- U22 (기준 1): 「넘어간다」가 나오는 계층 단계의 렌더에서 계약 이탈 묶음이 「넘어간다 — 이 단계는
  하지 않는다」 줄보다 앞에 있다.
- U23 (기준 3): 판정을 남기는 단계가 없는 흐름(손으로 만든 것)에서는 `recordStep`이 안내를 낸 단계
  자신이다. 실제 선언(`workflows/change.yaml`과 `loadCapabilities()`)으로 `logic`에 기록이 있는
  증거를 넣으면 `logic` · `unit-green` · `review` · `commit`에 키가 있고 `recordStep`이
  `specification`이며, `requirements` · `specification` · `logic-scaffold` · `unit-design` ·
  `unit-red`에는 키가 없다.

`declaredOnRefusal` (C4)

- U24 (기준 4): 아래를 한 테스트 또는 여럿으로 본다.
  - `unknown-kind` 문제 하나 → 빈 줄 · 제목(`<stepId> 단계가 남기는 증거  (kind = status 후보)`) ·
    선언 순서의 줄. status는 어휘 순서로 ` · `로 잇는다.
  - `status-not-allowed`만 있어도, 다른 문제(`artifact-required`)와 섞여 있어도 낸다.
  - `artifact-required`만 · `missing-kind`만 · `unknown-step`만 · 빈 배열 → `[]`.
  - `approval-record` 줄 끝에 `  (사람이 준다 — 역할이 만들지 않는다)`가 붙는다.
  - 어휘에 없는 kind(`a11y:audit`) · `statuses`가 빈 배열인 kind → `= (어휘가 status를 정하지 않는다)`.
  - 같은 `kind`가 두 번 선언돼 있으면 한 줄이다. `kind`가 없는 항목 · `null` 항목은 건너뛴다.
  - `declared`가 `[]` · `null` · 없음 → `[]`. 인자 없음 → `[]`. 던지지 않는다.
  - 실제 어휘(`packages/manifest-contracts/vocabulary.json`)와 실제 `specification` 선언으로 낸 줄이
    C4의 보기와 `deepEqual`이다.

역할 문서 소스 (C6)

- U25 (기준 5): 두 소스를 읽어 C6의 문장이 각각 **정확히 한 번** 있다(낱말 사이는 `\s+`로 본다 —
  같은 파일의 `execPhrase` 모양). 두 소스에 백틱 친 `specification`이 없다.

red 기대 (`unit-red`). 껍데기가 `null` · `[]`를 내므로 U1 · U2 · U4 – U8 · U11 – U16 · U18 ·
U20의 둘째 단언 · U21 – U24 · U25가 **단언 실패**로 red다. U3 · U9 · U10 · U17 · U19 · U20의 첫
단언은 처음부터 통과한다 — 회귀를 막는 테스트이고 red의 근거로 세지 않는다. 껍데기의 반환 속성을
바로 읽지 않는다 — 반환 전체를 `deepEqual`로 견주거나 `null`이 아님을 먼저 단언한다.

기존 테스트는 고치지 않는다. 이 변경으로 기존 테스트가 실패하면 기대값을 고치지 않고 이 계약으로
되돌린다.

### ui

해당 없음. 화면이 없고 프로파일에 `test.ui` 명령과 `testing.layers.ui`가 없다. 컴포넌트 · 상태 ·
상호작용 · test-id가 없다.

### integration — `tooling/validators/generation-failure.test.mjs`

경계: 프로파일 경로 · 증거 파일 · 워크플로와 capability의 실제 선언 → `cli.mjs` 또는
`record-cli.mjs` 프로세스(인자 해석 → 읽기 → 조립 → 렌더) → 표준 출력 · 표준 오류 · 종료 코드 ·
증거 파일.

준비: 같은 파일의 `evidenceRepo` · `evidenceText` · `stepAt` · `recordAt` · `selectorsOf` ·
`evidenceFileOf`를 다시 쓴다. `evidenceText`는 지금 `summary`와 `artifact`를 고정 글자로 적는다 —
레코드가 `summary` · `artifact`를 주면 그 값을 적도록 넓힌다(주지 않으면 지금과 같은 글자).
I1 – I43은 단언을 고치지 않고 통과한다. 번호는 I43 뒤를 잇는다.

이탈 레코드: `{ kind: 'contract-deviation', status: 'recorded', step: 'logic', summary: '반환
모양을 배열로 택함', artifact: '.harness/runs/r1/deviation.md' }`.

단계 안내

- I44 (기준 1): 위 레코드 하나로 `change logic` · `change unit-green` · `change review`를
  돌린다. 셋 다 표준 출력에 C2의 줄(제목 `계약 이탈 기록  (1건)` · 기록 줄 · 규칙 줄 · ⚠ 줄 ·
  적는 법 줄)이 **연달아** 있다. 적는 법 줄은 `npm run record -- change specification
  approval-record granted --summary "<누가 언제 승인했나>" --artifact <경로>`에
  `selectorsOf(dir)`가 붙은 글자다. `review`의 출력에만 판정 줄이 있다. 종료 코드는 `--strict`가
  있든 없든 0이다. 돌리기 전후의 `evidence.yaml`이 바이트로 같다.
- I45 (기준 1): I44의 증거에 `approval-record` `granted`를 더하면 세 단계 모두 ✓ 줄이 있고
  `사람의 승인 기록이 없다`가 없다.
- I46 (기준 2): `계약 이탈`이라는 글자가 표준 출력에 없는 경우 — I44의 증거로 돌린
  `change requirements` · `change specification` · `change unit-red`(앞 단계), 이탈 기록이 없는
  증거, 증거 파일이 없는 실행.
- I47 (기준 2 — 바이트): 레코드 하나짜리 증거 둘 — 하나는 I44의 이탈 레코드, 하나는 같은 `step` ·
  `summary` · `artifact`의 `changed-files` `recorded` — 로 돌린 `change requirements`의 표준
  출력이 `===`다.
- I48 (기준 3): 증거에 `NOT_APPLICABLE_BOTH`와 이탈 레코드가 있고 승인이 없다. `change review`의
  표준 출력에 `해당 없음 판정의 승인  (integration · e2e 계층)`과 `계약 이탈 기록  (1건)`이 각각 한
  번 있고 이 순서이며, 둘 사이에 빈 줄이 있다. `    적는 법  npm run record -- change
  specification approval-record granted`로 시작하는 줄이 둘이고 서로 `===`다.
- I49 (기준 1 · 3 — 안내대로 친 명령이 적힌다): I44의 `change review` 출력에서 계약 이탈 묶음의
  적는 법 줄이 있다고 먼저 단언한 뒤, 그 줄의 인자에 `--summary` · `--artifact` 값을 채워
  `record-cli.mjs`를 실제로 돌리면 종료 코드 0이고 증거 파일에 `approval-record` `granted`가 있다.
  다시 돌린 `change review`의 계약 이탈 묶음에 ✓ 줄이 있다.

기록 명령

- I50 (기준 4): `change specification bogus-kind recorded`(없는 kind). 종료 코드 1. 표준 오류가
  C4의 보기와 **글자 그대로** 같다 — 보기 블록의 열한 줄을 `\n`으로 잇고 끝에 `\n` 하나를 붙인
  것과 `===`다. 표준 출력이 비어 있다. 증거 파일이 생기지 않았거나 그대로다.
- I51 (기준 4): `change specification contract-diff bogus --artifact x.md`(그 kind에 없는 status).
  종료 코드 1. 표준 오류의 첫 두 줄이 지금과 같고(`적지 않았다.` · `  허용되지 않는 status —
  contract-diff: bogus (허용: recorded · violated)`), 그 아래 빈 줄 · 제목 · 일곱 줄이 I50과 같다.
- I52 (기준 4 — 내지 않는 경우): 표준 오류 · 표준 출력 어디에도 `단계가 남기는 증거`가 없다 —
  `change specification contract-diff recorded`(원본 경로만 빠짐, 종료 코드 1),
  `change nostep contract-diff recorded`(없는 단계, 종료 코드 2), `nope specification contract-diff
  recorded`(없는 흐름, 종료 코드 2).
- I53 (기준 4 — 거절 조건이 늘지 않는다): `change specification contract-deviation recorded
  --artifact x.md`(그 단계가 선언하지 않은 kind)는 **종료 코드 0**이고 증거 파일에 적히며, 표준
  출력에 지금의 두 줄(`알림: contract-deviation 는 specification 단계가 남긴다고 선언한 증거가
  아니다.` · `  선언된 것: changed-files · contract-diff · documentation-impact ·
  test.ui.applicability · test.integration.applicability · test.e2e.applicability ·
  approval-record`)이 그대로 있고 `단계가 남기는 증거`가 없다. 팩이 끼운 단계에 없는 kind를 적으면
  (`packs: [ui]` 프로파일의 `change accessibility bogus-kind x`) 종료 코드 1이고, 표준 오류에
  제목 `accessibility 단계가 남기는 증거  (kind = status 후보)`와 그 아래 한 줄
  `  review-findings = recorded`가 있다(팩 목록이 그 단계에 선언한 증거다. `produces` 토큰
  `frontend:a11y.audited`의 줄은 없다).

red 기대 (`integration-red`). 이 단계는 `logic` · `unit-green` 뒤에 온다. 그때 `step.mjs`는 묶음을
이미 내고 `record-cli.mjs`만 `declaredOnRefusal`을 부르지 않는다. **I50 · I51 · I53의 끼운 단계
단언이 단언 실패로 red다.** I44 – I49 · I52 · I53의 앞부분은 처음부터 통과한다 — 회귀를 막는
테스트이고 red의 근거로 세지 않는다. `integration-implementation`이 C5를 넣으면 전부 통과한다.
기대값(C2 · C4의 글자)을 고쳐 통과시키지 않는다.

### e2e — `tooling/validators/mirror.e2e.test.mjs`

사용자 시작점: 이 저장소에서 구현 역할 · 테스트 작성 역할을 여는 사람(또는 실행 환경)이 읽는
커밋된 생성물. 행동: `.claude/agents/implementation.md` · `.claude/agents/tester.md`를 읽는다.
관찰되는 결과: 본문에 C6의 문장이 있다.

- E10 (기준 5): 커밋된 두 생성물 본문에 C6의 문장이 각각 있다(같은 파일의 `phrase` 도우미 —
  줄바꿈 위치는 고정하지 않는다).
- E11 (기준 5): 범위 밖은 그대로다 — `.codex/agents/implementation.md` · `.codex/agents/tester.md`가
  각각 소스 경로(`capabilities/implementation/agents/implementation.md` ·
  `capabilities/test-design/agents/tester.md`)를 담는다. 두 `.claude` 생성물 본문에 백틱 친
  `specification`이 없다.

red 기대 (`e2e-red`). `logic`이 소스를 고쳤지만 생성물은 아직 옛것이라 **E10이 단언 실패로
red다.** E11은 처음부터 통과한다 — red의 근거로 세지 않는다. `e2e-implementation`이
`npm run generate`를 돌리면 E10이 통과한다. 그 전에 생성물을 손으로 고쳐 통과시키지 않는다.

### layers

| 계층 | 판정 | 사유 |
|---|---|---|
| unit | required | 묶음을 낼지의 판정 · 묶음의 글자 · 거절 아래의 줄이 새로 생기는 동작 변경이다 |
| ui | not-applicable | 화면 없음. 프로파일에 `test.ui` 명령과 계층 선언이 없고 `packs: []`다 |
| integration | required | 아래 「통합 계층의 판정」 — 첫째 질문이 참이다 |
| e2e | required | 아래 「E2E 계층의 판정」 — 이 계층이 읽는 커밋된 생성물 둘이 바뀐다 |

증거로 남기는 값은 `ui` not-applicable · `integration` applicable · `e2e` applicable이다. 통합 ·
E2E가 둘 다 해당 있음이라 **사람의 승인이 필요한 판정이 없다.**

#### 화면 계층의 판정

- `.agent-harness/profile.yaml`을 읽었다. `commands`에 `test.ui`가 없고 주석이 「화면이 없어 그
  계층은 계약 고정 단계가 해당 없음으로 판정한다」고 적는다. `testing.layers`에 `ui`가 없고
  `packs: []`다.
- 이 변경이 고치는 파일(`tooling/briefing/*.mjs` · 역할 문서 · 문서)에 컴포넌트가 없다.

#### 통합 계층의 판정 — 두 질문 (ADR-0072)

**Q1. 수용 기준의 관찰 지점이 둘 이상의 실제 모듈 또는 프로세스 경계를 지난 뒤에 있고,
unit · ui 테스트가 그 경로를 보지 못하는가 — 참.**

- 기준 1 – 4의 관찰 지점은 `npm run step` · `npm run record`의 표준 출력 · 표준 오류 · 종료
  코드다. 그 앞에 `cli.mjs` 프로세스(인자 해석 → `load.mjs`의 증거 읽기 → `step.mjs`의 조립과
  렌더)와 `record-cli.mjs` 프로세스(인자 해석 → 선언 읽기 → `checkRecord` → 거절 출력)가 있다.
- 단위 계층은 그 경로를 보지 못한다. `tooling/briefing/record-cli.mjs`와 `cli.mjs`를 끝까지
  읽었다 — 둘 다 불러오면 곧바로 실행되고 `process.exit`를 부르는 스크립트이고 export가 없다.
  거절 아래의 줄을 **어느 갈래에서 · 어느 `declared`로 · 표준 오류와 표준 출력 가운데 어디로**
  내는지, 종료 코드가 그대로인지는 `record-cli.mjs` 안에서 정해진다(C5). 그 파일이 함수를 부르지
  않거나 다른 갈래에서 부르면 단위 테스트는 전부 통과하면서 명령은 목록을 내지 않거나 없는 단계의
  거절에도 낸다.
- 화면 계층은 없다.

**Q2. 프로파일이 통합 계층에 배정한 파일이 이 변경이 바꾸는 값 · 동작을 이미 단언하는가 — 거짓.**

- 배정된 파일은 `tooling/validators/generation-failure.test.mjs` 하나다(프로파일의
  `testing.layers.integration.filePatterns`). 수동 절차는 없다.
- 그 파일의 테스트 이름을 전부 뽑아 읽었다(`^test\(` 검색 — I1 – I43). 기록 명령을 돌리는 것은
  I3 · I4 · I17 · I23 · I25 · I39이고 전부 받아들여지는 기록이나 없는 단계(종료 코드 2)를 본다.
- 바뀌는 자리의 글자(`어휘에 없다` · `허용되지 않는 status` · `적지 않았다` · `선언된 것` ·
  `contract-deviation` · `계약 이탈`)를 테스트 파일 셋에서 찾았다 — 이 파일에는 하나도 없다.
  승인 묶음을 보는 I19 – I25는 이탈 기록이 없는 증거로 돌아, 새 묶음이 나오지 않는다.

하나가 참이므로 해당 있음이다.

#### E2E 계층의 판정

E2E 계층에는 두 질문 같은 조건이 적혀 있지 않다. 프로파일의 배정과 이 변경이 닿는 곳을 견주어
판정한다.

- 프로파일이 이 계층에 배정한 것은 `tooling/validators/*.e2e.test.mjs`이고 명령의 설명은 「커밋된
  생성물을 읽는다 — 이 저장소에서 흐름 명령을 여는 사람이 보는 것」이다. 맞는 파일은
  `mirror.e2e.test.mjs` 하나이고 끝까지 읽었다 — `.claude/` · `.codex/` 아래의 커밋된 파일을
  읽는다.
- 이 변경은 생성기의 입력인 역할 문서 소스 둘을 고친다(C6). `.claude/agents/`에
  `implementation.md`와 `tester.md`가 있고(`ls .claude/agents`) 본문이 소스에서 온다. 기준 5의
  「생성물이 소스와 일치한다」의 관찰 지점이 바로 그 커밋된 파일이다.
- 같은 꼴의 선례: 그 파일의 E6(판정 역할 본문) · E8(테스트 실행 역할 본문)이 역할 문서 문장을
  커밋된 생성물에서 단언한다. [`test-run-tool.md`](test-run-tool.md) ·
  [`readonly-role-memory.md`](readonly-role-memory.md)가 역할 문서를 고치는 변경에서 e2e를 해당
  있음으로 두었다.

해당 있음이다.

### targets

프로파일의 어느 계층도 `commands.<key>.targets`를 선언하지 않았다. 계층마다 명령이 하나다:
`test.unit` · `test.integration` · `test.e2e`.

### 수용 기준과의 대응

| 수용 기준 | 확인 |
|---|---|
| 1. 묶음 · 판정 줄 · 종료 코드 | U1 · U2 · U4 · U5 · U8 · U12 – U15 · U18 · U22 · I44 · I45 · I49 |
| 2. 줄이 더해지지 않는다 · 바이트 | U3 · U9 · U10 · U17 · U19 · U20 · I46 · I47 |
| 3. 두 묶음이 따로 · 적는 법의 규칙 | U16 · U21 · U23 · I48 · I49 |
| 4. 거절 아래의 목록 · 거절 집합 그대로 | U24 · I50 – I53. `git diff tooling/briefing/record-cli.mjs`가 C5의 한 갈래 밖을 건드리지 않는지 판정이 읽는다 |
| 5. 역할 문서 · 생성물 | U25 · E10 · E11 · `e2e-implementation`의 `npm run validate`(이웃 이름) · `generate.mjs --check`(일치) |
| 6. 문서 | 문서화 단계. README의 행은 `npm run validate`, 나머지는 판정이 읽는다 |
| 7. 주석 규칙 · 업체 이름 | 판정이 diff를 읽는다 · `npm run validate` |
| 8. 테스트가 더해지고 기존이 통과 | `test.unit` · `test.integration` · `test.e2e` · 최종 검증 |

## documentation-impact

판정: **required**. 단계 안내에 새 묶음이 생기고 기록 명령의 거절 출력이 길어진다. 운영 문서가
계약 이탈을 설명하는 자리에 안내가 그것을 말한다는 것이 없고, 결정 기록이 없다. 문서 셋이 낡거나
새로 필요하다. 전부 문서화 단계가 고친다.

| 문서 | 무엇을 고치는가 |
|---|---|
| `docs/adr/0078-contract-deviation-surfaced.md` | **새로 쓴다.** 머리말은 기존 ADR의 모양(상태: 채택 · 날짜: 2026-12-10 · 다루는 축: 단계 안내 · 기록 명령 · 관련: ADR-0014 · ADR-0052 · ADR-0066 · ADR-0075). 「결정」 셋 — 계약 이탈 묶음(C1 – C3의 조건 · 자리 · 줄), 거절 아래에 그 단계가 남기는 증거를 낸다(C4 · C5), 두 역할 문서의 문장(C6). 「대가」와 「다시 볼 조건」 — 아래 |
| `README.md` | 「결정 기록」 표에 0078 행을 **ADR-0077 행 바로 뒤**에 더한다. ADR 파일과 같은 단계에서 함께 더한다 |
| `docs/operations.md` | §1.4.1의 마지막 문단(「계약이 모호해서 멈춘 경우는 실패가 아니다 …」) 뒤에 한 문장 — `contract-deviation` 기록이 있으면 그 기록이 적힌 단계와 그 뒤 단계의 안내가 「계약 이탈 기록」 묶음으로 기록 · 규칙 · 승인 유무를 말하고, 알리기만 하고 막지 않는다 (ADR-0078) |

ADR-0078의 「대가」에 적을 것:

1. **승인 기록 하나가 두 묶음을 모두 ✓로 만든다**(요구사항이 정했다). 승인이 있는지는 흐름
   전체의 마지막 `approval-record`로 보므로, 계층 생략의 승인만 받은 실행에서 계약 이탈 묶음도
   ✓가 되고 그 반대도 같다. Git 단계 · 배포 단계의 승인 기록도 같다(ADR-0066 · ADR-0075의 한계
   그대로).
2. 묶음은 알리기만 하고 막지 않는다. 종료 코드도 그대로다.
3. 계약 고정으로 되돌려 다시 고정한 뒤에도 옛 이탈 기록은 지워지지 않아(증거는 덮어쓰지 않는다)
   묶음에 계속 나온다. 해소된 기록과 살아 있는 기록을 안내가 가리지 못한다.
4. 단계의 앞뒤는 워크플로 파일에 적힌 순서로 본다. 팩이 끼운 단계의 안내에는 묶음이 없고, 끼운
   단계나 없는 단계에 적힌 기록은 자리를 알 수 없어 모든 단계의 안내에 나온다.
5. 그 단계가 선언하지 않은 kind는 지금도 거절이 아니라 적은 뒤의 알림이다. 거절 아래의 목록은
   그 경우에 나오지 않는다 — 거절 조건을 늘리지 않기로 했다.

ADR-0078의 「다시 볼 조건」은 위 대가에서 끌어내 문서화 단계가 쓴다(요구사항은 항목만 정했다).
적어도: 묶음이 나왔는데도 승인 없이 판정까지 간 실행이 기록됐을 때, 다른 까닭의 승인 기록으로
✓가 나와 이탈이 승인 없이 지나간 사례가 나왔을 때, 다시 고정한 뒤의 옛 기록이 헛경고가 됐을 때.

낡지 않는 것(`contract-deviation` · `계약 이탈` · `적지 않았다` · `선언된 것` · `어휘에 없다`를
`README.md` · `docs/*.md` · `docs/adr/` · `tooling/README.md` · `workflows/` · `capabilities/` ·
`packs/`에서 찾았다):

- `docs/vocabulary.md` — 증거 종류와 상태가 그대로다. `contract-deviation`의 설명도 여전히 참이다.
- `capabilities/specification/hooks/contract-freeze.md` — 「기록만으로는 진행할 수 없다」가 그대로
  참이다. 안내가 그것을 말하게 됐을 뿐 규칙은 바뀌지 않는다.
- `docs/adr/0014-return-path.md` · `0018` · `0066` · `0075` — 그때의 결정 기록이다. 요구사항이
  고칠 문서를 ADR-0078 · README · §1.4.1로 정했다.
- `tooling/README.md` — `npm run step` · `npm run record` 행은 한 줄 요약이고 내는 줄을 하나하나
  적지 않는다. 거절 문장을 인용한 문서는 없다.
- `docs/operations.md`의 다른 절(§1.3.1의 승인 문단 등) — 해당 없음 판정의 승인을 말하고 여전히
  참이다.
- `.claude/` · `.codex/` — 문서가 아니라 생성물이다. `e2e-implementation`이 다시 낸다.
- 역할 문서 소스 둘 — 문서화 단계가 아니라 `logic`(W3)이 고친다.

## 시각 확인

해당 없음. 화면이 바뀌지 않는다.

## 가정과 미해결

요구사항이 정하지 않아 이 계약이 스스로 정한 것과, 요구사항과 저장소가 어긋난 곳을 모은다.

1. **요구사항과 저장소가 어긋난다 — 「그 단계가 선언하지 않은 kind」는 지금 거절이 아니다.**
   요구사항(범위 2 · 기준 4)은 그것을 거절 조건 셋 가운데 하나로 적었다. `record-cli.mjs`와
   `record.mjs`의 `undeclaredKind`(「거절하지 않고 알리기만 한다」)를 읽고 `--dry-run`으로 확인했다
   — 적은 뒤 표준 출력에 알림 두 줄을 내고 종료 코드 0이다. 요구사항이 함께 적은 「지금 거절하는
   경우에 한하며 거절 조건을 늘리지 않는다」를 따라 **그 갈래는 고치지 않는다**(C5 · I53). 그
   알림에도 status 후보를 보이기를 바라면 요구사항을 고쳐 이 계약으로 되돌린다.
2. **목록을 내는 거절은 `unknown-kind` · `status-not-allowed` 둘이다(C4).** 원본 경로가 빠진
   거절(`artifact-required`)은 kind · status가 틀린 것이 아니라 내지 않는다. 둘이 함께 나오면 낸다.
3. **묶음의 제목 · 줄의 글자 · 줄의 순서(C2)와 목록의 제목 · 줄의 글자(C4)는 이 계약이 정했다.**
   요구사항은 담을 것(적힌 단계 · 요약 · 원본 경로 · 규칙 · 승인 유무 · 판정 역할에게 넘김,
   `kind = status 후보`)만 정했다.
4. **묶음의 자리는 승인 묶음 바로 뒤, 「넘어간다」 묶음 바로 앞이다(C3).**
5. **단계의 앞뒤는 워크플로 파일의 순서다(C1 · C3).** Git 단계도 든다. 팩이 끼운 단계의 안내에는
   묶음을 내지 않고, 자리를 알 수 없는 기록(끼운 단계 · 없는 단계 · `step` 없음)은 모든 단계의
   안내에 낸다 — 숨기는 쪽보다 보이는 쪽을 골랐다.
6. **`contract-deviation` 레코드는 `status` · `workflow`를 보지 않고 전부 센다(C1).** 같은 단계에
   여러 번 적힌 것도 줄마다 낸다. 다시 고정한 뒤의 옛 기록을 가리지 않는다(대가 3).
7. **판정 단계는 capability가 `review`인 단계다(C1).** ADR-0075가 쓰는 규칙과 같다.
8. **승인이 없을 때의 ⚠ 줄은 「판정을 통과한다」고 말하지 않고 「진행한다」고 말한다(C2).** 계약
   이탈의 승인을 판정 게이트가 조건으로 읽는지는 이 변경이 다루지 않는다. ADR-0014의 말(「기록만으로는
   진행할 수 없다」)을 따랐다.
9. **목록은 `declared`로 만든다(C5).** 끼운 단계의 `produces` 토큰은 넣지 않는다. 어휘가 status를
   정하지 않는 kind의 글자와 `approval-record` 줄의 꼬리(사람이 준다)는 이 계약이 정했다 — 목록을
   보고 역할이 승인 기록을 지어내지 않게 하려는 것이다.
10. **역할 문서의 문장과 자리(C6)는 이 계약이 정했다.** 두 문서에 같은 뜻의 문장이 지금 없다고
    판단했다.
11. **ADR 폴더는 `docs/adr/`다.** 요구사항은 「`docs/decisions` 쪽」이라고 적었지만 저장소에 그
    폴더가 없다. 번호 0078은 지금의 마지막(0077) 다음이다. 같은 날 다른 변경이 먼저 쓰면 문서화
    단계가 다음 번호를 쓰고 이 계약의 번호도 함께 바뀌어야 하므로 이 계약으로 되돌린다.
12. **거절 아래의 줄은 표준 오류로 낸다(C5).** 지금의 거절 문장이 표준 오류라 같은 곳에 둔다.

## 판정 뒤에 바뀐 것

- 단계의 앞뒤는 워크플로 파일의 순서에 팩이 끼운 단계를 제자리에 넣은 것으로 본다. 끼운 단계의
  안내에도 묶음이 나오고, 끼운 단계에 적힌 기록은 그 단계와 뒤 단계의 안내에만 나온다. 위 본문의
  「끼운 단계의 안내에는 묶음이 없다」와 `insertedStepBriefing`을 고치지 않는다는 말은 이 줄로
  읽는다.
- 다시 고정으로 풀린 이탈은 [`stale-deviation-notice.md`](stale-deviation-notice.md)로 읽는다. C1의
  「다시 고정한 뒤의 옛 기록을 가리지 않는다」와 가정 6을 그 문서가 대신한다.

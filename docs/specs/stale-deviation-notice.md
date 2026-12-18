# 계약: 다시 고정으로 풀린 계약 이탈을 단계 안내가 승인 묶음으로 내지 않는다

- 흐름: `bugfix` · 실행: `2026-12-18-stale-deviation-notice`
- 요구사항: `.harness/runs/2026-12-18-stale-deviation-notice/return-requirements.md`
- 재현 자료: 실행 `2026-12-14-record-template-fill`의 `evidence.yaml`
- 관련 결정: ADR-0014(계약 이탈) · ADR-0033(증거 파일) · ADR-0075(승인 묶음) · ADR-0078(계약 이탈 묶음)
  — 이 변경은 ADR-0078 「다시 볼 조건」 셋째에 답한다.

화면이 없다. 컴포넌트 · props · test-id · API 스키마 · TypeScript 타입이 없다. 고정하는 것은
**순수 함수의 시그니처 · 출력 글자(줄 단위) · 그 함수를 부르는 자리**와 **재현 테스트 계획**이다.
저장소에 TypeScript가 없어(`tooling/**/*.mjs`) 타입은 JSDoc 줄로 적는다. `tsc --noEmit`의 대상이 없다.
측정 슬롯이 「없음」이라 계측 이벤트를 정하지 않는다.

## 버그

계약을 다시 고정해 풀린 계약 이탈이 이후 모든 단계의 안내에서 승인을 요구하는 묶음으로 계속 나온다.

재현 — 지금 코드로 돌린 것(2026-12-18):

```text
npm run step -- change review --profile .agent-harness/profile.yaml --run 2026-12-14-record-template-fill
```

그 증거 파일에서 `contract-deviation`(`step: logic`)이 **#14**, 그 뒤 `specification`의 `changed-files`가
#15, `contract-diff` `recorded`가 **#16**이다(증거 파일 목록 안의 자리, 1부터. 모양이 틀린 항목은 없다).
출력에 아래 묶음이 그대로 나온다 — 이탈은 #16의 다시 고정으로 풀렸는데 승인 기록이 없다는 경고와
적는 법이 나온다. 종료 코드는 0이다.

```text

계약 이탈 기록  (1건)
  logic — U7이 decide record에서 흐름 밖 증거 줄을 먼저 집어 실패 — 제품 출력은 계약대로, 테스트 선택자 문제  (원본 .harness/runs/2026-12-14-record-template-fill/logic-contract-deviation.md)
  기록만으로는 진행할 수 없다 — 사람의 승인(approval-record = granted)을 받거나 계약 고정 단계로 되돌린다 (ADR-0014)
  ⚠ 사람의 승인 기록이 없다 — 계약 이탈은 approval-record = granted가 있어야 진행한다
    적는 법  npm run record -- change specification approval-record granted --summary "<누가 언제 승인했나>" --artifact <경로> --profile .agent-harness/profile.yaml --run 2026-12-14-record-template-fill
  판정 단계다 — 이 묶음을 판정 역할에게 그대로 넘긴다
```

가장 낮은 책임 경계는 `deviationNoticeOf`다. 이탈 기록을 고를 때 증거 파일 안의 뒤 기록을 보지 않는다.

## 「다시 고정」으로 세는 것 — 이 계약이 정한다

**`contract-diff` `recorded`를, 그 kind를 남긴다고 선언한 단계가 적은 기록**을 다시 고정으로 센다.

근거(지금 선언을 읽었다):

- `capabilities/specification/capability.yaml` — `contract-diff`를 필수 증거로 선언하고
  `completion.expectedStatus`가 `contract-diff: recorded`다. 다른 capability · 팩은 이 kind를 선언하지
  않는다(`capabilities/` · `packs/` · `workflows/` 검색).
- `capabilities/specification/hooks/contract-freeze.md` 검사 3 — 「이전 고정본이 있으면 차이가
  `contract-diff`로 기록됐는가」. 고정본을 다시 낸 일의 증거가 이 kind다. 그 문서는 `violated`를
  「이미 고정된 계약이 재고정 절차 없이 바뀐 경우」로 정한다 — 그래서 `recorded`만 센다.
- `docs/vocabulary.md` — `contract-diff`는 「계약이 이전 고정본에서 어떻게 달라졌는지」다.
- `workflows/bugfix.yaml` · `change.yaml` · `change-light.yaml` — `logic-scaffold`가
  `{ evidence: contract-diff, status: recorded, from: specification }`를 기대한다. 고정이 끝났다는 신호로
  흐름이 이미 쓰는 기록이다.
- 고르지 않은 것: `changed-files`는 거의 모든 capability가 선언해 계약 고정을 가리지 못한다.
  `documentation-impact` · `test.*.applicability`는 계약의 차이가 아니다.

**계약 고정 단계는 단계 id가 아니라 선언으로 가린다.** 흐름의 단계(팩이 끼운 단계 포함) 가운데
**선언한 증거 kind에 `contract-diff`가 있는 단계**다. 선언은 `declaredKindsByStep`이 이미 읽는 것 —
워크플로 단계면 capability · 변형의 `evidence`, 끼운 단계면 팩 목록의 `evidence` — 을 그대로 쓴다.
지금의 `bugfix` · `change` · `change-light`에서는 `specification` 하나다.

**견주는 범위는 한 증거 파일이다.** 안내가 대조하는 증거는 실행(`--run`) 하나의 `evidence.yaml`이고,
이탈 기록과 다시 고정 기록을 그 파일 안의 순서로만 견준다. 레코드의 `workflow` 필드는 보지 않는다
(ADR-0078 결정 1과 같다).

## 고정하는 계약

### C1. `refreezeStepsOf` — 계약 고정 단계 (`tooling/briefing/step.mjs`, 새로)

```js
/** 흐름에서 `contract-diff`를 남긴다고 선언한 단계의 id. @returns {string[]} */
export function refreezeStepsOf(workflow, capabilities, profiles)
```

- `declaredKindsByStep(workflow, capabilities, profiles)`의 항목 가운데 kind 목록에 `'contract-diff'`가
  있는 단계 id를, 그 객체의 키 순서 그대로 돌려준다.
- 단계 id 글자(`'specification'` 등)를 코드에 적지 않는다.
- `workflow`가 없거나 `steps`가 배열이 아니면 `[]`. 던지지 않는다. 부수효과가 없다.

### C2. `deviationNoticeOf` — 풀린 것과 안 풀린 것을 가른다 (`tooling/briefing/step.mjs`)

```js
/**
 * 이 안내가 말할 계약 이탈 기록.
 * @param {{order?: Array<string|undefined>|null, stepId?: string|null, capability?: string|null, evidence?: object[]|null, refreezeSteps?: string[]|null, positions?: number[]|null}} input
 * @returns {null | {records: Array<{step: string|null, summary: string|null, artifact: string|null, others?: number}>, approval: 'granted' | 'missing', judge: boolean, resolved?: Array<{deviation: number, refreeze: number}>}}
 */
export function deviationNoticeOf(input)
```

규칙. 지금 규칙(ADR-0078 결정 1 · `contract-deviation-surfaced.md` C1)은 그대로이고 아래가 더해진다.

1. `evidence`가 배열이 아니면 · `order`가 배열이 아니면 · `stepId`가 `order`에 없으면 `null`. (그대로)
2. `kind === 'contract-deviation'`인 레코드를 적힌 순서로 모으고 **보이는 것**만 남긴다. 보이는 조건도
   그대로다(`at === -1`이거나 `at <= here`).
3. **보이는 이탈 레코드마다** — 그 레코드의 `evidence` 안 자리를 `j`라 할 때 — `j`보다 뒤(`k > j`)에서
   아래를 모두 만족하는 **첫** 레코드 `k`를 찾는다.
   - 객체이고 `kind === 'contract-diff'`이고 `status === 'recorded'`다.
   - `step`이 문자열이고 `refreezeSteps`에 들어 있다.
4. 찾았으면 그 이탈은 **풀린 것**이다 — `resolved`에 `{ deviation: pos(j), refreeze: pos(k) }`를 더한다.
   못 찾았으면 **풀리지 않은 것**이다 — 지금처럼 `records`에 더한다(모양 그대로, `others` 포함).
   두 배열 모두 이탈이 적힌 순서다.
5. `pos(i)`: `positions`가 배열이고 길이가 `evidence.length`와 같으면 `positions[i]`, 아니면 `i + 1`.
   (CLI는 `recordPositions`가 낸 증거 파일 목록 안의 자리를 넘긴다 — 모양이 틀린 항목도 센 번호다.)
6. `refreezeSteps`가 배열이 아니면 빈 배열로 본다 — 아무것도 풀리지 않는다. 결과가 지금과 같다.
7. `records`와 `resolved`가 둘 다 비면 `null`. 풀린 것만 있으면 `records: []`로 돌려준다.
8. 반환 객체는 `{ records, approval, judge }`이고, **`resolved`가 비어 있지 않을 때만 `resolved` 키를
   더한다.** 풀린 것이 없으면 반환이 지금과 `deepEqual`이다.
9. `approval`(마지막 `approval-record`가 `granted`인가)과 `judge`(`capability === 'review'`)는 그대로다.
   풀렸는지를 가를 때 승인 기록은 보지 않는다.

던지지 않는다. 부수효과가 없다.

### C3. `renderDeviationNotice` — 줄 (`tooling/briefing/step.mjs`)

시그니처는 그대로다. `notice`에 `resolved?: Array<{deviation: number, refreeze: number}>`가 더해진다.

`notice`가 없으면 `[]`. 있으면 아래 두 블록을 이 순서로 낸다. 조건이 서지 않는 블록은 한 글자도 내지
않는다.

**블록 A — 계약 이탈 기록 묶음.** `records.length > 0`일 때만. 줄 · 글자 · 순서는 **지금과 바이트로
같다**(`contract-deviation-surfaced.md` C2). 제목의 `<N>`은 `records.length` — 풀리지 않은 것만 센다.

**블록 B — 다시 고정으로 풀린 줄.** `resolved`가 비어 있지 않은 배열일 때만.

| # | 줄 | 언제 |
|---|---|---|
| B1 | `` (빈 문자열) | 항상 |
| B2 | `다시 고정으로 풀린 계약 이탈 <M>건  (증거 파일 <쌍들>)` | 항상. `<M>`은 `resolved.length` |
| B3 | `  판정 단계다 — 이 줄을 판정 역할에게 넘긴다. 안내는 증거 파일의 순서만 봤다 — 풀렸는지는 판정 역할이 원본을 보고 가린다` | `judge`가 참일 때만 |

- `<쌍들>`은 `resolved`의 항목마다 `이탈 #<deviation> → 다시 고정 #<refreeze>`를 ` · `(빈칸 · 가운뎃점 ·
  빈칸)로 이은 것이다. `<M>건` 앞은 빈칸 하나, 괄호 앞은 빈칸 두 개다.
- 블록 B에는 승인 줄(✓ · ⚠ · 적는 법)이 없다. `approval`이 무엇이든 같다.

`records`도 `resolved`도 비었으면 `[]`.

보기 — 재현 실행의 `change review`(풀린 것만, 판정 단계):

```text

다시 고정으로 풀린 계약 이탈 1건  (증거 파일 이탈 #14 → 다시 고정 #16)
  판정 단계다 — 이 줄을 판정 역할에게 넘긴다. 안내는 증거 파일의 순서만 봤다 — 풀렸는지는 판정 역할이 원본을 보고 가린다
```

보기 — 같은 증거로 판정 단계가 아닌 단계(`unit-green`):

```text

다시 고정으로 풀린 계약 이탈 1건  (증거 파일 이탈 #14 → 다시 고정 #16)
```

보기 — 섞였을 때, 승인 없음, 판정 단계. 증거: #1 이탈(`logic`) · #2 `specification`의 `contract-diff`
`recorded` · #3 이탈(`logic`, 요약 `다시 이탈`, 원본 `.harness/runs/r1/d2.md`). `--run r1`.

```text

계약 이탈 기록  (1건)
  logic — 다시 이탈  (원본 .harness/runs/r1/d2.md)
  기록만으로는 진행할 수 없다 — 사람의 승인(approval-record = granted)을 받거나 계약 고정 단계로 되돌린다 (ADR-0014)
  ⚠ 사람의 승인 기록이 없다 — 계약 이탈은 approval-record = granted가 있어야 진행한다
    적는 법  npm run record -- change specification approval-record granted --summary "<누가 언제 승인했나>" --artifact <경로> --run r1
  판정 단계다 — 이 묶음을 판정 역할에게 그대로 넘긴다

다시 고정으로 풀린 계약 이탈 1건  (증거 파일 이탈 #1 → 다시 고정 #2)
  판정 단계다 — 이 줄을 판정 역할에게 넘긴다. 안내는 증거 파일의 순서만 봤다 — 풀렸는지는 판정 역할이 원본을 보고 가린다
```

보기 — 같은 증거 끝에 `approval-record` `granted`를 더했을 때, 판정 단계가 아닌 단계. 승인으로 푼
것(블록 A의 ✓)과 다시 고정으로 푼 것(블록 B)이 따로 보인다.

```text

계약 이탈 기록  (1건)
  logic — 다시 이탈  (원본 .harness/runs/r1/d2.md)
  기록만으로는 진행할 수 없다 — 사람의 승인(approval-record = granted)을 받거나 계약 고정 단계로 되돌린다 (ADR-0014)
  ✓ 사람의 승인 기록이 있다 (approval-record = granted)

다시 고정으로 풀린 계약 이탈 1건  (증거 파일 이탈 #1 → 다시 고정 #2)
```

풀린 것만 있고 승인 기록도 있으면 블록 B만 나온다(✓ 줄이 없다 — 승인을 요구하는 묶음이 없으므로).

던지지 않는다. 부수효과가 없다.

### C4. 부르는 자리 (`tooling/briefing/step.mjs`)

- **`buildStepBriefing`**: `deviationNoticeOf`에 `refreezeSteps: refreezeStepsOf(workflow, capabilities,
  profiles)`와 `positions: evidencePositions`를 더해 넘긴다. 팩이 끼운 단계로 넘길 때
  `insertedStepBriefing`에 `evidencePositions`도 넘긴다.
- **`insertedStepBriefing`**: `evidencePositions`를 받아 같은 두 값을 `deviationNoticeOf`에 넘긴다.
- `deviationNotice` 키를 싣는 조건(결과가 `null`이 아닐 때) · `recordStep`의 규칙 · 다른 키는 그대로다.
- **`renderStepBriefing`은 고치지 않는다.** `renderDeviationNotice`를 부르는 자리(승인 · 면제 묶음
  뒤, 낡음 · 「넘어간다」 묶음 앞)가 그대로라 블록 B는 블록 A 바로 뒤, 같은 자리에 나온다.
- **`tooling/briefing/cli.mjs`는 고치지 않는다.** 이미 `evidencePositions`를 넘긴다.

### 바꾸지 않는 것

- 증거 파일 형식 · 증거 어휘 · `npm run record`(`record*.mjs`) · 안내와 기록 명령의 종료 코드.
- `cli.mjs` · `evidence.mjs` · `load.mjs` · `workflows/` · `capabilities/` · `packs/` · 생성물.
- `approvalState` · `approvalNoticeOf` · `renderApprovalNotice` · `applicabilityJudgeStep` ·
  `declaredKindsByStep` · `staleNoticeOf` · `renderStaleNotice` · `mootCandidatesOf`의 시그니처 · 반환 · 글자.
- 블록 A의 글자. 이탈 기록이 없는 안내, 풀린 이탈이 없는 안내, 증거를 대조하지 않은 안내의 출력.
- 안내는 풀렸는지 판단하지 않는다 — 증거 파일 안의 순서만 본다. 그 다시 고정이 그 이탈을 다뤘는지는
  판정 역할이 원본을 보고 가린다.

### 코드 규칙 (`tooling/` 코드와 테스트에 적용)

- 주석은 함수당 많아야 한 줄 설명, 코드만으로 알 수 없는 함정 한 줄, 객체 모양을 알리는 타입 줄
  (`@param` · `@returns`)만 쓴다.
- 이력 서술 · PR 번호 · 결정 이유 문단을 주석으로 쓰지 않는다. 이유는 ADR-0078에 있다.
- `docs/**/*.md` · `README.md` · `tooling/**/*.mjs`에 리뷰 봇 업체 이름을 적지 않는다
  (`npm run validate`가 막는다).

## 작업 단위와 병렬화

컴포넌트 트리는 없다. 데이터 흐름:

```text
evidence.yaml ─ cli.mjs ─(records · recordPositions)─┐
워크플로 · capability · 팩 ─ refreezeStepsOf ─────────┼─ deviationNoticeOf ─→ briefing.deviationNotice {records, resolved?}
                                                      └─ renderStepBriefing ─ renderDeviationNotice ─→ 블록 A · 블록 B ─→ 표준 출력
```

| 단위 | 파일 | 계약 | 서로 기다리는가 |
|---|---|---|---|
| W1 풀린 이탈 가르기와 줄 | `tooling/briefing/step.mjs` | C1 – C4 | 독립 |
| W2 문서 | 아래 documentation-impact | — | 독립 |

`bugfix`의 단계와의 대응:

| 단계 | 이 변경에서 하는 일 |
|---|---|
| `logic-scaffold` | 아래 껍데기 하나 |
| `unit-reproduction` · `unit-red` | 아래 unit 절을 `tooling/validators/contracts.test.mjs`에 쓰고 돌린다 |
| `logic-fix` · `unit-green` | W1 · `test.unit` |
| `ui-scaffold` – `ui-green` | 넘어간다 (ui 해당 없음) |
| `integration-reproduction` · `integration-red` | 아래 integration 절을 `tooling/validators/generation-failure.test.mjs`에 쓰고 돌린다 |
| `integration-fix` · `integration-green` | C4 배선이 W1에 들어 있어 고칠 것이 없을 수 있다(예상) |
| `e2e-reproduction` – `e2e-green` | 넘어간다 (e2e 해당 없음) |
| `documentation` | W2 |

### `logic-scaffold`가 만들 껍데기

| 파일 | export | 껍데기가 돌려주는 값 |
|---|---|---|
| `tooling/briefing/step.mjs` | `refreezeStepsOf` (새로) | `[]` |

`deviationNoticeOf` · `renderDeviationNotice` · `buildStepBriefing` · `insertedStepBriefing`은 건드리지
않는다(새 입력은 받아도 무시되는 지금 모양 그대로다).

## test-plan

### 작업 단위별 responsibility

- W1: 흐름 선언에서 계약 고정 단계를 고르고, 보이는 이탈마다 증거 파일 안에서 그 뒤의 다시 고정을
  찾아 풀린 것과 안 풀린 것으로 가르고, 안 풀린 것은 지금의 묶음으로, 풀린 것은 순번 한 줄로 낸다.
- W2: 결정 기록과 운영 문서가 다시 고정으로 풀린 이탈의 줄과 그 한계를 말한다.

### pureFunctions

| 모듈 | export | 입력 | 출력 | 오류 | 부수효과 |
|---|---|---|---|---|---|
| `tooling/briefing/step.mjs` | `refreezeStepsOf` (새로) | `workflow`, `capabilities`(Map), `profiles` | `string[]` (C1) | 던지지 않는다 | 없음 |
| 같다 | `deviationNoticeOf` | `{ order, stepId, capability, evidence, refreezeSteps, positions }` | C2 | 던지지 않는다 | 없음 |
| 같다 | `renderDeviationNotice` | `notice`, `workflowId`, `selectors` | `string[]` (C3) | 던지지 않는다 | 없음 |
| 같다 | `buildStepBriefing` | 지금과 같다 | `deviationNotice`에 `resolved`가 실릴 수 있다 (C4) | 지금과 같다 | 없음 |
| 같다 | `renderStepBriefing` | 브리핑 객체 | 블록 A · B (C3 · C4) | 던지지 않는다 | 없음 |

### unit — `tooling/validators/contracts.test.mjs` (재현을 먼저)

파일 끝에 묶음 하나(`{ … }`)로 더한다. 테스트 이름은 `stale-deviation U<n> <함수 이름>: …`으로 시작한다.
준비 자료는 「계약 이탈 묶음 …」 블록(지금 8171행 근처)의 모양을 따르고, 그 블록의 지역 상수는 밖에서
보이지 않으므로 새 블록에 다시 둔다. 글자 단언은 C3의 줄을 상수로 적어 `deepEqual`로 견준다. 실제
선언은 `workflows/*.yaml`과 `loadCapabilities()`로 읽는다.

**재현 증거 `REPRO`**: 실행 `2026-12-14-record-template-fill`의 `evidence.yaml` 36건을 `kind` · `status` ·
`step`만 옮긴 배열(그 순서 그대로). #14 이탈에는 `summary` · `artifact`도 그 파일의 값을 옮긴다. 파일을
읽지 않고 테스트 안에 적는다(`.harness/`는 커밋되지 않는다). 위치는 `1..36`.

재현

- U1 (기준 1 · 7 — 재현): 실제 `change` 흐름 · 실제 capability로
  `deviationNoticeOf({ order: fileOrderWithInsertions(change, []), stepId: 'review', capability: 'review',
  evidence: REPRO, refreezeSteps: refreezeStepsOf(change, realCapabilities, []), positions: 1..36 })`가
  `{ records: [], approval: 'missing', judge: true, resolved: [{ deviation: 14, refreeze: 16 }] }`와
  `deepEqual`이다.
- U2 (기준 1 · 2 · 7 — 재현): `buildStepBriefing({ workflow: change, stepId: 'review', capabilities:
  realCapabilities, evidence: REPRO, evidencePositions: 1..36 })`의 렌더에
  - `계약 이탈 기록  (`으로 시작하는 줄이 없고, `계약 이탈은 approval-record = granted가 있어야 진행한다`가
    없다.
  - `다시 고정으로 풀린 계약 이탈 1건  (증거 파일 이탈 #14 → 다시 고정 #16)`이 정확히 한 번 있고 바로
    다음 줄이 B3, 바로 앞 줄이 빈 줄이다.
  - `    적는 법  npm run record -- change specification approval-record granted`로 시작하는 줄의 수가,
    같은 브리핑에서 `deviationNotice` 키를 뺀 렌더의 그 수와 같다(이탈이 적는 법 줄을 더하지 않는다 —
    `e2e` 해당 없음의 승인 묶음이 내는 줄은 그대로 남는다).
  - 같은 증거로 `unit-green`의 렌더에는 B2가 있고 B3가 없다.

`refreezeStepsOf` (C1)

- U3: 실제 `bugfix` · `change` · `change-light` → 각각 `['specification']`.
- U4 (기준 5 — id 하드코딩 없음): 손으로 만든 흐름에서 `contract-diff`를 선언한 capability의 단계 id가
  `fix-contract`면 `['fix-contract']`. id가 `specification`이어도 그 capability가 `contract-diff`를 선언하지
  않으면 들지 않는다. 변형(`variants.<v>.evidence`)이 선언하면 그 변형의 단계만 든다.
- U5: 아무도 선언하지 않은 흐름 → `[]`. `workflow` 없음 · `steps`가 배열 아님 · 인자 없음 → `[]`. 던지지
  않는다.

`deviationNoticeOf` (C2) — 손 흐름 `ORDER = ['contract', 'build', 'tests', 'review', 'ship']`,
`refreezeSteps = ['contract']`, `diff(step, status = 'recorded')` 도우미.

- U6 (기준 1): `[이탈 build, diff('contract')]`, `stepId: 'tests'` →
  `{ records: [], approval: 'missing', judge: false, resolved: [{ deviation: 1, refreeze: 2 }] }`.
- U7: `positions: [3, 7]`이면 `{ deviation: 3, refreeze: 7 }`. `positions`가 없거나 · 배열이 아니거나 ·
  길이가 다르면 `{ deviation: 1, refreeze: 2 }`.
- U8 (기준 3): 다시 고정이 이탈보다 앞이면(`[diff('contract'), 이탈 build]`) 풀리지 않는다 — 반환이
  `resolved` 키 없는 지금 모양과 `deepEqual`이다.
- U9 (기준 3): 섞임 — `[이탈 A, diff, 이탈 B]` → `records: [B]`, `resolved: [{1, 2}]`. `[이탈 A, 이탈 B,
  diff]` → 둘 다 같은 `refreeze: 3`. `[이탈 A, diff, diff]` → 첫 것 `refreeze: 2`.
- U10: 세지 않는 것 — `diff('contract', 'violated')` · `refreezeSteps`에 없는 단계의 `contract-diff`
  `recorded` · `step` 없는 `contract-diff` · 계약 고정 단계의 `changed-files`. 넷 다 풀리지 않는다.
  `refreezeSteps`가 없음 · `null` · 문자열이면 아무것도 풀리지 않고 반환이 지금과 `deepEqual`이다.
- U11 (기준 4): 승인 — `[이탈, diff, granted]` → `records: []`, `approval: 'granted'`, `resolved` 있음.
  `[이탈 A, diff, 이탈 B, granted]` → `records: [B]`, `approval: 'granted'`, `resolved: [{1, 2}]`.
- U12: 보이는 조건은 그대로 — 이탈이 `build`에 있으면 `stepId: 'contract'`는 뒤에 다시 고정이 있어도
  `null`. `step` 없는 이탈은 어느 단계에서나 보이고 뒤에 다시 고정이 있으면 풀린다.
- U13 (기준 2): `capability: 'review'`면 풀린 것만 있어도 `judge: true`.

`renderDeviationNotice` (C3)

- U14 (기준 1): `{ records: [], resolved: [{14, 16}], approval: 'missing', judge: false, recordStep:
  'contract' }` → `['', B2]` 두 줄. 적는 법 · ⚠ · ✓ 줄이 없다.
- U15 (기준 2): 같은 것에 `judge: true` → `['', B2, B3]`. `approval: 'granted'`여도 같다.
- U16 (기준 3): 섞임 · 승인 없음 · `judge: true` → 블록 A(지금 글자, `(1건)`) 뒤에 `['', B2, B3]`. C3의
  셋째 보기와 줄마다 같다.
- U17 (기준 4): 섞임 · 승인 있음 → 블록 A에 ✓ 줄, 그 뒤 블록 B. C3의 넷째 보기와 같다.
- U18: `resolved` 둘 → `다시 고정으로 풀린 계약 이탈 2건  (증거 파일 이탈 #14 → 다시 고정 #16 · 이탈 #20 → 다시 고정 #22)`.
- U19 (기준 6): `resolved` 키가 없거나 `[]`인 `notice`의 출력은 같은 `notice`에서 키를 뺀 출력과
  `deepEqual`이다. `records: []`이고 `resolved`도 없거나 `[]`면 `[]`.

`buildStepBriefing` · `renderStepBriefing` (C4)

- U20 (기준 1 · 6 — 바이트): 손 흐름(`contract`가 `contract-diff`를 선언)에서 `[이탈 build, diff]`로 낸
  `tests`의 렌더에서 `renderDeviationNotice`가 낸 줄 묶음(`\n`으로 이은 것)을 한 번 지우면, 브리핑에서
  `deviationNotice` 키를 뺀 렌더와 `===`다.
- U21 (기준 6): 이탈 기록이 없고 `contract-diff`만 있는 증거 · 증거를 넘기지 않은 브리핑에는 어느
  단계든 `deviationNotice` 키가 없다.
- U22 (기준 1): 실제 `bugfix` 흐름에서 `[이탈 logic-fix, diff specification]` → `review`의 브리핑에
  `resolved: [{ deviation: 1, refreeze: 2 }]`, `records: []`. `[diff specification, 이탈 logic-fix]` →
  `records` 하나, `resolved` 키 없음.
- U23: 팩이 끼운 단계의 브리핑도 `evidencePositions`로 번호를 낸다 — 같은 파일의 끼운 단계 준비
  (`workflowExtensions`가 있는 손 프로파일)를 다시 쓰고, `evidencePositions: [5, 9]`로 낸 끼운 단계의
  `deviationNotice.resolved`가 `[{ deviation: 5, refreeze: 9 }]`다.

기존 테스트는 고치지 않는다. 이 변경으로 기존 테스트가 실패하면 기대값을 고치지 않고 이 계약으로
되돌린다(기존 계약 이탈 테스트의 증거에는 이탈 뒤의 `contract-diff`가 없다 — 검색으로 확인했다).

**red 예상 (고정 내용이 아니다).** 껍데기의 `refreezeStepsOf`가 `[]`를 내고 `deviationNoticeOf`가
다시 고정을 보지 않으므로 U1 · U2 · U3 · U4 · U6 · U7 · U9 · U11 · U13 – U18 · U20의 일부 · U22 · U23이
단언 실패로 떨어질 것으로 본다. U5 · U8 · U10 · U12의 앞부분 · U19 · U21은 처음부터 통과할 것으로
본다(회귀를 막는 테스트). 예상과 다르다는 것만으로는 이 계약으로 되돌릴 까닭이 아니다 — red인지는
테스트를 실행하는 쪽이 판정한다.

### ui

해당 없음. 화면이 없고 프로파일에 `test.ui` 명령과 `testing.layers.ui`가 없다.

### integration — `tooling/validators/generation-failure.test.mjs`

경계: 증거 파일(모양이 틀린 항목 포함) · 실제 워크플로 · capability 선언 → `cli.mjs` 프로세스(인자
해석 → `loadEvidence` · `recordPositions` → `buildStepBriefing` → 렌더) → 표준 출력 · 종료 코드.

준비: 같은 파일의 `evidenceRepo` · `evidenceText` · `stepAt` · `blockFrom` · `selectorsOf` ·
`evidenceFileOf` · `DEVIATION*` 상수를 다시 쓴다. 번호는 I103 뒤를 잇는다. B2 · B3 글자는 상수로 적는다.

- I104 (기준 1 · 2 · 6 · 7 — 재현): 재현 실행의 36건을 `kind` · `status` · `step`(`workflow: change`)으로
  옮긴 증거 파일. #14 이탈의 `summary` · `artifact`는 `DEVIATION`의 값을 쓴다. `change unit-green` ·
  `change review`를 `--strict` 있이 · 없이 돌린다.
  - 종료 코드 0. 돌리기 전후 `evidence.yaml`이 바이트로 같다.
  - 두 출력 모두 `계약 이탈 기록  (`으로 시작하는 줄 · `계약 이탈은 approval-record = granted가 있어야
    진행한다`가 없고, `다시 고정으로 풀린 계약 이탈 1건  (증거 파일 이탈 #14 → 다시 고정 #16)`이 정확히
    한 번 있다.
  - `review`는 B2 바로 다음 줄이 B3다. `unit-green`에는 B3가 없다.
  - `review`에서 `    적는 법  npm run record -- change specification approval-record granted`로 시작하는
    줄은 하나이고 `해당 없음 판정의 승인  (e2e 계층)` 묶음 안에 있다. `unit-green`에는 없다.
- I105 (기준 3): `[이탈 logic, contract-diff recorded specification, 이탈 logic(요약 '다시 이탈', 원본
  '.harness/runs/r1/d2.md')]`. `change review`의 출력에서 `blockFrom(…, '계약 이탈 기록  (1건)', 9)`가 C3
  셋째 보기의 빈 줄 뒤 아홉 줄과 같다(적는 법 줄은 `selectorsOf(dir)` 꼬리).
- I106 (기준 4): I105 증거에 `approval-record granted`를 더한 `change unit-green` — 블록 A에 ✓ 줄,
  `사람의 승인 기록이 없다`가 없고 B2가 따로 있다. 다시 고정 없이 `[이탈, granted]` — 블록 A에 ✓, B2
  없음. `[이탈, contract-diff, granted]` — 블록 A 없음(✓ 줄도 없음), B2 있음.
- I107 (기준 6): `계약 이탈` · `다시 고정으로 풀린` 글자가 없는 경우 — `contract-diff`만 있는 증거의
  `change review`, 증거 파일이 없는 실행의 `change review`, 이탈이 적힌 단계보다 앞인 `change
  requirements`(이탈 뒤에 다시 고정이 있어도).
- I108 (기준 1 — 순번은 파일 목록의 자리): I105의 첫 이탈 앞에 모양이 틀린 항목(`- kind: x`만, status
  없음) 하나를 넣은 파일. `change review`의 B2가 `(증거 파일 이탈 #2 → 다시 고정 #3)`이다.
- I109 (기준 5 — 이 흐름): `workflow: bugfix`로 `[이탈 logic-fix, contract-diff recorded specification]`.
  `bugfix review`에 B2(`#1 → #2`)와 B3가 있고 블록 A가 없다.

**red 예상 (고정 내용이 아니다).** `integration-reproduction`은 `logic-fix` · `unit-green` 뒤에 오고 C4의
배선은 `step.mjs` 안이라, I104 – I109가 첫 실행부터 통과할 수 있다. 그러면 `integration-red`는
`moot`의 근거로 `logic-fix`를 지목한다. 예상과 다르다는 것만으로는 되돌릴 까닭이 아니다.

### e2e

해당 없음. 아래 「E2E 계층의 판정」.

### layers

| 계층 | 판정 | 사유 |
|---|---|---|
| unit | required | 이탈을 가르는 판정과 줄이 바뀌는 동작 변경이다 |
| ui | not-applicable | 화면 없음. 프로파일에 `test.ui` 명령과 `testing.layers.ui`가 없고 `packs: []`다 |
| integration | required | 아래 Q1 · Q2 둘 다 참 |
| e2e | not-applicable | 아래 Q1 · Q2 둘 다 거짓 |

증거 값: `test.ui.applicability` not-applicable · `test.integration.applicability` applicable ·
`test.e2e.applicability` not-applicable. 근거 원본:
`.harness/runs/2026-12-18-stale-deviation-notice/specification-applicability.md`.

#### 통합 계층 (ADR-0072)

**Q1 — 참.** 기준 1 – 4 · 6 · 7의 관찰 지점은 `npm run step`의 표준 출력 · 종료 코드다. 그 앞에
`cli.mjs` 프로세스(인자 해석 → `loadEvidence` → `recordPositions(evidence.doc)` → `buildStepBriefing`)가
있다. 줄에 찍히는 순번은 `cli.mjs`가 원시 목록(모양이 틀린 항목 포함)에서 센 자리를 넘겨야 맞다 —
`cli.mjs`를 읽었다(95행). 단위 테스트는 위치를 손으로 넘기므로 그 배선을 보지 못한다. 실제
`loadCapabilities` · 워크플로 파일 읽기도 프로세스 안이다.

**Q2 — 참.** 배정 파일 `tooling/validators/generation-failure.test.mjs`의 I44 – I49가 계약 이탈 묶음의
글자 · 승인 줄 · 적는 법 줄을 이미 단언한다(`DEVIATION` · `blockFrom` 검색). 이 변경은 그 묶음을 낼지의
조건을 바꾼다.

#### E2E 계층 (ADR-0081)

**Q1 — 거짓.** 사용자가 시작하는 자리는 `npm run step`이고 최종 결과는 그 표준 출력 · 종료 코드다.
통합 계층이 바로 그 CLI 프로세스를 띄워 표준 출력을 본다(I104 – I109). 그 뒤에 더 가는 곳이 없다.

**Q2 — 거짓.** 배정 파일은 `tooling/validators/*.e2e.test.mjs` — `mirror.e2e.test.mjs` 하나다(`ls`). 그
파일이 읽는 것을 전부 뽑았다(`read(` · `exists(` 검색) — `.claude/` · `.codex/` 아래 생성물뿐이다.
수동 절차 · 사람 확인은 선언되지 않았다. 이 변경이 바꾸는 파일(`tooling/briefing/step.mjs` · 두 테스트
파일 · `docs/**` · `README.md`)은 생성기의 입력이 아니다 — `tooling/generators/`에서 `README` · `docs/`를
찾았고, `README.md`는 `.codex/README.md`를 **내는** 자리이며 읽는 자리가 없다. 생성물이 달라지지 않는다.

둘 다 거짓이라 해당 없음이다. **사람의 승인이 필요하다** — 다만 프로파일이 `e2eExemptPaths`를 선언했고
이 변경의 파일이 전부 그 안(`tooling/briefing/**` · `docs/**` · `README.md` ·
`tooling/validators/contracts.test.mjs` · `tooling/validators/generation-failure.test.mjs`)일 것으로 본다.
면제인지는 이 계약이 정하지 않는다 — 기록 명령과 단계 안내가 변경 파일을 대조해 알린다.

### targets

프로파일의 어느 계층도 `commands.<key>.targets`를 선언하지 않았다. 계층마다 명령이 하나다:
`test.unit` · `test.integration`.

### 수용 기준과의 대응

| 수용 기준 | 확인 |
|---|---|
| 1. 풀린 것만 — 묶음 · 적는 법 없음, 순번 줄 | U1 · U2 · U6 · U7 · U14 · U20 · I104 · I108 |
| 2. 판정 단계의 넘김 줄 | U2 · U13 · U15 · I104 · I109 |
| 3. 섞임 — 묶음엔 안 풀린 것만, 풀린 줄 따로 | U8 · U9 · U16 · I105 |
| 4. 승인 ✓와 다시 고정의 구별 | U11 · U17 · I106 |
| 5. 선언으로 가림 · kind와 근거 | U3 · U4 · U22 · I109 · 이 문서의 「다시 고정으로 세는 것」 |
| 6. 바이트 · 형식 · 명령 · 종료 코드 그대로 | U10 · U19 · U20 · U21 · I104(종료 코드 · 파일 바이트) · I107 · 기존 I44 – I49 · I46 · I47 |
| 7. 재현 실행 형태 | U1 · U2 · I104 |
| 8. ADR · 코드 규칙 | 문서화 단계 · `npm run validate` · 판정이 diff를 읽는다 |

## documentation-impact

판정: **required**. 단계 안내가 계약 이탈을 말하는 조건이 바뀐다. 결정 기록 · 운영 문서 · README 색인이
「다시 고정한 뒤에도 옛 기록이 묶음에 나온다」를 사실로 적고 있다.

| 문서 | 무엇을 고치는가 |
|---|---|
| `docs/adr/0078-contract-deviation-surfaced.md` | 파일 끝(「다시 볼 조건」 뒤)에 절 `## 2026-12-18 — 다시 볼 조건 셋째에 답한다`를 더한다. 담을 것: 다시 고정으로 세는 기록(`contract-diff` `recorded`, 그 kind를 선언한 단계가 적은 것 — 근거 넷), 단계 id가 아니라 선언으로 가린다, 한 증거 파일 안의 순서로만 견준다, 풀린 이탈은 묶음 대신 한 줄(B2)로 순번을 보이고 판정 단계는 B3, 섞이면 묶음엔 안 풀린 것만, 승인 ✓와 따로 보인다. 「대가」 3 · 「이 결정이 다루지 않는 것」 셋째가 이 절로 바뀌었다고 적는다(원문은 고치지 않는다). 새 대가: 이탈 뒤의 **어떤** 다시 고정이든 풀린 것으로 센다 — 그 다시 고정이 그 이탈을 다뤘는지는 안내가 보지 않고 판정 역할이 가린다. 풀린 것만 있으면 승인 기록이 있어도 ✓ 줄이 없다. 이 변경의 계약 문서 링크 |
| `README.md` | 「결정 기록」 표의 ADR-0078 행 끝에 한 문장 — 계약을 다시 고정한 뒤의 이탈은 묶음 대신 풀린 건수 한 줄로 알린다. 새 ADR이 아니므로 행을 더하지 않는다 |
| `docs/operations.md` | §1.4.1의 「… 알리기만 하고 막지 않는다 (ADR-0078).」 문장 뒤에 한 문장 — 이탈 기록보다 증거 파일에서 뒤에 계약 고정 단계의 `contract-diff`(`recorded`)가 있으면 그 이탈은 묶음에 넣지 않고 「다시 고정으로 풀린 계약 이탈 N건」 줄에 순번으로 보인다. 풀렸는지는 판정 역할이 가린다 |
| `docs/specs/contract-deviation-surfaced.md` | 「판정 뒤에 바뀐 것」 절에 한 줄 — 다시 고정으로 풀린 이탈은 [`stale-deviation-notice.md`](stale-deviation-notice.md)로 읽는다 (C1의 「다시 고정한 뒤의 옛 기록을 가리지 않는다」 · 가정 6을 대신한다) |

새 ADR을 쓰지 않는다. ADR-0078이 이 경우를 「다시 볼 조건」으로 미리 적었고, 요구사항이 그 문서에 절을
더하는 것을 기본으로 정했다. 결정의 축(단계 안내 · 계약 이탈)이 같다.

낡지 않는 것(`contract-deviation` · `계약 이탈` · `contract-diff` · `다시 고정`을 `README.md` · `docs/*.md` ·
`tooling/README.md` · `capabilities/` · `workflows/`에서 찾았다):

- `docs/vocabulary.md` — `contract-diff` · `contract-deviation`의 뜻과 status가 그대로다. 「기록만으로
  진행할 수 없다」도 참이다 — 다시 고정은 되돌림이고, 되돌림이 그 규칙의 다른 길이다.
- `capabilities/specification/hooks/contract-freeze.md` — 규칙(되돌리거나 승인)이 그대로다.
- `docs/adr/0014-return-path.md` · `0075` · `0080` — 그때의 결정 기록이고 바뀐 사실이 없다.
- `tooling/README.md` — `npm run step` 행은 한 줄 요약이고 묶음을 하나하나 적지 않는다.
- `.claude/` · `.codex/` — 생성기의 입력이 바뀌지 않는다.

## 시각 확인

해당 없음. 화면이 바뀌지 않는다.

## 가정과 미해결

요구사항이 이 단계에 맡겼거나 정하지 않아 이 계약이 정한 것.

1. **다시 고정의 kind는 `contract-diff`, status는 `recorded`만.** `violated`는 재고정 절차 없는 변경이라
   세지 않는다.
2. **계약 고정 단계 = `contract-diff`를 선언한 단계.** `specification.contract` 토큰을 함께 보지 않는다 —
   kind 하나로 지금 선언에서 정확히 가려진다.
3. **풀린 이탈은 그 뒤의 첫 다시 고정으로 짝짓는다.** 다시 고정 하나가 여러 이탈을 풀 수 있다.
4. **「같은 흐름의 증거 파일」은 안내가 대조한 실행 하나의 `evidence.yaml`이다.** 레코드의 `workflow`
   필드는 견주지 않는다.
5. **보이는 조건(단계의 앞뒤)은 그대로다.** 다시 고정 기록의 단계가 안내 단계보다 뒤인지는 보지 않는다 —
   파일 순서만 본다.
6. **줄의 글자(B2 · B3)와 자리(블록 A 바로 뒤)는 이 계약이 정했다.** 판정 단계가 아닌 안내에는 B2 한
   줄만 낸다.
7. **풀린 것만 있으면 승인 기록이 있어도 ✓ 줄을 내지 않는다.** 승인을 요구하는 묶음이 없기 때문이다.
   승인으로 푼 것(블록 A의 ✓)과 다시 고정으로 푼 것(블록 B)은 블록으로 구별된다.
8. **위치를 모르면 `evidence` 배열 안의 자리 + 1을 쓴다.** CLI는 언제나 위치를 넘긴다. 손으로 부르는
   테스트의 편의다.
9. **ADR-0078에 절을 더하고 새 ADR은 쓰지 않는다.** README 표에 행을 더하지 않고 0078 행만 고친다.

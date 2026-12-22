# 계약: unit 계층의 해당 없음을 사람 승인과 다른 계층의 확인을 조건으로 통과시킨다 (ADR-0087)

- 흐름: `change` · run `2026-12-22-unit-not-applicable`
- 요구사항: `requirements` 단계가 낸 작업 스펙이다(완결성 `passed`, 추론 없음). 실행 폴더는 커밋되지 않으므로 필요한
  사실을 아래 「근거」 · 「요구사항」에 옮겨 적었다.
- 앞선 계약과의 관계: `docs/specs/`의 다른 문서는 고치지 않는다. 그 계약들이 정한 글자와 동작은 이 문서가 명시해 바꾸는
  것 말고는 그대로다.
- 언어 · 타입: 바뀌는 코드는 `tooling/`의 ES 모듈(`.mjs`)과 YAML · JSON · Markdown이다. TypeScript가 없어
  `tsc --noEmit`을 돌릴 대상이 없다. 계약은 아래의 함수 시그니처(JSDoc 모양) · 글자 · 표다.

## 근거

- 요청자가 2026-12-22에 이 변경을 만들기로 정했다. 그 답은 이 실행의 계층 생략 승인이 아니다.
- 소비 저장소에서 순수 로직이 하나도 바뀌지 않는 작업(구조 재배치와 CSS, CSS 전용, 배선 전용 등)이 같은 벽에 네 번
  걸렸다. `logic` 단계의 `expect`가 `test.unit.red-proof = confirmed` 하나뿐이라 갈 길이 없었다.
- 그때 사람이 손으로 넘긴 단계는 다섯이다 — `logic-scaffold` · `unit-design` · `unit-red` · `logic` · `unit-green`.
- CSS 전용 작업 하나는 unit · ui · 통합이 해당 없음이고 E2E만 해당 있음이었다. 흐름 주석의 「이 계층 전체가 같은 사유로
  생략된다」와 `ui-implementation`의 해당 없음 묶음이 어긋나 읽혀, UI 구현이 red 없이 돌았다.
- ADR-0038의 다시 볼 조건 「`unit`이 해당 없는 작업이 실제로 나오면」이 성립했다.

네 관측은 옛 판에서 나온 것이다. 지금 저장소에서 다시 확인한 것은 「조사한 사실」에 있다.

## 요구사항

요청자가 정한 셋이다. 넓히거나 좁히지 않는다.

1. 계약 고정이 unit의 해당 없음을 까닭과 함께 판정한다. 해당 있음이 기본이고, 입력과 출력이 있는 동작이 하나라도 바뀌면
   해당 있음이다. 「테스트를 쓰기 귀찮다」 · 「작은 변경이다」는 까닭이 아니다.
2. unit의 해당 없음에는 사람의 승인(`approval-record`)이 필요하다. 없으면 판정으로 가지 못하고 안내와 기록 명령이 알린다.
   E2E의 경로 면제는 unit에 적용하지 않는다.
3. ui · 통합 · E2E 가운데 적어도 하나가 해당 있음이고 실제로 확인돼야 한다. 넷 다 해당 없음이면 승인이 있어도 못 간다.

수용 기준은 AC1–AC11이고 「수용 기준과 계층」에 기준마다 확인하는 자리를 적었다.

범위 밖: unit · ui에 `moot`를 주는 것, 승인 면제를 넓히는 것, 새 흐름, 역할 나누기, 「unit은 해당 있는데 어떤 단언만 red를
만들 수 없다」와 「ui는 해당 있는데 새 단언이 없다」를 푸는 것. 뒤의 둘은 뜻도 바꾸지 않는다.

## 요구사항 밖에서 계약이 정한 것

| # | 정한 것 | 까닭 |
|---|---|---|
| D1 | 적용 흐름은 `change` · `bugfix` · `change-light`다. `bugfix-light`는 자격 밖이고 `review`는 그대로다 | `bugfix-light`는 unit 재현이 자격이다. `review`는 기존 테스트를 읽는 흐름이라 unit red 게이트가 없다 |
| D2 | 판정은 새 kind `test.unit.applicability`로 남긴다. `applicable`을 요구하는 전이 조건은 두지 않는다 | 다른 계층과 같은 모양이다. 기록이 없는 옛 실행은 지금까지처럼 unit 조건으로 간다 |
| D3 | 승인은 전이 조건에도 적는다 | 통합 · E2E의 승인은 안내와 게이트에만 있다. unit을 건너뛰는 비용이 더 커서 묶음이 직접 본다 |
| D4 | 「다른 계층이 확인했다」는 전이 조건이 아니라 도구가 본다 — 안내가 알리고 기록 명령이 `review-verdict passed`를 거절한다 | 계층 셋의 해당 여부 · 결과 종류를 묶음으로 펴면 판정 단계에만 스물네 묶음을 넘는다 |
| D5 | `logic-scaffold`를 넘어가도 기준선 기록은 먼저 있어야 한다 | 기준선은 첫 구현 전 트리의 기록이다. 어느 계층에서 구현하든 필요하다 |
| D6 | 기준선과 최종 검증은 unit이 해당 없음이어도 `test.unit` 명령을 돌린다 | 해당 없음은 새로 확인할 것이 없다는 뜻이다. 있던 테스트가 깨지지 않았는지는 따로 봐야 한다 |
| D7 | 문서 단계는 그대로다 | `documentation-impact`만 본다 |
| D8 | 구현은 ui → 통합 → E2E 순서로 처음 해당 있음인 계층의 구현 단계에서 하고, 그 계층의 red가 앞에 선다 | 해당 없음인 계층의 구현 단계는 안내가 「하지 않는다」고 말한다. 남는 자리가 그곳뿐이다 |
| D9 | unit을 넘어간 실행은 ui · 통합 · E2E 가운데 하나 이상의 `red-proof`가 `confirmed`여야 한다 | `moot`만 있으면 구현 단계까지 넘어가 이 변경을 본 테스트가 없다 |
| D10 | 승인이 없는 동안 unit 단계의 안내는 할 일을 보이지 않는다 | 기준선 묶음이 성립해 `logic-scaffold`가 평소 일처럼 열린다(아래 F3) |
| D11 | 해당 여부 대조를 unit으로 넓힌다 — 경고만 한다 | 통합 계층의 대조와 같은 뜻이다. unit 테스트를 고쳤으면 판정의 둘째 질문이 참일 수 있다 |
| D12 | 흐름 검증기에 규칙 하나를 더한다 | 묶음 하나에서 승인이나 기준선이 빠져도 지금 검증기는 잡지 못한다 |
| D13 | 승인이 어느 계층에 대한 것인지는 도구가 가리지 않는다. 판정 역할이 원본을 읽는다 | 지금 통합 · E2E의 규칙과 같다. 새 kind를 만들지 않는다 |

## 조사한 사실

| # | 사실 | 확인 |
|---|---|---|
| F1 | 세 흐름의 unit 단계 넷은 `expect`만 있어 해당 없음 갈래가 없다. `ui-scaffold`와 `review`도 unit 결과를 기다린다 | `workflows/change.yaml` · `bugfix.yaml` · `change-light.yaml` |
| F2 | 해당 없음인 ui · 통합 · E2E는 구현 단계까지 안내가 「넘어간다」를 낸다. UI 구현이 red 없이 도는 길은 지금 안내에는 없다 | `passThroughOf` |
| F3 | 제안한 묶음으로 바꾸면 승인이 없어도 기준선 기록만으로 `logic-scaffold`가 열린다. 나머지 unit 단계와 `ui-scaffold`는 닫힌다 | 점검 스크립트 |
| F4 | 제안한 묶음은 지금 흐름 검증기의 해당 여부 · `moot` · 수동 · 되돌림 규칙에 걸리지 않고, `from`은 모두 선행 단계다 | 점검 스크립트 |
| F5 | `blockedByJudgement`는 `expect`의 해당 여부 조건만 본다. `bugfix-light`에는 unit 해당 여부 조건이 없어 지금은 자격 밖을 알리지 못한다 | `tooling/briefing/step.mjs` |
| F6 | `layerOfStep('unit-red')`이 `null`이라는 단언이 있다 | `contracts.test.mjs` 2954행 |
| F7 | 해당 여부 증거를 읽는 코드는 `step.mjs` · `cross-check.mjs` · `exemption.mjs` · `record.mjs` · `record-cli.mjs` · `layer-applicability.mjs`다 | 저장소 검색 |
| F8 | 수동 검증 계층의 결과는 `manual-result`이고 최종 검증은 그 계층을 다시 돌리지 않는다 | `test-runner.md` 3.1절 |

F3 · F4는 흐름 YAML을 메모리에서만 바꿔 지금 함수로 돌려 본 것이다. 저장소 파일은 바꾸지 않았고, 새 함수는 아직 없으므로
안내와 기록 명령의 새 출력은 돌려 보지 못했다.

## 무엇이 바뀌는가

```text
계약 고정 ─ test.unit.applicability = not-applicable + approval-record = granted
   → 기준선 (unit 명령도 돌린다)
   → logic-scaffold · unit-design · unit-red · logic · unit-green   넘어간다
   → ui → 통합 → E2E   처음 해당 있음인 계층에서 red → 구현 → green
   → 문서 → 최종 검증 (unit 명령도 돌린다)
   → 판정   도구가 조건 넷을 본다. 모자라면 passed를 적을 수 없다
```

## 고정하는 계약

### C1. 어휘와 선언

`packages/manifest-contracts/vocabulary.json`의 `test.ui.applicability` 앞에 더한다.

```json
"test.unit.applicability": { "statuses": ["applicable", "not-applicable"] }
```

`capabilities/specification/capability.yaml`:

- `evidence`에서 `test.ui.applicability` 앞에 `test.unit.applicability`(`required: true` · `artifactRequired: true`)를 둔다.
- `completion.requiresEvidence`에서도 `test.ui.applicability` 앞에 둔다.
- 주석 「unit은 판정 대상이 아니다. 동작 변경이면 항상 해당된다 (ADR-0004).」를 「unit은 해당 있음이 기본이다. 입력과 출력이
  있는 동작이 하나라도 바뀌면 해당 있음이다 (ADR-0087).」로 바꾼다.
- 승인 주석의 「통합 · E2E」를 「unit · 통합 · E2E」로 바꾼다.

### C2. 전이 조건

아래에서 `NA`와 `OK`는 이 두 조건이다. 둘은 언제나 같은 묶음에 함께 있다.

```yaml
{ evidence: test.unit.applicability, status: not-applicable, from: specification }   # NA
{ evidence: approval-record, status: granted, from: specification }                  # OK
```

세 흐름(`change` · `bugfix` · `change-light`)에 똑같이 적용한다. 묶음과 조건의 순서도 고정이다.

| 단계 | 바뀐 뒤 |
|---|---|
| `logic-scaffold` | `expect`는 그대로. `expectAnyOf`는 지금 셋(기준선 `passed` · `failed` · `errored`) 뒤에 같은 순서로 `[기준선 X, NA, OK]` 셋 — 모두 여섯 |
| `unit-design` (`bugfix`는 `unit-reproduction`) · `unit-red` · `logic` (`bugfix`는 `logic-fix`) · `unit-green` | `expect`를 없애고 `expectAnyOf` 둘 — `[지금 expect의 조건]`, `[NA, OK]` |
| `ui-scaffold` | `test.unit.result` 두 묶음 뒤, `test.ui.applicability` 묶음 앞에 `[NA, OK]` |
| `review` | `expect`는 그대로. 지금 네 묶음 뒤에 `[NA, OK, test.final.result = passed]`, `[NA, OK, test.final.result = baseline-only]`(`from: final-verification`) — 모두 여섯 |

`gate`, `dependsOn`, 단계 수, 다른 단계는 바꾸지 않는다. `workflows/bugfix-light.yaml`과 `workflows/review.yaml`도 그대로다.

주석:

- 「unit — 동작 변경 작업에서 생략할 수 없다.」 → 「unit — 입력과 출력이 있는 동작이 바뀌면 생략할 수 없다. 해당 없음은
  사람의 승인이 있어야 넘어간다 (ADR-0087).」
- 「ui — test-plan에서 not-applicable이면 이 계층 전체가 같은 사유로 생략된다.」 → 「ui — 해당 없음이면 구현 단계까지 전부
  넘어간다. 구현은 처음 해당 있음인 계층의 구현 단계에서 한다 (ADR-0087).」
- `review`의 「unit 통과는 빠지지 않는다 — 생략할 수 없는 유일한 계층이다.」 → 「unit 통과가 빠지는 길은 승인된 해당 없음
  하나다. 그때 다른 계층이 확인했는지는 기록 명령이 본다 (ADR-0087).」
- 앞의 둘은 `change` · `change-light`에, 셋째는 `change` · `bugfix`에 있다. `change-light`의 판정 주석은 그대로다.
  「생략할 수 없다 — 신규 모듈이 없으면 changed-files를 빈 목록으로…」는 스캐폴드 이야기라 그대로 둔다.

### C3. 순수 함수 — `tooling/briefing/unit-skip.mjs` (새 모듈)

파일을 읽거나 git을 부르지 않는다. 입력을 고치지 않는다. `null` · `undefined` · 배열이 아닌 입력에 예외를 내지 않는다.

```js
/**
 * 흐름에 unit 해당 없음 갈래가 있으면 그 판정을 내는 단계.
 * @param {object[]|null|undefined} steps
 * @returns {string|null} 첫 `test.unit.applicability = not-applicable` 조건의 from
 */
export function unitEscapeJudge(steps)

/**
 * unit을 넘어간 실행이 판정으로 가기에 모자란 것.
 * @param {{steps: object[], evidence: object[]|null|undefined}} input
 * @returns {null | Array<{code: 'approval'|'no-layer'|'no-red'} | {code: 'no-result', layer: 'ui'|'integration'|'e2e'}>}
 */
export function unitSkipProblems(input)

/** 네 계층의 판정이 모두 해당 없음이면 그 판정을 낸 단계. @returns {string|null} */
export function allLayersSkippedBy(input)

/**
 * unit 해당 없음 갈래가 없는 흐름에서 unit을 해당 없음으로 판정했을 때의 막힘. `blocked`의 한 항목과 같은 모양이다.
 * @param {{steps: object[], evidence: object[]|null|undefined, judge: string|null}} input
 * @returns {null | {step: string, evidence: 'test.unit.applicability', wanted: 'applicable', actual: 'not-applicable', from: string}}
 */
export function unitVerdictBlock(input)

/**
 * unit 단계가 해당 없음으로 판정됐지만 아직 넘어갈 수 없는 까닭.
 * @param {{step: object, steps: object[], evidence: object[]|null|undefined, passThrough: object|null}} input
 * @returns {null | {reason: 'approval'|'entry', judge: string}}
 */
export function unitSkipPendingOf(input)

/** unit을 넘어갔고 앞에서 확인된 red가 하나도 없는가. @returns {boolean} */
export function lacksEarlierRed(input)   // {steps, evidence}

/** 모자란 것 하나의 글자. @returns {string} */
export function unitSkipProblemText(problem, judge)
```

규칙:

1. 계층의 판정은 `step`이 판정 단계(`unitEscapeJudge`)인 마지막 `test.<계층>.applicability`다. 승인은 같은 단계의 마지막
   `approval-record`다. 전이 조건의 `from`과 같은 기록을 본다.
2. `unitSkipProblems`는 갈래가 없거나 unit의 판정이 `not-applicable`이 아니면 `null`이다. 모자란 것이 없으면 `[]`이다.
   순서는 `approval` → `no-layer` → `no-result`(ui · integration · e2e 순) → `no-red`다.
   - `approval`: 승인이 `granted`가 아니다.
   - `no-layer`: 판정이 `applicable`인 계층이 ui · 통합 · E2E에 없다.
   - `no-result`: 판정이 `not-applicable`이 아닌 계층(판정 기록이 없는 계층 포함)의 결과가 통과가 아니다. 통과는 마지막
     `test.<계층>.result`가 `passed` · `baseline-only`인 것이다. `target`이 적힌 결과가 있으면 적힌 대상마다 마지막 결과도
     통과여야 한다. 결과가 아예 없는 대상은 도구가 모른다. 그 kind의 기록이 하나도 없고 계층이 통합 · E2E면 마지막
     `test.<계층>.manual-result`가 `passed`인 것도 통과다. `changed-files`와 `human-check`는 통과가 아니다.
   - `no-red`: 판정이 `applicable`이고 마지막 `test.<계층>.red-proof`가 `confirmed`인 계층이 없다.
   - `no-layer`면 `no-red`는 넣지 않는다.
3. `allLayersSkippedBy`는 갈래가 있고 네 계층의 판정이 모두 `not-applicable`일 때만 값이 있다. 기록이 없는 계층은 해당
   없음이 아니다.
4. `unitVerdictBlock`은 갈래가 있거나 unit의 마지막 판정(`step`이 `judge`)이 `not-applicable`이 아니면 `null`이다. `step`은
   unit 계층 단계(C4) 가운데 `gate`에 `require-red-evidence`가 있는 첫 단계다. 그런 단계가 없으면 `null`이다.
5. `unitSkipPendingOf`는 갈래가 있고, 단계가 unit 계층 단계이고, unit의 판정이 `not-applicable`이고, `passThrough`가 없을
   때만 값이 있다. 승인이 없으면 `approval`, 있으면 `entry`다.
6. `lacksEarlierRed`는 갈래가 있고 unit의 판정이 `not-applicable`이며 판정이 `applicable`인 ui · 통합 · E2E의 마지막 `red-proof`에 `confirmed`가
   하나도 없을 때 참이다.

`unitSkipProblemText`의 글자:

| code | 글자 |
|---|---|
| `approval` | `사람의 승인 기록이 없다 (approval-record = granted · <judge> 단계)` |
| `no-layer` | `ui · integration · e2e 가운데 해당 있음으로 판정된 계층이 없다` |
| `no-result` | `<layer> 계층이 해당 없음이 아닌데 통과한 결과가 없다 (test.<layer>.result)` |
| `no-red` | `해당 있음인 계층 가운데 실패를 먼저 확인한 것이 없다 (test.<계층>.red-proof = confirmed)` — `<계층>`은 글자 그대로다 |

### C4. 계층 판정 함수 — `tooling/validators/layer-applicability.mjs`

`JUDGED_LAYERS`와 `layerOfStep`은 바꾸지 않는다. 둘을 더한다.

```js
/** unit 계층의 단계인가. id가 `unit` · `logic`이거나 그 접두사(`unit-` · `logic-`)로 시작한다. @returns {boolean} */
export function isUnitLayerStep(stepId)

/**
 * unit 해당 없음 갈래의 흠. 갈래가 하나도 없는 흐름은 빈 배열이다.
 * @returns {Array<{step: string, problem: 'no-branch'|'no-approval'|'dropped-condition'}>} 흐름 파일의 단계 순서
 */
export function findUnitSkipProblems(steps)
```

- `no-branch`: 흐름 어딘가에 갈래가 있는데, unit 계층 단계이거나 `test.unit.result`를 기다리는 단계에 `NA`를 담은 묶음이
  없다. `test.unit.result`가 `expect`에 있거나 `NA`와 같은 묶음에 있으면 길이 아니므로 같은 흠이다.
- `no-approval`: `NA`를 담은 묶음에 같은 `from`의 `approval-record = granted`가 없다.
- `dropped-condition`: `NA`가 없는 묶음마다 `test.baseline.result` 또는 `test.final.result`가 있는데 `NA` 묶음에는 그 kind가 없다.
- 한 단계에 같은 흠은 한 번만 낸다. 한 단계의 흠은 위 순서로 낸다.

`validate.mjs`가 `findUnproducedVerdicts` 뒤에서 부르고 실패로 센다. 글자:

| problem | 글자 |
|---|---|
| `no-branch` | `step:<step>: test.unit.applicability = not-applicable 묶음이 없다. unit을 넘어간 실행이 이 단계에서 선다. (ADR-0087)` |
| `no-approval` | `step:<step>: unit 해당 없음 묶음에 approval-record = granted가 없다. 승인 없이 unit을 넘어간다. (ADR-0087)` |
| `dropped-condition` | `step:<step>: unit 해당 없음 묶음에 기준선 또는 최종 검증 조건이 빠졌다. (ADR-0087)` |

### C5. 단계 안내 — `tooling/briefing/step.mjs`

1. `passThroughOf`: `layerOfStep`이 `null`이고 `isUnitLayerStep`이면 계층을 `unit`으로 본다. unit에서는 해당 없음만 보고
   `moot`는 보지 않는다. 반환 모양은 그대로 `{reason: 'not-applicable', layer: 'unit'}`이다.
2. `APPROVAL_LAYERS`는 `['unit', 'integration', 'e2e']`다. `approvalOf` · `approvalNoticeOf` · `applicabilityJudgeStep`은 이
   목록을 읽는 것 말고 바꾸지 않는다. 면제는 `e2e`만 빼므로 unit에는 걸리지 않는다.
3. `buildStepBriefing`은 값이 있을 때만 다음 키를 싣는다.
   - `noCheck: {judge}` — `allLayersSkippedBy`
   - `unitSkip: {pending: {reason, judge}}` — `unitSkipPendingOf`
   - `unitShortage: {problems, judge}` — capability가 `review`이고 `unitSkipProblems`가 비어 있지 않은 배열일 때
   - `unitCrossCheck` — C7
   - `blocked`에는 `unitVerdictBlock`이 낸 항목을 끝에 더한다.
   - `mootCandidates`를 내는 단계에서 `lacksEarlierRed`가 참이면 `{candidates: []}`다. 이미 있는 「지목할 앞 단계가 없다」
     줄이 나온다.
4. `rerunFor`: 계층이 `unit`이면 `notApplicable`은 언제나 `false`다.
5. `bundleRoleOf`: `noCheck`가 있고 `passThrough`가 있으면 까닭에 `blocked`를 넣는다(이미 있으면 한 번만). `passThrough`가
   없고 `unitSkip.pending`이 있으면 `{role: 'stop', reasons: [reason]}`이다. `STOP_REASON_TEXT`에
   `entry: '먼저 있어야 하는 기록이 아직 없다 (ADR-0087)'`를 더한다.

**막힘 구역.** `blocked`가 있거나 `noCheck`가 있으면 제목 「⚠ 이 흐름으로는 끝까지 갈 수 없다」를 한 번 낸다. `blocked`의
줄 다음에 `noCheck`의 두 줄을 낸다.

```text
  네 계층(unit · ui · integration · e2e)이 모두 해당 없음으로 판정됐다 — 승인이 있어도 판정으로 갈 수 없다 (ADR-0087)
  바뀐 것을 확인할 계층을 다시 판정하거나, 멈추고 사람에게 알린다
```

- 판정을 낸 단계(`noCheck.judge`)의 안내에는 「아래는 참고다…」 줄이 없고 증거 제목도 그대로다. 다른 단계에는 지금
  `blocked`와 똑같이 그 줄이 나오고 증거 제목이 「이 흐름에서는 남기지 않는다」로 바뀐다. `blocked`와 `noCheck`가 함께
  있으면 둘 가운데 하나라도 지금 단계가 판정한 것이면 판정한 단계로 본다.
- `blocked`에 `documentation-impact` **또는 `test.unit.applicability`**가 있으면 맺음 줄은 「판정을 굽히지 않는다. 여기서
  멈추고 그 판정으로 끝까지 갈 수 있는 흐름으로 옮긴다 (ADR-0067 · ADR-0084).」다. 나머지는 지금 글자 그대로다.

**아직 넘어갈 수 없는 unit 단계.** `unitSkip.pending`이 있으면 「넘어간다」 구역 자리에 이것을 낸다.

```text

unit 계층이 해당 없음으로 판정됐다 — 아직 넘어갈 수 없다
  ⚠ 사람의 승인 기록이 없다 — unit 계층의 해당 없음은 approval-record = granted가 있어야 넘어간다 (ADR-0087)
    적는 법  npm run record -- <흐름> <judge> approval-record granted --summary "<누가 언제 승인했나>" --artifact <경로><선택 꼬리>
  이 단계를 수행하지 않고 증거도 남기지 않는다.
```

`reason`이 `entry`면 가운데 두 줄 대신 「⚠ 넘어가기 전에 있어야 하는 기록이 없다 — 아래 「먼저 있어야 하는 것」을 본다」 한
줄이다. 이때 「돌릴 명령」 · 「이 계층의 규약」 · 「남겨야 하는 증거」 구역은 「넘어간다」일 때처럼 내지 않는다.

**판정 단계의 모자람.** `unitShortage`가 있고 `noCheck`가 없으면 알림 묶음(`noticeLinesOf`) 앞에 낸다. 줄은 문제마다 하나다.

```text

⚠ 판정으로 갈 수 없다 — unit 계층을 넘어간 변경인데 확인이 모자란다 (ADR-0087)
  · <unitSkipProblemText>
  이대로는 review-verdict = passed를 기록 명령이 거절한다
```

### C6. 기록 명령 — `record.mjs` · `record-cli.mjs`

1. `NOTICE_LAYERS`와 `NOTICE_KINDS`에 `test.unit.applicability`(`unit`)를 더한다. 알림 글자는 통합 계층과 같고 계층 이름만
   다르다. 종료 코드는 0이다. `finding`은 unit에 넘기지 않는다.
2. 이번에 적은 것 가운데 `test.<계층>.applicability = not-applicable`이 있고, 적은 뒤 `allLayersSkippedBy`가 값을 내면 승인
   알림 뒤에 한 번 낸다. 종료 코드는 0이다. `allSkippedRecordNotice(): string[]`를 `record.mjs`가 내보낸다.

   ```text

   알림: 네 계층이 모두 해당 없음으로 판정됐다 — 승인이 있어도 판정으로 갈 수 없다 (ADR-0087).
     바뀐 것을 확인할 계층을 다시 판정하거나, 멈추고 사람에게 알린다
   ```

3. 단계의 capability가 `review`이고 `review-verdict = passed`를 적으려 할 때, 이번 묶음까지 더한 증거로 본
   `unitSkipProblems`가 비어 있지 않으면 **적지 않고 종료 코드 1로 끝낸다.** `--dry-run`도 같다. 묶음 전체를 적지 않는다.
   기준선 거절과 같은 경로(`describeRefusal` · `batchRefusalLines`)로 표준 오류에 낸다. `REFUSAL`에 더하는 글자:

   ```text
   unit-skip: unit 계층을 넘어간 변경의 판정을 passed로 적을 수 없다 — <unitSkipProblemText> (ADR-0087)
   ```

   `unit-skip:`은 키이고 찍는 글자가 아니다. 문제마다 한 줄이고 `detail`은 `unitSkipProblemText`가 낸 글자다.
   `review-verdict = failed`는 거절하지 않는다.
4. `unitSkipProblems`가 `null`이면(옛 기록 · unit 해당 있음 · 갈래 없는 흐름) 출력과 종료 코드가 지금과 같다.

### C7. 해당 여부 대조 — `cross-check.mjs` · `step-output.mjs`

`crossCheckTarget` · `findCrossCheck` · `renderCrossCheck`는 그대로다. 셋을 더한다.

```js
/** @param {{capability?, evidence?, filePatterns?, otherPatterns?}} input @returns {{patterns: string[], except: string[]} | null} */
export function unitCrossCheckTarget(input)
/** @param {{patterns, except, changes?}|null|undefined} check @returns {null | {files: string[]} | {error: string}} */
export function findUnitCrossCheck(check)
/** @returns {string[]} */
export function renderUnitCrossCheck(finding)
```

- 대상이 되는 조건은 `crossCheckTarget`과 같고 kind만 `test.unit.applicability`다. `filePatterns`는 프로파일의 unit 계층,
  `otherPatterns`는 ui · 통합 · E2E 계층의 것이다.
- `patterns`에 맞고 `except`에는 맞지 않는 파일만 남긴다. 중복을 빼고 정렬한다. 없으면 `null`이다.
- 변경 목록은 `stepOutput`이 채운다. git은 한 번만 부른다.
- 출력 자리는 통합 대조 줄 바로 뒤다. 경고일 뿐이고 막지 않는다.

```text

⚠ unit 계층을 해당 없음으로 판정했는데 unit 계층 파일이 바뀌었다
    <파일>
  계약 고정 단계의 판정을 다시 본다 — unit 계층의 둘째 질문 (ADR-0073 · ADR-0087)
```

변경을 구하지 못하면 「⚠ unit 계층 판정과 변경을 대조하지 못했다 — 작업 트리의 변경을 구하지 못했다: <첫 줄>」이다.

낡음 알림(ADR-0080)은 고치지 않는다. 새 묶음의 조건도 지금 함수가 그대로 읽는다.

### C8. 역할 문서

문장은 글자 그대로 고정이다. 줄바꿈 자리는 자유다. 이웃 capability의 id와 단계 id를 넣지 않는다.

**`capabilities/specification/agents/spec.md`**

- `layers` 항목의 「증거로 남기는 것은 `ui` · `integration` · `e2e` 셋이고 `required`는 `applicable`로 적습니다. `unit`은 해당
  여부 증거가 없습니다 (아래 해당 여부 판정)」 → 「증거로 남기는 것은 넷이고 `required`는 `applicable`로 적습니다 (아래 해당
  여부 판정)」
- 「동작 변경 작업의 unit은 `not-applicable`로 둘 수 없습니다.」는 **그대로 두고** 바로 뒤에 「unit의 해당 없음은 그런 동작이
  하나도 바뀌지 않을 때만입니다.」를 더한다.
- 해당 여부 문단의 목록에서 `test.ui.applicability` 앞에 `test.unit.applicability` · 를 더한다.
- 「**통합 계층은 아래 가운데…」 문단 바로 앞에 다음을 넣는다.

```markdown
**unit 계층은 해당 있음이 기본이고, 아래 가운데 하나라도 참이면 해당 있음입니다** (ADR-0087).

1. 입력과 출력이 있는 동작(계산 · 판정 · 변환 · 상태 전이)이 하나라도 바뀌는가.
2. 프로파일이 unit 계층에 배정한 파일(`testing.layers.unit.filePatterns`)이 이 변경이 바꾸는 값 · 동작을 이미
   단언하는가.

둘 다 거짓일 때만 해당 없음입니다. 질문마다 어떻게 확인했는지(읽은 파일 · 돌린 검색)를 사유에 적습니다. 「테스트를
쓰기 귀찮다」 · 「작은 변경이다」는 까닭이 아닙니다. 어떤 단언이 실패를 먼저 보일 수 없다는 것도 까닭이 아닙니다 —
그때 unit은 해당 있음입니다.

**unit을 해당 없음으로 판정하면 조건 둘이 붙습니다** (ADR-0087). 사람의 승인이 있어야 하고, 이 승인에는 면제가
없습니다 — `e2eExemptPaths`는 unit에 적용되지 않습니다. 그리고 ui · 통합 · E2E 가운데 적어도 하나가 해당 있음이고 그
계층이 실패를 먼저 확인한 뒤 통과해야 합니다. 넷이 모두 해당 없음이면 승인이 있어도 끝까지 갈 수 없습니다. 판정을
굽히지 않고 반환의 막힌 것 칸에 적습니다. 승인이 필요하면 지어내지 않고 같은 칸에 올립니다.

unit을 해당 없음으로 판정했으면 테스트 계획에 구현을 할 계층을 적습니다. ui · 통합 · E2E 순서로 처음 해당 있음인
계층입니다. 그 계층의 테스트는 구현 전에 실패해야 합니다. 이런 변경이 데이터 레이어도 바꾸면 통합 계층은 해당 있음입니다.
```

**`capabilities/implementation/agents/implementation.md`** — `e2e` 변형 줄 바로 뒤에 더한다.

> 앞 계층이 해당 없음이어서 넘어왔으면, 처음 해당 있음인 계층의 변형이 이 변경의 구현을 합니다. 그때도 그 계층의 red 증거가 먼저입니다. 데이터 레이어의 변경은 그것을 쓸 수 있는 변형이 자기 계층의 red 뒤에 합니다. 그 변형이 해당 없음으로 넘어가면 쓰지 않고 멈춰 계약 고정으로 되돌립니다 (ADR-0087).

**`capabilities/test-execution/agents/test-runner.md`**

- 3.1절 「해당 없음으로 판정된 계층과 수동으로 검증한 계층은 돌리지 않는다.」 뒤에 「unit은 해당 없음으로 판정됐어도 돌린다 —
  있던 테스트가 깨지지 않았는지 본다 (ADR-0087).」
- 4절 제목 「(ui · integration · e2e)」 → 「(unit · ui · integration · e2e)」
- 「unit은 생략할 수 없다.」 → 「unit의 해당 없음에는 사람의 승인이 있어야 하고, 다른 계층이 하나는 확인해야 한다
  (ADR-0087).」

**`capabilities/review/agents/review.md`** — 「`test.unit.result` — 생략 불가」를 바꾼다.

> `test.unit.result` 또는 해당 없음 판정(`test.unit.applicability: not-applicable`). 해당 없음이면 넷을 봅니다. 사람의 승인 원본이 unit 계층에 대한 것인가. 사유가 unit 계층의 두 질문에 답하고 둘 다 거짓인가. diff에 입력과 출력이 있는 동작의 변화가 없는가. 해당 있음인 계층의 테스트가 이 변경을 실제로 보는가. 하나라도 아니면 `passed`로 판정하지 않습니다 (ADR-0087).

### C9. 게이트 문서

**`workflows/gates/require-test-evidence.md`** — 표의 행 수(일곱)는 그대로다. unit 행을 바꾼다.

```markdown
| unit | `test.unit.result`가 존재한다. 없으면 계약 고정 단계가 `test.unit.applicability`를 `not-applicable`로 판정했고 **`approval-record: granted`가 있으며** 아래 「unit을 넘어간 변경」의 조건을 모두 채워야 한다 |
```

「## 대상별 명령」 바로 앞에 절을 더한다.

```markdown
## unit을 넘어간 변경 — 다른 계층이 확인해야 한다

unit의 해당 없음은 아래가 모두 참일 때만 통과다 (ADR-0087). 하나라도 빠지면 **차단**이다.

1. 사람의 승인(`approval-record: granted`)이 있다. 면제는 없다 — `e2eExemptPaths`는 unit에 적용되지 않는다.
2. ui · integration · e2e 가운데 하나 이상이 `applicable`이다. 넷이 모두 해당 없음이면 승인이 있어도 차단이다.
3. `not-applicable`이 아닌 계층마다 통과한 결과가 있다. `changed-files`와 `human-check`는 결과가 아니다.
4. `applicable`인 계층 가운데 하나 이상의 `red-proof`가 `confirmed`다. `moot`만으로는 모자란다.
5. 사유가 unit 계층의 두 질문(계약 고정 역할 문서의 해당 여부 판정)에 각각 답하고 둘 다 거짓이다. 사람이 읽어 본다.

1 – 4는 도구가 본다. 판정 단계의 안내가 모자란 것을 말하고 기록 명령이 `review-verdict: passed`를 거절한다.
5와 승인이 unit에 대한 것인지는 판정 역할이 원본을 읽어 본다. `test.unit.applicability` 기록이 없으면 해당 있음이다.
```

**`workflows/gates/require-red-evidence.md`** — 「**`unit`·`ui`에는 `moot`가 없다.**」 문단 뒤에 더한다.

> **unit을 해당 없음으로 넘어갔으면 구현은 처음 해당 있음인 계층에서 시작하고, 그 계층의 `red-proof`가 `confirmed`여야 한다** (ADR-0087). 앞에 구현 단계가 없었으므로 첫 실행부터 통과하면 `moot`의 조건 2가 성립하지 않는다 — `rejected`다. 해당 없음은 `moot`가 아니다.

## 작업 단위와 병렬화

| # | 단위 | 파일 | 기대는 것 |
|---|---|---|---|
| P1 | unit 넘어가기 판정 | `tooling/briefing/unit-skip.mjs` | C3 |
| P2 | 흐름 검증기 규칙 | `tooling/validators/layer-applicability.mjs` | C4 |
| P3 | 대조 | `tooling/briefing/cross-check.mjs` | C7 |
| P4 | 흐름 · 어휘 · 선언 | `workflows/*.yaml` 셋 · `vocabulary.json` · `capability.yaml` | C1 · C2 |
| P5 | 역할 · 게이트 문서 | 역할 문서 넷 · 게이트 문서 둘 | C8 · C9 |
| P6 | 안내 | `tooling/briefing/step.mjs` | P1 · P2 · P3의 시그니처 |
| P7 | 명령 연결 | `record.mjs` · `record-cli.mjs` · `step-output.mjs` · `validate.mjs` | P1 · P2 · P3의 시그니처 |

P1 – P5는 서로 기다리지 않는다. P6 · P7은 시그니처만 있으면 시작할 수 있다. 이 흐름의 단계는 한 줄로 이어지므로 실제
작업은 아래 표의 순서를 따른다.

## 어느 단계가 어느 파일을 고치는가

| 단계 | 파일 |
|---|---|
| `logic-scaffold` | `unit-skip.mjs`(새 파일) · `layer-applicability.mjs` · `cross-check.mjs`에 새 export의 껍데기. `record.mjs`의 `allSkippedRecordNotice` 껍데기 |
| `unit-design` | `contracts.test.mjs` — 새 테스트와 「갱신할 기존 단언」의 unit 행 |
| `logic` | P1 – P6 전부, `record.mjs` |
| ui 단계들 | 해당 없음 — 넘어간다 |
| `integration-design` | `generation-failure.test.mjs` — 새 테스트와 「갱신할 기존 단언」의 통합 행 |
| `integration-implementation` | `record-cli.mjs` · `step-output.mjs` · `validate.mjs` |
| `e2e-design` | `mirror.e2e.test.mjs` |
| `e2e-implementation` | `npm run generate`가 쓰는 생성물(본문이 실리는 곳은 `.claude/agents/`). **E2E red를 확인한 뒤에만** 돌린다 |
| `documentation` | 「documentation-impact」의 문서 |

`logic`이 생성기의 소스(역할 문서 · 흐름)를 바꾸므로 그때부터 E2E 구현까지 `generate --check`는 실패한다. 정상이다.
생성물을 그 전에 다시 만들지 않는다. 그 사이의 통합 테스트도 `SPECIFICATION_CANDIDATES` 때문에 실패할 수 있다.

## 갱신할 기존 단언

| 파일 · 행 | 지금 | 바꿀 것 |
|---|---|---|
| `contracts.test.mjs` 5458 | `APPROVAL_LAYERS`가 `['integration', 'e2e']` | `['unit', 'integration', 'e2e']` |
| `contracts.test.mjs` 6277 | 게이트 표의 unit 행 | C9의 행. 행 수 7은 그대로 |
| `contracts.test.mjs` 9420 부근 | `change` 판정 단계의 낡음 `anyOf`가 네 줄 | 끝에 `[null, null, null]` 둘 |
| `contracts.test.mjs` 12527 | 세 흐름의 판정 묶음이 넷 | C2의 여섯 |
| `contracts.test.mjs` 12952 부근 | 기준선 다음 단계가 세 묶음 | `bugfix-light`는 그대로 셋, 나머지 세 흐름은 C2의 여섯 |
| `contracts.test.mjs` 13037 부근 | `change` · `bugfix` · `change-light` 판정 묶음이 넷 | C2의 여섯. `bugfix-light`는 그대로 |
| `generation-failure.test.mjs` 1313 | `SPECIFICATION_CANDIDATES` | `test.ui.applicability` 줄 앞에 `test.unit.applicability = applicable · not-applicable` |
| `generation-failure.test.mjs` 1373 | 「선언된 것:」 목록 | `test.ui.applicability` 앞에 `test.unit.applicability` |

그대로 통과해야 하는 단언: `layerOfStep('unit-red') === null`(2954), unit 단계에 탈출구를 요구하지 않는
`findLayerStepsWithoutEscape`(2979), `passed`마다 `baseline-only` 짝을 요구하는 규칙(13000 부근), 단계 수
24 · 24 · 15 · 7, 역할 문서의 「동작 변경 작업의 unit은…」 문장(10393), 통합 · E2E 질문과 승인 문단의 순서(`mirror.e2e.test.mjs`).

이 표는 파일을 읽고 만든 것이다. 여기 없는 단언이 새 계약과 부딪히면 계약의 규칙과 맞는지 보고, 맞으면 고치고 반환에 적는다.

## test-plan

### layers

| 계층 | 해당 여부 | 사유 |
|---|---|---|
| `unit` | `required` | 판정 함수가 새로 생기고 안내의 출력이 바뀐다 |
| `ui` | `not-applicable` | 화면이 없다 |
| `integration` | `required` | 기록 명령과 단계 안내를 프로세스로 돌려 봐야 한다 |
| `e2e` | `required` | E2E 파일이 읽는 생성물이 바뀐다 |

대상별 명령(`targets`)은 프로파일이 선언하지 않았다.

### pureFunctions와 unit

부수효과가 없고 예외를 내지 않는다. 테스트는 모두 `contracts.test.mjs`에 둔다.

| # | 대상 | 단언 |
|---|---|---|
| U1 | `unitEscapeJudge` | 갈래가 있으면 `from`, 없거나 입력이 빈 값이면 `null`. 실제 흐름에서 셋은 `specification`, `bugfix-light` · `review`는 `null` |
| U2 | `unitSkipProblems` 대상 | 판정 기록 없음 · `applicable` · 갈래 없는 흐름은 `null`. `not-applicable` 뒤에 `applicable`로 고치면 `null` |
| U3 | `unitSkipProblems` 통과 | 승인 있음, E2E만 해당 있음, E2E red `confirmed` · 결과 `passed`면 `[]`. `baseline-only`와 통합의 `manual-result: passed`도 `[]` |
| U4 | `unitSkipProblems` 모자람 | 승인 없음 · 거절로 바뀐 승인 · 다른 단계의 승인은 `approval`. 셋 다 해당 없음은 `no-layer`만. 결과 없음 · `failed`는 `no-result`. `changed-files`만 있음 · `human-check: passed`만 있음도 `no-result`. `moot`만 있음은 `no-red`. 판정 기록이 없는 계층은 `no-result`. 여럿이면 정한 순서 |
| U5 | `allLayersSkippedBy` | 넷 다 해당 없음이면 판정 단계. 하나라도 해당 있음이거나 기록이 없으면 `null` |
| U6 | `unitVerdictBlock` | 실제 `bugfix-light`에서 `logic-fix` 항목. 갈래 있는 흐름과 `review` 흐름은 `null` |
| U7 | `unitSkipPendingOf` · `lacksEarlierRed` | C3의 규칙 5 · 6의 참과 거짓 |
| U8 | `isUnitLayerStep` | `unit` · `unit-red` · `logic` · `logic-fix` · `logic-scaffold`는 참. `ui-red` · `units` · `logical` · 빈 값은 거짓 |
| U9 | `findUnitSkipProblems` | 실제 흐름 전부 `[]`. 묶음을 빼면 `no-branch`, 승인을 빼면 `no-approval`, 기준선 · 최종 검증을 빼면 `dropped-condition` |
| U10 | 흐름 묶음 | 세 흐름의 묶음이 C2와 글자 그대로 같다 |
| U11 | `passThroughOf` · 안내 | 승인된 unit 단계 다섯이 「넘어간다」를 내고 묶음이 `ui-scaffold` 또는 처음 할 일이 있는 단계에서 멈춘다. unit 단계에는 `moot`가 통하지 않는다 |
| U12 | 승인 없는 unit 단계 | 기준선이 있어도 `logic-scaffold`가 할 일을 보이지 않고 적는 법을 보인다. `bundleRoleOf`는 `stop` · `approval`. 기준선만 없으면 `entry` |
| U13 | 막힘 구역 | 넷 다 해당 없음이면 모든 단계에 두 줄이 나오고 판정 단계에만 「참고」 줄이 없다. `bugfix-light`에서 unit 해당 없음이면 맺음 줄이 흐름을 옮기라고 한다 |
| U14 | 판정 단계의 모자람 | 문제마다 한 줄. 모자란 것이 없거나 `noCheck`면 제목이 없다 |
| U15 | 면제 | 변경이 전부 `e2eExemptPaths` 안이어도 unit의 승인 줄이 남는다 |
| U16 | 다시 돌릴 명령 | unit이 해당 없음이어도 기준선 · 최종 검증 안내에 `test.unit` 명령이 나온다. ui는 지금 글자 그대로 |
| U17 | `moot` 후보 | unit을 넘어가고 앞에 `confirmed`가 없으면 「지목할 앞 단계가 없다」. 앞에 있으면 후보가 나온다 |
| U18 | 대조 | C7의 파일 거르기 · 두 글자. 통합 대조의 결과는 그대로 |
| U19 | 기록 알림 | unit 승인 알림의 글자, `allSkippedRecordNotice`, `unit-skip` 거절 글자 |
| U20 | 옛 기록 | unit 판정이 없는 증거로 세 흐름의 모든 단계 안내에 새 글자가 하나도 없다 |
| U21 | 문서 글자 | C8 · C9의 문장이 있고 새 역할 문장에 이웃 id · 단계 id가 없다. 바뀐 `tooling` 파일에 리뷰 봇 업체 이름이 없다 |

### ui

해당 없음.

### integration

`generation-failure.test.mjs`에서 실제 CLI를 임시 저장소에 돌린다. 이 파일은 오래 걸리므로 넉넉한 제한 시간으로 돌린다.

| # | 경계 | 단언 |
|---|---|---|
| I1 | 기록 → 표준 출력 | unit 해당 없음을 적으면 종료 0, 승인 알림과 적는 법. 승인을 함께 적으면 ✓ 줄 |
| I2 | 기록 → 표준 출력 | 넷째 해당 없음을 적는 순간 「네 계층이 모두」 알림이 한 번 |
| I3 | 기록 → 거절 | 승인 없음 · 결과 없음 · `moot`만 있음에서 `review-verdict passed`가 종료 1, 표준 오류에 까닭, 증거 파일은 그대로. `--dry-run`도 종료 1 |
| I4 | 기록 → 통과 | 조건을 모두 채우면 종료 0. `review-verdict failed`는 모자라도 종료 0 |
| I5 | 옛 기록 | unit 판정이 없는 증거에서 `review-verdict passed`가 지금처럼 종료 0 |
| I6 | 안내 | 승인된 실행에서 `logic-scaffold` 안내가 묶음을 내고 다음 단계가 처음 할 일이 있는 단계다 |
| I7 | 안내 | 승인 없는 실행의 `logic-scaffold` 안내와, 면제 경로 안의 변경에서도 남는 unit 승인 줄 |
| I8 | 안내 + git | unit 파일이 바뀐 작업 트리에서 판정 안내가 C7의 경고를 낸다 |
| I9 | 흐름 검증 | 승인 조건을 뺀 흐름에서 `validate`가 종료 1과 C4의 글자 |

### e2e

사용자 시작점은 커밋된 생성물을 여는 사람이다. `mirror.e2e.test.mjs`에서 본다.

| # | 단언 |
|---|---|
| E1 | `.claude/agents/`의 계약 고정 역할에 C8의 unit 문단이 통합 문단 앞에 있다 |
| E2 | 구현 · 테스트 실행 · 판정 역할의 생성물에 C8의 문장이 있다 |
| E3 | 이미 있는 `generate --check` 테스트가 통과한다 |

`.codex/agents/`는 역할 본문을 복제하지 않고 원본을 가리키므로 문장을 단언하지 않는다.

껍데기에서 어느 테스트가 실패할지는 적지 않는다. red 판정은 테스트를 실행하는 쪽의 것이다.

### 수용 기준과 계층

| 기준 | 자리 |
|---|---|
| AC1 판정과 질문 | U21 · E1 |
| AC2 승인 없으면 못 간다 | U4 · U12 · U14 · I1 · I3 · I7 |
| AC3 면제가 닿지 않는다 | U15 · I7 |
| AC4 두 조건이 맞으면 넘어간다 | U3 · U10 · U11 · I4 · I6 |
| AC5 넷 다 해당 없음 | U4 · U5 · U13 · I2 · I3 |
| AC6 확인 없이 초록이 되지 않는다 | U3 · U4 · I3 |
| AC7 red 없이 구현하지 않는다 | U4(`no-red`) · U17 · U21 · I3 |
| AC8 옛 기록 | U2 · U20 · I5 |
| AC9 두 경우의 뜻이 그대로다 | U11(`moot` 없음) · 그대로 통과해야 하는 단언 |
| AC10 ADR과 README | `documentation` 단계 · ADR 색인 검증기 |
| AC11 전체 검사 | 최종 검증과 판정 전 `npm run check` |

## 계층 해당 여부 판정

| 계층 | 판정 | 질문과 확인 |
|---|---|---|
| ui | `not-applicable` | 프로파일에 `test.ui` 명령이 없고 `packs: []`다. 화면이 없다. 사람의 승인이 필요 없다(ADR-0070) |
| 통합 | `applicable` | 첫째 참 — AC2 · 5 · 8의 관찰 지점이 프로세스의 표준 출력과 종료 코드다. 둘째 참 — `generation-failure.test.mjs` 1313 · 1373행이 바뀌는 목록을 글자로 단언한다 |
| E2E | `applicable` | 둘째 참 — `mirror.e2e.test.mjs`가 읽는 생성 역할 문서의 소스를 바꾼다. `capabilities/**` · `workflows/**` · `packages/**`는 `e2eExemptPaths` 밖이다 |

unit은 해당 있음이다. `test.unit.applicability`는 이 변경이 만드는 kind라 이 실행의 계약 고정에서는 아직 적을 수 없다. 새
규칙으로 읽어도 기록이 없으면 해당 있음이므로 뜻이 같다. 사람의 승인이 필요한 생략은 없다.

## documentation-impact

판정: `required`. `documentation` 단계가 고친다.

| 문서 | 무엇이 낡는가 |
|---|---|
| `docs/adr/0087-unit-not-applicable.md` | 새로 쓴다(아래) |
| `README.md` | ADR 표에 0087 행 |
| `docs/adr/0038-layer-applicability.md` | 머리에 「일부 개정: ADR-0087」 줄. 본문은 고치지 않는다 |
| `docs/adr/0066-approval-surfaced-early.md` · `docs/adr/0084-bugfix-light-workflow.md` | 머리의 관련 줄에 ADR-0087 |
| `docs/vocabulary.md` | 새 kind, 해당 없음과 승인 문단(167 – 176행) |
| `docs/operations.md` | 「unit은 생략 불가다」(207행), `change-light` 자격(67 – 86행), 넘어가는 단계와 승인(557 – 592행), 검증기 목록 |
| `docs/walkthrough.md` | 「`unit`은 판정 대상이 아니다」(252행), 계층 표(426행) |
| `capabilities/specification/README.md` · `capabilities/test-execution/README.md` · `capabilities/review/README.md` | 완료 조건 · unit 설명 · 「필수 Unit 테스트」 |

`docs/consumer-profile.md`에는 `e2eExemptPaths`가 unit에 적용되지 않는다는 한 문장을 면제 설명에 더한다.

### ADR-0087이 담을 것

- 결정: 요구사항의 셋과 D1 · D3 · D4 · D8 · D9. 까닭은 「근거」의 사실로 쓴다.
- 버린 대안:
  1. 지금대로 둔다 — 순수 로직이 바뀌지 않는 작업이 의미 없는 테스트를 짓거나 단계를 손으로 넘긴다.
  2. unit에도 `moot`를 준다 — 썼고 돌렸고 통과한 것과 쓰지 않은 것이 섞인다. unit은 스캐폴드가 동작을 비워 red가 나온다.
  3. 승인 없이 넘어간다 — 가장 싼 확인을 역할 혼자 뺄 수 있게 된다.
  4. 새 흐름을 만든다 — 다른 계층의 단계가 모두 필요해 `change`와 거의 같은 흐름이 하나 더 생긴다.
  5. 다른 계층의 확인을 전이 조건에 모두 편다 — 묶음이 스물넷을 넘어 읽고 고칠 수 없다.
- 대가: 해당 없음이 남용될 수 있다. 두 질문의 답이 맞는지와 승인이 unit에 대한 것인지는 사람과 판정 역할이 읽어야 안다.
  확인 조건은 전이 조건이 아니라 도구에 있어 흐름 YAML만 읽으면 보이지 않는다. 증거 파일을 손으로 고치면 막지 못한다.
- 다시 볼 조건: unit 해당 없음으로 나간 변경에서 순수 로직의 결함이 나오면. 승인이 늘 주어져 읽히지 않으면. 「어떤 단언만
  red를 만들 수 없다」가 해당 없음으로 판정되기 시작하면.
- 관계: ADR-0038의 다시 볼 조건 3이 성립해 여는 것이다. 0038의 「unit은 판정 대상이 아니다」와 버린 대안 3을 조건을 붙여
  개정하고, 판정 주체는 그대로다. ADR-0066은 승인을 전이 조건에 넣는 안을 버렸는데 unit에는 넣는다 — 넘어가는 비용이 더
  크기 때문이고 통합 · E2E는 그대로다. ADR-0084의 자격은 그대로이고, 자격 밖을 안내가 말하게 된다.

## contract-diff

이 기능의 이전 고정본은 없다. 새 문서 하나다.

- 더함: kind 하나, 순수 함수 열둘과 기록 알림 함수 하나, 흐름 검증 규칙 하나, 기록 거절 하나
- 바꿈: 세 흐름의 전이 조건, `APPROVAL_LAYERS`, 역할 문서 넷, 게이트 문서 둘
- 없앰: 없음

## 시각 확인

해당 없음. 화면이 없다.

## 가정과 미해결

- 가정: 수동 검증 계층만 해당 있음인 저장소도 그 계층의 `red-proof`를 `confirmed`로 남길 수 있다. 지금 게이트가 구현 전에
  이미 요구하는 것이라 새 요구가 아니다.
- 가정: 구조만 옮기는 변경에서 unit 테스트의 import 경로를 고치면 C7의 경고가 나올 수 있다. 경고는 막지 않는다.
- 미해결: 없음.

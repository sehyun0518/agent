# 계약: 기준선 실패를 판정에서 가르고, 다시 고정한 뒤의 red를 정식 절차로 한다 (ADR-0085)

- 흐름: `change` · run `2026-12-22-baseline-red`
- 요구사항: `requirements` 단계가 낸 작업 스펙이다(완결성 `passed`, 추론 없음). 그 파일과 근거가 된 결정 실행
  (`2026-12-22-baseline-failures-and-red-again`)의 폴더는 커밋되지 않으므로 필요한 사실을 아래 「근거」 · 「요구사항」에 옮겨 적었다.
- 앞선 계약과의 관계: [`bugfix-light.md`](bugfix-light.md) · [`lean-briefing.md`](lean-briefing.md) ·
  [`e2e-exempt-paths.md`](e2e-exempt-paths.md)가 정한 글자와 동작은 이 문서가 명시해 바꾸는 것 말고는 그대로다.
  `docs/specs/`의 다른 문서는 고치지 않는다.
- 언어 · 타입: 바뀌는 코드는 전부 `tooling/`의 ES 모듈(`.mjs`)과 YAML · JSON · Markdown이다. TypeScript가 없어
  `tsc --noEmit`을 돌릴 대상이 없다. 계약은 아래의 함수 시그니처(JSDoc 모양) · 글자 · 표다.

## 근거

결정 실행이 고른 것: 가-1(판정 전 기준선) · 나-1(다시 고정 뒤 red의 정식 절차) · 「같은 실패」 = 테스트 이름과 실패 종류가
둘 다 같음. 그 실행이 저장소에서 확인한 사실:

- 두 실행(`lean-caller` · `bugfix-light`)은 `change` 흐름이었다. 두 실행 다 다시 고정 전에 구현이 증거로 남지 않았다.
- `lean-caller` 실행의 증거 순서: `unit-red`의 `test.unit.red-proof: confirmed` → 다시 고정(`contract-diff`) →
  `unit-red`가 `rejected`(「첫 실행부터 통과 — 구현이 이미 작업 트리에 있어」) → `logic-scaffold`를 패치
  (`logic-scaffold-prior-logic.patch`)와 함께 다시 기록 → `unit-red`가 `confirmed`(19 failed).
- `bugfix-light` 실행: red-proof가 다시 고정 전에만 있고 그 뒤 새 red-proof 없이 구현으로 갔다.

## 요구사항

범위 안(원문 요지):

- **가-1 판정 전 기준선.** 계층 단계가 있는 흐름(`change` · `bugfix` · `change-light` · `bugfix-light`)에서 첫 구현
  단계 앞에 최종 검증과 같은 명령을 `npm run exec`으로 한 번 돌려 실패 목록을 증거로 남긴다. 최종 검증이 실패해도
  실패가 전부 기준선과 「같은」 실패면 판정 단계가 열린다. 같다 = 테스트 이름과 실패 종류(예외 이름 · 단언 실패)가 둘
  다 같다. 새 실패가 하나라도 있으면 지금처럼 막힌다. 판정 역할이 기준선과 견준 결과를 보고 판정한다. ADR이 비용(실행당
  테스트 실행 1회)과 불안정한 테스트를 덮을 위험을 적는다. 증거 레코드 모양이 바뀌면 옛 기록과 호환된다.
- **나-1 다시 고정 뒤 red.** 정식 절차(구현을 실행 폴더에 패치로 남김 → 스캐폴드 단계를 다시 돌려 껍데기로 되돌림 →
  red 확인 → 패치를 계약과 견주어 다시 적용). 「남은 구현 때문에 첫 실행부터 통과해 rejected → test-design이 아니라
  스캐폴드 단계」 라우팅을 게이트 문서 · 테스트 실행 역할 문서 · 운영 문서에 더한다. 스캐폴드가 없는 `bugfix-light`는
  자격 밖 → `bugfix`를 처음부터. 가능하면 단계 안내가 그 상황(ADR-0080의 다시 돈 단계 + 트리에 구현)을 알린다.
- ADR-0085가 두 결정 · 버린 대안(가-0 · 가-2 · 가-3 · 가-4 · 나-0 · 나-2 · 나-3)과 이유 · 비용 · 다시 볼 조건 ·
  ADR-0080 · 0084 · 0050(성능 기준선)과의 관계를 적는다. README ADR 표에 줄을 더한다.

범위 밖: 다른 트리의 테스트 도구, 프로파일의 알려진 실패 목록, 이름만으로 맞추기, 기준선 예외를 넘어선 판정 게이트
완화, 효과 측정.

수용 기준 1–9는 requirements 산출의 것을 그대로 따른다. 이 계약이 기준마다 어디서 확인하는지는 「test-plan · 수용 기준과
계층」 표에 있다. AC8 = 아래 「코드 규칙」, AC9 = `npm run generate` 재생성이 커밋과 같다.

## 요구사항 밖에서 계약이 정한 것

맡겨진 것(안전한 쪽으로 정하고 사유를 적는다). 실행 폴더의 `specification-report.md`에도 같은 목록이 있다.

| # | 정한 것 | 사유 |
|---|---|---|
| D1 | 기준선은 새 단계 `baseline`(test-execution / 새 변형 `baseline`)이다. 네 흐름 모두 `specification` 바로 뒤, 첫 구현 단계(`change` · `bugfix` · `change-light`는 `logic-scaffold`, `bugfix-light`는 `unit-reproduction`) 앞이다 | 첫 구현 전 트리여야 「이 변경이 만든 실패가 아니다」가 성립한다. 껍데기도 트리를 바꾸므로 그 앞이다. `bugfix-light`는 껍데기가 없어 재현 테스트 작성 전이다 — 재현 테스트가 기준선에 섞이면 red가 기준선으로 빠진다 |
| D2 | 기준선 단계는 다음 단계의 전이 조건으로 강제한다. `passed` · `failed` · `errored` 셋 다 다음으로 간다 | 기준선이 없으면 판정이 열리지 않는 것보다, 돌았다는 사실만 강제하고 `errored`면 비교를 못 하게(아래 D5) 두는 편이 기존 동작을 덜 바꾼다 |
| D3 | 성능 흐름의 기준선(ADR-0050) 게이트 파일을 흉내 내지 않는다. `require-same-measurement`를 쓰지 않고 `require-test-evidence`에 줄을 더한다 | 성능 기준선은 「같은 방법의 재측정」이 판정 대상이지만 여기서는 판정 대상이 최종 검증이고 기준선은 비교 재료다. 같은 명령인지는 원본 첫 줄 `# 명령:`로 판정 역할이 본다 |
| D4 | 「같은 실패」는 기록 명령의 새 옵션 `--failure "<명령 키>[#<대상>] <실패 종류> <테스트 이름>"`으로 레코드의 `failures` 목록에 적고, 비교는 그 목록끼리 한다. 원본 출력을 기계가 파싱하지 않는다 | 러너마다 출력 모양이 달라 파서는 공용 하네스에 둘 수 없다. 테스트 실행 역할이 원본에서 읽어 정해진 모양으로 옮기고 기계는 글자 비교만 한다 |
| D5 | 실패가 전부 기준선에 있을 때의 결과 값은 새 status `baseline-only`다. `failed`의 뜻은 그대로다 | 옛 기록의 `failed`는 계속 「막힌다」로 읽혀야 한다(옛 기록 호환). 기준선이 쓸 수 없으면(없음 · 늦음 · failed 아님 · 목록 없음) 기록 명령이 `baseline-only`를 거절한다 |
| D6 | `baseline-only`는 흐름 YAML이 명시적으로 받는다(조건 쌍). 매처가 `passed` 대신 받아 주지 않는다 | 묵시적 동등은 `passed`를 요구하는 모든 곳(다른 흐름 · 팩 조건)을 한꺼번에 느슨하게 한다. 명시 쌍은 네 흐름에만 닿는다 |
| D7 | 계층 green도 기준선과 견준다(가-4 일부 채택) | 최종 검증이 같은 규칙으로 다시 보므로 계층 green만 막으면 판정까지 못 간다. 새 실패는 어느 단계에서도 `failed`다 |
| D8 | red 판정에서 기준선과 같은 실패는 빼고 본다. 남은 실패로 `confirmed` · `rejected` · `moot`를 판정한다 | 기준선 실패가 섞여 「구현이 없어서」가 아닌 실패로 `rejected`가 나는 것을 막는다 |
| D9 | 단계 안내가 네 가지를 알린다: 기준선의 실패(테스트 실행 단계), 기준선과 견준 결과(`baseline-only`를 받는 단계), 다시 고정 뒤 red(red 단계), `expectAnyOf`로 옮긴 `test.final.result`의 트리 대조 | 판정 역할이 직접 구하지 않고 안내를 읽는 기존 방식(ADR-0064)을 따른다 |
| D10 | 기준선 기록은 ADR-0080의 「무효일 수 있다」 표시에서 뺀다 | 다시 고정(앞 단계 재기록) 뒤 기준선을 다시 돌리면 그 트리에는 구현이 있다. 기준선은 처음 한 번의 것이 맞다 |
| D11 | 다시 고정 뒤 구현의 되돌림은 구현 역할이 스스로 하지 않는다. 메인 에이전트가 절차(§1.4.1)대로 패치를 남기고 스캐폴드 단계를 다시 부른다 | 구현 역할은 계약 밖 파일을 되돌릴 권한 판단을 하지 않는다. 패치가 남아야 되돌림이 안전하다 |
| D12 | 기준선 기록에는 `tree`를 붙이지 않는다(`TREE_KINDS`를 바꾸지 않는다). 기준선은 실행마다 한 번 반드시 돈다 | 기준선의 트리는 다음 단계 기록보다 앞이라는 파일 순서로 충분하다. 기준선 생략은 위험을 덮으므로 두지 않는다 |
| D13 | 다시 고정 뒤 red 알림은 그 red 단계의 `test.<layer>.red-proof: confirmed`가 마지막 다시 고정보다 뒤에 적히면 사라진다 | 스캐폴드 재기록만으로는 실제로 껍데기로 돌아갔는지 기계가 알 수 없다 |

## 조사한 사실

- `workflows/review.yaml`은 계층 단계가 있는 네 흐름이 아니다 — 고치지 않는다.
- `lintEvidenceRecords`(`tooling/briefing/evidence.mjs`)는 모르는 필드를 막지 않는다 — `failures` 필드를 더해도 옛
  검사는 그대로다. 증거 파일용 JSON 스키마는 없다.
- `flowRequestedEvidence`는 `expectAnyOf`의 조건도 읽는다 — `bugfix-light`의 `unit-green`이 `test.final.result`를
  요구받는 동작은 판정 단계의 조건을 `expectAnyOf`로 옮겨도 유지된다.
- `blockedByJudgement` · `findDocumentationBypass`는 `expect`만 읽는다 — 이 계약은 `documentation-impact` ·
  `.applicability` · `approval-record` 조건을 `expect`에 남긴다.
- 트리 대조(`compareTree`)는 지금 `expect` 줄에서만 찍힌다. `cli.mjs`는 `expectAnyOf`에서 찾은 기록에도 `currentTree`를
  이미 구한다 — `cli.mjs`는 바꾸지 않는다.
- `rerunFor`는 `commandKey`가 있는 형제 변형을 나열하고 해당 없음 계층을 표시한다 — 새 변형 `baseline`에
  `rerunsLayerCommands: true`를 주면 최종 검증과 같은 명령 목록이 나온다.
- 프로파일 `commands`: `test.unit` · `test.integration` · `test.e2e`(`test.ui` 없음), `packs: []`.

## 무엇이 바뀌는가

| 영역 | 파일 |
|---|---|
| 흐름 | `workflows/change.yaml` · `bugfix.yaml` · `change-light.yaml` · `bugfix-light.yaml` |
| 어휘 · 변형 | `packages/manifest-contracts/vocabulary.json` · `capabilities/test-execution/capability.yaml` |
| 순수 함수 | `tooling/briefing/baseline.mjs`(새) · `tooling/briefing/refreeze.mjs`(새) · `tooling/briefing/record.mjs` |
| 안내 · 기록 | `tooling/briefing/step.mjs` · `tooling/briefing/record-cli.mjs` |
| 게이트 · 역할 · 운영 | `workflows/gates/require-test-evidence.md` · `require-red-evidence.md` · `capabilities/test-execution/agents/test-runner.md` · `capabilities/review/agents/review.md` · `capabilities/implementation/agents/implementation.md` · `docs/operations.md` · `packs/packs.yaml` |
| 생성물 | `.claude/**` · `.codex/**` (`npm run generate`) |
| 문서 | `documentation-impact` 절 |

## 고정하는 계약

### C1. 흐름 — `workflows/*.yaml`

#### C1.1 기준선 단계

네 흐름 모두 `specification` 단계 바로 뒤(파일 순서)에 이 단계를 둔다. 글자 그대로다.

```yaml
  # 기준선 — 첫 구현 전의 트리에서 최종 검증과 같은 명령을 한 번 돌려 실패 목록을 남긴다.
  # 판정 전의 실패가 이 변경이 만든 것인지 가르는 재료다. 결과가 무엇이든 다음으로 간다 (ADR-0085).
  - id: baseline
    capability: test-execution
    variant: baseline
    trigger: automatic
    dependsOn: [specification]
    expect:
      - { evidence: contract-diff, status: recorded, from: specification }
    produces: [test.baseline.completed]
```

그 다음 단계(`change` · `bugfix` · `change-light`의 `logic-scaffold`, `bugfix-light`의 `unit-reproduction`)는
`dependsOn: [baseline]`으로 바꾸고, 지금의 `expect`를 그대로 둔 채 아래 `expectAnyOf`를 더한다.

```yaml
    expectAnyOf:
      - conditions: [{ evidence: test.baseline.result, status: passed, from: baseline }]
      - conditions: [{ evidence: test.baseline.result, status: failed, from: baseline }]
      - conditions: [{ evidence: test.baseline.result, status: errored, from: baseline }]
```

작업 단계 수(Git 단계 제외): `change` 23→24 · `bugfix` 23→24 · `change-light` 14→15 · `bugfix-light` 6→7.
`baseline`의 자리는 네 흐름 모두 2번째(`requirements`가 있는 흐름은 3번째)다 — 정확히는 `specification` 인덱스 + 1.

`bugfix-light.yaml`의 `description` 첫 문장은
「unit 한 계층에서 재현되는 작은 버그를 계약 고정 · 기준선 · 재현 · red · 수정 · green · 판정 일곱 단계로 끝낸다.」로 바꾸고,
`description` 끝에 문장 하나를 더한다:
「계약을 다시 고정했는데 구현이 작업 트리에 남아 있으면 껍데기로 되돌릴 단계가 없어 자격 밖이다 — bugfix를 처음부터 다시 시작한다 (ADR-0085).」

#### C1.2 `baseline-only` 조건 쌍 (규칙)

네 흐름에서 `{ evidence: test.<layer>.result | test.final.result, status: passed, from: X }` 조건마다 `status`만
`baseline-only`로 바꾼 짝을 둔다. `test.*.manual-result`에는 두지 않는다(수동 결과에는 `baseline-only`가 없다).

- 조건이 `expectAnyOf`의 묶음 안에 있으면: 그 묶음 바로 뒤에 같은 묶음을 하나 더 두되 그 조건만 `baseline-only`다.
  묶음에 그런 조건이 둘 이상이면 조합 전부(2ⁿ−1개)를 원래 묶음 뒤에 둔다.
- 조건이 `expect`에 있으면(판정 단계): 그 조건을 `expect`에서 빼 `expectAnyOf`로 옮기고 조합 전부를 묶음으로 둔다.
  다른 `expect` 조건은 `expect`에 남긴다.

적용 자리(바뀌기 전 줄 기준):

| 흐름 | 단계 | 조건 |
|---|---|---|
| change | `ui-scaffold` | unit passed from unit-green |
| change | `integration-design` | ui passed from ui-green |
| change | `e2e-design` | integration passed from integration-green · (moot + integration passed from integration-red) 묶음 |
| change | `review` | unit passed from unit-green · final passed from final-verification |
| bugfix | `ui-scaffold` · `integration-reproduction` · `e2e-reproduction` · `review` | change와 같은 짝(from은 bugfix의 단계 id) |
| change-light | `ui-scaffold` · `review` | unit passed from unit-green · (review) unit · final |
| bugfix-light | `review` | unit passed from unit-green · final passed from unit-green |

`change`의 `review`는 이렇게 된다(`bugfix`도 같다, `expect` 없음).

```yaml
    expectAnyOf:
      - conditions:
          - { evidence: test.unit.result, status: passed, from: unit-green }
          - { evidence: test.final.result, status: passed, from: final-verification }
      - conditions:
          - { evidence: test.unit.result, status: passed, from: unit-green }
          - { evidence: test.final.result, status: baseline-only, from: final-verification }
      - conditions:
          - { evidence: test.unit.result, status: baseline-only, from: unit-green }
          - { evidence: test.final.result, status: passed, from: final-verification }
      - conditions:
          - { evidence: test.unit.result, status: baseline-only, from: unit-green }
          - { evidence: test.final.result, status: baseline-only, from: final-verification }
```

`change-light`의 `review`는 지금 `expect`의 나머지(통합 · E2E 해당 없음 · 승인)를 `expect`에 남기고 위 네 묶음을
`expectAnyOf`로 둔다. `bugfix-light`의 `review`는 나머지 여섯(`red-proof` · `documentation-impact` · 세 `applicability` ·
`approval-record`)을 `expect`에 남기고 unit · final(둘 다 `from: unit-green`)의 네 묶음을 `expectAnyOf`로 둔다.
`change`의 `e2e-design`에서 moot 묶음의 짝은
`[{ moot from integration-red }, { test.integration.result baseline-only from integration-red }]`다.

`review`의 기존 주석(「unit 통과는 빠지지 않는다 …」)은 `expectAnyOf` 위로 옮기고 끝에
「실패가 전부 기준선과 같으면 baseline-only로 열린다 (ADR-0085).」를 더한다.

### C2. 어휘 · 변형

`packages/manifest-contracts/vocabulary.json`:

- signals에 `"test.baseline.completed": { "producedBy": "test-execution#baseline" }` (`test.final.completed` 뒤).
- evidence에 `"test.baseline.result": { "statuses": ["passed", "failed", "errored"] }` (`test.final.result` 앞).
- `test.unit.result` · `test.ui.result` · `test.integration.result` · `test.e2e.result` · `test.final.result`의
  `statuses` 끝에 `"baseline-only"`.

`capabilities/test-execution/capability.yaml`의 `variants`에 `final` 앞으로 더한다(주석 포함).

```yaml
  # 첫 구현 전의 트리에서 최종 검증과 같은 명령을 한 번 돌린다. 판정 전의 실패가 이 변경이
  # 만든 것인지 가르는 재료다. red를 확인하지 않는다 (ADR-0085).
  baseline:
    title: 기준선
    description: >-
      첫 구현 전의 트리에서 러너가 있는 계층의 명령을 전부 한 번 돌리고 실패 목록을 남긴다.
      테스트를 쓰지 않고 red를 확인하지 않는다.
    rerunsLayerCommands: true
    requires: [specification.test-plan]
    produces:
      - test.baseline.completed
    evidence:
      - kind: test.baseline.result
        required: true
        artifactRequired: true
    completion:
      requiresEvidence:
        - test.baseline.result
```

### C3. 실패 항목과 비교 — `tooling/briefing/baseline.mjs` (새, 순수)

실패 항목 글자 모양: `<명령 키>[#<대상>] <실패 종류> <테스트 이름>` — 칸은 공백 하나 이상으로 나눈다.

- 명령 키: 프로파일 `commands`의 키(`test.unit` 등). 정규식 `^[A-Za-z0-9][A-Za-z0-9._-]*(?:#[A-Za-z0-9][A-Za-z0-9._-]*)?$`.
- 실패 종류: 단언 실패면 `assertion`, 예외면 출력에 찍힌 예외 이름 그대로(`TypeError` · `ERR_MODULE_NOT_FOUND`
  등), 시간 초과 `timeout`, 취소 `cancelled`, 모르면 `unknown`. 정규식 `^[A-Za-z_$][A-Za-z0-9_$.]*$`.
  `unknown`은 어떤 항목과도 같지 않다.
- 테스트 이름: 러너가 찍은 전체 이름. 중첩(describe · suite)은 ` > `로 잇는다. 앞뒤 공백을 뺀 나머지 글자 그대로 비교한다.

```js
export const BASELINE_KIND = 'test.baseline.result'
export const BASELINE_ONLY = 'baseline-only'
/** 기준선과 견주는 kind. */
export const COMPARED_KINDS = ['test.unit.result', 'test.ui.result', 'test.integration.result', 'test.e2e.result', 'test.final.result']

/** 항목 한 줄을 읽는다. 모양이 틀리면 null. 앞뒤 공백은 뺀다. 줄 전체 정규식 `^(\S+) +(\S+) +(.+)$`.
 * @param {unknown} text
 * @returns {{key: string, target: string|null, kind: string, name: string, text: string} | null} text는 정규화한 한 줄(칸 사이 공백 하나) */
export function parseFailure(text)

/** 같은 실패인가. 키 · 대상 · 종류 · 이름이 전부 같고 종류가 `unknown`이 아니다. 어느 쪽이 null이면 false. */
export function sameFailure(a, b)

/**
 * 이 실행에서 쓸 수 있는 기준선.
 * - 기준선 단계 = steps에서 capability `test-execution` · variant `baseline`인 첫 단계. 없으면 no-baseline-step.
 * - 「뒤 단계」 = steps 배열에서 기준선 단계보다 뒤에 있고 capability가 `git-operations`가 아닌 단계.
 * - 경계 = evidence(파일 순서)에서 뒤 단계의 첫 기록의 위치. 없으면 끝.
 * - 기준선 기록 = 경계보다 앞의 `test.baseline.result`(step = 기준선 단계) 가운데 마지막. 경계 앞에는 없고 뒤에만 있으면 late, 아예 없으면 missing.
 * - status가 failed가 아니면 not-failed(detail = status). failures가 없거나 읽히는 항목이 하나도 없으면 no-failures.
 * @param {Array<object>} steps 흐름의 steps
 * @param {Array<object>} evidence 증거 레코드(파일 순서)
 * @returns {{ok: true, step: string, record: object, failures: Array<ReturnType<typeof parseFailure>>, ignored: number}
 *   | {ok: false, problem: 'no-baseline-step'|'missing'|'late'|'not-failed'|'no-failures', step?: string, detail?: string}}
 *   ignored = 모양이 틀려 버린 항목 수
 */
export function baselineOf(steps, evidence)

/** 레코드의 failures를 기준선과 견준다. 원래 글자를 돌려준다. 모양이 틀린 항목은 unmatched다.
 * @returns {{matched: string[], unmatched: string[]}} */
export function compareWithBaseline(record, baseline)

/**
 * 기록 명령이 이 레코드를 적기 전에 본다. 부수효과 없음.
 * @param {{record: object, steps: Array<object>, evidence: Array<object>}} input
 * @returns {{problems: Array<{problem: string, detail?: string}>, notices: string[]}}
 */
export function checkBaselineRecord(input)

/** baselineOf 실패의 한국어 한 줄. */
export function baselineProblemText(result)
```

`checkBaselineRecord` 규칙(위에서부터, 문제는 모은다):

| 조건 | 결과 |
|---|---|
| `failures`의 항목이 `parseFailure`로 null | problem `failure-malformed`, detail = 그 항목 |
| `failures`가 있는데 kind가 `BASELINE_KIND` · `COMPARED_KINDS` 밖이거나 status가 `failed` · `baseline-only`가 아니다 | problem `failures-not-allowed`, detail = `<kind>: <status>` |
| kind가 `BASELINE_KIND`이고 뒤 단계의 기록이 이미 있다 | problem `baseline-late`, detail = 그 첫 기록의 단계 id |
| kind가 `BASELINE_KIND` · status `failed`인데 `failures`가 없다 | notice `알림: 기준선이 failed인데 --failure가 없다 — 뒤 단계가 견줄 목록이 없어 baseline-only를 적을 수 없다` |
| status `baseline-only`인데 `failures`가 없다 | problem `baseline-only-without-failures` |
| status `baseline-only`이고 `baselineOf`가 ok가 아니다 | problem `baseline-unusable`, detail = `baselineProblemText` |
| status `baseline-only`이고 unmatched가 있다 | problem `not-in-baseline`, detail = unmatched를 ` · `로 이음 |
| COMPARED_KINDS · status `failed` · `failures`가 있고 기준선이 ok이며 전부 matched | notice `알림: 실패가 전부 기준선에 있다 — baseline-only로 적을 수 있다` |

`baselineProblemText` 글자:

| problem | 글자 |
|---|---|
| no-baseline-step | `이 흐름에 기준선 단계가 없다` |
| missing | `기준선 기록이 없다` |
| late | `기준선이 다음 단계의 기록보다 늦게 적혔다` |
| not-failed | `기준선이 failed가 아니다 (<detail>)` |
| no-failures | `기준선에 실패 목록이 없다` |

### C4. 레코드 모양 — `tooling/briefing/record.mjs`

- `FIELDS` = `['kind', 'status', 'step', 'workflow', 'summary', 'tree', 'artifact', 'artifacts', 'failures', 'producedBy']`.
- `buildRecord(input)`: `input.failures`가 배열이면 문자열만 · 앞뒤 공백 제거 · 빈 값 제거 · 처음 나온 순서로 중복 제거 한
  목록이 비어 있지 않을 때 `failures`로 둔다. 그 밖의 동작은 그대로.
- `parseRecordArgs`: `VALUE_FLAGS`에 `--failure`를 더한다. 건(`--and`로 나뉜 구간)마다 `failures`를 모아,
  비어 있지 않을 때만 entry에 `failures: string[]`를 둔다(없으면 키 자체가 없다 — 기존 테스트의 entry 모양 유지).
- `renderRecord`는 바꾸지 않는다(배열은 이미 블록 목록으로 쓰고 글자는 `scalar`가 따옴표 친다).
- `REFUSAL`에 더한다.

| problem | 글자 |
|---|---|
| failure-malformed | `` (d) => `--failure 값의 모양이 틀렸다 — "<명령 키>[#<대상>] <실패 종류> <테스트 이름>" (${d})` `` |
| failures-not-allowed | `` (d) => `--failure는 ${d} 에 붙일 수 없다 — test.baseline.result · test.<layer>.result · test.final.result의 failed · baseline-only에만 붙인다` `` |
| baseline-only-without-failures | `() => 'baseline-only는 실패 목록이 있어야 한다 — 실패마다 --failure를 붙인다'` |
| baseline-unusable | `` (d) => `기준선과 견줄 수 없다 — ${d}. 실패를 failed로 적는다` `` |
| not-in-baseline | `` (d) => `기준선에 없는 실패가 있다 — ${d}. failed로 적는다` `` |
| baseline-late | `` (d) => `기준선은 다음 단계의 기록보다 먼저 있어야 한다 — 이미 ${d} 단계의 기록이 있다` `` |

### C5. 기록 명령 — `tooling/briefing/record-cli.mjs`

- 건마다 `buildRecord`에 `failures`를 넘긴다.
- 건마다 `checkRecord` 뒤에 `checkBaselineRecord({record, steps: 흐름의 steps, evidence: 지금 증거 파일의 레코드})`를 부른다.
  `--and`의 앞선 건은 아직 파일에 없으므로 `evidence`에 넣지 않는다(지금 파일 기준).
- problems가 하나라도 있으면 기존 거절과 같이: 아무것도 적지 않고, `REFUSAL` 글자를 stderr에 찍고, 종료 코드 1.
  여러 건이면 기존 여러 건 거절 모양을 따른다.
- notices는 기록이 성공했을 때 stdout에 기존 알림들 뒤에 한 줄씩 찍는다. `--dry-run`에도 찍는다.

### C6. 다시 고정 뒤 red — `tooling/briefing/refreeze.mjs` (새, 순수)

```js
/**
 * 이 red 단계에 다시 고정 뒤의 알림을 낼지.
 * - 구현 단계 = 이 흐름에서 gate에 `require-red-evidence`가 있고, expect/expectAnyOf에 `test.<V>.red-proof`를 `from: stepId`로 적은 단계.
 *   없으면 null. 그 단계의 variant가 V다.
 * - 스캐폴드 변형 = `${V}-scaffold`. capabilities[구현 단계의 capability].variants에 없으면 null.
 *   있는데 이 흐름에 그 variant의 단계가 없으면 scaffoldStep = null (자격 밖).
 * - 다시 고정 = 증거 파일에서 capability `specification`인 단계의 `contract-diff` `recorded` 가운데 마지막(위치 L). 그런 기록이 둘 미만이면 null.
 * - 계기 = 첫 고정(그런 기록 가운데 첫째, 위치 F)보다 뒤이고 L보다 앞에 — F < 위치 < L — (a) 이 단계의 `test.<layer>.red-proof` `confirmed` 또는 (b) 구현 단계의 `changed-files` `recorded`가 있다. 없으면 null.
 * - L보다 뒤에 이 단계의 `test.<layer>.red-proof` `confirmed`가 있으면 null.
 * @param {{steps: Array<object>, stepId: string, capabilities: Record<string, object>, evidence: Array<object>}} input
 * @returns {null | {implementationStep: string, scaffoldStep: string|null}}
 */
export function refreezeRedNoticeOf(input)
```

### C7. 단계 안내 — `tooling/briefing/step.mjs`

`buildStepBriefing`이 키 셋을 더한다(해당 없으면 `null`).

- `baselineFailures`: 이 단계의 capability가 `test-execution`이고 variant가 `baseline`이 아니며 `baselineOf`가 ok이고
  failures가 있으면 `{step, entries: string[], total: number, artifact: string|null}`(entries는 앞 20개의 `text`).
- `baselineComparisons`: 이 단계의 `expect` · `expectAnyOf` 조건이 찾은 기록 가운데 status `baseline-only`인 것마다
  `{evidence, from, rows: Array<{text, matched: boolean}>}`. 기준선이 ok가 아니면 rows 전부 matched false.
- `refreezeRedNotice`: `refreezeRedNoticeOf`의 결과.

`staleMarkOf`: `found.kind === 'test.baseline.result'`면 `null`. `staleNoticeOf`의 레코드 순회에서
`test.baseline.result` 기록은 `approval-record`처럼 건너뛴다(ADR-0080을 이 kind에 한해 좁힌다).

렌더(`renderStepBriefing`) — 글자 그대로, 앞의 두 칸 들여쓰기는 기존 `bullet`이다.

**A. 기준선의 실패** — `rerun` 묶음 뒤, 「이 계층의 규약」 앞.

```text

기준선의 실패  (from: baseline · 3건)
  · test.unit assertion contracts > 계산이 맞다
  · …
  · 테스트 이름과 실패 종류가 둘 다 같은 실패만 기준선의 실패다 (ADR-0085)
  · red 판정에서 이 실패는 빼고 본다
  · 실패가 전부 이 목록에 있으면 결과를 baseline-only로 적고, 실패마다 --failure "<명령 키>[#<대상>] <실패 종류> <테스트 이름>"을 붙인다
  · 이 목록에 없는 실패가 하나라도 있으면 failed다
```

머리 줄의 `baseline`은 기준선 단계 id, `3건`은 total. total이 20을 넘으면 항목 20줄 뒤에
`  · … 외 <total−20>건 — <artifact>`(artifact가 없으면 ` — <artifact>` 없이).

**B. 기준선과 견준 결과** — 「먼저 있어야 하는 것」 묶음 바로 뒤.

```text

기준선과 견준 결과
  · test.final.result (from: final-verification) — 실패 2건
          ✓ test.unit assertion a > b
          ⚠ 기준선에 없다 — test.e2e TypeError c
```

이 단계의 capability가 `review`면 마지막에
`  · ⚠가 있거나 원본에 여기 없는 실패가 있으면 판정은 failed다. 기준선의 실패는 후속 항목으로 싣는다 (ADR-0085)`.

**C. 다시 고정 뒤 red** — `noticeLinesOf(b)` 바로 뒤.

스캐폴드 단계가 있을 때:

```text

⚠ 계약을 다시 고정한 뒤의 red다
  · <구현 단계> 의 구현이 작업 트리에 남아 있으면 테스트가 첫 실행부터 통과한다 — 그것은 red가 아니다
  · 남은 구현 때문에 rejected면 테스트 설계로 되돌리지 않는다. <스캐폴드 단계> 단계를 다시 돌려 껍데기로 돌린 뒤 이 단계를 다시 한다 (ADR-0085)
  · 절차는 docs/operations.md 1.4.1에 있다 — 구현을 실행 폴더에 패치로 남기고, 껍데기로 되돌리고, red를 확인하고, 패치를 계약과 견주어 다시 적용한다
```

스캐폴드 단계가 없을 때(scaffoldStep null): 첫 두 줄은 같고 셋째 줄부터
`  · 이 흐름에는 구현을 껍데기로 되돌릴 단계가 없다 — 자격 밖이다. 스캐폴드 단계가 있는 흐름으로 처음부터 다시 시작한다 (ADR-0085)` 한 줄.

**D. `expectAnyOf`의 트리 대조** — 성립한 묶음(✓)의 조건 가운데 찾은 기록의 kind가 `TREE_KINDS`이면, 그 묶음 줄 바로
아래(무효 표시 줄 앞)에 `expect` 줄과 같은 판정 글자를 `          <evidence> — ` 머리로 찍는다.
`same` → `✓ 지금 작업 트리에서 나온 것이다`, `different` → `⚠ 지금 작업 트리와 다른 트리에서 나왔다 — 그 뒤에 무엇인가 바뀌었다. 그 단계부터 다시 한다 (ADR-0043)`,
`missing` → `⚠ tree가 없다 — 어느 트리의 것인지 대조할 수 없다`, 구하지 못함 → `⚠ 지금 작업 트리를 구하지 못해 대조하지 않았다 — <오류>`.

**E. 기준선 단계의 「다시 돌릴 명령」** — variant가 `baseline`이면 마지막 줄(「어느 트리에서 돌렸는지는 …」) 대신 두 줄:

```text
  · 첫 구현보다 먼저 기록한다 — 다음 단계의 기록이 생긴 뒤에는 기록 명령이 거절한다 (ADR-0085)
  · 실패가 있으면 failed로 적고 실패마다 --failure "<명령 키>[#<대상>] <실패 종류> <테스트 이름>"을 붙인다
```

### C8. 게이트 · 역할 · 운영 문서

글자 그대로 넣는 문장(단위 · e2e 테스트가 포함 여부를 단언한다).

**`workflows/gates/require-test-evidence.md`**

- 「소비 증거」의 `` `test.final.result` · `` 뒤에 `` `test.baseline.result` · ``를 더한다.
- 최종 검증 표에 두 줄(`failed · errored` 줄 앞):
  - `| `test.final.result: baseline-only`이고 그 `tree`가 판정 대상 트리와 같다 | 통과. 실패가 전부 기준선과 같다 — 판정 역할이 기준선과 견준 결과를 본다 (ADR-0085) |`
  - `| 기준선과 최종 검증의 원본 첫 줄 `# 명령:`이 다르다 | **차단.** 같은 명령의 실패가 아니다 |`
- 표 아래 문단: `baseline-only`는 기록 명령이 실패 목록을 기준선(`test.baseline.result`)과 견주어 전부 같을 때만 받는다. 같다는 것은 명령 키 · 대상 · 실패 종류 · 테스트 이름이 다 같다는 것이다. 계층 결과(`test.<layer>.result`)의 `baseline-only`도 같다 (ADR-0085).

**`workflows/gates/require-red-evidence.md` 「차단 시」** — 둘째 문단 뒤에 한 문단:
`예외가 하나 있다. 계약을 다시 고정한 뒤 이미 있던 구현이 작업 트리에 남아 테스트가 첫 실행부터 통과해 `rejected`면, 고칠 곳은 테스트가 아니다. 그 계층의 스캐폴드 단계로 되돌려 껍데기로 돌린 뒤 red를 다시 확인한다. 스캐폴드 단계가 없는 흐름은 자격 밖이다 — 스캐폴드 단계가 있는 흐름으로 처음부터 다시 시작한다. 절차는 `docs/operations.md` 1.4.1에 있다 (ADR-0085).`

**`capabilities/test-execution/agents/test-runner.md`** (이웃 capability id · 단계 id를 쓰지 않는다)

- 2절의 「실패가 여럿이면 …」 문단 뒤:
  `단계 안내에 「기준선의 실패」 묶음이 있으면 그 목록과 같은 실패는 red 판정에서 빼고 남은 실패로 판정합니다 (ADR-0085). 남은 실패가 없으면 첫 실행부터 통과한 것과 같습니다.`
- 「`rejected`면 되돌린다 …」 문단 뒤:
  `예외가 하나 있습니다. 계약을 다시 고정한 뒤 이미 있던 구현이 작업 트리에 남아 첫 실행부터 통과했으면 `summary`에 「첫 실행부터 통과 — 남은 구현」이라고 적습니다. 고칠 곳은 테스트가 아니라 작업 트리입니다 — 스캐폴드 단계로 되돌린다고 반환에 적습니다 (ADR-0085).`
- 3절 끝(3.1 앞)에 문단:
  `실패가 전부 단계 안내의 「기준선의 실패」 목록에 있으면 `failed` 대신 `baseline-only`로 적고, 실패마다 `--failure "<명령 키>[#<대상>] <실패 종류> <테스트 이름>"`을 붙입니다. 실패 종류는 단언 실패면 `assertion`, 예외면 출력에 찍힌 예외 이름 그대로입니다. 테스트 이름은 러너가 찍은 전체 이름이고 중첩은 ` > `로 잇습니다. 하나라도 목록에 없으면 `failed`입니다 (ADR-0085).`
- 새 절 `## 3.3 기준선` (3.2 뒤, 4 앞):

  ```markdown
  ## 3.3 기준선

  첫 구현 전에 한 번 부릅니다. 판정 전의 실패가 이 변경이 만든 것인지 가를 재료를 남깁니다 (ADR-0085).

  - 「다시 돌릴 명령」을 최종 검증과 똑같이 전부 돌립니다. 테스트를 고치지 않고 red를 확인하지 않습니다.
  - 결과를 `test.baseline.result`로 적습니다. 다 통과하면 `passed`, 실패가 있으면 `failed`, 돌지 못했으면 `errored`입니다.
  - `failed`면 실패마다 `--failure`를 붙입니다. 모양은 3절과 같습니다. 목록이 없으면 뒤 단계가 견줄 수 없습니다.
  - 다음 단계의 기록보다 먼저 적습니다. 늦으면 기록 명령이 거절합니다.
  ```

**`capabilities/review/agents/review.md`** — 3번의 `test.final.result` 항목 뒤에 항목:
`   - `test.final.result` · `test.unit.result`가 `baseline-only`면 실패가 전부 기준선과 같다는 뜻입니다. 이 단계의 안내가 「기준선과 견준 결과」를 보입니다. ⚠가 있거나 원본에 그 목록에 없는 실패가 있으면 `failed`로 판정합니다. 아니면 기준선의 실패를 후속 항목으로 싣습니다 (ADR-0085).`

**`capabilities/implementation/agents/implementation.md`** — 5번 목록(변형) 끝, 「UI 구현에서는:」 앞에 문단:
`   계약을 다시 고정한 뒤 껍데기 변형으로 다시 불렸으면, 이미 있던 구현을 실행 폴더에 패치로 남긴 것을 확인한 뒤에만 그 구현을 껍데기로 되돌립니다. 패치가 없으면 되돌리지 않고 멈춥니다. 동작 변형으로 다시 불렸으면 그 패치를 다시 고정한 계약과 견주어 다시 적용합니다 (ADR-0085).`

**`docs/operations.md`**

- 1.1의 `bugfix-light` 목록 마지막 항목 앞에 항목:
  `- 계약을 다시 고정했는데 구현이 작업 트리에 남아 있으면 자격 밖이다. 껍데기로 되돌릴 단계가 없다 (ADR-0085).`
- 1.2(흐름 단계 설명 절) 끝에 문단:
  `**기준선.** 계층 단계가 있는 네 흐름은 계약 고정 바로 뒤의 `baseline` 단계가 최종 검증과 같은 명령을 한 번 돌려 실패 목록을 남긴다. 계층 green과 최종 검증의 실패가 전부 그 목록과 같으면 `baseline-only`로 적고 판정 단계가 열린다. 같다는 것은 명령 키 · 대상 · 실패 종류 · 테스트 이름이 다 같다는 것이다. 새 실패가 하나라도 있으면 지금처럼 막힌다 (ADR-0085).`
- 1.4 표에 줄(「테스트가 돌지 않음·red rejected」 줄 바로 뒤):
  `| 다시 고정 뒤 red rejected — 남은 구현으로 첫 실행부터 통과 | `implementation` (스캐폴드 단계로 — 1.4.1) |`
- 1.4.1 끝(「계약이 모호해서 …」 문단 뒤)에 소절:

  ```markdown
  **다시 고정한 뒤의 red.** 계약을 다시 고정했는데 앞서 만든 구현이 작업 트리에 남아 있으면 테스트가 첫 실행부터
  통과해 red가 `rejected`로 난다. 고칠 곳은 테스트가 아니다. 넷을 차례로 한다 (ADR-0085).

  1. 구현을 패치로 남긴다 — `.harness/runs/<runId>/<구현 단계 id>-prior.patch`. 추적되는 파일은
     `git diff HEAD -- <파일>`, 추적되지 않는 파일은 `git diff --no-index -- /dev/null <파일>`로 같은 파일에 덧붙인다.
     `git stash`를 쓰지 않는다.
  2. 스캐폴드 단계를 다시 부른다. 껍데기 변형이 구현을 껍데기로 되돌리고, 기록에 패치를 `--artifact`로 하나 더 준다.
  3. red 단계를 다시 돌려 새 `red-proof`를 적는다. 다시 고정 전의 red는 이어받지 않는다.
  4. 구현 단계가 패치를 다시 고정한 계약과 견주어 다시 적용한다.

  스캐폴드 단계가 없는 흐름(`bugfix-light`)은 자격 밖이다 — `bugfix`를 처음부터 다시 시작한다.
  ```

**`packs/packs.yaml` `base.routing`** — 「테스트가 돌지 않음·red 판정 rejected」 줄 바로 뒤:

```yaml
    - symptom: 다시 고정 뒤 red 판정 rejected — 남은 구현으로 첫 실행부터 통과
      owner: implementation
      exception: 테스트를 고치지 않는다. 구현을 패치로 남기고 스캐폴드 변형으로 껍데기로 되돌린다. 스캐폴드 단계가 없는 흐름은 자격 밖이다.
```

### C9. 생성물

`npm run generate`만 돌린다. `.claude/` · `.codex/`를 손으로 고치지 않는다. 바뀌는 명령 파일: 네 흐름의 명령 문서(단계 수 ·
`bugfix-light` 설명)와 역할 문서 사본.

### C10. 문서 — `documentation` 단계

「documentation-impact」 절의 목록.

### 코드 규칙 (AC8)

- `tooling/` 코드와 테스트에 이력 서술 · PR 번호 · 결정 이유 문단을 주석으로 쓰지 않는다. JSDoc은 무엇을 받고 무엇을 돌려주는지만.
- 역할 문서(`capabilities/*/agents/*.md`)에는 이웃 capability의 id와 단계 id를 적지 않는다(`baseline` · `logic-scaffold` ·
  `test-design` · `implementation` 등을 역할 문서 본문에 쓰지 않는다 — 자기 capability의 변형 id는 예외).
- 문서(`docs/**/*.md` · `README.md`)와 `tooling/**/*.mjs`에 리뷰 봇 업체 이름을 적지 않는다.
- YAML 주석은 위 C1 · C2 글자 그대로만 더한다.

## 작업 단위와 병렬화

계약이 고정됐으므로 아래 묶음은 서로 기다리지 않는다(같은 파일을 둘이 고치지 않는다).

| 묶음 | 파일 | 기대는 것 |
|---|---|---|
| P1 흐름 · 어휘 | C1 · C2 | 없음 |
| P2 순수 함수 | `baseline.mjs` · `refreeze.mjs` · `record.mjs` | C3 · C4 · C6 시그니처 |
| P3 안내 | `step.mjs` | P2의 export 이름 |
| P4 기록 명령 | `record-cli.mjs` | P2의 export 이름 |
| P5 문서 문장 | C8의 md · `packs.yaml` | 없음 |
| P6 ADR · README 등 | documentation-impact 목록 | 없음 |

### 어느 단계가 어느 파일을 고치는가

| 단계 | 파일 |
|---|---|
| `logic-scaffold` | `baseline.mjs` · `refreeze.mjs`를 export만 있는 껍데기로(함수는 `undefined`/빈 값을 돌려준다), `record.mjs`는 그대로 |
| `logic` | P1 · P2 · P3 · P5 전부 |
| `integration-implementation` | `record-cli.mjs` |
| `e2e-implementation` | `npm run generate`(생성물) — 이 단계 전에는 돌리지 않는다 |
| `documentation` | P6 |

## test-plan

### 작업 단위별 responsibility

| 단위 | responsibility |
|---|---|
| `baseline.mjs` | 실패 항목을 읽고, 쓸 수 있는 기준선을 고르고, 레코드를 기준선과 견주고, 기록 가능 여부를 판정한다 |
| `refreeze.mjs` | red 단계에 다시 고정 뒤 알림을 낼지와 되돌릴 스캐폴드 단계를 정한다 |
| `record.mjs` | `failures` 필드와 `--failure` 인자, 거절 글자 |
| `step.mjs` | 묶음 A–E를 만들고 찍는다. 기준선 기록을 무효 표시에서 뺀다 |
| `record-cli.mjs` | 기준선 판정으로 거절 · 알림한다 |
| 흐름 YAML · 어휘 | 기준선 단계와 `baseline-only` 조건 쌍 |

### layers

| 층 | 판정 | 사유 |
|---|---|---|
| unit | required | 동작 변경이다. 판정 · 비교 · 모양은 전부 순수 함수다 |
| ui | not-applicable | 화면이 없다. 프로파일에 `test.ui`가 없고 `packs: []` |
| integration | required (`applicable`) | 아래 「통합 계층 판정」 |
| e2e | required (`applicable`) | 아래 「E2E 계층 판정」 |

targets: 프로파일이 대상별 명령을 선언하지 않았다 — 계층마다 그 명령 하나다.

### pureFunctions

| 모듈 · export | 입력 | 출력 | 오류 | 부수효과 |
|---|---|---|---|---|
| `baseline.mjs` `parseFailure` | 문자열 | 항목 또는 null | 던지지 않는다 | 없음 |
| `baseline.mjs` `sameFailure` | 항목 둘 | boolean | 던지지 않는다 | 없음 |
| `baseline.mjs` `baselineOf` | steps · evidence | ok 또는 problem | 던지지 않는다(배열 아님 → missing/no-baseline-step) | 없음 |
| `baseline.mjs` `compareWithBaseline` | record · baselineOf 결과 | matched/unmatched | 던지지 않는다 | 없음 |
| `baseline.mjs` `checkBaselineRecord` | record · steps · evidence | problems/notices | 던지지 않는다 | 없음 |
| `baseline.mjs` `baselineProblemText` | baselineOf 결과 | 문자열 | — | 없음 |
| `refreeze.mjs` `refreezeRedNoticeOf` | steps · stepId · capabilities · evidence | null 또는 객체 | 던지지 않는다 | 없음 |
| `record.mjs` `buildRecord` · `parseRecordArgs` | C4 | C4 | 기존과 같다 | 없음 |
| `step.mjs` `staleMarkOf` | 기존 | 기준선 기록이면 null | — | 없음 |

### unit — `tooling/validators/contracts.test.mjs`

테스트 이름 앞머리 `br U<n>:`. 단언 대상만 적는다.

| id | 단언 |
|---|---|
| br U1 | `parseFailure`: 정상(대상 없음 · 있음 · 이름에 공백과 ` > `) · 칸 부족 · 키/종류 정규식 위반 · 비문자열 → null · 칸 사이 공백 여럿을 하나로 정규화한 `text` |
| br U2 | `sameFailure`: 넷 다 같음 → true · 하나라도 다름 → false · 종류 `unknown` → false · null → false |
| br U3 | `baselineOf`: no-baseline-step · missing · late(기준선이 `logic-scaffold` 기록 뒤) · not-failed(passed, detail) · no-failures · ok(failures · ignored) · git 단계 기록은 경계가 아니다 · 같은 단계 두 기록이면 경계 앞의 마지막 |
| br U4 | `compareWithBaseline`: matched/unmatched 원래 글자 · 모양 틀린 항목은 unmatched · 기준선 not ok면 전부 unmatched |
| br U5 | `checkBaselineRecord`: C3 표의 줄마다 하나씩(problem 이름 · detail · notice 글자) |
| br U6 | `baselineProblemText` 다섯 글자 |
| br U7 | `buildRecord`의 `failures` 정규화 · FIELDS 순서(`artifacts` 뒤 `producedBy` 앞) · `renderRecord`가 따옴표 친 블록 목록 · `appendRecord` 왕복 |
| br U8 | `parseRecordArgs`: `--failure` 반복 · `--and` 건별 분리 · 없으면 entry에 `failures` 키 없음 · 값 없음 → missing-value |
| br U9 | `REFUSAL` 여섯 글자 |
| br U10 | 흐름 구조: 네 흐름의 `baseline` 단계 모양(C1.1 글자) · 자리(`specification` 인덱스+1) · 다음 단계 `dependsOn: [baseline]` · 세 묶음 · 작업 단계 수 24/24/15/7 · `review.yaml`에는 없음 |
| br U11 | 짝 규칙: 네 흐름의 모든 단계에서 `test.<layer>.result`/`test.final.result` `passed` 조건을 담은 묶음마다 `baseline-only` 짝 묶음이 있고, `expect`에는 그런 조건이 없다. 판정 단계의 네 묶음(C1.2 글자)과 `expect`에 남은 조건 |
| br U12 | 어휘: `test.baseline.result` statuses · 다섯 kind의 `baseline-only` · 신호 `test.baseline.completed` · capability `baseline` 변형 글자(C2) |
| br U13 | `staleMarkOf`가 기준선 기록에 null · `staleNoticeOf`가 기준선 기록을 다시 적힌 단계로 세지 않는다 |
| br U14 | `refreezeRedNoticeOf`: 구현 단계 없음 → null · 스캐폴드 변형 없음(integration) → null · 다시 고정 하나뿐 → null · 계기 (a) · (b) · 첫 고정 앞의 confirmed만 있음 → null · 다시 고정 뒤 confirmed → null · 흐름에 스캐폴드 단계 없음 → scaffoldStep null(bugfix-light 모양) |
| br U15 | `buildStepBriefing` + `renderStepBriefing`: 묶음 A(20개 넘는 경우 포함) · B(review 꼬리 줄 유무) · C(두 모양) · D(✓ 묶음의 `test.final.result` same/different/missing) · E(기준선 단계 마지막 두 줄, 다른 rerun 단계에는 없음) 글자 |
| br U16 | 문서 글자: C8의 문장이 각 파일에 있다 · 역할 문서 셋에 `baseline` · `logic-scaffold` · `test-design` 글자가 없다 · `packs.yaml` routing 줄 |
| br U17 | 코드 규칙: `baseline.mjs` · `refreeze.mjs`에 `ADR-` · `#<숫자>` · 리뷰 봇 이름 주석이 없다 |

기존 단언의 기대값 갱신(위 변경 때문에만): `contracts.test.mjs`의 단계 수(4645 부근 U9: 23→24 · 23→24 · 14→15 · 6→7),
자리(4659–4661), `review.expect` 단언(4984 부근, 5592–5614, bl U10 · bl U11의 `BL_REVIEW_EXPECT` · 자리 6/6 → 7/7 · 단계 id 목록에
`baseline`). 이것 말고 깨지는 기존 단언은 계약 불일치로 보고한다.

다시 고정 1에서 더한 기대값 갱신(`unit-design`이 한다 — 글자는 지금 작업 트리에서 돌려 본 출력이다):

| 테스트(지금 줄) | 바뀌는 기대값 |
|---|---|
| `change-light의 unit · ui 단계는 change와 선언이 같다`(5569) | `layered.length` 10 → 11. 늘어난 하나는 `baseline`이고 `change`의 것과 같다(나머지 루프는 그대로 통과한다) |
| U22 `트리 대조 줄과 낡음 줄이 …`(9375) | `review`의 조건이 `expectAnyOf`로 옮겨 「✓ 있다 — 최종 통과」 줄이 없다. 첫 묶음(`test.unit.result = passed … 그리고 test.final.result = passed …  ✓`로 끝나는 줄)을 찾고, 그 다음 세 줄이 차례로 `            test.final.result — <트리 판정>` · `            test.unit.result — ${renderStaleMark(LOGIC_MARK('unit-green'))}` · `            test.final.result — ${renderStaleMark(LOGIC_MARK('final-verification'))}`다(들여쓰기 12칸). 트리 판정 글자 셋(different 접두 · same · missing)은 지금과 같다. 한 묶음 안에서는 트리 줄들이 먼저, 낡음 줄들이 그 뒤다(C7.D 「무효 표시 줄 앞」) |
| U24 `실제 change 흐름에서 …`(9418) | `review`의 `staleNotice` = `{ expects: [], anyOf: [[LOGIC_MARK('unit-green'), LOGIC_MARK('final-verification')], [null, null], [null, null], [null, null]], rerun: ['unit-green', 'final-verification'], judge: true }`. 나머지 단언은 그대로 |
| bl U3(12258) | `test.final.result`의 `statuses` = `['passed', 'failed', 'errored', 'baseline-only']` |
| bl U4(12290) | `statusLine` = `` `  ${''.padEnd(24)}  status: passed · failed · errored · baseline-only` `` |
| `생성된 명령 본문의 단계 수가 단계 안내의 분모와 같다`(5898) | unit 파일에서 **뺀다**. 본문을 바꾸지 않고 `mirror.e2e.test.mjs`로 옮긴다 — 아래 br E4 |

U24의 `null`은 결함이 아니다. `staleNoticeOf`의 `anyOf`는 `expectAnyOf`와 같은 모양(묶음마다 조건 수만큼)이고, 성립하지 않은
묶음의 칸은 `null`이다 — 기존 U18의 `anyOf: [[BUILD_MARK], [null]]`과 같은 규칙이다. 네 묶음 가운데 성립한 것은 첫 묶음뿐이라
나머지 세 묶음 × 두 조건 = `null` 여섯이다.

5898 테스트를 옮기는 까닭: 그 테스트는 커밋된 생성물(`.claude/commands/*.md`)을 읽는다 — 프로파일이 E2E 계층에 준 설명
(「커밋된 생성물을 읽는다」)과 같다. 이 실행은 `npm run generate`를 E2E red를 확인한 뒤(`e2e-implementation`)에만 돌리므로
unit에 두면 `unit-green`이 생성 전이라 통과할 수 없다. E2E 파일로 옮기면 `e2e-red`에서 red, `e2e-implementation` 뒤에 green이다.

### ui

해당 없음 — 화면이 없다.

### integration — `tooling/validators/generation-failure.test.mjs`

`br I<n>:`. 임시 실행 폴더에서 실제 `npm run record` · `npm run step` 자식 프로세스를 돌리고 stdout · stderr · 종료 코드 ·
`evidence.yaml`을 본다. 이 스위트는 오래 걸리므로 여섯 개로 묶는다.

| id | 경계 | 단언 |
|---|---|---|
| br I1 (AC1) | record → evidence.yaml → step(review) | 기준선 `failed` + `--failure` 둘 → `final-verification` `baseline-only` + 같은 둘 → `review` 안내가 「expectAnyOf … 성립했다」, 묶음 B 줄 · review 꼬리 줄, `test.final.result — ✓ 지금 작업 트리에서 나온 것이다`, 종료 코드 0 |
| br I2 (AC2) | record 거절 | 기준선에 없는 실패로 `baseline-only` → 종료 1 · `기준선에 없는 실패가 있다 — …` · 파일 그대로. 기준선 없음 · `passed` 기준선에서 `baseline-only` → `기준선과 견줄 수 없다 — …`. 뒤 단계 기록 뒤 기준선 → `기준선은 다음 단계의 기록보다 먼저 …`. `final` `failed`면 review 안내가 「아직 성립한 묶음이 없다」 |
| br I3 (AC3) | step(baseline) · step(unit-red) | 기준선 단계 안내의 rerun 목록 · E 두 줄 · 네 흐름의 머리 줄 자리(`change 3/24` 등). 기준선 실패가 있을 때 `unit-red` 안내에 묶음 A |
| br I4 (AC4) | 옛 기록 | `failures` 없는 옛 `evidence.yaml`(기준선 없이 `passed` 기록들)로 review 안내가 지금처럼 성립 · 옛 `failed`는 막힘 · 기준선 단계에 기록이 없어도 record가 다른 kind를 거절하지 않음 |
| br I5 (나-1) | step(unit-red) | 다시 고정 뒤 red 알림의 두 모양: `change`(`logic-scaffold` 이름) · `bugfix-light`(자격 밖 줄). 새 confirmed 뒤 사라짐 |
| br I6 (D10) | step 무효 표시 | 기준선 뒤 `specification` 재기록 → `logic-scaffold` 안내의 기준선 조건 아래 무효 줄이 없다 |

기존 단언 갱신(위 변경 때문에만): 머리 줄 자리(169–182: `22/24`→`23/25` 등 실제 자리로), 1586 부근, 1709–1816의
`UNIT_OK`/`FINAL_OK` 등 `expect` 줄 기반 review 단언 → `expectAnyOf` 묶음 줄로, bl I1–I3 · I6(설명 · 단계 7개).
픽스처 증거에 기준선 기록이 없어 다음 단계가 열리지 않는 기존 시나리오는 픽스처에 `test.baseline.result passed`를 더한다.

### e2e — `tooling/validators/mirror.e2e.test.mjs`

`br E<n>:`. 커밋된 생성물(`.claude/` · `.codex/`)을 읽는다.

| id | 단언 |
|---|---|
| br E1 | 네 흐름의 명령 문서에 `baseline` 단계가 `specification` 다음에 있고 단계 수가 24/24/15/7이다. `bugfix-light` 명령 문서 설명이 C1.1의 새 첫 문장이다(406 · 419 부근 기존 단언 갱신) |
| br E2 | 생성된 역할 문서 사본(test-runner · review · implementation)에 C8의 문장이 있다 |
| br E3 | 재생성 결과가 커밋과 같다(기존 대조 테스트가 그대로 통과) |
| br E4 | `contracts.test.mjs`에서 옮긴 `생성된 명령 본문의 단계 수가 단계 안내의 분모와 같다` — 이름 · 단언 그대로(네 흐름 이름 목록 · 찾는 글자). 파일 읽기 도우미와 import(`buildStepBriefing` · `parseYaml`)는 그 파일에 맞춘다. `e2e-design`이 옮겨 넣는다 |

### 수용 기준과 계층

| AC | unit | integration | e2e |
|---|---|---|---|
| 1 기준선 → baseline-only로 판정 열림 | U3–U5 · U11 · U15 | I1 | — |
| 2 새 실패 · 기준선 문제 → 막힘 | U5 · U9 | I2 | — |
| 3 네 흐름의 기준선 단계 | U10 · U12 | I3 | E1 · E4 |
| 4 옛 기록 호환 | U7 · U8 | I4 | — |
| 5 다시 고정 뒤 red 절차 · 라우팅 | U14 · U16 | I5 | E2 |
| 6 안내 알림 | U15 | I3 · I5 | — |
| 7 ADR · README | (documentation) | — | — |
| 8 코드 · 문서 규칙 | U16 · U17 | — | — |
| 9 재생성 일치 | — | — | E3 |

껍데기에서 어느 테스트가 red일지는 예상일 뿐이고 계약의 고정 내용이 아니다. 예상과 달라도 계약 고정으로 되돌릴 까닭이 아니다.

## 계층 해당 여부 판정

### 화면 계층 — 해당 없음

프로파일 `commands`에 `test.ui`가 없고 `packs: []`다(`.agent-harness/profile.yaml`을 읽음). 바뀌는 것은 CLI 출력 · YAML · 문서다.

### 통합 계층 판정 — 해당 있음

1. 참. AC1 · AC2 · AC4의 관찰 지점은 `record-cli.mjs`(프로세스) → `evidence.yaml`(파일) → `cli.mjs`/`step.mjs`(프로세스)의
   stdout · 종료 코드다. unit은 순수 함수만 부르고 CLI의 거절 · 종료 코드 · 파일 불변을 보지 못한다.
2. 참. `generation-failure.test.mjs`(프로파일의 통합 계층 파일)가 이미 review 안내의 `expect` 줄 · 무효 표시 · 머리 줄 자리를
   단언한다(169–182 · 1709–1816 · 3295–3506을 읽음). 이 변경이 그 값을 바꾼다.

### E2E 계층 판정 — 해당 있음

1. 거짓에 가깝다 — 사용자의 끝은 생성된 명령 문서인데 unit이 원본 YAML을 본다. 둘째 질문으로 판정한다.
2. 참. `mirror.e2e.test.mjs`(프로파일의 E2E 계층 파일)가 커밋된 `.claude/commands/bugfix-light.md`의 설명 · 단계 수(406 · 419)와
   역할 문서 사본 문장을 단언한다(읽음). 이 변경이 그 입력(흐름 YAML · 역할 문서)을 바꾼다. 변경 파일 가운데
   `workflows/**` · `capabilities/**` · `packages/**` · `packs/**`가 `e2eExemptPaths` 밖이다.

## documentation-impact

`required`. 워크플로(단계 추가) · 통제 어휘(증거 kind · status · 신호) · 기록 명령 옵션 · 라우팅이 바뀐다.

| 문서 | 낡는 것 |
|---|---|
| `docs/adr/0085-baseline-failures-and-red-after-refreeze.md` (새) | 아래 「ADR-0085가 담을 것」 |
| `README.md` | ADR 표에 ADR-0085 줄(ADR-0084 줄 뒤). 레이어 표 Test Execution 줄 「테스트를 실행하고 red 또는 green 증거를 남깁니다.」 → 기준선을 더한 문장 |
| `docs/vocabulary.md` | 증거 kind `test.baseline.result` · status `baseline-only` · 신호 `test.baseline.completed` · `failures` 필드 |
| `tooling/README.md` | 기록 명령 줄(94 부근)에 `--failure` |
| `capabilities/test-execution/README.md` | 변형 목록에 기준선 |
| `docs/walkthrough.md` | 3절의 계층 흐름 그림 앞에 기준선 단계 한 줄 |

`docs/operations.md` · 게이트 문서 · 역할 문서는 테스트가 문장을 단언하므로 `logic` 단계가 C8대로 고친다.
ADR-0084 · ADR-0080의 README 줄은 결정 당시 기록이라 고치지 않는다.

### ADR-0085가 담을 것

- 맥락: 근거 절의 두 실행 사실 · 기존 동작(최종 검증 `failed`면 판정이 안 열림 · 다시 고정 뒤 red의 되돌림이 test-design).
- 결정 1(가-1): 기준선 단계 · 자리 · `--failure` 모양 · 「같은 실패」 정의 · `baseline-only` · 명시 조건 쌍 · 계층 green도 견줌 · red 판정에서 뺌 · 거절 규칙.
- 결정 2(나-1): 네 단계 절차 · 라우팅 예외 · 스캐폴드 없는 흐름은 자격 밖 · 안내 알림 · 기준선의 무효 표시 제외.
- 버린 대안과 이유: 가-0(그대로) · 가-2 · 가-3 · 가-4(일부만 채택 — D7) · 나-0 · 나-2 · 나-3, 그리고 이름만 맞추기 ·
  매처의 묵시적 동등 · 원본 자동 파싱 · 성능 게이트 흉내.
- 비용: 실행당 테스트 실행 1회(전 계층) · 테스트 실행 역할 호출 1회 · 레코드 한 필드.
- 위험: 불안정한 테스트가 기준선과 최종 검증에서 같은 이름 · 종류로 실패하면 덮인다. 판정 역할이 후속 항목으로 싣는 것으로만 완화한다.
- 다시 볼 조건: `baseline-only` 판정 뒤 사람이 덮인 회귀를 찾은 경우 · 기준선 비용이 실행 시간의 큰 몫이 된 경우.
- 관계: ADR-0080(기준선 기록을 무효 표시에서 뺀다 — 좁힌다) · ADR-0084(`bugfix-light` 7단계, 다시 고정 뒤 남은 구현은 자격 밖) ·
  ADR-0050(성능 기준선과 이름만 같고 게이트를 공유하지 않는다).

### 낡지 않는 것으로 확인한 문서

`docs/specs/*`의 다른 계약(정본, 고치지 않음) · `AGENT.md` · `DESIGN.md`(프로젝트 상수 무관).

## 시각 확인

해당 없음 — 화면이 없다.

## 이 실행에 적용 — 다시 고정 1 (2026-12-22)

되돌린 까닭: `unit-green`이 기존 단언 6건 실패(`unit-green.txt`). 6건 모두 위 갱신 목록 밖이었다 — 이번에 목록에 더했다.
C1–C10 · D1–D13 · br U1–U17 · br I1–I6의 글자와 동작은 바뀌지 않는다.

### 기준선 단계 — 이 실행은 기록하지 않는다

확인한 사실(지금 작업 트리):

- 이 실행의 흐름은 이제 작업 단계 24개다(`npm run step -- change logic-scaffold …` 머리 줄 `change 4/24`). 증거 파일에
  `test.baseline.result`가 없고, `logic-scaffold` · `unit-design` · `unit-red` · `logic` · `unit-green`의 기록이 이미 있다.
- `logic-scaffold` 안내의 `expectAnyOf`가 「아직 성립한 묶음이 없다」와 세 묶음 ⚠를 찍는다. `npm run record`는 조건을
  검사하지 않고(`record-cli.mjs`에 조건 대조가 없다), 하네스 어디에도 앞 단계 조건을 막는 검사가 없다(`packages/orchestrator`는
  문서뿐). 판정 단계를 막는 `blockedByJudgement` · `findDocumentationBypass`는 `review`의 `expect`만 읽는데 `change`의
  `review`에는 `expect`가 없다.
- 지금 `npm run record -- change baseline test.baseline.result passed … --dry-run`은 거절하지 않는다 — C5가 아직 구현 전이다
  (`integration-implementation`). 구현 뒤에는 `baseline-late`로 거절한다.

정한 것: 이 실행은 `test.baseline.result`를 적지 않는다. 트리에 구현이 이미 있어 지금 돌리면 「첫 구현 전」(D1)의 기준선이
아니다. 결과:

- 이 실행에서는 `baseline-only`를 쓸 수 없다(`baselineOf` → `missing`). 모든 `test.<layer>.result` · `test.final.result`가
  `passed`여야 다음으로 간다. `review`의 첫 묶음(unit `passed` · final `passed`)으로 판정 단계 조건에 닿는다 — 기준선은 판정
  단계 조건에 들지 않는다.
- `logic-scaffold`를 다시 돌릴 때 안내의 기준선 묶음 ⚠는 이 실행이 그 단계가 생기기 전에 시작해서다. 멈출 까닭이 아니다.

### red를 다시 본다 — §1.4.1 「다시 고정한 뒤의 red」를 이 실행에 적용

`unit-design`이 테스트 파일을 다시 바꾸므로 그 산출에 의존하는 `unit-red`의 red-proof는 무효다(ADR-0080). C8의 절차 3
「다시 고정 전의 red는 이어받지 않는다」에 따라 red를 다시 본다. 구현이 트리에 있으므로 그대로 `unit-red`를 돌리지 않고
절차대로 한다. `unit-red` 안내에는 묶음 C(`logic-scaffold` 이름)가 새 `confirmed`가 적힐 때까지 나온다(D13).

1. `logic-changed-files.txt`의 파일을 `.harness/runs/2026-12-22-baseline-red/logic-prior.patch`로 남긴다. 추적 파일은
   `git diff HEAD -- <파일>`, 추적 안 되는 `baseline.mjs` · `refreeze.mjs`는 `git diff --no-index -- /dev/null <파일>`.
   테스트 파일 · `docs/specs/`는 넣지 않는다.
2. `logic-scaffold` — 그 파일들을 껍데기 상태로(`baseline.mjs` · `refreeze.mjs`는 export만, 나머지는 HEAD). 기록에 패치를
   `--artifact`로 더한다.
3. `unit-design` — 위 「다시 고정 1에서 더한 기대값 갱신」.
4. `unit-red` — 새 `test.unit.red-proof`.
5. `logic` — 패치를 이 계약과 견주어 다시 적용한다. 이번 고정은 코드 계약을 바꾸지 않았으므로 그대로 적용되는 것이 맞다.
6. `unit-green`.

이미 있는 테스트로 견준 것: 지금 트리에서 unit을 돌렸다(`specification-refreeze-unit.txt`) — 1013건 중 1007 통과, 실패는 위
6건과 같은 이름이고 br U는 전부 통과다. 고친 계약의 green 쪽과 맞는다. red는 껍데기 트리에서만 볼 수 있어 이것으로 대신하지 않는다.

## 이 실행에 적용 — 다시 고정 2 (2026-12-22)

되돌린 까닭: `logic`이 알렸다 — C6의 계기 범위를 글자대로 「L보다 앞」 전부로 쓰면 br U14의
`brRed('unit-red', [brRedProof, brCd, brCd]) === null` 단언이 실패한다. 구현은 테스트 쪽(F < 위치 < L)으로 썼다.

정한 것: **테스트가 맞다.** C6 계기 줄과 br U14 줄을 그쪽으로 고쳤다. 까닭 — red 단계는 흐름에서 계약 고정 뒤에 있으므로
첫 고정 앞의 `red-proof` · 구현 `changed-files`는 이 실행의 어느 계약으로 만든 것도 아니다. 그것을 계기로 세면 남은 구현이
없는데도 알림이 난다. 바뀐 것은 이 두 줄뿐이고 다른 C · D · br 항목의 글자와 동작은 그대로다. 테스트 기대도 바뀌지 않는다.

이미 있는 테스트로 견준 것: 지금 트리에서 unit을 돌렸다(`specification-refreeze-2-unit.txt`) — 1012건 전부 통과, br U14 여섯 건
포함. 고친 계약과 테스트 · 구현(`refreeze.mjs`의 `evidence.slice(frozen[0] + 1, last)`)이 서로 맞다. integration은 아직 그 계층
단계 전이라 돌리지 않았다.

### red를 다시 보지 않는다

§1.4.1의 재개 규칙(다시 돌린 단계의 산출에 **의존하는** 하류 증거만 무효)으로 가린다.

- `unit-design` — 테스트 기대가 바뀌지 않으므로 다시 하지 않는다.
- `unit-red`의 `red-proof`(다시 고정 1 뒤, 껍데기 트리에서 확인) — 의존하는 것은 테스트 파일과 껍데기다. 둘 다 이번에 바뀌지
  않는다. 이어받는다. §1.4.1 「다시 고정한 뒤의 red」 네 단계는 남은 구현 때문에 red가 `rejected`날 때의 절차이고, 이번 다시
  고정은 red를 다시 돌릴 까닭을 만들지 않으므로 그 절차에 들지 않는다. 절차 3 「다시 고정 전의 red는 이어받지 않는다」는 red를
  다시 돌리는 경우의 문장이다.
- `logic-scaffold` · `logic` — 구현은 이미 고친 계약대로다. 다시 하지 않는다.
- 안내가 낼 것: `unit-red` 안내의 묶음 C(F와 새 L 사이에 `confirmed`가 있고 새 L 뒤에 없다), `logic` · `unit-green` 안내의
  「무효일 수 있다」 줄. 알림일 뿐이다 — 위 판정으로 의존하지 않는다. 판정 역할은 이 절을 근거로 본다.

다시 돌릴 단계: `unit-green`부터 흐름대로(그 뒤 `ui-scaffold` … `review`). 앞 단계는 다시 돌리지 않는다.

## 가정과 미해결

- 가정: 테스트 실행 역할이 원본에서 실패 종류 · 이름을 옮겨 적을 수 있다(node:test 출력에 이름과 `AssertionError`/예외 이름이 찍힌다).
- 가정: 픽스처에 기준선 기록을 더하는 것은 「위 변경 때문의 기대값 갱신」으로 본다.
- 미해결 없음.

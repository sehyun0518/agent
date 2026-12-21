# 계약: 작은 버그 수정용 흐름 `bugfix-light`를 둔다 (역할 호출 약 10회 → 6회)

- 흐름: `change` · run `2026-12-21-bugfix-light`
- 요구사항: `requirements` 단계가 낸 작업 스펙이다(완결성 `passed`, 추론 없음). 그 파일과 근거가 된 결정 실행
  (`2026-12-19-light-bugfix`)의 폴더는 커밋되지 않으므로 필요한 사실을 아래 「근거」 · 「요구사항」에 옮겨 적었다.
- 앞선 계약과의 관계: [`lean-briefing.md`](lean-briefing.md) · [`e2e-exempt-paths.md`](e2e-exempt-paths.md) ·
  [`flow-entry.md`](flow-entry.md)가 정한 글자와 동작은 그대로다. `docs/specs/`의 다른 문서는 고치지 않는다.
- 언어 · 타입: 바뀌는 코드는 전부 `tooling/`의 ES 모듈(`.mjs`)과 YAML · Markdown이다. TypeScript가 없어
  `tsc --noEmit`을 돌릴 대상이 없다. 계약은 아래의 함수 시그니처(JSDoc 모양) · 글자 · 표다.

## 근거

요청자(저장소 소유자)가 잰 값이다. **이 수치는 저장소에서 확인하지 못했다.** ADR-0084가 그대로 옮긴다.

- 같은 SWE-bench Verified 10과제를 ADR-0083(안내 묶기 · 여러 건 기록 · 반환 상한) 적용 뒤 다시 쟀더니 비용이
  **−1%** 였다. 안내 · 기록 · 반환의 바이트를 줄여도 비용이 거의 줄지 않았다.
- 비용은 **역할 호출 횟수**를 따른다. `bugfix` 흐름의 역할 호출은 과제당 약 10회다(요구사항 · 계약 고정 · 스캐폴드 ·
  재현 테스트 · red · 수정 · green · 문서 · 최종 검증 · 판정).
- ADR-0083의 근거 표에서 버린 대안 2(「light(unit) 9단계 `bugfix-light`」)는 「재측정 뒤 다시 본다」였다. 그 9단계안은
  역할 호출을 10 → 9로만 줄인다. 이 계약의 6단계안은 10 → 6이다.

## 요구사항

수용 기준 9개를 옮긴다(원문 그대로).

1. `workflows/bugfix-light.yaml`이 specification → unit-reproduction → unit-red → logic-fix → unit-green → review 순서의
   6개 작업 단계와 수동 Git 6단계(inspect · commit · push · pr-preview · pr-create · pr-update)를 갖고 requirements ·
   logic-scaffold · ui/integration/e2e 단계 · documentation · final-verification 단계는 없다. 요구사항은 `assumes`에
   있다. `npm run validate`가 통과한다.
2. 자격 4개 중 하나라도 벗어난 상태를 기록하면 review 단계로 전이되지 않는다(전이 조건 미충족을 `npm run step` 출력과
   종료 코드로 확인). 넷 모두 충족하면 전이된다. 이를 확인하는 테스트가 있다.
3. review의 게이트가 `test.final.result`를 요구할 때 이 흐름에서는 그 요구가 흐름 선언 안에서 충족되고, `bugfix` ·
   `change` · `change-light`의 게이트 동작과 단계 목록은 바뀌지 않는다.
4. unit-green 단계가 바꾼 코드와 관련된 테스트를 넓혀 돌리는 것을 요구하는 증거 또는 안내가 있다.
5. ui · integration · e2e 생략 승인 기록이 specification에서 받아지고 review의 전이 조건에 있으며, 이 기록이 없으면
   review로 가지 못한다. ADR-0081의 E2E 승인 면제 동작이 이 흐름에서 테스트로 확인된다.
6. `npm run generate` 뒤 `.claude/` · `.codex/`에 `/bugfix-light` 명령이 다른 흐름과 같은 방식으로 생기고, `flow-entry`
   안내에 bugfix-light 선택 줄이 있으며(「망설여지면 bugfix」 취지), CI의 재생성 대조가 통과한다.
7. README(흐름 목록 · 명령 표 · ADR 표), `docs/operations.md`, `docs/vocabulary.md`, 흐름을 고르는 질문이 있는 문서가
   bugfix-light를 반영한다. 전체 테스트가 통과한다.
8. `docs/adr/`에 ADR-0084가 있고 결정 · 버린 대안 · 까닭 · 대가 3가지 · 다시 볼 조건 2가지 · ADR-0045/0066/0081/0083과의
   관계를 담는다.
9. 규칙 준수: `tooling/` 코드 · 테스트 주석에 이력 · PR 번호 · 결정 이유 문단이 없고, 역할 문서에 이웃 capability id ·
   단계 id가 없으며, `docs/**/*.md` · `README.md` · `tooling/**/*.mjs`에 리뷰 봇 업체 이름이 없다.

측정: 없음(효과 측정은 이 실행 밖).

## 요구사항 밖에서 계약이 정한 것

요구사항이 계약에 맡긴 결정과, 요구사항에 없어 이 계약이 정한 것이다. 「기존 흐름 불변 > 자격 밖 차단의 정확성 >
문서 일관성」 순으로 골랐다. **새 증거 kind와 새 status는 없다.** 워크플로 스키마도 고치지 않는다.

**D1. 자격 넷과 그것을 보는 증거.** 전부 `review`의 `expect`(다른 길이 없는 조건)에 둔다. 이미 있는 kind만 쓴다.

| 자격 | 판정하는 곳 | `review`의 `expect` | 벗어난 상태의 기록 |
|---|---|---|---|
| (가) unit 한 계층 재현 | 계약 고정(테스트 계획의 자격 절) | `test.unit.red-proof = confirmed (from: unit-red)` | `unit-red`의 `test.unit.red-proof rejected` — 첫 실행부터 통과(unit에서 재현되지 않음) |
| (나) 새 모듈 없음 | 계약 고정(테스트 계획의 자격 절) | 같은 줄 — `test.unit.red-proof = confirmed (from: unit-red)` | `unit-red`의 `test.unit.red-proof rejected` — import · 모듈 해석 실패 |
| (다) 문서 영향 해당 없음 | 계약 고정 | `documentation-impact = not-applicable (from: specification)` | `specification`의 `documentation-impact required` |
| (라) ui · integration · e2e 해당 없음 | 계약 고정 | `test.ui.applicability` · `test.integration.applicability` · `test.e2e.applicability` = `not-applicable (from: specification)` 셋 | 셋 중 하나라도 `applicable` |

(가) · (나)를 기계가 보는 증거가 같은 까닭: 스캐폴드 단계가 있는 까닭은 하나뿐이다 — 재현 테스트가 아직 없는 모듈을
import하면 모듈 해석 실패가 나고, 그것은 red가 아니다(ADR-0011). 이 흐름에는 스캐폴드가 없으므로 새 모듈이 필요하면
`unit-red`가 반드시 `rejected`를 적는다. unit에서 재현되지 않으면(첫 실행부터 통과) 역시 `confirmed`일 수 없다.
그래서 `confirmed` 하나가 두 자격의 필요조건이고, 새 kind를 만들 근거가 없다. 판정 자체(무엇을 왜 그렇게 봤는지)는
계약 고정이 테스트 계획의 자격 절에 적는다(C6).

**D2. 새 모듈 여부를 흐름 선언에 적는 자리는 `assumes`다.** `assumes: [requirements.spec, requirements.completed,
implementation.logic-scaffold.completed]`. 스캐폴드의 산출 토큰을 「흐름 밖에서 충족된 전제」로 선언한다 — 새 모듈이
없으니 스캐폴드가 만들 것이 없다는 전제이고, 충족되지 않으면 흐름 안에 되돌릴 곳이 없다(ADR-0014의 `assumes` 뜻 그대로).
검증기 둘이 이 선언을 읽는다(C2). 버린 것: 워크플로 스키마에 새 필드를 두는 것(새 패턴), `implementation#logic` 단계의
전이 조건으로 면제를 가리는 것(모든 흐름의 `logic` 단계가 이미 그 조건을 가져 `change`에서 스캐폴드를 지워도 검증이
통과하게 된다).

**D3. 문서 단계가 없는 판정 단계는 전이 조건으로 가린다.** 판정 단계의 `expect`에
`documentation-impact = not-applicable`이 계약 고정 단계(`capability: specification`)를 `from`으로 있으면, 그 흐름에서
문서 단계는 할 일이 없으므로 검증기가 「documentation 단계가 없다」를 내지 않는다(C2). 다른 흐름의 판정 단계에는 이
조건이 없어 검사는 그대로다.

**D4. `test.final.result`는 `unit-green`이 함께 남긴다.** 게이트 `require-test-evidence`의 검사는 바꾸지 않는다 —
`test.final.result: passed`이고 `tree`가 판정 대상 트리와 같으면 통과다. 이 흐름에서 그 증거를 남기는 단계가
`unit-green`이고, `review`의 `expect`가 `test.final.result = passed (from: unit-green)`로 그 자리를 선언한다.
`unit-green` 뒤에 트리를 바꾸는 단계가 없으므로 그 실행이 판정 전 마지막 실행이다. 기록 명령이 `tree`를 적으므로
(ADR-0064) 판정 단계 안내의 트리 대조도 그대로 듣는다. 버린 것: 게이트가 흐름 선언을 보고 `test.unit.result`로
대신하는 것 — 게이트 문서의 검사 행을 흐름마다 갈라야 하고 `tree` 대조를 잃는다.

**D5. 「넓혀 돌리기」는 단계 안내가 요구한다.** 단계 안내는 **뒤 단계의 전이 조건이 이 단계에서 찾는데 이 단계의
capability가 선언하지 않은 증거**를 「이 흐름이 이 단계에 요구한다」로 「남겨야 하는 증거」에 더한다(C3). 그 kind를
형제 변형이 `rerunsLayerCommands`로 선언했으면(`test.final.result` ← `test-execution#final`) 그 변형의 「다시 돌릴 명령
(계층별)」 묶음을 이 단계의 안내에 함께 내고, 새로 쓴 테스트만이 아니라 아래를 전부 돌리라고 말한다. 넓히는 범위는
최종 검증과 같다 — 해당 있음인 계층의 명령 전체(대상별이면 계획이 지목한 대상 전부). 기록 명령도 그 kind를 이 단계의
선언으로 센다(C4). 지금의 아홉 흐름 어디에도 이런 조건이 없어(직접 확인 — 「조사한 사실」 1) 다른 흐름의 안내와 기록은
글자 하나 바뀌지 않는다. 버린 것: `test-execution#unit` 변형에 `test.final.result`를 선택 증거로 선언하는 것 — 모든
흐름의 `unit-red` · `unit-green` 안내가 바뀐다.

**D6. 판정이 뒤 단계와 어긋나는 경고(ADR-0067)에 `documentation-impact`를 더한다.** 지금은 `expect`의
`test.<layer>.applicability`만 본다. `documentation-impact`도 보면 (다)를 벗어났을 때 계약 고정 직후의 모든 단계 안내
맨 위에 「이 흐름으로는 끝까지 갈 수 없다」가 나온다. 지금의 흐름 가운데 `expect`에 `documentation-impact`를 둔 곳이
없어 다른 흐름의 출력은 그대로다. 경고의 맺음 줄은 어긋난 판정에 `documentation-impact`가 섞였을 때만 새 글자를 쓴다(C3).

**D7. `npm run step`의 종료 코드는 전이 조건 미충족에서도 0이다.** 단계 안내는 판정하지 않고 알린다(ADR-0002 ·
ADR-0044 — 0이 아닌 코드는 사용법 오류 2와 `--strict`의 대조 불가 1뿐이다). 수용 기준 2의 「종료 코드로 확인」은
**종료 코드가 0이고 출력이 미충족을 말한다**를 단언하는 것으로 읽는다. 미충족에 0이 아닌 코드를 주면 아홉 흐름 전부의
동작이 바뀌어 「기존 흐름 불변」을 어긴다. 가정 1.

**D8. 사람 승인은 `change-light`와 같은 자리다.** `review`의 `expect`에 `approval-record = granted (from: specification)`.
ADR-0081의 E2E 면제는 이 흐름의 전이 조건을 바꾸지 않는다 — 이 흐름은 통합 계층을 언제나 해당 없음으로 두고, 통합
계층에는 면제가 없어 승인이 늘 필요하다. 면제가 맞게 동작한다는 것은 (1) 판정 단계 안내의 승인 묶음이 `integration
계층`으로 좁혀지고 면제 묶음이 따로 나오며 (2) 승인 전이 조건 줄은 그대로 `⚠ 없다`이고 (3) 기록 명령이 E2E 해당 없음을
적을 때 면제 알림을, 통합 해당 없음을 적을 때 승인 알림을 낸다는 것이다 — `change-light`의 I83과 같은 출력이다(bl I3).
코드는 바꾸지 않는다. `approvalNoticeOf` · `exemptionTarget` · `applicabilityJudgeStep`이 흐름 id를 보지 않고 이미
그렇게 동작한다.

**D9. 자격 밖이면 이 흐름을 멈추고 `bugfix`를 `requirements`부터 다시 시작한다. 증거는 이어받지 않는다.** 흐름 설명 ·
흐름 고르기 규칙 · 계약 고정 역할 문서 · ADR이 같은 말을 한다. 계약과 테스트 계획 파일은 커밋되는 자리에 남으므로 새
실행의 계약 고정이 다시 쓸 수 있다 — 증거 레코드를 옮기는 장치는 두지 않는다.

**D10. unit · ui에서 첫 실행부터 통과하면 `rejected`다.** 테스트 실행 역할 문서에 한 문장을 더한다(C6). 어휘가 두
계층에 `moot`를 두지 않으므로(vocabulary §3) 다른 값이 없다. 스캐폴드가 있는 흐름에서는 이 경우가 생기지 않아 그
흐름들의 동작은 그대로다.

**D11. 팩이 끼우는 접근성 단계는 이 흐름에 붙지 않는다.** `packs/packs.yaml`의 `accessibility` 삽입은
`anchorCapability: documentation`이라 문서 단계가 없는 이 흐름에서 건너뛰어진다(`review` 흐름과 같다). 화면 계층이
해당 없음인 것이 자격 (라)이므로 잃는 것이 없다. 생성되는 `/bugfix-light` 명령에도 「워크플로 파일에 없는 단계」 안내가
없다.

**D12. 파일 배정과 생성 시점.** `docs/operations.md` · 역할 문서 셋 · 흐름 고르기 규칙은 생성기 입력이고 단위 테스트가
소스의 글자를 읽으므로 `logic` 단계가 고친다. **`npm run generate`는 `e2e-red`가 red를 확인한 뒤 `e2e-implementation`만
돌린다**(이 실행의 진행 규칙 — E2E가 해당 있음이면 생성은 E2E red 확인 뒤). 그래서 커밋된 생성물(`.claude/` ·
`.codex/`)의 글자를 보는 단언은 E2E 계층(`mirror.e2e.test.mjs`)에만 둔다. unit은 소스와 생성 함수(`commands.mjs` ·
`flow-entry.mjs`의 export)를, integration은 `generateInto`로 임시 저장소에 낸 생성물을 본다 — 둘 다 커밋된 생성물을 읽지
않는다. 지금 unit 가운데 흐름 전체를 돌며 커밋된 명령을 읽는 테스트 하나(「생성된 명령 본문의 계층 문단이 흐름 선언과
맞는다」, 6163행)는 새 흐름이 생기면 생성 전까지 깨지므로 E2E 계층으로 옮긴다(bl E4). `logic` 뒤부터 `e2e-implementation`
전까지 커밋된 생성물은 낡은 채이고, 그 사이 `generate --check`는 실패하는 것이 맞다.

## 조사한 사실

계약을 정하려고 돌리거나 읽은 것이다.

1. 아홉 흐름 전부에서 「`from`이 가리키는 단계의 capability(변형)가 선언하지 않은 kind」를 전이 조건으로 둔 곳을
   찾았다 — 없다(`workflows/*.yaml`을 읽고 capability 선언과 대조하는 스크립트로 확인).
2. 이 계약의 흐름 선언을 메모리에서 만들어 지금의 검증 함수에 넣었다. `findMissingScaffolds` →
   `[{step: 'logic-fix', scaffold: 'logic-scaffold'}]`, `findDocumentationBypass` → `[{stepId: 'review', reason: 'missing'}]`,
   `findUnusedAssumes` → `[{token: 'implementation.logic-scaffold.completed', reason: 'unrequired'}]`. 나머지
   (`findUnreachablePreconditions` · 계층 검사 셋)는 `[]`. C2가 이 셋을 고친다.
3. `tooling/briefing/cli.mjs`는 전이 조건이 성립하지 않아도 0으로 끝난다(202행 — `--strict`의 대조 불가만 1).
4. `tooling/briefing/record-cli.mjs`는 선언하지 않은 kind를 거절하지 않고 알린다(214 – 217행). 원본 필수 검사는
   선언된 kind에만 건다(`checkRecord`의 `declared`).
5. 단위 테스트가 소스를 읽는다: U10 `findWhenDrift`가 `docs/operations.md` §1.1을, U4가 `FLOW_ENTRY_RULES`를, 6763행
   테스트가 `review` 단계를 가진 흐름 목록을 읽는다. 커밋된 생성물을 읽는 곳은 8번이다 — 그 가운데 「생성된 명령 본문의
   계층 문단이 흐름 선언과 맞는다」(6163행)가 `workflows/`의 흐름마다 `.claude/commands/<id>.md`를 읽는다.
6. 통합 테스트 `generation-failure.test.mjs` 499행이 생성된 `/work`의 규칙 줄을 `WORK_RULES`와 `deepEqual`로 본다.
7. `packs/packs.yaml`의 유일한 `workflowExtensions`는 `anchorCapability: documentation`이다.
8. 단위 테스트(`contracts.test.mjs`)에서 커밋된 `.claude/` · `.codex/`를 읽는 곳은 3804 · 3809 · 4282 · 4288 · 4293 · 5899 ·
   6169 · 8611행이다(`read('.claude` · `.codex` 검색). 그 가운데 `workflows/`의 흐름 전부를 도는 것은 6163행 테스트(6169행)
   하나이고, 나머지는 이 변경이 바꾸지 않는 스킬 · 정해진 네 흐름(`change` · `change-light` · `bugfix` · `review`) 명령 ·
   `/work`의 `description`(상수 `FLOW_ENTRY_DESCRIPTION`)을 읽는다. 통합 테스트는 생성물을 전부 임시 폴더(`dir`)에서
   읽는다. `validate.mjs`는 `.claude` · `.codex`를 건너뛴다(709행) — 생성 전에도 `npm run validate`는 통과한다.

## 무엇이 바뀌는가

- 새 흐름 파일 하나와 그 생성물(`/bugfix-light` 명령, `/work` 표 · 규칙, Codex 진입 문서).
- 검증기 셋이 `assumes`의 스캐폴드 토큰과 판정 단계의 「문서 영향 해당 없음」 전이 조건을 읽는다.
- 단계 안내: 흐름이 요구하는 증거 줄 · 「다시 돌릴 명령」의 머리 두 줄(이 흐름의 `unit-green`에서만), 문서 영향 판정의
  어긋남 경고(이 흐름에서만). 기록 명령: 흐름이 요구하는 kind를 선언으로 센다(이 흐름의 `unit-green`에서만).
- 역할 문서 셋(계약 고정 · 테스트 실행 · 판정)에 문단 · 문장.
- 문서와 ADR-0084.

바뀌지 않는 것: `bugfix` · `change` · `change-light`의 흐름 파일 바이트, 게이트 문서의 검사 행, 어휘, 스키마, 다른 흐름의
`npm run step` · `npm run record` 출력과 종료 코드.

## 고정하는 계약

### C1. `workflows/bugfix-light.yaml` (새 파일)

이 글자 그대로 만든다. 주석은 흐름 파일의 관행대로 둔다(`tooling/` 코드 주석 규칙의 대상이 아니다).

```yaml
id: bugfix-light
title: 가벼운 버그 수정
when: unit 한 계층에서 재현되고 새 모듈 · 문서 영향이 없는 작은 버그 수정
description: >-
  unit 한 계층에서 재현되는 작은 버그를 계약 고정 · 재현 · red · 수정 · green · 판정 여섯 단계로 끝낸다.
  시작 전에 계약 고정 역할 문서의 자격 네 질문에 답해 본다 (ADR-0084). 요구사항 · 스캐폴드 · 문서 ·
  최종 검증 단계와 ui · 통합 · E2E 단계가 없다. 자격 넷 가운데 하나라도 벗어나면 판정으로 갈 수 없다 —
  멈추고 bugfix를 요구사항 단계부터 다시 시작한다. 증거는 이어받지 않는다.

# 요구사항 단계가 없다. 요청 자체가 완결된 요구사항이라는 것이 이 흐름의 전제다 (ADR-0045와 같다).
# 스캐폴드 단계도 없다. 새 모듈이 없다는 것이 이 흐름의 전제이고, 스캐폴드의 산출을 흐름 밖에서
# 충족된 전제로 적는다. 충족되지 않으면 되돌릴 곳이 흐름 안에 없다 — bugfix로 다시 시작한다 (ADR-0014 · ADR-0084).
assumes:
  - requirements.spec
  - requirements.completed
  - implementation.logic-scaffold.completed

steps:
  # 진입점이다. 계약 · 테스트 계획을 고정하고 자격 넷을 판정한다. 하나라도 벗어나면 여기서 멈춘다.
  - id: specification
    capability: specification
    trigger: manual
    produces: [specification.contract, specification.testids, specification.test-plan, specification.completed]

  - id: unit-reproduction
    capability: test-design
    variant: unit
    trigger: automatic
    dependsOn: [specification]
    expect:
      - { evidence: contract-diff, status: recorded, from: specification }
    produces: [test-design.unit.suite, test-design.unit.completed]

  # 스캐폴드가 없으므로 재현 테스트가 아직 없는 모듈을 부르면 모듈 해석 실패로 rejected가 난다 —
  # 자격 밖이다. 첫 실행부터 통과해도 rejected다 — unit에서 재현되지 않았다.
  - id: unit-red
    capability: test-execution
    variant: unit
    trigger: automatic
    dependsOn: [unit-reproduction]
    expect:
      - { evidence: changed-files, status: recorded, from: unit-reproduction }
    produces: [test.unit.red-confirmed]

  - id: logic-fix
    capability: implementation
    variant: logic
    gate: require-red-evidence
    trigger: automatic
    dependsOn: [unit-red]
    expect:
      - { evidence: test.unit.red-proof, status: confirmed, from: unit-red }
    produces: [implementation.patch, implementation.summary, implementation.completed, implementation.logic.completed]

  # 최종 검증 단계가 없다. 이 green 확인이 판정 전 마지막 실행이고, 바꾼 코드와 관련된 테스트를
  # 넓혀 돌린 결과를 test.final.result로 함께 남긴다 — review의 전이 조건이 그것을 여기서 찾는다 (ADR-0043 · ADR-0084).
  - id: unit-green
    capability: test-execution
    variant: unit
    trigger: automatic
    dependsOn: [logic-fix]
    expect:
      - { evidence: changed-files, status: recorded, from: logic-fix }
    produces: [test.unit.completed]

  # 자격 넷이 전이 조건이다. 하나라도 벗어나면 판정으로 갈 수 없다.
  #   (가) unit 한 계층 재현 · (나) 새 모듈 없음 — red가 단언 실패로 확인됐다
  #   (다) 문서 영향 해당 없음 · (라) ui · 통합 · E2E 해당 없음
  # 통합 · E2E의 해당 없음에는 사람의 승인이 붙는다 (ADR-0066). 통합 계층에는 면제가 없어
  # E2E 면제(ADR-0081)가 있어도 승인은 늘 필요하다.
  - id: review
    capability: review
    gate: [require-test-evidence, require-documentation-evidence]
    trigger: automatic
    dependsOn: [unit-green]
    expect:
      - { evidence: test.unit.result, status: passed, from: unit-green }
      - { evidence: test.final.result, status: passed, from: unit-green }
      - { evidence: test.unit.red-proof, status: confirmed, from: unit-red }
      - { evidence: documentation-impact, status: not-applicable, from: specification }
      - { evidence: test.ui.applicability, status: not-applicable, from: specification }
      - { evidence: test.integration.applicability, status: not-applicable, from: specification }
      - { evidence: test.e2e.applicability, status: not-applicable, from: specification }
      - { evidence: approval-record, status: granted, from: specification }
    produces: [review.verdict, review.completed]

  # Git 작업은 전부 수동이며 서로 연쇄하지 않는다.
  - { id: inspect, capability: git-operations, variant: inspect, trigger: manual, produces: [git.inspection] }
  - { id: commit, capability: git-operations, variant: commit, trigger: manual, produces: [git.commit-ref] }
  - { id: push, capability: git-operations, variant: push, trigger: manual, produces: [git.push-ref] }
  - { id: pr-preview, capability: git-operations, variant: pr-preview, trigger: manual, produces: [git.pr-preview] }
  - id: pr-create
    capability: git-operations
    variant: pr-create
    trigger: manual
    dependsOn: [review]
    # 실패 판정인 채 PR이 나가지 않게 한다 (ADR-0043).
    expect:
      - { evidence: review-verdict, status: passed, from: review }
    produces: [git.pr-ref]
  - id: pr-update
    capability: git-operations
    variant: pr-update
    trigger: manual
    dependsOn: [review]
    expect:
      - { evidence: review-verdict, status: passed, from: review }
    produces: [git.pr-ref]
```

`when`의 글자는 `docs/operations.md` §1.1 표의 「상황」 칸과 같아야 한다(C7).

### C2. 검증기 — `tooling/validators/`

**`workflow-scaffold.mjs`**

```js
/**
 * @param {Array<object>} steps
 * @param {{hasAncestorProducer(stepId: string, token: string): boolean}} graph
 * @param {Map<string, object>} capabilities
 * @param {string[]} [assumes] 흐름 밖에서 충족된다고 선언한 토큰
 * @returns {Array<{step: string, scaffold: string}>}
 */
export function findMissingScaffolds(steps, graph, capabilities, assumes = [])
```

- 스캐폴드 변형의 `produces` 가운데 하나라도 `assumes`에 있으면 그 단계는 빠진 것이 아니다. 그 밖은 지금과 같다.
- `assumes`가 배열이 아니면(`undefined` · `null` · 문자열) 빈 배열로 읽는다. 던지지 않는다.

**`workflow-return-path.mjs` — `findUnusedAssumes(steps, capabilities, assumes = [])`** (시그니처 그대로)

- 「요구되는 토큰」 집합에 **스캐폴드 토큰**을 더한다: 변형이 `-scaffold`로 끝나지 않는 단계마다
  `capabilities.get(step.capability).variants[`${step.variant}-scaffold`].produces`의 토큰. 그 변형이 없으면 더하지 않는다.
- `produced-in-flow` 검사는 그대로다 — 흐름에 `logic-scaffold` 단계가 있으면서 그 토큰을 `assumes`에 적으면 거절된다.

**`documentation-gate.mjs` — `findDocumentationBypass(steps, graph)`** (시그니처 그대로)

- 판정 단계(`capability: review`)의 `expect`에 `{evidence: 'documentation-impact', status: 'not-applicable', from: X}`가
  있고 `X`가 흐름 안의 `capability: specification` 단계이면 그 판정 단계는 문제로 내지 않는다.
- `expectAnyOf` 안의 같은 조건은 보지 않는다(다른 길이 있으면 문서 단계가 필요할 수 있다). `from`이 없거나 다른
  capability의 단계면 지금과 같다.

**`validate.mjs`** — `findMissingScaffolds(steps, graph, CAPABILITIES, doc.assumes ?? [])`로 넘긴다. 다른 줄은 그대로다.

### C3. 단계 안내 — `tooling/briefing/step.mjs`

**새 export `flowRequestedEvidence`**

```js
/**
 * 뒤 단계의 전이 조건이 이 단계에서 찾는데 이 단계가 선언하지 않은 증거.
 * @param {Array<object>|null|undefined} steps 워크플로의 steps
 * @param {string} stepId
 * @param {string[]|null|undefined} declaredKinds 이 단계의 capability(변형)가 선언한 kind
 * @returns {Array<{kind: string, steps: string[]}>}
 */
export function flowRequestedEvidence(steps, stepId, declaredKinds)
```

- 단계를 파일 순서로 훑어 `expect`와 `expectAnyOf[].conditions`의 조건 가운데 `from === stepId`이고 `evidence`가 비지
  않은 문자열이며 `declaredKinds`에 없는 것을 모은다.
- 같은 kind는 한 항목으로 합치고 `steps`에 그 조건을 둔 단계 id를 처음 나온 순서로 중복 없이 담는다. 항목 순서도 처음
  나온 순서다.
- `steps`가 배열이 아니거나 `stepId`가 비지 않은 문자열이 아니면 `[]`. `null` 단계 · 모양이 틀린 조건은 건너뛴다. 던지지
  않는다. 부수효과 없음.
- 실제 흐름에서 비지 않은 결과는 하나뿐이다: `bugfix-light`의 `unit-green` → `[{kind: 'test.final.result', steps: ['review']}]`.

**`buildStepBriefing`** — 워크플로의 단계일 때(팩이 끼운 단계는 그대로):

| 키 | 지금 | 바뀐 뒤 |
|---|---|---|
| `evidence` | 선언된 증거(+`statuses`) | 그 뒤에 `flowRequestedEvidence`의 항목마다 `{kind, required: true, artifactRequired: true, flowRequested: true, statuses}`(`statuses`는 어휘에 있을 때만) |
| `completion` | 선언의 `completion` | 흐름 요구가 있으면 `{...completion, requiresEvidence: [...(completion?.requiresEvidence ?? []), ...흐름 요구 kind]}`, 없으면 그대로 |
| `rerun` | 변형이 `rerunsLayerCommands`면 그 목록, 아니면 `null` | 같다. 단 `null`이고 흐름 요구 kind 가운데 **같은 capability의 다른 변형**이 `evidence`로 선언했고 그 변형이 `rerunsLayerCommands: true`인 것이 있으면, 첫 그런 변형으로 `rerunFor`를 부른 결과 |
| `rerunStandsIn` | 없음 | 위 둘째 경우에만 `{kind, title}` — `kind`는 그 흐름 요구 kind, `title`은 그 변형의 `title`(`최종 검증`). 그 밖에는 키가 없다 |

**`renderStepBriefing`**

- 「남겨야 하는 증거」의 줄: `flowRequested`인 항목의 표지 목록에 `'이 흐름이 이 단계에 요구한다'`를 `artifact 필수`
  바로 뒤(단계 표지 앞)에 넣는다. 나머지 표지 규칙은 그대로다. 이 흐름의 `unit-green`에서 그 줄은 정확히:

  ```text
    test.final.result         필수 · artifact 필수 · 이 흐름이 이 단계에 요구한다 · review 단계가 본다
                              status: passed · failed · errored
  ```

  「완료 조건」 줄은 `  완료 조건  test.unit.result · test.final.result`.
- 「다시 돌릴 명령  (계층별)」 제목 바로 다음, 계층 줄들 앞에 `rerunStandsIn`이 있을 때만 두 줄:

  ```text
    이 흐름에는 최종 검증 단계가 없다 — 이 단계가 test.final.result도 남긴다 (ADR-0084)
    새로 쓴 테스트만 돌리지 않는다. 돌릴 명령이 green이면 아래를 전부 돌려 바꾼 코드와 관련된 테스트까지 넓힌다 — 결과를 test.final.result로 적는다
  ```

  글자 모양: `` `이 흐름에는 ${title} 단계가 없다 — 이 단계가 ${kind}도 남긴다 (ADR-0084)` `` ·
  `` `새로 쓴 테스트만 돌리지 않는다. 돌릴 명령이 green이면 아래를 전부 돌려 바꾼 코드와 관련된 테스트까지 넓힌다 — 결과를 ${kind}로 적는다` ``,
  둘 다 앞에 공백 둘(`bullet`). 계층 줄 · 「어느 트리에서 돌렸는지는…」 줄은 지금과 같다.
- 「적는 법」 · 「여러 건」 줄은 지금 규칙 그대로다(kind가 둘 이상이면 「여러 건」 줄이 나온다). `rerun`이 생기므로
  해당 있음인 계층의 돌릴 명령이 둘 이상이면 지금의 `rerunArtifacts` 규칙대로 「적는 법」의 `--artifact`가 계층마다
  나온다 — 새 규칙이 아니다.

**`blockedByJudgement(steps, evidence)`** — 보는 조건을 `expect`의 `test.<layer>.applicability`에 더해
`documentation-impact`로 넓힌다. 나머지(마지막 레코드 · `from` 대조 · 돌려주는 모양)는 그대로다.

**경고 묶음의 맺음 줄** (`renderStepBriefing`의 「⚠ 이 흐름으로는 끝까지 갈 수 없다」 묶음):

| 어긋난 판정 | 맺음 줄 |
|---|---|
| 전부 `test.<layer>.applicability` | 지금 그대로 — `판정을 굽히지 않는다. 여기서 멈추고 그 계층의 단계가 있는 흐름으로 옮긴다 (ADR-0045 · ADR-0067).` |
| `documentation-impact`가 하나라도 있다 | `판정을 굽히지 않는다. 여기서 멈추고 그 판정으로 끝까지 갈 수 있는 흐름으로 옮긴다 (ADR-0067 · ADR-0084).` |

그 앞의 판정마다의 줄과 뒤의 「아래는 참고다…」 줄은 지금과 같다.

### C4. 기록 명령 — `tooling/briefing/record-cli.mjs`

- 워크플로의 단계면 `flowRequestedEvidence(workflow.steps, stepId, declaredKinds)`의 항목을
  `{kind, required: true, artifactRequired: true}`로 바꿔 `declared`에 더한 목록을 만든다. 그 목록을 `checkRecord`의
  `declared` · 알림의 `expected` · `declaredOnRefusal`의 `declared`에 쓴다.
- 결과: `bugfix-light unit-green`에서 `test.final.result`를 적으면 「선언한 증거가 아니다」 알림이 없고, `--artifact`가
  없으면 `test.final.result 는 원본 경로가 필수다 — --artifact <경로>`로 거절된다(종료 코드 1). `tree`는 지금처럼
  kind로 붙는다. `producedBy`는 지금 규칙대로 `test-execution#unit`이다.
- 다른 흐름의 단계에서는 목록이 지금과 같다 — `bugfix unit-green`에서 `test.final.result`를 적으면 지금처럼 알림이 난다.
- `cli.mjs`는 고치지 않는다.

### C5. 흐름 고르기 규칙 — `tooling/generators/flow-entry.mjs`

`FLOW_ENTRY_RULES`가 여섯이 된다. `change-light` 규칙 바로 뒤(다섯째 자리)에 이 글자를 넣는다. 나머지 다섯은 한 글자도
바꾸지 않는다.

```text
`bugfix-light`는 그 흐름의 설명에 적힌 자격 네 질문에 답한 뒤에만 고른다. 망설여지면 `bugfix`다.
```

### C6. 역할 문서 — `capabilities/*/agents/*.md`

모두 이웃 capability id를 백틱으로 적지 않고 단계 id(`unit-red` · `logic-fix` · `review` 등 단계 이름으로서)를 적지 않는다.
흐름 id도 적지 않는다.

**`capabilities/specification/agents/spec.md`** — 「E2E의 해당 없음에는 예외가 하나 있습니다」 문단이 끝난 바로 뒤,
「5. 계약 고정 요약」 앞에 같은 들여쓰기(공백 셋)로 넣는다.

```markdown
   **판정 단계의 전이 조건이 이 단계의 판정을 정한 값으로 요구하는 흐름이 있습니다** (ADR-0084). 부른 쪽이 알려 준
   흐름의 워크플로 파일에서 판정 단계의 `expect`를 읽습니다. 그 값으로 판정할 수 없으면 판정을 굽히지 않습니다 —
   사실대로 적고, 반환의 막힌 것 칸에 「자격 밖 — <어느 증거가 무엇이어야 하는데 무엇인지>」를 적습니다. 부른 쪽이
   계층 단계가 있는 흐름으로 처음부터 다시 시작합니다. 증거는 이어받지 않습니다.

   **버그 수정을 unit 한 계층으로 끝내는 흐름이면 자격 넷에 답합니다.** 넷 다 참이어야 그 흐름으로 끝까지 갑니다.
   질문마다 어떻게 확인했는지(읽은 파일 · 돌린 명령)를 테스트 계획의 자격 절에 적습니다.

   1. 버그가 unit 테스트 하나의 단언 실패로 재현되는가 — 재현 테스트가 부를 함수와 그 함수가 지금 내는 틀린 값을 적을 수 있는가.
   2. 재현 테스트가 import하는 저장소의 모듈이 전부 지금 저장소에 있는가(`git ls-files <경로>`로 확인 — 런타임 내장 모듈과 설치된 의존성은 이 확인에서 뺍니다). 새 모듈이 필요하면 거짓입니다 — 모듈 해석 실패는 red가 아니고, 그 흐름에는 껍데기를 만들 단계가 없습니다.
   3. 문서 영향이 해당 없음인가.
   4. ui · 통합 · E2E 계층이 모두 해당 없음인가.
```

**`capabilities/test-execution/agents/test-runner.md`**

(1) 2절 「층별로 red 확인이 가능한가」 표 바로 뒤 문단(「화면·서버·픽스처가 없어…」) 앞에 한 문단:

```markdown
unit · ui에서 첫 실행부터 전부 통과하면 red가 관찰되지 않은 것입니다. 두 계층에는 `moot`가 없으므로
`rejected`로 기록하고 `summary`에 「첫 실행부터 통과」라고 적습니다.
```

(2) 3.1절과 4절 사이에 새 절:

```markdown
## 3.2 최종 검증 단계가 없는 흐름의 green 확인

단계 안내의 「남겨야 하는 증거」에 `test.final.result`가 「이 흐름이 이 단계에 요구한다」로 나오면, 그 흐름에는 최종
검증 단계가 없고 이 green 확인이 판정 전 마지막 실행입니다 (ADR-0084).

- 먼저 「돌릴 명령」으로 이 계층의 green을 확인해 `test.<layer>.result`로 기록합니다.
- 이어서 「다시 돌릴 명령」을 전부 돌립니다. 새로 쓴 테스트만 돌리지 않습니다 — 바꾼 코드와 관련된 테스트까지 넓혀
  돌린 결과가 `test.final.result`입니다.
- 3.1절의 규칙이 그대로 붙습니다. 다 돌린 뒤 아무것도 고치지 않은 채로 기록하고, 원본마다 `--artifact`를 주고, 하나라도
  실패하면 `failed`입니다.
```

**`capabilities/review/agents/review.md`** — 3번 목록의 `test.final.result` 항목 끝(「…최종 검증으로 되돌립니다.」 뒤)에 한 문장:

```markdown
흐름에 최종 검증 단계가 없으면 그 증거를 남긴 단계(전이 조건의 `from`)로 되돌립니다.
```

### C7. `docs/operations.md`

단위 테스트(U10 `findWhenDrift` 등)가 읽으므로 `logic`이 고친다.

- §1.1 표: `| 버그 수정 | \`bugfix\` |` 행 바로 아래에
  `| unit 한 계층에서 재현되고 새 모듈 · 문서 영향이 없는 작은 버그 수정 | \`bugfix-light\` |`.
- §1.1 `change-light` 문단 묶음(「옮길 때 계약과 테스트 계획은 그대로 쓴다…」 문단) 뒤, `rollout` 문단 앞에 한 문단과 목록:
  `bugfix-light`는 `bugfix`의 축소판이지 예외가 아니다(ADR-0084) — red 게이트 · 계약 고정 · 사람 승인 · 판정은
  그대로이고, 없는 것은 요구사항 · 스캐폴드 · ui · 통합 · E2E · 문서 · 최종 검증 단계다. 목록: 자격 넷(D1 표의 넷),
  `unit-green`이 `test.final.result`를 함께 남기고 넓혀 돌린다는 것, E2E 면제가 전이 조건을 바꾸지 않는다는 것, 자격 밖이면
  멈추고 `bugfix`를 처음부터 다시 시작하며 증거는 이어받지 않는다는 것. 망설여지면 `bugfix`.
- §1.2 첫 문장의 진입점 목록에 `` `/bugfix-light` ``를 `` `/bugfix` `` 뒤에 더한다.

### C8. 생성물

`e2e-implementation`이 `e2e-red`의 red 확인 뒤에 `npm run generate`를 돌린다(D12). `logic`과 다른 앞 단계는 돌리지 않는다.
달라질 것으로 보는 생성물: `.claude/commands/bugfix-light.md`(새),
`.claude/commands/work.md`, `.codex/AGENTS.md`, `.claude/agents/spec.md` · `test-runner.md` · `review.md`와 그 Codex
래퍼(`.codex/agents/*`)가 소스를 가리키는 것은 그대로. 실제 목록은 생성기가 정한다 — 이 밖이 달라졌으면 까닭을 확인한다.
손으로 고치지 않는다. `/bugfix-light` 명령 본문은 다른 흐름 명령과 같은 생성 규칙으로 나온다 — 「단계 6개다. 수동인 Git
단계 6개는 순서에 들지 않는다.」 · 계층 문단 있음 · 팩이 끼운 단계 안내 없음(D11).

### C9. 문서 — `documentation` 단계

아래 「documentation-impact」의 표. ADR-0084가 담을 것은 그 절의 「ADR-0084가 담을 것」에 고정한다.

### 코드 규칙 (`tooling/` 코드와 테스트 파일)

- 주석은 함수당 많아야 한 줄 설명, 코드만으로 알 수 없는 함정 한 줄, 타입 줄(`@param` · `@returns`)만 쓴다.
- 이력 서술 · PR 번호 · 결정 이유 문단을 주석으로 쓰지 않는다. 이유는 ADR-0084에 있다.
- 역할 문서(`capabilities/*/agents/*.md`)에 이웃 capability의 id와 단계 id를 적지 않는다(C6).
- `docs/**/*.md` · `README.md` · `tooling/**/*.mjs`에 리뷰 봇 업체 이름을 적지 않는다(`npm run validate`가 막는다).

## 작업 단위와 병렬화

컴포넌트 트리는 없다. 데이터 흐름:

```text
workflows/bugfix-light.yaml ─┬─ validate.mjs ─ findMissingScaffolds(assumes) · findUnusedAssumes · findDocumentationBypass ─→ 통과/실패
                             ├─ generate.mjs ─ commandsFromWorkflows · flow-entry ─→ .claude/commands/bugfix-light.md · work.md · .codex/AGENTS.md
                             └─ cli.mjs ─ buildStepBriefing ─ flowRequestedEvidence · rerunFor(final) · blockedByJudgement ─ renderStepBriefing ─→ 표준 출력
record-cli.mjs ─ flowRequestedEvidence ─→ declared(+흐름 요구) ─ checkRecord · undeclaredKind ─→ evidence.yaml · 알림
```

| 단위 | 책임 | 파일 | 단계 | 독립성 |
|---|---|---|---|---|
| W1 | 흐름 선언 | `workflows/bugfix-light.yaml` (C1) | `logic` | 독립 |
| W2 | 검증기 셋 | `workflow-scaffold.mjs` · `workflow-return-path.mjs` · `documentation-gate.mjs` · `validate.mjs` (C2) | `logic` | 독립 |
| W3 | 단계 안내 | `tooling/briefing/step.mjs` (C3) | `logic` | 독립 |
| W4 | 흐름 고르기 규칙 | `flow-entry.mjs` (C5) | `logic` | 독립 |
| W5 | 역할 문서 셋 | C6 | `logic` | 독립 |
| W6 | 운영 문서 | `docs/operations.md` (C7) | `logic` | W1의 `when` 글자(C1에 고정)만 쓴다 — 기다리지 않는다 |
| W7 | 생성 | `npm run generate` (C8) | `e2e-implementation` | `e2e-red`의 red 확인 뒤 한 번 (W1 · W4 · W5는 그 전에 `logic`이 끝냈다) |
| W8 | 기록 명령 | `record-cli.mjs` (C4) | `integration-implementation` | W3의 export 시그니처(C3에 고정)만 쓴다 |
| W9 | 문서 | C9 | `documentation` | 글자는 이 계약에 고정 — 코드와 독립 |

W1 – W6은 파일이 겹치지 않아 병렬로 할 수 있다. W7은 `e2e-red` 뒤 한 번이다.

### 어느 단계가 어느 파일을 고치는가

가르는 규칙은 앞선 계약과 같다. **단위 테스트가 글자 · 동작을 보는 파일은 `logic`이, 프로세스로만 닿는 입구는
`integration-implementation`이, 커밋된 생성물은 `e2e-implementation`의 `npm run generate`가, 어느 테스트도 보지 않는 문서는
문서화 단계가 고친다.** 생성은 E2E red 확인 뒤에만 한다(D12). 파일 하나를 두 단계가 나눠 고치지 않는다.

| 단계 | 고치는 것 | 고치지 않는 것 |
|---|---|---|
| `logic-scaffold` | `step.mjs`에 `export function flowRequestedEvidence() { return [] }` 한 자리 | 그 밖 전부 |
| `unit-design` | `contracts.test.mjs`에 bl U1 – U13, 기존 테스트 다섯의 기대값, 6163행 테스트를 지운다(bl E4로 옮긴다 — 아래) | 제품 코드 |
| `logic` | W1 – W6의 파일 전부 | `npm run generate`를 돌리지 않는다 · 생성물 · `record-cli.mjs` · `cli.mjs` · 문서화 단계의 문서 |
| `integration-design` | `generation-failure.test.mjs`에 bl I1 – I6, `WORK_RULES` · I15 흐름 목록 | 제품 코드 |
| `integration-implementation` | `record-cli.mjs` (C4) | 생성물 · 문서 · `npm run generate` |
| `e2e-design` | `mirror.e2e.test.mjs`에 bl E1 – E4, `RULES` 상수 | 제품 코드 · 생성물 |
| `e2e-implementation` | `npm run generate`만 돌린다(`e2e-red`의 red 확인 뒤). 그 뒤 `npm run validate`와 `node tooling/generators/generate.mjs --check` | 소스 · 생성물을 손으로 고치지 않는다 |
| `documentation` | C9의 문서 | 코드 · 테스트 · 생성기 입력 · `docs/operations.md` |

`logic` 뒤에는 `npm run validate`가 통과해야 한다(`.claude` · `.codex`를 보지 않는다 — 조사한 사실 8). 단 ADR 색인
검사(README의 결정 기록 표)는 ADR-0084 파일과 표의 행을 문서화 단계가 함께 넣으므로 그 사이에는 둘 다 없어 통과한다.
`generate --check`는 `e2e-implementation` 전까지 실패한다 — 낡은 생성물이 E2E red의 근거다.

## test-plan

### 작업 단위별 responsibility

- W1: 여섯 단계 · Git 여섯 · `assumes` 셋 · `review`의 전이 조건 여덟을 선언한다.
- W2: `assumes`의 스캐폴드 토큰을 스캐폴드가 있는 것으로 읽고, 그 토큰을 쓰이는 `assumes`로 세고, 문서 영향 해당 없음을
  전이 조건으로 둔 판정 단계에 문서 단계를 요구하지 않는다.
- W3: 흐름이 요구하는 증거를 찾아 안내에 싣고, 그것이 최종 검증의 증거면 다시 돌릴 명령과 넓혀 돌리라는 두 줄을 내고, 문서
  영향 판정의 어긋남도 경고한다.
- W4 · W5 · W6: 고정된 글자를 넣는다.
- W8: 흐름이 요구하는 kind를 그 단계의 선언으로 센다.

### layers

| 계층 | 판정 | 사유 |
|---|---|---|
| `unit` | required | 검증기 셋 · 단계 안내의 순수 함수와 렌더가 바뀐다. 동작 변경이라 생략할 수 없다 |
| `ui` | not-applicable | 아래 「화면 계층」 |
| `integration` | required (`applicable`) | 아래 「통합 계층 판정」 |
| `e2e` | required (`applicable`) | 아래 「E2E 계층 판정」 |

`targets`: 프로파일이 계층 명령을 대상별로 선언하지 않았다(`commands.<key>.targets` 없음). 적을 것이 없다.

### pureFunctions

| 모듈 | export | 입력 | 출력 | 오류 | 부수효과 |
|---|---|---|---|---|---|
| `tooling/briefing/step.mjs` | `flowRequestedEvidence` (새) | 단계 목록 · 단계 id · 선언 kind | `[{kind, steps}]` (C3) | 던지지 않는다 | 없음 |
| 같은 곳 | `buildStepBriefing` (기존) | 지금과 같다 | `evidence` · `completion` · `rerun` · `rerunStandsIn` (C3 표) | 지금과 같다 | 없음 |
| 같은 곳 | `renderStepBriefing` (기존) | 안내 | 흐름 요구 표지 · 두 줄 · 맺음 줄(C3) | 지금과 같다 | 없음 |
| 같은 곳 | `blockedByJudgement` (기존) | 단계 · 증거 | `documentation-impact`도 낸다 | 던지지 않는다 | 없음 |
| `tooling/validators/workflow-scaffold.mjs` | `findMissingScaffolds` (넷째 인자) | 단계 · 그래프 · capability · `assumes` | 빠진 스캐폴드 | 던지지 않는다 | 없음 |
| `tooling/validators/workflow-return-path.mjs` | `findUnusedAssumes` (기존) | 같다 | 스캐폴드 토큰을 쓰인 것으로 센다 | 지금과 같다 | 없음 |
| `tooling/validators/documentation-gate.mjs` | `findDocumentationBypass` (기존) | 같다 | 문서 영향 해당 없음 전이 조건이면 내지 않는다 | 지금과 같다 | 없음 |
| `tooling/generators/flow-entry.mjs` | `FLOW_ENTRY_RULES` (상수) | — | 여섯 규칙(C5) | — | — |

### unit — `tooling/validators/contracts.test.mjs`

기존 테스트 가운데 아래 다섯은 기대값을 고치고, 하나는 지운다(다섯 뒤 문단). 나머지는 고치지 않고 그대로 통과해야 한다. 다른 기존 테스트가 깨지면
고치지 않고 그 까닭을 계약과의 어긋남으로 반환한다.

- U4(6884행 근처)의 `RULES` — C5의 여섯.
- 7085행 근처 `FLOW_ENTRY_RULES.length` — `6`.
- 6763행 — `review` 단계를 가진 흐름 목록에 `'bugfix-light'`(정렬된 `['bugfix', 'bugfix-light', 'change', 'change-light', 'review']`).
- 4645행 U9 `expected` — `'bugfix-light': 6`을 더한다(`at(load('bugfix-light'), 'review', [])` → `{index: 6, total: 6}`).
- 10330행 근처 U34 「approval-record를 전이 조건으로 둔 곳은 …」 — 기대값을 `['bugfix-light/review', 'change-light/review', 'rollout/apply']`로
  한다(D8 · C1의 `review`가 `approval-record = granted`를 둔다). 이름의 「change-light의 review와 rollout의 apply뿐이다」도
  「bugfix-light · change-light의 review와 rollout의 apply뿐이다」로 바꾼다. 같은 파일의 다른 U34(change-light 설명)는 그대로다.

기존 테스트 하나는 지운다: 6163행 「생성된 명령 본문의 계층 문단이 흐름 선언과 맞는다」. 커밋된 생성물을 읽어 `logic` 뒤
생성 전까지 깨지므로 같은 단언을 E2E 계층의 bl E4로 옮긴다(D12). 5899 · 8611행 등 커밋된 생성물을 읽는 다른 기존
테스트는 이 변경이 바꾸지 않는 생성물만 읽으므로 그대로 둔다(조사한 사실 8).

**이 계층의 새 테스트는 커밋된 `.claude/` · `.codex/`를 읽지 않는다.** 소스(`workflows/` · `capabilities/` · `docs/operations.md`)와
생성 함수의 export만 본다.

「도착 때」 열은 **예상**이다. 계약의 고정 내용이 아니고, 예상과 다르다는 것만으로는 계약 고정으로 되돌릴 까닭이 아니다.
red인지의 판정은 테스트를 실행하는 쪽이 한다.

| id | 단언 | 도착 때 (예상) |
|---|---|---|
| bl U1 | `flowRequestedEvidence` 합성: `from`이 맞고 선언에 없는 kind만 모은다 · `expectAnyOf` 조건도 센다 · 같은 kind를 둘이 찾으면 `steps` 둘(처음 순서) · 선언된 kind는 빠진다 · `from`이 다르면 빠진다 · `steps`가 `null`/`{}`, `stepId`가 `''`/`undefined` → `[]` · `null` 단계와 `evidence` 없는 조건은 건너뛴다 | red |
| bl U2 | 실제 흐름 아홉 + `bugfix-light`의 모든 단계에서(선언은 `loadCapabilities()`) 결과가 `[]`이고, `bugfix-light`의 `unit-green`만 `[{kind: 'test.final.result', steps: ['review']}]` | red |
| bl U3 | 실제 선언 · 흐름 · 어휘, 프로파일 `{id:'p', kind:'repository', commands:{'test.unit':{command:'node --test u.mjs'}}}`, 증거 ui · integration · e2e 해당 없음으로 `bugfix-light unit-green`의 `buildStepBriefing`: `evidence`의 끝 항목이 `{kind:'test.final.result', required:true, artifactRequired:true, flowRequested:true, statuses:['passed','failed','errored']}` · `completion.requiresEvidence` `['test.unit.result','test.final.result']` · `rerun`의 `layer`가 `unit · ui · integration · e2e`이고 `unit`만 `notApplicable`이 거짓 · `rerunStandsIn` `{kind:'test.final.result', title:'최종 검증'}`. 같은 입력으로 `bugfix unit-green` · `change unit-green`은 `rerun` `null`, `rerunStandsIn` 키 없음, `evidence`에 `flowRequested` 없음. `change final-verification`의 `rerun`은 지금과 같고 `rerunStandsIn` 키 없음 | red |
| bl U4 | bl U3의 안내로 `renderStepBriefing`: C3의 증거 두 줄 · 완료 조건 줄 · 「다시 돌릴 명령  (계층별)」 제목 바로 뒤 두 줄이 글자 그대로 있다. 증거 두 줄을 지우고(지우는 것은 `test.final.result` 증거 줄과 **그 바로 다음 한 줄**뿐이다. status 줄 `status: passed · failed · errored`는 `test.unit.result` 아래에도 같은 글자로 있으므로 글자로 걸러 내지 않고 자리로 지운다), 완료 조건 줄의 ` · test.final.result`를 지우고, 「다시 돌릴 명령  (계층별)」 구간 전체(앞의 빈 줄부터 「어느 트리에서 돌렸는지는…」 줄까지)를 지운 출력이, 같은 안내에서 `flowRequested` 항목을 빼고 `completion`을 선언 그대로 두고 `rerun: null`로 하고 `rerunStandsIn`을 뺀 출력과 같다(「여러 건」 · 「적는 법」 줄을 포함해 다른 줄은 바뀌지 않는다 — unit 변형이 이미 kind 둘을 선언한다) | red |
| bl U5 | `blockedByJudgement`: `expect`의 `documentation-impact = not-applicable`에 `required` 기록 → `[{step, evidence:'documentation-impact', wanted:'not-applicable', actual:'required', from:'specification'}]`. `expectAnyOf`의 같은 조건은 내지 않는다. 실제 `change` · `bugfix` · `change-light`에 `documentation-impact required`(`step: specification`)만 있는 증거 → `[]` | red |
| bl U6 | 경고 맺음 줄: 어긋난 판정이 applicability뿐이면 지금 줄, `documentation-impact`가 섞이면 C3의 새 줄. 판정마다의 줄과 「아래는 참고다」 줄은 같다 | red |
| bl U7 | `findMissingScaffolds`: 실제 `bugfix-light`(+`doc.assumes`) → `[]`. 같은 흐름에 `assumes`를 빼고 → `[{step:'logic-fix', scaffold:'logic-scaffold'}]`. `assumes`가 `undefined` · `null` · `'x'`면 빈 배열과 같다. 실제 아홉 흐름 → 지금과 같이 `[]` | red |
| bl U8 | `findUnusedAssumes`: 실제 `bugfix-light` → `[]`. `logic` 변형 단계가 없는 흐름이 `implementation.logic-scaffold.completed`를 적으면 `unrequired`. `logic-scaffold` 단계가 있는 흐름이 그 토큰을 적으면 `produced-in-flow` | red (첫 단언) |
| bl U9 | `findDocumentationBypass`: 실제 `bugfix-light` → `[]`. 그 판정 단계의 `documentation-impact` 조건을 빼면 `[{stepId:'review', reason:'missing'}]`. 조건의 `from`이 `specification` capability가 아닌 단계면 `missing`. 같은 조건이 `expectAnyOf`에만 있으면 `missing`. 실제 아홉 흐름 → `[]` | red (첫 단언) |
| bl U10 | 실제 `bugfix-light`: 단계 id가 순서대로 `specification · unit-reproduction · unit-red · logic-fix · unit-green · review · inspect · commit · push · pr-preview · pr-create · pr-update` · `assumes`가 C1의 셋 · `capability`가 `requirements` · `documentation`인 단계 없음 · 변형이 `logic-scaffold` · `ui*` · `integration` · `e2e` · `final`인 단계 없음 · `review.expect`가 C1의 여덟과 `deepEqual` · `when`이 C1 글자 · 워크플로 스키마 통과(`feValidator`) · `stepPosition` 총 6 | red |
| bl U11 | 보호: `bugfix` · `change` · `change-light`의 단계 id 목록과 `review.expect`가 지금 값(테스트에 상수로 둔다 — 지금 파일에서 읽어 옮긴다)과 같다 | green — 보호 단언 |
| bl U12 | `FLOW_ENTRY_RULES[4]`가 C5 글자이고 `[3]`이 `change-light` 규칙이다. `renderFlowEntry`의 규칙 줄이 여섯 | red |
| bl U13 | 역할 문서 소스: `spec.md`에 C6의 두 문단과 네 질문이 이 순서로(공백을 접어) 「E2E의 해당 없음에는 예외가 하나 있습니다」 뒤 · 「5. 계약 고정 요약」 앞에 있다. `test-runner.md`에 C6 (1)의 문장이 2절 안에, (2)의 절이 3.1절 뒤 · 4절 앞에 있다. `review.md`에 C6의 문장이 있다. 세 문서에 C6에서 넣은 글자 안에 백틱 친 capability id가 없고 `\b(unit\|ui\|integration\|e2e)-(red\|green\|design\|scaffold\|reproduction)\b` · `logic-fix` · `final-verification` · `bugfix-light`가 없다 | red |

### ui

없다. 화면 컴포넌트 · props · test-id가 이 변경에 없다.

### integration — `tooling/validators/generation-failure.test.mjs`

함께 도는 것: 단계 안내 CLI(인자 → 실행 결정 → 증거 · 프로파일 · 흐름 파일 읽기 → `buildStepBriefing` → git 사실 보강 →
`renderStepBriefing` → 표준 출력 · 종료 코드)와 기록 CLI(인자 → 선언 · 흐름 요구 → 확인 → 파일 쓰기 → 알림), 생성기를 임시
폴더로 돌린 결과. 생성물은 `generateInto`가 낸 임시 폴더에서만 읽고 커밋된 `.claude/` · `.codex/`는 읽지 않는다(D12) —
그래서 이 계층은 생성 전에도 `logic` · `integration-implementation`의 소스만으로 green이 된다. 픽스처는 기존 `evidenceRepo` · `exemptRepo` · `changeInside` · `stepAt` · `briefAt` · `recordAt` ·
`blockFrom` · `lineAt` · `generateInto` · `evidenceText`를 쓴다(새 증거 레코드에 `workflow: 'bugfix-light'`). 이 파일은 약
15분 걸린다.

`Q_ALL` — 자격 넷을 채운 증거(전부 `workflow: bugfix-light`): `specification`의 `documentation-impact not-applicable` ·
`test.ui.applicability not-applicable` · `test.integration.applicability not-applicable` · `test.e2e.applicability
not-applicable` · `approval-record granted`, `unit-red`의 `test.unit.red-proof confirmed`, `unit-green`의
`test.unit.result passed` · `test.final.result passed`.

| id | 시작점 · 행동 | 단언 | 도착 때 (예상) |
|---|---|---|---|
| bl I1 | `evidenceRepo({records: Q_ALL})`로 `bugfix-light review` | 종료 코드 0. `  expect  ` 줄이 여덟이고 각 줄 바로 다음 줄이 `          ✓ 있다`로 시작한다. `⚠ 이 흐름으로는 끝까지 갈 수 없다`가 없다 | green (안내 경로는 `logic`이 만든다) |
| bl I2 | `Q_ALL`에서 하나씩 바꾼 다섯 증거로 `bugfix-light review`: (가) `test.unit.red-proof rejected`(요약 「첫 실행부터 통과」) (나) 같은 kind `rejected`(요약 「import 해석 실패」) (다) `documentation-impact required` (라) `test.integration.applicability applicable` (승인) `approval-record` 레코드를 뺀다 | 다섯 다 종료 코드 0(D7). 바꾼 조건의 `expect` 줄 바로 다음 줄이 (가) · (나) `          ⚠ rejected 로 기록돼 있다 (unit-red) — confirmed 여야 성립한다` (다) `          ⚠ required 로 판정됐다 — 이 조건은 성립하지 않는다` (라) `          ⚠ applicable 로 판정됐다 — 이 조건은 성립하지 않는다` (승인) `          ⚠ 없다`. 나머지 일곱은 `✓ 있다`. (다)의 출력에 `⚠ 이 흐름으로는 끝까지 갈 수 없다` 묶음이 있고 맺음 줄이 C3의 새 줄, (라)는 지금 맺음 줄. (다) · (라)는 `bugfix-light unit-reproduction` 안내에도 같은 묶음이 있다. (가)는 `bugfix-light logic-fix` 안내의 `expect` 줄 다음에도 같은 ⚠ 줄 | red ((다)의 경고 · 맺음 줄 — 나머지는 `logic` 뒤라 green일 수 있다) |
| bl I3 | `exemptRepo({records: NOT_APPLICABLE_BOTH를 workflow 'bugfix-light'로})` + `changeInside`로 `bugfix-light review`; 이어서 증거를 비운 같은 저장소에서 `recordAt(dir, 'r1', 'bugfix-light', 'specification', 'test.e2e.applicability', 'not-applicable', …)`과 `test.integration.applicability`; 마지막으로 `approval-record granted`를 적고 다시 `bugfix-light review` | 첫 안내: I83과 같은 단언 — 승인 묶음이 `(integration 계층)` 두 줄, 면제 묶음 `exemptBlock(2, {judge: true})`가 그 뒤, `lineAt(out, '  expect  approval-record = granted  (from: specification)')` → `          ⚠ 없다`. 기록: e2e는 표준 출력이 `recordExempt(n)`으로 끝나고(n은 그때 바뀐 파일 수), integration은 승인 알림 묶음과 `적는 법  npm run record -- bugfix-light specification approval-record granted …`. 마지막 안내: 승인 `expect` 다음 줄이 `          ✓ 있다`로 시작. 모두 종료 코드 0 | green — 보호 단언 (D8: 코드 변경 없음) |
| bl I4 | 프로파일에 `commands: {test.unit: {command: "node --test u.mjs"}}`를 쓴 `evidenceRepo`(증거 ui · integration · e2e 해당 없음)로 `bugfix-light unit-green`, 같은 저장소의 `bugfix unit-green` · `change unit-green` | `bugfix-light`: C3의 증거 두 줄 · `  완료 조건  test.unit.result · test.final.result` · 「다시 돌릴 명령  (계층별)」 제목 바로 뒤 C3의 두 줄 · 그 뒤 `  unit         node --test u.mjs`로 시작하는 줄 · `integration` · `e2e` 줄이 `해당 없음으로 판정됐다 — 돌리지 않는다`. 다른 둘: `이 흐름이 이 단계에 요구한다` · `다시 돌릴 명령` · `최종 검증 단계가 없다`가 없다. 셋 다 종료 코드 0 | green (`logic` 뒤) |
| bl I5 | `exemptRepo()`(git 저장소)에서 `recordAt(…, 'bugfix-light', 'unit-green', 'test.final.result', 'passed', '--summary', 'unit 3 passed', '--artifact', 'u.txt')`; 같은 것을 `--artifact` 없이; 같은 것을 `bugfix unit-green`에 | 첫째: 종료 코드 0 · 출력에 `선언한 증거가 아니다`가 없다 · 적힌 레코드 블록에 `tree: `로 시작하는 줄과 `producedBy: test-execution#unit`. 둘째: 종료 코드 1 · 표준 오류에 `test.final.result 는 원본 경로가 필수다 — --artifact <경로>` · 파일 그대로. 셋째(`bugfix`, `--artifact` 있음): 종료 코드 0 · `알림: test.final.result 는 unit-green 단계가 남긴다고 선언한 증거가 아니다.` | red (첫째의 알림 없음 · 둘째) · green (셋째 — 보호) |
| bl I6 | `generateInto`로 임시 저장소에 생성 | 임시 저장소의 `.claude/commands/bugfix-light.md`가 있고 `description:` 줄이 C1 설명의 첫 문장으로 시작한다. 본문에 `` `workflows/bugfix-light.yaml`를 읽고 그 순서대로 진행한다. 단계 6개다. 수동인 Git 단계 6개는 순서에 들지 않는다. ``와 `계층은 전부 필수다`가 있고 `워크플로 파일에 없는 단계`가 없다. 임시 저장소의 `work.md` 표에 흐름 칸이 `` `bugfix-light` ``이고 둘째 칸이 C1의 `when`인 행이 있다 | green (`logic`이 소스를 바꾼다 — 커밋된 생성물과 무관) |

기존 테스트 둘은 기대값을 고친다: `WORK_RULES`(C5의 여섯), I15의 흐름 목록에 `'bugfix-light'`를 더한다(그 흐름의 판정 안내에도
교차 대조 경고가 나온다 — 판정 capability 단계라서). 나머지 기존 테스트(I1 – I117)는 고치지 않고 그대로 통과해야 한다.

### e2e — `tooling/validators/mirror.e2e.test.mjs`

사용자가 시작하는 자리는 `/work`와 흐름 명령이고, 끝은 실행 환경이 읽는 커밋된 명령 · 역할 정의다. 커밋된 생성물의
글자를 보는 단언은 이 계층에만 둔다(D12). 생성은 `e2e-red` 뒤 `e2e-implementation`이 하므로, `e2e-red` 때 커밋된 생성물은
아직 이 변경 전의 것이다.

파일이 없어서 나는 실패가 단언 실패로 보이도록, 커밋된 파일을 읽는 새 테스트는 읽기 전에 `assert.ok(existsSync(…), <경로>)`로
있음을 먼저 단언한다.

| id | 단언 | 도착 때 (예상) |
|---|---|---|
| bl E1 | 커밋된 `.claude/commands/bugfix-light.md`가 있다. `description:` 줄이 C1 설명의 첫 두 문장을 마침표까지 담는다(`phrase`). 본문이 bl I6의 단계 수 문장 · `계층은 전부 필수다`를 담고 `워크플로 파일에 없는 단계`가 없다. 앞머리 키가 `.claude/commands/bugfix.md`와 같다 | red — 파일 없음(생성 전) |
| bl E2 | 커밋된 `.claude/commands/work.md`의 표에 `['bugfix-light', C1의 when]` 행이 있고 C5 규칙 줄이 `- ` 로 있다. `.codex/AGENTS.md`의 「흐름 고르기」 절 표에 같은 행, 워크플로 목록에 `` - `bugfix-light` — 가벼운 버그 수정 `` | red — 행 없음(생성 전) |
| bl E3 | 커밋된 `.claude/agents/spec.md`에 C6의 두 문단과 네 질문이 E2E 예외 문단 뒤에 이 순서로(`inOrder`), `test-runner.md`에 C6 (1) · (2)의 글자, `review.md`에 C6의 문장 | red — 글자 없음(생성 전) |
| bl E4 | unit에서 옮긴 단언(지운 6163행과 같은 내용): `workflows/*.yaml` 흐름마다 커밋된 `.claude/commands/<id>.md`가 있고, 본문의 `계층은 전부 필수다` 포함 여부가 `commandsFromWorkflows([wf])[0].readsApplicability`와 같다. 포함 · 불포함이 각각 하나 이상. `.claude/commands/investigate.md`에 `계약 고정`이 없다 | red — `bugfix-light`의 명령 파일 없음(생성 전) |

`e2e-implementation`의 `npm run generate` 뒤 넷 다 green(예상). 기존 `RULES` 상수에 C5 규칙을 넣는다(E3이 여섯을 본다 —
생성 전에는 이 기존 테스트도 실패한다). 기존 E1 – E22는 그 밖에 고치지 않고 그대로 통과해야 한다 — C6은
E2 · E15 · E17 · E16 · E8 · E12 · E19가 보는 문장의 순서 사이에 끼지 않는다(넣는 자리가 그 문장들의 뒤이거나 다른 절이다).

### 수용 기준과 계층

| 수용 기준 | 보는 곳 |
|---|---|
| 1 | bl U7 – U10 · `npm run validate`(판정 · 최종 검증) |
| 2 | bl I1 · bl I2 · bl U5 · bl U6 |
| 3 | bl U11 · bl I1 · bl I5 · 기존 테스트 전부 · `git diff`로 세 흐름 파일 변경 없음(판정) |
| 4 | bl U3 · bl U4 · bl I4 · bl I5 · C6 test-runner 3.2절 |
| 5 | bl I2(승인) · bl I3 |
| 6 | bl U12(소스) · bl I6(임시 생성) · bl E1 · bl E2 · bl E4(커밋된 생성물 — `e2e-implementation`의 생성 뒤) · `generate --check` |
| 7 | 문서화 단계(C9) · bl U13(역할 문서 소스) · bl E3(커밋된 역할 정의) · 전체 검사(`npm run check`) |
| 8 | 문서화 단계(ADR-0084) · 판정 |
| 9 | bl U13 · 「코드 규칙」 · `npm run validate` |

## 계층 해당 여부 판정

### 화면 계층 — 해당 없음

`.agent-harness/profile.yaml`에 `commands.test.ui`가 없고 `testing.layers`에 `ui`가 없으며 `packs: []`다. 바뀌는 것은
흐름 선언 · 검증기 · CLI의 표준 출력 · 역할 문서 · 생성물 · 문서다.

### 통합 계층 판정 — 해당 있음

1. **관찰 지점이 둘 이상의 실제 모듈 또는 프로세스 경계 뒤에 있고 unit이 그 경로를 보지 못하는가 — 참.**
   수용 기준 2 · 5의 관찰 지점은 `npm run step` · `npm run record`의 표준 출력과 종료 코드다. CLI가 흐름 파일 · 증거 파일 ·
   프로파일을 읽고 git으로 변경을 구한 뒤에야 정해진다(`cli.mjs` 전체와 `record-cli.mjs` 전체를 읽었다). 단위 테스트는
   안내 객체를 손으로 만들어 이 경로를 보지 못한다. C4는 프로세스로만 닿는다.
2. **통합 계층에 배정한 파일이 이 변경이 바꾸는 값 · 동작을 이미 단언하는가 — 참.**
   `generation-failure.test.mjs` 499행이 생성된 `/work` 규칙을 `deepEqual`로 단언한다(C5가 바꾼다). I83이 같은 모양의 가벼운
   흐름의 판정 안내를 단언한다. 그 파일에서 `WORK_RULES` · `change-light`를 검색해 확인했다.

### E2E 계층 판정 — 해당 있음

1. **관찰 지점이 사용자가 시작하는 자리부터 최종 결과까지 간 끝에 있고 앞 계층이 그 끝을 보지 못하는가 — 참.**
   수용 기준 6의 끝은 실행 환경이 읽는 **커밋된** `.claude/commands/bugfix-light.md` · `work.md` · `.codex/AGENTS.md`다.
   integration은 임시 폴더로 낸 생성물을 볼 뿐 커밋된 생성물을 보지 않고, unit은 소스와 생성 함수만 본다(D12).
2. **E2E 계층에 배정한 파일이 이 변경이 바꾸는 값을 단언하거나 그것이 읽는 입력이 달라지는가 — 참.**
   프로파일의 E2E 파일은 `tooling/validators/*.e2e.test.mjs`(`mirror.e2e.test.mjs` 하나)이고 수동 절차 · 사람 확인은
   선언되지 않았다. 그 파일의 E3 · E4가 `.claude/commands/work.md` · `.codex/AGENTS.md`를, E2 · E15 · E17이
   `.claude/agents/spec.md`를, E8 · E12 · E19가 `test-runner.md`를, E16이 `review.md`를 읽는다(`read(` 검색으로 확인). 이
   변경이 그 소스를 바꾸고 재생성이 그 파일들을 바꾼다. 바뀌는 파일(`workflows/**` · `capabilities/**` ·
   `tooling/generators/**` · `tooling/validators/workflow-*.mjs` · `.claude/**` · `.codex/**`)은 `e2eExemptPaths` 밖이라
   면제도 없다.

## documentation-impact

판정: **required.** 흐름이 하나 늘고(레이어 구성 · 워크플로), 검증기의 규칙 둘과 단계 안내 · 기록 명령의 동작이 바뀌어
흐름 목록 · 운영 문서 · 어휘 설명 · 게이트 문서 · 도구 안내가 낡고 새 ADR이 필요하다.

문서화 단계가 고치는 문서:

| 문서 | 무엇을 |
|---|---|
| `docs/adr/0084-bugfix-light-workflow.md` (새) | 아래 「ADR-0084가 담을 것」 |
| `README.md` | 85행 흐름 목록에 `bugfix-light`(`bugfix` 뒤) · 191행 명령 표에 `` `/bugfix-light` ``(`` `/bugfix` `` 뒤) · 결정 기록 표에 ADR-0084 행(한두 문장: 작은 버그 수정용 6단계 흐름, 자격 넷을 판정 단계의 전이 조건으로, `unit-green`이 최종 검증 증거를 함께 남김, 자격 밖이면 `bugfix`로 처음부터) |
| `docs/vocabulary.md` | §3 `test.final.result` 행의 「담는 것」 끝에 「최종 검증 단계가 없는 흐름에서는 green 확인 단계가 남긴다 (ADR-0084)」 · §5 `workflow` 항목의 「`change`와 `change-light`의 `specification`이 그렇다」를 「`change` · `change-light` · `bugfix` · `bugfix-light`의 `specification`이 그렇다」로 |
| `tooling/README.md` | 「스캐폴드 배치」 행 끝에 「— `assumes`가 스캐폴드의 산출을 전제로 적으면 빠진 것이 아니다 (ADR-0084)」 · 「고아 `assumes`」 행에 「스캐폴드 토큰은 그 변형을 쓰는 단계가 있으면 쓰인 것이다」 · 새 행 하나 — 검사 칸 「문서 단계 우회」, 무엇을 막는가 칸 「판정 단계가 있는데 문서 단계가 조상이 아닌 것. 판정 단계가 문서 영향 해당 없음을 전이 조건으로 보면 예외다 (ADR-0005 · ADR-0084)」 |
| `workflows/gates/require-test-evidence.md` | 「최종 검증」 절 첫 문단 뒤에 「최종 검증 단계가 없는 흐름(`bugfix-light`)은 green 확인 단계가 같은 증거를 남기고, 판정 단계의 전이 조건이 그 단계를 `from`으로 적는다. 검사는 같다 (ADR-0084).」 · 「재판정」 절의 `` `change` · `bugfix`의 `pr-create` · `pr-update` `` 줄에 `change-light` · `bugfix-light`를 더한다 |
| `workflows/gates/require-documentation-evidence.md` | 「적용 범위」에 「`bugfix-light`는 판정 단계가 `documentation-impact: not-applicable`을 전이 조건으로 보므로 문서 단계가 없고, 이 게이트는 그 판정의 사유만 본다 (ADR-0084)」 |

구현 단계가 고치는 문서(단위 테스트가 글자를 읽거나 생성기 입력이라 `logic`이 고친다 — 문서화 단계는 고치지 않는다):
`docs/operations.md`(C7), 역할 문서 셋(C6). 그 생성물은 `e2e-implementation`의 재생성으로 바뀐다(C8).

### ADR-0084가 담을 것

`docs/adr/0084-bugfix-light-workflow.md`, 제목 「ADR-0084 — 작은 버그 수정용 흐름 `bugfix-light`를 둔다」. 머리: 상태 채택 ·
날짜 2026-12-21 · 다루는 축 워크플로 · 관련 ADR-0011 · 0014 · 0043 · 0045 · 0066 · 0067 · 0081 · 0083 · 개정하는 결정
없음(`bugfix` · `change` · `change-light`는 그대로).

1. **맥락** — 「근거」의 세 사실을 「요청자가 잰 값, 저장소에서 확인하지 못했다」와 함께. 결정 실행 폴더는 커밋되지 않아
   사실을 여기 옮긴다는 문장.
2. **결정 1 — 흐름**: `specification → unit-reproduction → unit-red → logic-fix → unit-green → review`, Git 여섯, `assumes` 셋.
   역할 호출 10 → 6.
3. **결정 2 — 자격 넷은 계약 고정이 판정하고 판정 단계의 전이 조건이 본다**: D1 표. (가) · (나)가 red-proof 하나를 쓰는
   까닭(D1). 새 kind를 만들지 않은 까닭.
4. **결정 3 — green 확인이 최종이다**: D4 · D5. 넓혀 돌리는 범위.
5. **결정 4 — 승인**: D8. E2E 면제가 전이 조건을 바꾸지 않는 까닭.
6. **결정 5 — 검증기 · 안내**: D2 · D3 · D6 · D7.
7. **버린 대안** (각각 까닭): 9단계안(역할 호출 10 → 9로만 줄어 −1% 측정이 보인 「바이트가 아니라 호출 수」에 답하지 못한다) ·
   증거 이어받기(자격 밖에서 `bugfix`로 옮길 때 레코드를 옮기는 장치 — 다른 흐름 단계 id의 증거가 섞여 전이 조건이 어느
   흐름의 판정인지 가리지 못하고, 새 장치가 든다) · 역할 묶기(계약+테스트 · red+green 등 — 계획과 테스트의 견제, red 해석의
   분리를 내려놓고 ADR-0004 · 0011 · 0012를 개정해야 한다) · 새 증거 kind(새 모듈 판정 — D1로 충분) · 미충족에서 `npm run step`이
   0이 아닌 코드로 끝나기(D7).
8. **대가** 셋: 이슈가 완결되지 않았을 때 되돌릴 곳이 흐름 안에 없다(요구사항 단계가 없다) · 자격 밖이면 처음부터 다시
   한다(계약 파일은 남지만 단계와 역할 호출은 다시) · 최종 검증 단계가 없다(green 확인 뒤에 트리가 바뀌면 판정 안내의 트리
   대조만 잡는다).
9. **다시 볼 조건** 둘: 같은 10과제 재측정에서 비용이 기대만큼 줄지 않으면 · 자격 밖 재시작이 잦으면(자격 조건이나 흐름
   고르기 규칙이 틀렸다).
10. **다른 결정과의 관계**: ADR-0045(같은 모양의 가벼운 흐름. 그 「버린 대안 4 — unit만 도는 흐름」은 작은 *변경*의 다수가
    화면 문구라서였다 — 이 흐름은 ui 해당 없음을 자격으로 둬 화면 버그를 `bugfix`로 보낸다) · ADR-0066(승인을 판정 단계의
    전이 조건으로) · ADR-0081(면제는 E2E만이라 이 흐름에서 승인 요구가 남는다) · ADR-0083(그 적용 뒤 재측정이 −1%였고, 그
    근거 표의 버린 대안 2를 다시 본 결과가 이 결정이다).

### 낡지 않는 것으로 확인한 문서

- `docs/walkthrough.md` — `change` 흐름의 예만 든다.
- `capabilities/*/README.md` — 흐름 목록을 적지 않는다(`grep bugfix`로 확인).
- `docs/adr/0045-light-change-workflow.md` 등 기존 ADR — 결정을 개정하지 않는다. 관계는 ADR-0084가 적는다.
- `AGENT.md` · `DESIGN.md` — 흐름을 다루지 않는다.

## 시각 확인

화면 없음 — 해당 없음(프로파일: `test.ui` 명령 없음 · `packs: []`). 토큰 · 아이콘 · 상태 · 대비를 볼 것이 없다.

## 가정과 미해결

1. **수용 기준 2의 「종료 코드」를 「0으로 끝나고 출력이 미충족을 말한다」로 읽었다**(D7). 0이 아닌 코드를 원했다면 아홉
   흐름 전부의 `npm run step` 동작을 바꾸는 별도 결정이 필요하다.
2. (가)와 (나)는 기계가 보는 증거가 같다(D1). 두 자격을 가르는 것은 `unit-red` 기록의 `summary`와 계약의 자격 절이다.
3. `test.final.result`의 `producedBy`가 `test-execution#unit`으로 적힌다(C4). 게이트와 판정 역할은 `producedBy`를 보지 않는다.
4. 이 실행 자신의 승인: ui는 해당 없음이고 승인이 필요 없다(ADR-0070). integration · e2e는 해당 있음이라 승인이 필요 없다.

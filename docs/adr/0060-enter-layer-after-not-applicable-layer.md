# ADR-0060 — 앞 계층이 해당 없어도 다음 계층에 들어간다

- 상태: 제안
- 날짜: 2026-12-09
- 다루는 축: 계층 사이의 전이 근거
- 관련: ADR-0038(계층 해당 여부) · ADR-0004(계층별 red-green) · ADR-0056(moot이면 넘어간다)
- 일부 개정: ADR-0038 — 결정 3의 검사에 「들어오는 길」을 더한다

## 맥락

하네스 저장소에서 `change` 흐름을 처음 실제로 돌렸다. 화면이 없는 변경이라 계약 고정
단계가 `test.ui.applicability = not-applicable`, `test.integration.applicability =
applicable`로 판정했다. 화면 계층 다섯 단계는 판정을 근거로 넘어갔는데, **통합 설계에서
섰다.**

```yaml
- id: integration-design
  expectAnyOf:
    - conditions: [{ evidence: test.ui.result, status: passed, from: ui-green }]
    - conditions: [{ evidence: test.integration.applicability, status: not-applicable, from: specification }]
```

화면 결과는 영영 없고 통합은 해당이므로 두 묶음 모두 성립하지 않는다. E2E 설계도 같은
모양이었다 — 통합이 해당 없고 E2E가 해당이면 선다. 세 흐름 여섯 단계가 그랬다.

ADR-0038의 검사는 **이 계층이 해당 없을 때 나가는 길**만 봤다. **앞 계층이 해당 없을 때
들어오는 길**은 보지 않았다. 계층이 전부 해당이거나 뒤쪽만 해당 없는 변경에서는 드러나지
않는다.

## 결정 1 — 계층의 첫 단계는 앞 계층의 해당 없음도 전이 근거로 갖는다

```yaml
- id: integration-design
  expectAnyOf:
    - conditions: [{ evidence: test.ui.result, status: passed, from: ui-green }]
    - conditions: [{ evidence: test.ui.applicability, status: not-applicable, from: specification }]
    - conditions: [{ evidence: test.integration.applicability, status: not-applicable, from: specification }]
```

`change` · `bugfix` · `review`의 통합 · E2E 첫 단계에 더했다. 판정은 여전히 계약 고정
단계가 한다. 실행자가 고르는 것이 아니다.

## 결정 2 — 검사를 붙인다

계층 단계가 다른 판정 대상 계층의 결과(`test.<앞>.result` · `test.<앞>.manual-result`)를
기다리면, 같은 단계에 `test.<앞>.applicability = not-applicable` 묶음이 있어야 한다. 없으면
검증이 실패한다. 그 결과를 함께 요구하는 묶음은 길로 치지 않고, `expect`에서 기다리면 묶음이
있어도 실패한다 — `expect`는 어느 묶음으로 들어오든 함께 걸린다.
`unit`은 판정 대상이 아니라 결과가 항상 있으므로 보지 않는다.

## 버린 대안

- **해당 없는 계층이 `passed` 결과를 남기게 한다.** 돌리지 않은 테스트가 통과했다고 적게
  된다. 판정 문지기가 그 기록을 실제 실행으로 읽는다.
- **단계 안내가 「앞 계층이 해당 없음」을 알아서 통과로 본다.** 전이 근거가 선언 밖으로
  나간다. 워크플로 파일만 읽어서는 왜 넘어갔는지 알 수 없다.

## 대가

- 앞 계층의 해당 없음 하나로 들어온다. 그보다 앞 계층의 통과는 이 묶음이 요구하지 않는다 —
  단계 순서(`dependsOn`)와 판정 단계의 전이 조건(`test.unit.result = passed`)에 기댄다. 문지기
  `require-test-evidence`는 그 기록이 있는지만 본다. 기존의 나가는 길 묶음과
  같은 수준이다.
- 묶음이 하나씩 늘어 선언이 길어진다.

## 검증

- 고치기 전 선언에 검사를 돌리면 두 단계를 짚는다.
- 세 흐름의 실제 선언이 검사를 통과하는지 계약 테스트가 본다.

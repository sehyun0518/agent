# Incident

출시된 것에서 난 문제를 다루는 레이어입니다.

## 책임

- 영향 범위를 읽어 적습니다.
- 원인을 모르는 채로 영향을 멈출 방법을 정합니다.
- 원인과, 왜 출시 전에 드러나지 않았는지를 적습니다.
- 같은 종류의 문제가 다음에는 어디서 걸리는지 적습니다.

## 하지 않는 일

- 재현 테스트부터 시작하지 않습니다.
- 코드를 고치지 않습니다. `bugfix`의 일입니다.
- 실제 환경을 직접 바꾸지 않습니다. `rollout`의 일입니다.

## 변형

| 변형 | 하는 일 | 증거 |
|---|---|---|
| `impact` | 영향 범위 확인 | `incident-impact` |
| `mitigation` | 완화 | `incident-mitigation` (`mitigated` · `not-needed` · `not-possible`) |
| `cause` | 원인 파악 | `incident-cause` (`identified` · `unknown`) |
| `prevention` | 재발 방지 기록 | `incident-prevention` |

`incident` 워크플로가 순서를 정하고 `cause`는 `require-mitigation-first` 게이트를
지납니다. 근거는 [ADR-0050](../../docs/adr/0050-remaining-loops.md)에 있습니다.

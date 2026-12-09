# Performance

수치가 예산 안에 있는지를 다루는 레이어입니다. 변경마다 돌지 않고 신호가 있을 때만
시작합니다.

## 책임

- 신호를 적고 기준선을 다시 잴 수 있는 방법으로 잽니다.
- 바꾸기 전에 가설과 폐기 기준을 적습니다.
- 같은 방법으로 다시 잽니다.
- 미리 정한 기준에 비춰 채택하거나 버립니다.

## 하지 않는 일

- 제품 코드를 고치지 않습니다. `change`의 일입니다.
- 재지 않은 값을 적지 않습니다.
- 신호 없이 시작하지 않습니다.

## 변형

| 변형 | 하는 일 | 증거 |
|---|---|---|
| `baseline` | 기준선 측정 | `performance-baseline` |
| `hypothesis` | 가설 | `performance-hypothesis` |
| `remeasure` | 재측정 | `performance-remeasurement` |
| `verdict` | 채택 또는 폐기 | `performance-verdict` (`adopted` · `discarded`) |

`performance` 워크플로가 순서를 정하고 `remeasure`는 `require-same-measurement` 게이트를
지납니다. 근거는 [ADR-0050](../../docs/adr/0050-remaining-loops.md)에 있습니다.

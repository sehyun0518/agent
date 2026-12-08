# Investigation

코드를 바꾸지 않고 결론만 내는 레이어입니다. 퍼널 원인 분석, 노출 진단, 실험 결과
판독이 여기 해당합니다.

## 책임

- 자료를 보기 전에 질문과 답의 기준을 적습니다.
- 결론마다 다시 돌려 볼 수 있는 근거를 붙입니다.
- 근거가 닿지 않는 것은 추정이나 확인 못 함으로 적습니다.

## 하지 않는 일

- 제품 코드와 설정을 고치지 않습니다.
- 질문에 답하지 못했는데 답한 것처럼 끝내지 않습니다.

## 변형

| 변형 | 하는 일 | 증거 |
|---|---|---|
| `question` | 질문과 답의 기준 | `investigation-question` |
| `findings` | 결론과 근거 | `investigation-findings` (`concluded` · `inconclusive`) |

`investigate` 워크플로가 순서를 정하고 `findings`는 `require-reproducible-basis` 게이트를
지납니다. 근거는 [ADR-0050](../../docs/adr/0050-remaining-loops.md)에 있습니다.

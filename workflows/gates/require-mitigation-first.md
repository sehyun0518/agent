# 이관 게이트 — 완화 판정 먼저

- 소유: **하네스**. 레이어가 아니다.
- 연결: 워크플로 step의 `gate: require-mitigation-first`
- blocking: 예.
- 소비 증거: `incident-impact` · `incident-mitigation` · `rollout-verification`

## 왜 필요한가

버그 수정 흐름은 재현 테스트부터 시작한다. 출시된 것의 문제를 그 순서로 다루면 영향이
계속되는 동안 원인을 파게 된다. 원인을 몰라도 멈출 수 있는 경우가 많다.

## 검사

| 상황 | 판정 |
|---|---|
| `incident-impact`가 없다 | **차단.** 무엇을 멈추는지 모른다 |
| `incident-mitigation`이 없다 | **차단** |
| `planned`인데 `rollout-verification: passed`가 없다 | **차단.** 수단을 정한 것은 완화가 아니다 |
| `rollout-verification`이 이 완화의 적용에 대한 것이 아니다 | **차단** |
| `rollout-verification: failed` | **차단.** `mitigation`으로 되돌려 다른 수단을 정한다 |
| 확인 항목이 "영향이 멈췄는가"를 보지 않는다 | **차단.** 적용된 것과 멈춘 것은 다르다 |
| `not-needed`인데 영향이 멈췄다는 근거가 없다 | **차단** |
| `not-possible`인데 살펴본 수단이 적혀 있지 않다 | **차단** |

## 이 게이트가 막지 않는 것

**완화가 안 되는 것 자체는 막지 않는다.** `not-possible`은 통과한다. 멈출 수단이 없으면
원인을 찾아 고치는 것이 유일한 길이다. 막는 것은 완화를 **살펴보지도 않고** 원인으로
넘어가는 것이다.

## 완화를 적용하는 일

이 흐름은 실제 환경을 바꾸지 않는다. `mitigation`은 수단을 정하고 `planned`로 끝난다.
적용은 `rollout`을 사람이 시작해서 하고, 그 흐름의 계획이 "영향이 멈췄는가"를 확인
항목으로 가져야 한다. `rollout-verification: passed`가 남은 뒤 사람이 `cause`를 시작한다.

그래서 `cause`는 자동으로 이어지지 않는다(`trigger: manual`). 자동이면 수단을 정한
순간에 원인 단계가 시작된다.

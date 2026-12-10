---
description: 통합 경계와 사용자 여정을 건드리지 않는 변경을 unit → ui 두 계층의 red-green으로 끝낸다. 요구사항 단계가 없고 integration · e2e 단계가 없다. 계약 고정에서 integration · e2e가 둘 다 해당 없음으로 판정되지 않으면 이 흐름을 쓰지 않고 change로 옮긴다 (ADR-0045).
---

`workflows/change-light.yaml`를 읽고 그 순서대로 진행한다. 단계 14개다. 수동인 Git 단계 6개는 순서에 들지 않는다.

각 step의 `expect`·`expectAnyOf`가 전이 조건이고, `gate`가 가리키는
`workflows/gates/*.md`가 무엇을 봐야 하는지 정한다. 계층은 전부 필수다 —
건너뛰는 것이 아니라 계약 고정 단계의 `test.<layer>.applicability` 판정이
`not-applicable`일 때 넘어간다 (ADR-0038).

순서를 여기 옮겨 적지 않는다. 워크플로 파일이 단일 출처다.

**워크플로 파일에 없는 단계가 1개 더 있다.**

- `packs/packs.yaml`의 팩이 `workflowExtensions`로 끼운다 — `accessibility`

삽입 지점은 팩이 소유하므로 그 파일에서 읽는다. 워크플로 파일만 따르면
팩이 끼운 단계가 통째로 빠지고, 아무것도 그것을 지적하지 않는다.

저장소가 그 팩을 켰을 때만 붙는다. 붙는지는 `npm run step`이 말한다.

**자동이 아닌 것.** 이 저장소에는 워크플로 실행 엔진도 증거 저장소도 없다
(ADR-0002). 단계 호출과 증거 기록은 사람 또는 메인 에이전트가 한다. 게이트가
증거를 본다고 돼 있으면 그 증거를 실제로 남겼는지 직접 확인해야 한다.

Git 작업은 이 흐름에 자동으로 붙지 않는다. `/git-commit`처럼 따로 부른다.

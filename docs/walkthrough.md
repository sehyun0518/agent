# 작업 하나를 끝까지

실제 요청 하나가 발화에서 판정까지 가는 과정. `docs/operations.md`가 기준이라면 이 문서는
**그 기준이 실제로 어떻게 적용되는지**다.

예시 작업: **"설정 페이지에 알림 토글 추가"**

---

## 0. 시작 전에 정할 것 하나

워크플로를 고른다. 새 기능이니 `change`다.

```sh
cat workflows/change.yaml     # 대본. 자동으로 돌지 않는다
```

저장소가 화면 팩(`ui`, 실행 환경 팩을 고르면 함께 온다)을 골랐으면 여기에 한 단계가 더 끼어든다.

| 끼는 것 | 어디에 |
|---|---|
| `accessibility` | `documentation` **앞** |

이건 `packs/packs.yaml`의 `ui` 팩이 `workflowExtensions`로 정한다.

**끼우지 않는 것도 있다.** `design`과 `project-design-inspect`·`decide`·`scaffold`는 사람이
부를 때만 도는 스킬이다(`run.manual`). 흐름에 끼울 수 없고 모델이 스스로 고르지도
않는다 — 기능 요청이 프로젝트 골격을 다시 정하게 두지 않는다 (ADR-0010 · ADR-0057).

---

## 1. requirements — 발화를 스펙으로

```text
호출: discussion
입력: "설정 페이지에 알림 토글 추가해줘"
```

이 역할은 **도구가 없다.** 레포를 뒤지지 않고 발화만 본다. 필수 슬롯을 채우려 하고,
못 채우면 묻는다.

```text
Q1. 대상 디바이스와 브라우저 하한은?
Q2. 토글을 끄면 기존 알림도 취소되나, 새 알림만 안 오나?
Q3. 이번에 제외할 것은? (예: 알림 종류별 세분화)
```

**여기서 통과 조건**

```yaml
kind: completeness-check
status: passed
summary: "필수 슬롯 7/7, 수용 기준 3개, 미확인 추론 0"
```

`failed`면 어느 슬롯이 왜 미달인지가 `summary`에 있어야 한다. "미달"만 적혀 있으면
다음 라운드에 뭘 물을지 알 수 없다.

**자주 걸리는 것** — 수용 기준이 "사용성이 좋다" 같은 문장이면 `failed`다. 글자가
들어있다고 채워진 게 아니다. 판정 가능해야 한다.

```text
✅ "토글을 끄고 새로고침해도 꺼진 상태가 유지된다"
❌ "설정이 잘 저장된다"
```

---

## 2. specification — 스펙을 계약으로

```text
호출: spec
```

여기서 나오는 건 **파일**이다. 대화 속 설명은 계약이 아니다 — 하류는 격리된 컨텍스트에서
돌기 때문에 대화를 보지 못한다.

고정해야 할 네 가지:

```ts
// 1. 타입과 props
interface NotificationToggleProps {
  enabled: boolean
  onChange: (enabled: boolean) => void
  disabled?: boolean
}

// 2. API 스키마
type UpdateSettingsRequest = { notifications: boolean }
type UpdateSettingsResponse = { notifications: boolean; updatedAt: string }

// 3. 데이터 접근 훅 시그니처  ← 실제 훅이 아니라 시그니처
function useNotificationSetting(): {
  enabled: boolean
  isLoading: boolean
  error: Error | null
  update: (next: boolean) => Promise<void>
}

// 4. test-id 규약
// data-testid="settings-notification-toggle"
```

3번이 중요하다. **실제 훅 없이도 구현이 가능해야** 한다. 구현자는 격리된 worktree에서
돌아 데이터 레이어의 실제 파일을 보지 못한다. 시그니처만 있으면 완성할 수 있고, 실제
훅은 병합 시점에 연결된다.

4번도 마찬가지다. 테스트 작성자는 DOM을 보지 못한 채 테스트를 쓴다.

**통과 조건**

```yaml
kind: contract-diff
status: recorded
summary: "신규 인터페이스 3, 변경 0, 제거 0"
artifact: .harness/runs/{runId}/contract-diff.md
```

`status: violated`는 이미 고정된 계약이 재고정 절차 없이 바뀐 경우다. 하류가 이전
계약에 기대 작업 중일 수 있으므로 `contract-violation`으로 분류한다.

여기서 **문서 영향도 함께 판정한다.**

```yaml
kind: documentation-impact
status: required          # 또는 not-applicable
summary: "레이어가 늘어 README 색인과 walkthrough가 낡음"
artifact: docs/specs/{feature}.md#documentation-impact
```

`required`면 영향받는 문서를 경로로 나열한다. "문서 갱신 필요"는 판정이 아니다.
문서화 레이어가 이 판정을 스스로 하지 않는 이유는 ADR-0005 결정 1에 있다 — 자기 일의
유무를 자기가 선언하면 그 판정을 검증할 근거가 사라진다.

---

## 3. 계층별 Red-Green

계약 고정 단계가 `specification.test-plan`에 순수 함수, UI, 통합 경계, 사용자 여정과
각 계층의 적용 여부를 기록한다. 이후 한 호출은 계층 하나만 다룬다.

그 전에 `baseline`(`test-execution#baseline`)이 첫 구현 전의 트리에서 최종 검증과 같은 명령(프로파일의
`lint` 키는 빼고)을 한 번 돌려 실패 목록을 남긴다. 뒤의 실패가 전부 그 목록과 같으면
`baseline-only`로 적고 판정까지 간다 (ADR-0085 · ADR-0086). 명령마다 돈 테스트 수도 함께 남긴다. 최종 검증의
수가 그보다 적거나 0개면 판정 역할이 까닭을 확인한다 (ADR-0088).

```text
test-design#unit → unit red → implementation#logic → unit green
→ implementation#ui-scaffold → test-design#ui → ui red → implementation#ui → ui green
→ test-design#integration → integration red → implementation#integration → integration green
→ test-design#e2e → e2e red → implementation#e2e → e2e green
```

integration · e2e는 테스트가 **첫 실행부터 전부 통과**할 수 있다. 앞 계층이 그 협력을 이미
만들었기 때문이다. 그때는 `moot`로 남기고 그 계층의 구현과 green을 넘어간다 — 만들 것이
없고, 다시 돌려도 같은 실행이다 (ADR-0056).

unit은 DOM을 import하지 않고 진도 계산·잠금 판정·데이터 변환 같은 순수 함수만
검증한다. UI는 검증된 함수와 실제 컴포넌트를 결합한다. integration은 여러 실제 모듈의
경계를, e2e는 브라우저 사용자 여정을 검증한다.

신규 컴포넌트는 unit green 뒤에 계약된 export와 props만 가진 무동작 스캐폴드를 먼저
만든다. 따라서 UI red는 import 오류가 아니라 렌더링·상호작용 단언 실패로 남는다.

```yaml
kind: test.ui.result
status: failed
summary: "1 failed — NotificationToggle.ui.test.tsx > 저장 실패 시 원상 복구"
artifact: .harness/runs/{runId}/ui.json

kind: test.ui.red-proof
status: confirmed
summary: "컴포넌트는 정상 렌더됐고 원상 복구 단언이 실패함"
```

컴파일·import·문법·픽스처·러너 오류는 어느 계층에서도 `rejected`다. 구현자는 현재
계층 테스트를 쓰지 않고 이미 확인된 red를 green으로 만든다.

---

## 4. 구현과 증거

게이트는 구현 변형과 같은 계층의 `test.<layer>.red-proof: confirmed`를 요구한다.
`ui-scaffold`만 예외이며 수용 기준 동작을 포함할 수 없다.

구현자가 소비하는 세 가지 — 어느 것도 새로 정의하지 않는다:

1. 고정된 계약 (2번 산출)
2. 디자인 토큰 (저장소의 디자인 표준. 계약의 시각 확인 절이 무엇을 쓰는지 가리킨다)
3. 데이터 접근 인터페이스 (시그니처. 실제 훅이 아니다)

**테스트를 쓰지 않고 돌리기만 한다.** 이미 있는 테스트를 초록으로 만드는 것이 목표다.

```yaml
kind: changed-files
status: recorded
summary: "3 files — NotificationToggle.tsx, SettingsPage.tsx, tokens 적용"
artifact: .harness/runs/{runId}/changed-files.json
```

여기서 돌린 자가 검증은 **작업 방식이지 기록의 증거가 아니다.** 초록이 됐다고 게이트를
통과한 게 아니다. 판정 근거가 되는 증거는 다음 단계가 만든다.

---

## 5. 계층별 green과 생략

```text
호출: test-runner (unit) → test-runner (ui) → test-runner (integration) → test-runner (e2e)
```

**하나로 합치지 않는다.** 각 층이 자기 신호와 증거를 낸다.

```yaml
# unit
kind: test.unit.result
status: passed
summary: "13 passed"

# ui
kind: test.ui.result
status: passed
summary: "6 passed"

# integration
kind: test.integration.result
status: passed
summary: "4 passed"

# e2e
kind: test.e2e.result
status: passed
summary: "2 passed"
```

### 해당되지 않으면

**계층은 전부 필수다. 생략하는 것이 아니라 해당되지 않을 때 넘어간다.**

그리고 **그 판정은 계약 고정 단계가 한다.** 실행자가 자기 일의 유무를 스스로
선언하면 그 판정을 검증할 근거가 사라진다 (ADR-0038).

```yaml
# specification 단계가 남긴다. 실행 계층은 읽기만 한다.
kind: test.e2e.applicability
status: not-applicable
summary: "이번 변경은 기존 설정 페이지에 토글 하나를 더한 것이고
          라우팅·인증 경로를 건드리지 않는다"
producedBy: specification
step: specification
```

`unit`은 해당 있음이 기본이다. 입력과 출력이 있는 동작이 하나라도 바뀌면 해당 있음이다. 해당 없음으로
넘어가려면 사람의 승인이 있어야 하고, ui · integration · e2e 가운데 하나 이상이 실패를 먼저 확인한 뒤
통과해야 한다. 그때 구현은 처음 해당 있음인 계층의 구현 단계에서 한다 (ADR-0087).

```text
✅ "이번 변경은 순수 함수만 건드리고 UI 경로가 없음"
❌ "이번엔 필요 없어서"
```

사유 없는 생략은 "전부 통과"처럼 읽힌다.

---

## 6. accessibility — 팩이 끼운 단계

```text
호출: accessibility   (화면 팩이 documentation 앞에 삽입)
실행: accessibility-audit 스킬 — 따로 돈다. 읽기 전용 실행자가 돌린다
```

이 단계에는 **역할이 없다.** 프로파일은 스킬에 "따로 돈다 · 읽기 전용 · 이 도구"만 적고,
실행자 파일은 생성기가 낸다. 스킬은 부른 쪽의 대화를 보지 못하므로 흐름의 기록을
입력으로 받는다 (ADR-0055).

자동 검사 너머를 본다 — 키보드 조작, 포커스 관리, 스크린리더 시맨틱, 명도 대비,
모션 환경설정.

이 단계는 **코드를 고치지 않는다.** 지적만 낸다. 지적마다 파일·위치·근거 WCAG 기준과
함께 **어떻게 고칠지**를 적고, `routing`이 정한 소유자를 표시한다. 대비 문제의 뿌리가
토큰이면 `design`(사람이 부른다), 마크업이면 `implementation`이다.

고치지 않는 이유는 이 단계가 모든 계층 green 뒤에 있기 때문이다. 여기서 코드를 고치면
그 수정을 검증할 단계가 뒤에 없고, 판정 레이어는 고치기 전 증거를 본다(ADR-0007).

Critical 지적이 있으면 소유자로 되돌아가 해당 계층의 red-green을 다시 탄다.
접근성 수정도 다른 변경과 같은 검증을 받는다.

---

## 7. documentation — 문서 갱신

```text
호출: documentation
```

2번에서 고정한 `documentation-impact` 판정이 범위를 정한다. 문서화 역할은 무엇을 고칠지
**스스로 정하지 않는다.**

```yaml
changeset:
  - path: README.md
    reason: 레이어가 7개에서 8개로 늘어 바로가기 표에 행 추가
  - path: capabilities/README.md
    reason: 같은 이유로 레이어 목록 표에 행 추가
```

고친 문서마다 **왜 고쳤는지** 적는다. "README 갱신"은 근거가 아니다.

manifest가 단일 출처다. 문서와 `capability.yaml`이 다르면 문서를 고친다. 문서가 코드와
다른데 코드가 틀린 것으로 보이면 고치지 않고 지적으로 남긴다.

`.claude`·`.codex`는 생성물이라 직접 고치지 않는다. 소스를 고치고
`npm run generate`로 다시 만든다.

**생략하려면**

판정이 `not-applicable`이어야 하고, 구체적인 사유가 필요하다.

```yaml
kind: documentation.skip-justification
status: recorded
summary: "내부 헬퍼 시그니처만 변경. 외부에서 관찰되는 계약이 그대로라 낡는 문서 없음"
```

승인은 필요 없다. UI 계층과 같은 등급이다.

---

## 8. review — 판정

```text
호출: review
게이트: workflows/gates/require-test-evidence.md
      workflows/gates/require-documentation-evidence.md
```

게이트가 먼저 본다. 증거가 없거나 생략 사유가 비어 있으면 **판정하지 않고 되돌린다.**
판정 축이 둘이라 게이트도 둘이다 — 하나가 두 축을 겸하면 이름과 실제 책임이 어긋난다.

`review`는 **테스트를 돌리지 않는다.** 증거를 읽는다.

```markdown
## 판정: PASS

### 계약 적합성
- props가 계약과 일치 ✓
- 데이터 접근 인터페이스가 실제 훅에 연결됨 ✓
- 디자인 토큰 하드코딩 없음 ✓

### 증거
- test.unit.result: passed (13)
- test.ui.result: passed (6)
- test.integration.result: passed (4)
- test.e2e.result: passed (2)

### 지적
- Warning: SettingsPage.tsx:45 — 토글 상태 변경 시 낙관적 업데이트가
  에러 경로에서 롤백되지 않을 수 있음. 소유자: implementation
```

지적마다 **파일·라인·위반한 규칙**을 적는다. 모호한 피드백은 라우팅이 불가능하다.

소유자 이름은 `routing`이 정한다 — 코어 줄은 `packs/packs.yaml`의 `base`에, 나머지는 고른 팩에 있다.

---

## 9. Git — 여기서 자동으로 이어지지 않는다

```text
호출: git-operator (commit)     ← 사람이 명시적으로
```

`review`가 PASS를 냈다고 커밋이 자동으로 되지 않는다. 그리고 커밋이 됐다고 푸시가
자동으로 되지 않는다.

```text
commit ─╳→ push ─╳→ pr-create
```

각각 따로 부른다. `push`·`pr-create`·`pr-update`는 승인(`approval-record: granted`)이
필요하다. 커밋 메시지와 PR 본문에 자동화 도구 출처 문구를 자동으로 넣지 않는다.

---

## 실패했을 때

각 단계는 실패를 **4분류 중 하나**로 판정한다.

| 분류 | 동작 | 예 |
|---|---|---|
| `transient` | 재시도 (기본 2회) | 네트워크 일시 오류 |
| `precondition-unmet` | 선행 단계로 되돌림 | red 증거가 없음 |
| `contract-violation` | 에스컬레이션 | 고정된 계약이 말없이 바뀜 |
| `policy-denied` | **즉시 중단. 재시도 불가** | 승인 없이 푸시 시도 |

`policy-denied`가 재시도되지 않는 것은 스키마가 고정한다 —
`"action": {"const": "halt"}`. 재시도로 뚫리면 막는 의미가 없다.

되돌릴 곳은 증상이 정한다.

| 증상 | 되돌릴 곳 |
|---|---|
| 수용 기준이 모호 | `discussion` |
| 프로젝트 상수 부재·암묵 규약 충돌 | `project-design-decide` |
| 계약 드리프트·타입 불일치 | `spec` |
| 토큰 부재·대비 부족 | `design` |
| 테스트가 안 돌음·red `rejected` | `tester` |
| 마크업·렌더 상태 | `implementation` |
| 데이터 페칭·상태 로직 | `implementation` |
| 커버리지 누락 | `tester` |
| 문서 누락·설명과 계약 불일치 | `documentation` |
| 문서 영향 판정이 없음 | `spec` |

---

## 짧은 작업은 어디까지 줄이나

전부 다 돌릴 필요는 없다. 다만 **줄여도 되는 것과 안 되는 것**이 있다.

| 단계 | 줄일 수 있나 |
|---|---|
| `discussion` | 요구사항이 이미 명확하면 생략 |
| `spec` | 계약이 안 바뀌면 확인만 (차이 0으로 기록) |
| 적용되는 각 계층의 `tester` → red → `implementation` → green | **줄이지 않는다.** 이 공정의 핵심 |
| `ui` | UI가 없다는 구체적 test-plan 사유가 있으면 생략 |
| `integration`·`e2e` | 사유 + 승인이 있으면 생략 |
| `unit` | 입력과 출력이 있는 동작이 바뀌면 생략 불가. 하나도 바뀌지 않으면 사유 + 승인 + 다른 계층의 확인이 있을 때 생략 (ADR-0087) |
| `documentation` | 판정이 `not-applicable`이고 구체적 사유가 있으면 생략 |
| 문서 영향 판정 자체 | **생략 불가.** 판정 없이는 문서 단계로 갈 수 없다 |
| `review` | 가능하면 항상 |

---

## 이 흐름이 지켜지는 정도

**정직하게** — 위 순서와 게이트는 **문서상 규칙**이다. 안 지켜도 지금은 아무 일도
일어나지 않는다. 실행 주체는 사람 또는 메인 에이전트다.

자동으로 막히는 건 두 가지뿐이다.

```sh
npm run validate    # 선언끼리 앞뒤가 맞는지
npm run check       # 위 + 미러 드리프트
```

`.harness/runs/{runId}/`에 증거를 남긴다는 규약도 **만드는 주체가 없다.**
실행 코드가 생기는 조건은 `docs/adr/0002-runtime-promotion.md`.

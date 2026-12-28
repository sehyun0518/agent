# 이관 게이트 — 테스트 증거 요구

- 소유: **하네스**. 레이어가 아니다.
- 연결: 워크플로 step의 `gate: require-test-evidence`
- blocking: 예.
- 소비 증거: `test.unit.result` · `test.ui.result` · `test.integration.result` · `test.e2e.result` ·
  `test.integration.manual-result` · `test.e2e.manual-result` · `test.e2e.human-check` ·
  `test.final.result` · `test.baseline.result` ·
  `test.<layer>.applicability` · `approval-record`

## 검사

| 층 | 통과 조건 |
|---|---|
| unit | `test.unit.result`가 존재한다. 없으면 계약 고정 단계가 `test.unit.applicability`를 `not-applicable`로 판정했고 **`approval-record: granted`가 있으며** 아래 「unit을 넘어간 변경」의 조건을 모두 채워야 한다 |
| ui | `test.ui.result`가 있거나, 계약 고정 단계가 `test.ui.applicability`를 `not-applicable`로 판정함 |
| integration | `test.integration.result` 또는 `test.integration.manual-result`가 있거나, 계약 고정 단계가 `test.integration.applicability`를 `not-applicable`로 판정했고 **`approval-record: granted`가 있음** |
| e2e | `test.e2e.result` 또는 `test.e2e.manual-result`가 있거나, 계약 고정 단계가 `test.e2e.applicability`를 `not-applicable`로 판정했고 **`approval-record: granted`가 있거나 승인이 면제됨** (아래 「e2e의 승인 면제」 행) |
| integration의 해당 없음 사유 | 사유가 통합 계층의 두 질문(계약 고정 역할 문서의 해당 여부 판정 · ADR-0072)에 각각 답하고, 질문마다 어떻게 확인했는지(읽은 파일 · 돌린 검색)를 적었고, **두 답이 모두 거짓**임. 하나라도 빠지거나 답이 하나라도 참이면 **차단** — 참이면 해당 있음이다. 사람이 읽어 본다 — 도구는 보지 않는다 |
| e2e의 해당 없음 사유 | 사유가 E2E 계층의 두 질문(계약 고정 역할 문서의 해당 여부 판정 · ADR-0081)에 각각 답하고, 질문마다 어떻게 확인했는지(읽은 파일 · 돌린 검색)를 적었고, **두 답이 모두 거짓**임. 하나라도 빠지거나 답이 하나라도 참이면 **차단** — 참이면 해당 있음이다. 승인이 면제된 판정에도 같다. 사람이 읽어 본다 — 도구는 보지 않는다 |
| e2e의 승인 면제 | 판정 단계의 안내가 「해당 없음 승인 면제」 묶음을 냈고, base 대비 변경 파일이 전부 프로파일의 `e2eExemptPaths` 안이며 프로파일 파일이 그 변경에 없고, 선언한 경로가 E2E 계층이 읽는 것을 담지 않음 (ADR-0081). 셋 다 참이어야 면제다. 하나라도 아니면 **`approval-record: granted`가 있어야 한다** |

증거가 없는데 **해당 없음 판정도 없으면** 차단한다. 판정은 계약 고정 단계가 내고 그
사유를 담는다 — 실행 계층이 자기 일의 유무를 스스로 선언하지 않는다 (ADR-0038).

`integration`·`e2e`의 `not-applicable`은 `approval-record: granted`와 함께 있어야 한다.
**`ui`의 `not-applicable`에는 승인을 요구하지 않는다** (ADR-0070). 화면이 있는지는 저장소의
성격이고 프로파일이 선언한다 — 변경마다 사람에게 되묻지 않는다. 통합 · E2E는 변경마다
달라지는 판단이라 사람이 본다.
계층 넷 중 둘을 통째로 건너뛰는 판정이라 비용이 크다 (ADR-0004). 승인은 사람만 준다 —
역할이 지어내지 않는다. `npm run record -- <흐름> <단계> approval-record granted`로 적는다 —
`<단계>`는 그 계층의 단계 안내가 적는 법으로 내는 단계이고, 판정을 남기는 단계(계약 고정)가
흐름에 있으면 그 단계, 없으면 안내를 낸 단계다. 그 계층의 단계 안내가 승인이 있는지 없는지를
말한다 (ADR-0066 · ADR-0075).

**`e2e`의 `not-applicable`에는 면제가 하나 있다** (ADR-0081). 프로파일이 `e2eExemptPaths`로
「이 경로만 바꾼 변경은 E2E 계층이 볼 것이 없다」고 선언했고 변경 파일이 전부 그 경로 안이면
승인을 요구하지 않는다. 선언을 커밋한 것이 그 종류의 변경에 대한 한 번의 승인이다. 프로파일
파일을 고친 변경, 선언 밖의 파일을 하나라도 건드린 변경, 대조하지 못한 변경은 면제가 아니다.
`integration`에는 면제가 없다. 단계 안내와 기록 명령이 대조해 알리고 증거로는 적지 않는다.

**이 요구는 규약이지 장치가 아니다.** 전에는 `skippable.approvalRequired`가 선언에
있었지만 그것도 어휘에 `approval-record`가 있는지만 봤을 뿐 실제 승인을 강제하지
않았다. 강제 수준은 그대로이고 적히는 자리만 옮겼다.

## unit을 넘어간 변경 — 다른 계층이 확인해야 한다

unit의 해당 없음은 아래가 모두 참일 때만 통과다 (ADR-0087). 하나라도 빠지면 **차단**이다.

1. 사람의 승인(`approval-record: granted`)이 있다. 면제는 없다 — `e2eExemptPaths`는 unit에 적용되지 않는다.
2. ui · integration · e2e 가운데 하나 이상이 `applicable`이다. 넷이 모두 해당 없음이면 승인이 있어도 차단이다.
3. `not-applicable`이 아닌 계층마다 통과한 결과가 있다. `changed-files`와 `human-check`는 결과가 아니다.
4. `applicable`인 계층 가운데 하나 이상의 `red-proof`가 `confirmed`다. `moot`만으로는 모자란다.
5. 사유가 unit 계층의 두 질문(계약 고정 역할 문서의 해당 여부 판정)에 각각 답하고 둘 다 거짓이다. 사람이 읽어 본다.

1 – 4는 도구가 본다. 판정 단계의 안내가 모자란 것을 말하고 기록 명령이 `review-verdict: passed`를 거절한다.
5와 승인이 unit에 대한 것인지는 판정 역할이 원본을 읽어 본다. `test.unit.applicability` 기록이 없으면 해당 있음이다.

## 대상별 명령 — 계획이 지목한 대상마다 결과가 있어야 한다

프로파일이 계층의 명령을 대상별로 선언할 수 있다 (`commands.test.<layer>.targets`,
ADR-0042). 한 저장소가 플랫폼이나 앱마다 다른 러너 명령을 쓰는 경우다.

| 상황 | 판정 |
|---|---|
| 계획이 지목한 대상마다 `target`이 적힌 결과가 있다 | 통과 |
| 지목한 대상 중 하나라도 결과가 없다 | **차단.** 다른 대상의 통과가 대신하지 못한다 |
| 명령이 대상별인데 계획에 대상이 없다 | **차단.** 계약 고정 단계로 되돌린다 |
| 결과에 `target`이 없다 | **차단.** 어느 대상을 돌렸는지 알 수 없다 |

대상을 고르는 것은 **계약 고정 단계**다. 실행 계층이 고르면 돌리기 쉬운 대상만 돌리고
계층이 통과로 기록된다 — 계층 해당 여부와 같은 이유다 (ADR-0038).

해당 없음인데도 돌리는 계층(unit · 통합)은 계획에 대상을 적지 않는다. 프로파일의 대상을 전부 돌리고, 하나라도 결과가 없으면 **차단**이다 (ADR-0089).

**이 요구는 규약이지 장치가 아니다.** 증거 대조 도구는 `kind` · `status` · `step`만 본다.
대상별 누락은 판정 레이어가 계획과 증거를 나란히 읽어 잡는다.

## `manual-result` — 러너 없이 검증한 경우 (integration·e2e만)

러너가 저장소 밖 환경(에뮬레이터·기기·실 서버)을 요구해 둘 수 없는 저장소가 있다. 그때
문서화된 절차로 검증한 결과를 `test.<layer>.manual-result`로 남긴다 (ADR-0013).

**생략이 아니다.** 검증은 했고 러너를 쓰지 않았을 뿐이다. 그래서 `approval-record`를
요구하지 않는다 — 승인은 "검증을 포기한다"에 붙는 것이지 "다른 방법으로 검증했다"에
붙는 것이 아니다.

**세 조건을 전부 만족해야 인정된다. 하나라도 빠지면 차단이다.**

1. **어느 문서를 따랐는지 지목한다.** 프로파일의 `testing.layers.<layer>.manual.procedure`가
   가리키는 흐름 문서 중 어느 것인지가 증거에 적혀 있어야 한다. 문서 없는 수동 확인은
   `manual-result`가 아니다.
2. **누가 언제 확인했는지 적는다.** "확인함"만으로는 재현도 감사도 불가능하다.
3. **절차가 재현 가능하다.** 다음 사람이 같은 문서로 같은 확인을 할 수 있어야 한다.
   "화면 보고 이상 없었음"은 절차가 아니다.

조건 1이 핵심이다. `manual-result`를 주장하려면 **무엇을 따랐는지 지목해야 한다.**
지목할 수 없으면 그것은 검증이 아니라 인상이고, 인상은 생략에 가깝다.

**프로파일이 그 계층을 `manual`로 선언하지 않았으면 `manual-result`는 무효다.** 러너가
있는데 수동으로 했다면 러너를 돌리지 않은 이유부터 물어야 한다. 검증기가 `manual`과
`commands.test.<layer>`가 함께 있는 것을 막는다.

**`unit`·`ui`에는 없다.** 두 계층은 같은 프로세스 안에서 도므로 "러너를 둘 수 없다"가
성립하지 않는다.

## `human-check` — 러너가 판정하지 못하는 잔여분 (e2e만)

러너가 있는 저장소에도 러너가 판정하지 못하는 것이 남는다 — 화면 낭독의 실제 청취,
실기기 결제, 실제 푸시 수신. 프로파일이 `testing.layers.e2e.humanCheck`로 선언하고
결과를 `test.e2e.human-check`로 남긴다 (ADR-0041).

**이 게이트의 통과 조건이 아니다.**

| 상황 | 판정 |
|---|---|
| `test.e2e.result` 있음, `human-check: pending` | 통과. 판정 레이어가 후속 항목으로 싣는다 |
| `test.e2e.result` 있음, `human-check: failed` | 통과. 판정 레이어가 지적으로 싣는다 |
| `test.e2e.result` 없음, `human-check: passed` | **차단.** 사람 확인은 러너 결과를 대신하지 못한다 |

`pending`은 막지 않지만 지우지도 않는다. `review-findings`에 **후속 항목**으로 남아
PR 본문에 나간다.

`passed` · `failed`에는 `manual-result`의 세 조건이 붙는다. 조건 1의 문서는
`testing.layers.e2e.manual.procedure`가 아니라 **`testing.layers.e2e.humanCheck.procedure`**
가 가리키는 것이다 — 둘은 함께 둘 수 없으므로 `manual` 쪽을 그대로 읽으면 성립할 수
없다. 누가 언제 확인했는지와 재현 가능성은 같다. 프로파일이
`humanCheck`를 선언하지 않았으면 `human-check`는 무효다.

**`manual`과 다른 점.** `manual`은 계층에 러너가 없다는 선언이고 그 결과가 계층을
통과시킨다. `humanCheck`는 러너가 있다는 전제 위의 잔여분이고 계층을 통과시키지 않는다.
검증기가 둘을 함께 두는 것을 막는다.

## 최종 검증 — 판정이 읽는 트리에서 돈 증거

계층별 green은 **그 계층을 구현한 직후의 트리**에서 난다. 뒤 계층의 구현이 앞 계층을
깨도 앞 계층의 증거는 `passed`인 채 남는다. 그래서 판정 직전에 러너가 있는 계층을 전부
다시 돌리고 `test.final.result`로 남긴다 (ADR-0043).

최종 검증 단계가 없는 흐름(`bugfix-light`)은 green 확인 단계가 같은 증거를 남기고, 판정 단계의
전이 조건이 그 단계를 `from`으로 적는다. 검사는 같다 (ADR-0084).

| 상황 | 판정 |
|---|---|
| `test.final.result: passed`이고 그 `tree`가 판정 대상 트리와 같다 | 통과 |
| `test.final.result`가 없다 | **차단** |
| `test.final.result: baseline-only`이고 그 `tree`가 판정 대상 트리와 같다 | 통과. 실패가 전부 기준선과 같다 — 판정 역할이 기준선과 견준 결과를 본다 (ADR-0085) |
| `test.final.result: baseline-only`인데 기준선과 최종 검증의 원본 첫 줄 `# 명령:`이 다르다 | **차단.** 같은 명령의 실패가 아니다. `passed`에는 이 대조가 없다 |
| `failed` · `errored` | **차단.** 깨진 계층의 구현 단계로 되돌린다. `review`의 전이 조건이 채워지지 않으므로 판정 단계는 열리지 않는다 |
| `tree`가 판정 대상 트리와 다르다 | **차단.** 최종 검증 뒤에 무엇인가 바뀌었다 |

`baseline-only`는 기록 명령이 실패 목록을 기준선(`test.baseline.result`)과 견주어 전부 같을 때만 받는다. 같다는 것은 명령 키 · 대상 · 실패 종류 · 테스트 이름이 다 같다는 것이다. 계층 결과(`test.<layer>.result`)의 `baseline-only`도 같다 (ADR-0085).

프로파일이 `lint` 키를 선언했으면 최종 검증이 계층 명령과 함께 그 명령을 돌리고 원본을 `test.final.result`에 함께 담는다. 기준선은 lint를 돌리지 않는다 — lint가 실패하면 `failed`이고 `baseline-only`가 될 수 없으며, 위 `# 명령:` 대조에서 lint 원본은 뺀다. 키를 선언한 저장소에서 lint 원본이 빠진 `test.final.result`는 `passed`여도 **차단**이다 (ADR-0086).

최종 검증에서 돈 테스트 수가 기준선보다 적거나 0개면 판정 역할이 까닭을 확인한다. 계약이나 diff로 설명되지 않으면 `passed`로 판정하지 않는다. 수를 견주지 못한 것은 줄지 않았다는 뜻이 아니다. 기록 명령은 알리기만 한다 — 거절하지 않고 사람의 승인도 요구하지 않는다 (ADR-0088).

해당 없음으로 판정된 통합 계층도 프로파일에 명령이 있으면 기준선과 최종 검증이 함께 돌린다. 그 원본이 빠진 `test.final.result`는 `passed`여도 **차단**이다. 기준선에 없던 실패는 해당 없음 판정이 틀렸다는 신호이므로 계약 고정 단계로 되돌린다. 기준선부터 환경이 없어 돌지 못했으면 수가 `unknown`이고, 차단하지 않고 후속 항목으로 싣는다. E2E와 ui 계층은 해당 없음이면 돌리지 않는다 (ADR-0089).

계층별 증거를 대신하지 않는다. red → green의 순서는 계층별 증거가 보이고, 최종 검증은
그 결과가 끝까지 유지됐는지만 보인다.

## 재판정 — 판정은 그 트리에만 유효하다

`review-verdict`는 `passed` · `failed` 둘뿐이고 판정한 `tree`를 적는다.

- `failed` 뒤에 고쳤으면 **최종 검증과 판정을 다시 거친다.** 고친 쪽의 "반영했다"는
  판정이 아니다.
- `passed` 뒤에 고쳐도 같다. 판정한 트리와 지금 트리가 다르면 그 판정은 낡았다.
- `change` · `change-light` · `bugfix` · `bugfix-light`의 `pr-create` · `pr-update`는 `review-verdict: passed`를 전이
  조건으로 본다. 실패 판정인 채 PR이 나가지 않는다.

**`tree`는 도구가 적고 도구가 견준다** (ADR-0064). `npm run record`가 `test.final.result`와
`review-verdict`를 적을 때 지금 작업 트리의 트리 SHA를 넣고, 단계 안내가 그 증거에 기대는
단계에서 지금 트리와 견줘 같다 · 다르다 · 없다를 말한다.

**막지는 않는다.** 전이 조건의 대조는 여전히 `kind` · `status` · `step`만 본다. 다르다고
나왔을 때 최종 검증으로 되돌리는 것은 사람 또는 메인 에이전트다.

## 왜 판정 레이어가 직접 돌리지 않는가

전에는 판정 레이어가 전체 하네스를 돌려 판정했다. 그러면 두 가지가 어긋난다.

1. **읽기 전용 경계가 흐려진다.** 하네스를 돌리려면 실행 권한이 필요하고, 실행 권한이
   있으면 "잠깐 고쳐서 다시 돌려보는" 여지가 생긴다. 판정 레이어는 판정만 한다.
2. **증거가 중복 생산된다.** 같은 `test.unit.result`를 test-execution과 review가
   각각 만들면 어느 쪽이 기록의 근거인지 알 수 없다.

판정 레이어는 증거를 **소비**한다. 증거가 없으면 판정하지 않고 되돌린다.

## 차단 시

`precondition-unmet`으로 분류하고 되돌린다. 어디로 보낼지는 프로파일의 `routing`이 정한다.

생략 사유가 비어 있거나 "해당 없음" 수준이면 그것도 차단이다. 침묵 생략은 "전부 통과"로
읽히기 때문에, 사유를 남기게 하는 것이 이 훅의 핵심이다.

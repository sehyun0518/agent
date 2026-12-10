# 계약: 단계 안내가 승인 요구 · 쓰는 도구 · 증거 폴더를 사실대로 말한다

- 흐름: `change` · run `2026-12-10-step-briefing-gaps`
- 요구사항: `requirements` 단계가 낸 작업 스펙이다(완결성 `passed`, 추론 없음). 그 파일은
  커밋되지 않으므로 수용 기준 아홉을 아래 「요구사항」에 옮겨 적었다. 계약을 고정한 뒤 요청자가
  범위 하나를 더했고(10번), 그것은 C11 · U27 – U31 · I23 · I24로 반영했다.
- 근거: ADR-0066(승인 요구 알림) · ADR-0069 결정 3(쓰는 도구가 없는 역할) · ADR-0018(증거를
  쓰는 곳)이 낸 안내 세 줄이 실행에서 되풀이해 다르게 읽혔다. 새 결정은 ADR-0075에 적는다.
- 앞선 계약과의 관계: [`applicability-cross-check.md`](applicability-cross-check.md)의 C7이
  정한 자리(대조 경고는 `blocked` 묶음 바로 뒤)는 그대로다. 이 계약의 승인 묶음은 그 **뒤**에
  온다. `docs/specs/`의 다른 문서는 고치지 않는다.

## 요구사항

1 – 9는 요구사항 단계의 수용 기준과 번호가 같다. 10은 계약을 고정한 뒤 요청자가 더한 범위다.

1. 증거에서 `test.integration.applicability` 또는 `test.e2e.applicability`의 마지막 값이
   `not-applicable`인 실행에서, 해당 여부 증거를 자기 증거로 선언한 단계(지금은 `specification`)와
   `review` capability 단계의 안내에 승인 묶음이 나온다. 승인 기록이 있으면 「✓ 사람의 승인
   기록이 있다」, 없으면 경고와 적는 법이 나오고, 둘 다 판정 원인이 된 계층 이름을 모두 말한다.
2. 마지막 값이 `not-applicable`이 아니거나, 해당 여부 판정이 없거나, 증거를 대조하지 않은
   안내에는 이 묶음의 줄이 하나도 더해지지 않는다. 화면(`ui`) 계층만 해당 없음이어도 내지 않는다.
3. 기존 「넘어간다」 묶음의 줄은 적는 법 줄의 단계 id를 정하는 규칙(10번) 외에는 변경 전과
   같고, 승인 알림 때문에 종료 코드가 바뀌거나 단계가 막히지 않는다.
4. Write · Edit를 선언하지 않은 역할의 안내가 「Write · Edit 도구가 없다 — 역할이 증거 원본
   파일을 남기지 않았으면 부른 쪽이 반환을 그대로 옮겨 적는다」를 내고, 도구가 하나도 없는
   역할의 안내는 기존 줄 뒤에 「읽을 것도 파일 경로가 아니라 글로 넘긴다」를 낸다.
5. 모든 안내 끝의 증거 위치 줄이 「증거는 <경로>/.harness/runs/ 아래에 쓴다 — 프로파일이 있는
   저장소다. 격리(worktree)로 돈 역할의 작업 트리에는 쓰지 않는다 (ADR-0018 · operations.md
   §1.4.2).」로 나온다. `<경로>`는 `evidenceRoot`에서 구한 값을 부른 자리 기준 상대 경로로 보인
   것이고(같은 곳이면 `.`), 경로를 구할 수 없는 호출에서는 경로 없는 형태로 나온다. 이 경로와
   기록 명령이 쓰는 폴더가 같다는 것이 테스트로 확인된다.
6. 1 – 5를 덮는 테스트가 더해지고 기존 테스트가 통과한다.
7. ADR-0075가 네 결정(넷째는 10번) · 대가 둘 · 다시 볼 조건을 담는다. README의 ADR 표에 0075 행이 있고,
   ADR-0066 · ADR-0069에는 0075를 가리키는 줄만 더해진다. `docs/operations.md`가 이 세 줄을
   인용하거나 설명하는 곳은 같은 뜻으로 맞춰진다.
8. 새 코드와 테스트의 주석에 이력 서술 · PR 번호 · 결정 이유 문단이 없다.
9. `docs/**/*.md` · `README.md` · `tooling/**/*.mjs`에 리뷰 봇 업체 이름이 없다.
10. (더한 범위) 기존 「넘어간다」 묶음의 적는 법 줄이 단계 이름을 `specification`으로 고정해 적지
    않는다. 새 승인 묶음과 같은 규칙으로 정한다 — 판정을 남기는 단계가 있으면 그 단계, 없으면
    안내를 낸 단계 자신. `review` 흐름처럼 그 단계가 없는 흐름에서도 안내대로 친 기록 명령이
    거절되지 않는다. `change` 흐름의 출력은 변경 전과 글자 그대로 같다. 해당 여부 판정은 바뀌지
    않는다.

하지 않는 것: 흐름의 단계 변경, 기록 명령의 동작 변경, 역할 문서의 도구 선언 변경, 증거를 쓰는
위치의 변경, 화면 계층 해당 없음에 대한 승인 알림(ADR-0070).

## 무엇이 바뀌는가

단계 안내(`npm run step`)의 표준 출력 네 곳이다.

| 곳 | 지금 | 바뀐 뒤 |
|---|---|---|
| 승인 묶음 | 건너뛰는 계층 단계의 「넘어간다」 묶음에만 있다 | 판정을 남기는 단계와 판정 단계에도 조건이 맞을 때 묶음 하나가 더 나온다 (C2 – C5) |
| 쓰는 도구 줄 | 「파일을 쓰는 도구(Write · Edit)가 없다 — … 남기지 못하면 …」 | 글자가 바뀐다. 도구 없는 역할에는 한 줄이 더 붙는다 (C6) |
| 마지막 줄 | 「증거는 주 체크아웃에 쓴다 (…).」 | 실제 폴더를 말한다 (C7 – C9) |
| 「넘어간다」 묶음의 적는 법 줄 | 단계 자리가 늘 `specification`이다 | 단계 자리가 승인 묶음의 `recordStep`과 같은 규칙으로 정해진다. `change`에서는 글자가 같다 (C11) |

증거 어휘 · CLI 인자 · 종료 코드 · 프로파일 스키마 · 흐름의 단계 · 기록 명령은 바뀌지 않는다.
생성기의 입력(`capabilities/` · `workflows/*.yaml` · `packs/`)을 고치지 않으므로 생성물도 바뀌지
않는다. `npm run generate`를 돌릴 일이 없다. 문서화 단계가 고치는 게이트 본문 한 문장
(`workflows/gates/require-test-evidence.md`)은 생성기가 읽지 않는다 — 생성물 어디에도 그 본문이
옮겨져 있지 않다.

화면이 없다. 컴포넌트 · props · API 스키마 · 측정 이벤트는 이 변경에 없다(요구사항의
`measurement`가 「없음」). 이 저장소에는 `tsconfig`도 TypeScript 소스도 없어 타입 계약 파일을
두지 않는다(기존 `docs/specs/`의 규약과 같다). 고정하는 것은 아래의 함수 입출력과 문자열이다.

## 고정하는 계약

### C1. 모듈의 경계

| 모듈 | 성격 | 이 변경에서 |
|---|---|---|
| `tooling/briefing/step.mjs` | 안내 조립과 렌더. 순수 | C2 – C8 · C11. export 넷을 더하고 렌더의 네 곳을 고친다 |
| `tooling/briefing/load.mjs` | 두 CLI가 함께 쓰는 읽기 | C9. export 하나를 더한다. `evidenceRoot`는 고치지 않는다 |
| `tooling/briefing/cli.mjs` | 프로세스 입구 | C10. 한 줄 |

새 모듈을 두지 않는다. 승인 판정은 이미 `step.mjs`에 있고(`approvalOf` · `APPROVAL_LAYERS`),
같은 규칙을 두 파일에 나눠 적지 않기 위해서다. `step.mjs`는 `node:path`를 불러오지 않는다 —
경로 계산(C9)은 이미 `relative` · `sep`를 쓰는 `load.mjs`에 둔다. `step.mjs`는 `load.mjs`를
불러오지 않는다.

### C2. `approvalNoticeOf` — 이 안내가 승인을 말해야 하는가

```js
/**
 * @param {{capability?: string|null, declaredKinds?: string[]|null, evidence?: object[]|null}} input
 * @returns {null | {layers: string[], approval: 'granted' | 'missing'}}
 */
export function approvalNoticeOf(input)
```

인자는 하나이고 그 모양은 `{ capability, declaredKinds, evidence }`다. 고정하는 것은 그 모양과
아래 규칙이고, 매개변수를 시그니처에서 푸는지 본문에서 푸는지는 고정하지 않는다. 인자가 없거나
`null`이어도 던지지 않고 `null`을 낸다 — 시그니처의 기본값(`= {}`)은 `null` 인자를 막지 못하므로
구현은 본문에서 `input ?? {}`로 푼다.

아래가 **모두** 참일 때만 객체이고, 하나라도 아니면 `null`이다.

1. `evidence`가 배열이다. 배열이 아니면(증거를 대조하지 않은 안내) `null`이다.
2. 자리가 맞다 — 다음 가운데 하나다.
   - `capability === 'review'`.
   - `declaredKinds`에 `APPROVAL_LAYERS`의 어느 계층의 `test.<계층>.applicability`가 있다.
     `test.ui.applicability`만 있는 것은 세지 않는다.
3. `layers`가 비어 있지 않다. `layers`는 `APPROVAL_LAYERS`(`integration` · `e2e`) 가운데,
   `evidence`에서 `kind === 'test.<계층>.applicability'`인 **마지막** 레코드(배열 순서)의
   `status`가 `not-applicable`인 계층이다. 순서는 `APPROVAL_LAYERS`의 순서이고 레코드가 적힌
   순서가 아니다. 레코드의 `step` · `workflow`는 보지 않는다(`crossCheckTarget` · `rerunFor`가
   같은 kind의 마지막 값을 고르는 방식과 같다).

`approval`은 `approvalOf`와 **같은 규칙**이다 — `evidence`에서 `kind === 'approval-record'`인
마지막 레코드의 `status`가 `granted`이면 `granted`, 아니면(없음 포함) `missing`이다. 레코드의
`step`은 보지 않는다. 구현은 그 규칙을 한 곳에만 적고 `approvalOf`와 함께 쓴다. `approvalOf`의
시그니처와 반환은 바뀌지 않는다.

인자가 없거나 모양이 틀려도 던지지 않는다.

### C3. `applicabilityJudgeStep` — 판정을 남기는 단계

```js
/**
 * @param {Array<{id?: string, capability?: string, variant?: string}>} steps
 * @param {Map<string, object>} capabilities
 * @returns {string | null}
 */
export function applicabilityJudgeStep(steps, capabilities)
```

`steps`를 순서대로 보아, 선언한 증거에 `APPROVAL_LAYERS`의 어느 계층의
`test.<계층>.applicability`가 있는 **첫** 단계의 `id`다. 없으면 `null`이다.

- 선언한 증거는 안내의 다른 곳과 같은 규칙으로 고른다 —
  `variant?.evidence ?? capability?.evidence ?? []`.
- `id`가 문자열이 아닌 단계는 건너뛴다. `steps`나 `capabilities`가 없어도 던지지 않는다.
- 단계 id나 capability id(`specification`)를 글자로 견주지 않는다.

지금의 선언으로는 `change` · `change-light` · `bugfix`에서 `specification`이고 `review` 흐름에서
`null`이다.

### C4. `renderApprovalNotice` — 승인 묶음의 글자

```js
/**
 * @param {{layers: string[], approval: 'granted' | 'missing', recordStep: string} | null | undefined} notice
 * @returns {string[]}
 */
export function renderApprovalNotice(notice, workflowId)
```

`notice`가 없으면 빈 배열이다. 그 밖에는 아래 줄을 **글자 그대로** 낸다. `<계층>`은
`layers`를 ` · `로 이은 것이다(`e2e` 또는 `integration · e2e`). 첫 원소의 빈 문자열은 안내의
다른 절과 같은 구분 빈 줄이다. 제목과 `(` 사이는 공백 둘이다.

`approval`이 `granted`일 때 — 원소 셋.

```text

해당 없음 판정의 승인  (<계층> 계층)
  ✓ 사람의 승인 기록이 있다 (approval-record = granted)
```

`approval`이 `missing`일 때 — 원소 넷.

```text

해당 없음 판정의 승인  (<계층> 계층)
  ⚠ 사람의 승인 기록이 없다 — <계층> 계층의 해당 없음은 approval-record = granted가 있어야 판정을 통과한다
    적는 법  npm run record -- <workflowId> <recordStep> approval-record granted --summary "<누가 언제 승인했나>" --artifact <경로>
```

- ✓ 줄은 「넘어간다」 묶음의 것과 한 글자도 다르지 않다. ⚠ 줄은 그 묶음의 「이 계층의」 자리에
  계층 이름이 들어간 것이고, 적는 법 줄은 단계 자리만 `recordStep`이다.
- 통과를 알리는 다른 문구는 없다. 계층별로 묶음을 나누지 않는다 — 묶음은 안내 하나에 많아야
  하나다.

### C5. `step.mjs` — 승인 묶음을 싣고 내는 곳

**`buildStepBriefing`** 은 워크플로 단계의 브리핑에 아래 결과가 `null`이 아닐 때만
`approvalNotice` 키를 싣는다. `null`이면 **키 자체가 없다**(`noUiLayer` · `crossCheck`와 같은
방식).

```js
approvalNoticeOf({
  capability: step.capability,
  declaredKinds: (variant?.evidence ?? capability?.evidence ?? []).map((e) => e?.kind),
  evidence,
})
```

싣는 값은 `{ layers, approval, recordStep }`이다. `recordStep`은
`applicabilityJudgeStep(steps, capabilities) ?? step.id`다 — 판정을 남기는 단계가 이 흐름에
있으면 그 단계이고, 없는 흐름(`review`)에서는 안내를 낸 단계 자신이다(「가정과 미해결」 1번).

- 팩이 끼운 단계의 브리핑(`insertedStepBriefing`)은 `approvalNotice`를 싣지 않는다.
- 브리핑의 지금 있는 필드(`passThrough` · `approval` 포함)는 모양도 값도 바뀌지 않는다. 더해지는
  키는 `approvalNotice`와 C11의 `approvalRecordStep` 둘이다.

**`renderStepBriefing`** 은 한 자리에 `renderApprovalNotice(b.approvalNotice, b.workflow)`의
줄을 끼운다. 자리는 대조 경고(`renderCrossCheck(…)`)를 내는 곳 **바로 뒤**, 「넘어간다」
묶음(`b.passThrough`)을 내는 곳 **바로 앞**이다.

- 렌더는 `capability`나 증거를 다시 보지 않는다. `b.approvalNotice`만 본다.
- `b.approvalNotice`가 없으면 이 자리에서 나오는 줄이 없다.
- 「넘어간다」 묶음을 내는 코드와 그 글자는 적는 법 줄의 단계 id를 정하는 규칙(C11) 외에는
  고치지 않는다. 지금의 선언에서 두 묶음이 한 안내에 함께 나오는 단계는 없다(계층 단계는 판정을
  선언하지 않고 `review` capability도 아니다).
- 「⚠ 이 흐름으로는 끝까지 갈 수 없다」가 함께 나오는 안내에서도 승인 묶음은 조건이 맞으면
  나온다.

### C6. 쓰는 도구 줄

`renderStepBriefing`의 `agent:` 줄 아래 두 곳이다. 들여쓰기(공백 13)와 내는 조건
(`b.evidence.some((e) => e?.artifactRequired)`)은 지금과 같다. `agents[].toolless` ·
`agents[].readOnly`를 정하는 규칙(`WRITE_TOOLS`)도 고치지 않는다.

`agent.readOnly`일 때 — 지금의 한 줄을 이 한 줄로 **바꾼다.**

```text
             Write · Edit 도구가 없다 — 역할이 증거 원본 파일을 남기지 않았으면 부른 쪽이 반환을 그대로 옮겨 적는다
```

`agent.toolless`일 때 — 지금의 첫 줄은 **한 글자도 바꾸지 않고**, 바로 아래에 한 줄을 더한다.

```text
             도구가 없다 — 글로 반환한다. 증거 원본 파일은 부른 쪽이 반환을 그대로 옮겨 적는다
             읽을 것도 파일 경로가 아니라 글로 넘긴다
```

- 옛 글자 「파일을 쓰는 도구(Write · Edit)가 없다」와 「남기지 못하면」은 출력 어디에도 남지
  않는다.
- 둘째 줄은 첫 줄이 나올 때만 나온다. `readOnly` 역할에는 나오지 않는다.

### C7. `evidenceLocationLine` — 마지막 줄의 글자

```js
/** @returns {string} */
export function evidenceLocationLine(shown)
```

`shown`이 비어 있지 않은 문자열이면 — `shown`을 고치지 않고 그대로 넣는다.

```text
증거는 <shown>/.harness/runs/ 아래에 쓴다 — 프로파일이 있는 저장소다. 격리(worktree)로 돈 역할의 작업 트리에는 쓰지 않는다 (ADR-0018 · operations.md §1.4.2).
```

그 밖의 모든 값(없음 · `null` · 빈 문자열 · 문자열이 아닌 것)이면 — 경로 없는 형태다.

```text
증거는 프로파일이 있는 저장소의 .harness/runs/ 아래에 쓴다 — 격리(worktree)로 돈 역할의 작업 트리에는 쓰지 않는다 (ADR-0018 · operations.md §1.4.2).
```

던지지 않는다. `shown`이 `.`이면 「증거는 ./.harness/runs/ 아래에 쓴다 — …」다.

### C8. `renderStepBriefing` — 마지막 줄

지금의 마지막 원소 「증거는 주 체크아웃에 쓴다 (ADR-0018 · operations.md §1.4.2).」를
`evidenceLocationLine(b.evidenceAt)`으로 바꾼다. 워크플로 단계의 안내와 팩이 끼운 단계의 안내가
같은 코드로 끝나므로 둘 다 바뀐다.

- 그 앞 줄(「하네스가 단계를 스스로 부르지 않는다 — …」)과 그 앞의 빈 줄은 그대로다.
- `buildStepBriefing`은 `evidenceAt`을 싣지 않는다. 안내 객체를 직접 만든 호출(단위 테스트
  포함)의 마지막 줄은 경로 없는 형태다.
- 옛 글자 「주 체크아웃에 쓴다」는 출력에 남지 않는다.

### C9. `shownEvidenceRoot` — 보일 경로 (`tooling/briefing/load.mjs`)

```js
/** @returns {string} */
export function shownEvidenceRoot(base, from)
```

`base`(증거가 있는 저장소 — `evidenceRoot`의 반환)를 `from`(안내를 부른 자리) 기준의 상대
경로로 낸다.

| `base` | `from` | 결과 |
|---|---|---|
| `/a/b` | `/a/b` | `.` |
| `/a` | `/a/b/c` | `../..` |
| `/a/b/c` | `/a` | `b/c` |
| `/a/x` | `/a/b` | `../x` |
| 비어 있지 않은 문자열이 아닌 값 | 어떤 값이든 | `''` |
| 어떤 값이든 | 비어 있지 않은 문자열이 아닌 값 | `''` |

- 구분자는 플랫폼과 무관하게 `/`다.
- 파일 시스템을 읽지 않는다. 없는 경로여도 같은 답이다. 던지지 않는다.
- `evidenceRoot` · `resolveRun` · `evidencePath` · `profileArgs`의 동작과 반환은 바뀌지 않는다.

### C10. `cli.mjs` — 경로를 싣는 곳

`buildStepBriefing`이 브리핑을 돌려준 뒤(`null`이면 지금처럼 끝난다), `renderStepBriefing` 앞에서
한 가지를 한다.

```js
briefing.evidenceAt = shownEvidenceRoot(evidenceBase, process.cwd())
```

- `evidenceBase`는 지금 있는 `const evidenceBase = evidenceRoot(profilePaths)`의 그 값이다.
  증거 폴더를 구하는 다른 계산을 더하지 않는다. `record-cli.mjs`가 쓰는 곳(`evidenceRoot`)과 같은
  함수에서 나온다는 것이 수용 기준 5의 뜻이다.
- 부른 자리는 프로세스의 작업 폴더(`process.cwd()`)다. `npm run step`은 하네스 폴더에서 돌므로
  그때는 하네스 폴더 기준이고, 기록 명령의 `--artifact` 상대 경로가 읽히는 기준과 같다.
  **판정 뒤 리뷰에서 바뀌었다(#167):** 부른 자리는 `INIT_CWD`가 있으면 그것, 없으면
  `process.cwd()`다. 견주기 전에 심볼릭 링크를 푼다. 안내가 찍는 기록 명령 셋은 안내가 고른
  `--profile` · `--run`을 끝에 붙인다. 아래 본문의 `process.cwd()`와 적는 법 글자는 이 줄로 읽는다.
- 종료 코드를 정하는 줄(`strict` · `unreadable` · `problems`)과 지금 있는 다른 출력 줄은
  건드리지 않는다. 증거 파일에 쓰지 않는다. 표준 오류에 내지 않는다.

승인 묶음(C5)과 쓰는 도구 줄(C6)은 `cli.mjs`를 고치지 않고 나온다 — `cli.mjs`가 이미 증거와
capability를 `buildStepBriefing`에 넘긴다.

### C11. 「넘어간다」 묶음의 적는 법 줄 — 단계 id를 정하는 규칙

요구사항 10이다. 지금은 그 줄의 단계 자리가 글자 `specification`이다. `review` 흐름에는 그 단계가
없어 안내대로 치면 기록 명령이 종료 코드 2로 거절한다(`record-cli.mjs`의
`known.includes(stepId)`).

**`buildStepBriefing`** 은 워크플로 단계의 브리핑에 `approval`(지금 있는 필드)이 `null`이 아닐
때만 `approvalRecordStep` 키를 싣는다. `null`이면 **키 자체가 없다.**

```js
approvalRecordStep: applicabilityJudgeStep(steps, capabilities) ?? step.id
```

- C5의 `approvalNotice.recordStep`과 **같은 식**이다. 구현은 그 값을 한 번만 구해 두 곳에 쓴다.
- 팩이 끼운 단계의 브리핑(`insertedStepBriefing`)은 싣지 않는다 — 그 브리핑에는 `approval`도 없다.
- `passThrough` · `approval`의 모양과 값, `passThroughOf` · `approvalOf`는 바뀌지 않는다.

**`renderStepBriefing`** 은 「넘어간다」 묶음의 적는 법 줄에서 글자 `specification`의 자리에
`<단계>`를 넣는다. `<단계>`는 `b.approvalRecordStep`이 비어 있지 않은 문자열이면 그 값이고, 그
밖에는(키 없이 손으로 만든 브리핑) `b.step`이다. 줄의 나머지와 들여쓰기는 지금과 같다.

```text
적는 법  npm run record -- <b.workflow> <단계> approval-record granted --summary "<누가 언제 승인했나>" --artifact <경로>
```

- 렌더는 단계 id를 글자로 적지 않는다. `specification`이라는 낱말은 이 줄을 내는 코드에 남지
  않는다.
- 그 묶음의 다른 줄 — 제목 「넘어간다 — 이 단계는 하지 않는다」, 까닭 줄, 「역할을 부르지 않고
  증거도 남기지 않는다. 다음 단계로 간다.」, ✓ 줄, ⚠ 줄(「이 계층의 해당 없음은 …」) — 과 묶음을
  내는 조건 · 자리는 한 글자도 바꾸지 않는다.
- 지금의 선언으로 나오는 값: `change` · `change-light` · `bugfix`의 계층 단계에서는
  `specification`이라 **출력이 변경 전과 글자 그대로 같다.** `review` 흐름의 `integration` ·
  `e2e` 단계에서는 그 단계 자신의 id다.
- 승인이 있는지를 가리는 규칙(흐름 전체의 마지막 `approval-record`)은 그대로다. 그래서 `review`
  흐름에서 계층 단계에 적은 승인도 그 흐름의 모든 안내가 ✓로 읽는다.
- 기록 명령은 고치지 않는다. 그 단계가 `approval-record`를 선언하지 않았어도 기록 명령은 적고
  알리기만 한다(`undeclaredKind`).

### 바꾸지 않는 것

- `tooling/briefing/record-cli.mjs` · `record.mjs` · `evidence.mjs` · `tree.mjs` ·
  `cross-check.mjs` · `reviews*.mjs`.
- `passThroughOf` · `approvalOf` · `APPROVAL_LAYERS`의 시그니처와 반환, 「넘어간다」 묶음의 글자
  (적는 법 줄의 단계 자리만 C11대로 정해진다).
- `tooling/generators/` · 검증기 · `workflows/`의 흐름 선언(`*.yaml`)과 게이트의 조건 ·
  `capabilities/`(역할 문서와 도구 선언 포함) · `packs/` · 프로파일 스키마 · 증거 어휘.
  `workflows/gates/require-test-evidence.md`의 본문 한 문장만 문서화 단계가 고친다
  (documentation-impact) — 생성기는 게이트 본문을 읽지 않는다.
- 생성물(`.claude/` · `.codex/`).

### 코드 규칙 (새 `tooling/` 코드와 테스트 파일에 함께 적용)

- 주석은 함수당 많아야 한 줄 설명, 코드만으로 알 수 없는 함정 한 줄, 객체 모양을 알리는 타입
  줄(`@param` · `@returns`)만 쓴다.
- 이력 서술 · PR 번호 · 결정 이유 문단을 주석으로 쓰지 않는다. 이유는 ADR-0075에 있다.
- `docs/**/*.md` · `README.md` · `tooling/**/*.mjs`에 리뷰 봇 업체 이름을 적지 않는다
  (`npm run validate`가 막는다).

## 작업 단위와 병렬화

컴포넌트 트리는 없다. 데이터 흐름:

```text
evidence.yaml ─┐
capability ────┼─ cli.mjs ─ buildStepBriefing ─ approvalNoticeOf · applicabilityJudgeStep ─→ briefing.approvalNotice
워크플로 ──────┘      │           └─ approvalOf · applicabilityJudgeStep ─────────→ briefing.approvalRecordStep
--profile ─ evidenceRoot ─ shownEvidenceRoot(…, process.cwd()) ─→ briefing.evidenceAt
                      └─ renderStepBriefing ─ renderApprovalNotice · 넘어간다 묶음의 적는 법 · 도구 줄 · evidenceLocationLine ─→ 표준 출력
```

| 단위 | 파일 | 계약 | 단계 | 서로 기다리는가 |
|---|---|---|---|---|
| W1 승인 묶음과 적는 법의 단계 | `tooling/briefing/step.mjs` | C2 – C5 · C11 | `logic` | W2 · W3과 같은 파일이다 — 한 사람이 차례로 한다 |
| W2 쓰는 도구 줄 | `tooling/briefing/step.mjs` | C6 | `logic` | 위와 같다 |
| W3 마지막 줄 | `tooling/briefing/step.mjs` | C7 · C8 | `logic` | 위와 같다 |
| W4 보일 경로 | `tooling/briefing/load.mjs` | C9 | `logic` | 독립 |
| W5 입구 | `tooling/briefing/cli.mjs` | C10 | `integration-implementation` | W3 · W4 뒤 |
| W6 문서 | 아래 documentation-impact | — | `documentation` | 독립 |

W1 – W3은 한 파일의 서로 다른 곳이라 뜻으로는 독립이지만 병렬로 고치면 부딪힌다. W4와 W6은
나머지와 파일이 겹치지 않는다.

**`logic` 단계는 `cli.mjs`를 고치지 않는다.** `cli.mjs`는 불러오는 순간 실행되는 스크립트라 단위
테스트가 닿지 않는다. 그 한 줄(C10)은 통합 계층의 red가 요구하고 `integration-implementation`이
넣는다.

### `logic-scaffold`가 만들 껍데기

테스트 파일이 `import` 해석에서 죽지 않게 export만 둔다. 렌더 · `buildStepBriefing` · `cli.mjs`는
건드리지 않는다. C11은 새 export가 없어 껍데기가 늘지 않는다.

| 파일 | export | 껍데기가 돌려주는 값 |
|---|---|---|
| `tooling/briefing/step.mjs` | `approvalNoticeOf` | `null` |
| 같다 | `applicabilityJudgeStep` | `null` |
| 같다 | `renderApprovalNotice` | `[]` |
| 같다 | `evidenceLocationLine` | `''` |
| `tooling/briefing/load.mjs` | `shownEvidenceRoot` | `''` |

### `change`의 단계와의 대응

| 단계 | 이 변경에서 하는 일 |
|---|---|
| `logic-scaffold` | 위 껍데기 다섯 |
| `unit-design` · `unit-red` | U1 – U31을 `tooling/validators/contracts.test.mjs`에 쓴다. 기존 테스트 셋을 고친다 — 하나는 단언을 새 글자로 고치고(아래 U19), 하나는 준비 자료에 판정 단계를 더하고(아래 U17), 하나는 `doesNotMatch`의 정규식 하나를 좁힌다(아래 「고치는 기존 테스트」) |
| `logic` | W1 – W4. C11은 W1에 든다 |
| `unit-green` | `test.unit` |
| `ui-scaffold` – `ui-green` | 넘어간다 (ui 해당 없음) |
| `integration-design` · `integration-red` | I16 – I24를 `tooling/validators/generation-failure.test.mjs`에 쓴다 |
| `integration-implementation` · `integration-green` | W5 |
| `e2e-design` – `e2e-green` | 넘어간다 (e2e 해당 없음. 사람의 승인 기록이 있어야 한다 — ADR-0066) |
| `documentation` | W6 |

## test-plan

### 작업 단위별 responsibility

- W1: 이 안내가 승인을 말할 자리인지와 어느 계층 때문인지 정하고, 승인이 있는지 가리고, 적는
  명령의 단계를 고르고, 묶음의 줄을 만들어 정해진 자리에 낸다. 고른 단계를 「넘어간다」 묶음의
  적는 법 줄에도 쓴다.
- W2: 쓰는 도구가 없는 역할과 도구가 없는 역할에 정해진 글자를 낸다.
- W3: 보일 경로가 있고 없음에 따라 마지막 줄을 만든다.
- W4: 증거가 있는 저장소를 부른 자리 기준의 경로로 바꾼다.
- W5: 기록 명령과 같은 함수에서 나온 폴더를 브리핑에 싣는다.
- W6: 결정 기록과 운영 문서가 네 곳의 새 뜻과 한계를 말한다.

### pureFunctions

| 모듈 | export | 입력 | 출력 | 오류 | 부수효과 |
|---|---|---|---|---|---|
| `tooling/briefing/step.mjs` | `approvalNoticeOf` (새로) | `{ capability, declaredKinds, evidence }` | `{ layers, approval }` 또는 `null` (C2) | 던지지 않는다 | 없음 |
| 같다 | `applicabilityJudgeStep` (새로) | `steps`, `capabilities` | 단계 id 또는 `null` (C3) | 던지지 않는다 | 없음 |
| 같다 | `renderApprovalNotice` (새로) | `notice`, `workflowId` | `string[]` (C4) | 던지지 않는다 | 없음 |
| 같다 | `evidenceLocationLine` (새로) | `shown` | `string` (C7) | 던지지 않는다 | 없음 |
| 같다 | `buildStepBriefing` | 지금과 같다 | 조건이 서면 `approvalNotice` 키(C5)와 `approvalRecordStep` 키(C11)가 더해진다 | 지금과 같다 | 없음 |
| 같다 | `renderStepBriefing` | 브리핑 객체 | C5의 자리에 C4의 줄, C6의 글자, C8의 마지막 줄, C11의 적는 법 줄 | 던지지 않는다 | 없음 |
| `tooling/briefing/load.mjs` | `shownEvidenceRoot` (새로) | `base`, `from` | `string` (C9) | 던지지 않는다 | 없음 |
| 같다 | `evidenceRoot` (그대로) | `profilePaths` | 저장소 경로 | 지금과 같다 | 없음 |

`contracts.test.mjs`는 지금 `load.mjs`를 불러오지 않는다. 그 모듈은 불러올 때 하는 일이 없어
(`ROOT` 상수와 함수 정의뿐이다) 단위 계층에서 불러와도 된다.

### unit — `tooling/validators/contracts.test.mjs`

**껍데기에서 던지지 않게 쓴다.** `approvalNoticeOf(...)`의 결과는 속성을 꺼내지 말고 통째로
`deepEqual`한다 — 껍데기의 `null`에서 속성을 읽으면 단언 전에 터지고, 그것은 red가 아니다
(ADR-0070).

`approvalNoticeOf` (C2)

- U1: `capability`가 `review`이고 `test.e2e.applicability`의 마지막 값이 `not-applicable`이면
  `{ layers: ['e2e'], approval: 'missing' }`와 `deepEqual`이다.
- U2: `capability`가 다른 값이어도 `declaredKinds`에 `test.e2e.applicability`(또는
  `test.integration.applicability`)가 있으면 같은 결과다. `declaredKinds`가
  `test.ui.applicability`뿐이거나 없고 `capability`도 `review`가 아니면 `null`이다.
- U3: 두 계층이 다 `not-applicable`이면 `layers`가 `['integration', 'e2e']`다. 레코드를 e2e
  먼저 적어도 같은 순서다.
- U4: 마지막 값이 이긴다. `not-applicable` 뒤에 `applicable`이 적힌 계층은 빠지고, 그 반대는
  들어간다. 레코드의 `step`이 달라도 마지막 것을 본다.
- U5: `null`인 경우 — `test.ui.applicability`만 `not-applicable`, 해당 여부 레코드 없음, 둘 다
  `applicable`, `evidence`가 없음 · `null` · 빈 배열, 인자 없음. 던지지 않는다.
- U6: 마지막 `approval-record`가 `granted`이면 `approval`이 `granted`다. `granted` 뒤에 다른
  값이 적혔거나 레코드가 없으면 `missing`이다. 같은 증거에 `approvalOf({ reason:
  'not-applicable', layer: 'e2e' }, evidence)`가 내는 값과 같다.

`applicabilityJudgeStep` (C3)

- U7: 선언한 증거에 통합 또는 E2E의 해당 여부가 있는 첫 단계의 id다. variant의 선언이
  capability의 선언보다 먼저다. `test.ui.applicability`만 선언한 단계는 세지 않는다. 그런 단계가
  없거나 인자가 없으면 `null`이고 던지지 않는다.
- U8: 실제 `workflows/*.yaml`과 실제 `capabilities/`로 — `change` · `change-light` · `bugfix`는
  `specification`, `review`는 `null`이다.

`renderApprovalNotice` (C4)

- U9: `granted`의 결과가 C4의 원소 셋과 `deepEqual`이다.
- U10: `missing`의 결과가 C4의 원소 넷과 `deepEqual`이다. 적는 법 줄에 넘긴 `workflowId`와
  `recordStep`이 들어 있다.
- U11: `layers`가 둘이면 제목과 ⚠ 줄 둘 다에 `integration · e2e`가 들어간다.
- U12: `notice`가 `null` · 없음이면 빈 배열이다.

`buildStepBriefing` · `renderStepBriefing` — 승인 묶음 (C5)

- U13: 해당 여부를 선언한 단계 · `not-applicable` 레코드이면 `approvalNotice`가
  `{ layers, approval, recordStep: <그 단계의 id> }`와 `deepEqual`이다.
- U14: capability가 `review`인 단계의 `recordStep`은, 흐름에 판정을 남기는 단계가 있으면 그
  단계의 id이고 없으면 `review` 단계 자신의 id다.
- U15: `'approvalNotice' in briefing`이 거짓인 경우 — 같은 증거의 다른 단계, `evidence`를 넘기지
  않음, ui만 해당 없음, 마지막 값이 `applicable`, 팩이 끼운 단계.
- U16: 묶음은 머리줄 뒤 · `먼저 있어야 하는 것` 앞에 있다. 대조 경고가 함께 나오면 그 뒤다.
  묶음의 줄을 빼면 `approvalNotice`를 지운 브리핑의 출력과 **같은 문자열**이다. 빼는 것은
  `'\n' + renderApprovalNotice(...).join('\n')`이다 — C4의 첫 원소가 `''`이고 렌더가 줄을
  `\n`으로 이으므로, 묶음을 앞 줄과 잇는 줄바꿈 하나까지 함께 지워야 같아진다. 묶음만 지우면
  빈 줄 하나가 남아 어떤 구현으로도 같아지지 않는다.
- U17 (기존 유지): 「넘어가는 단계의 안내가 승인이 없으면 없다고, 있으면 있다고 말한다」 테스트의
  **단언은 고치지 않고 통과한다.** 그 테스트의 준비 자료는 단계가 `e2e-design` 하나뿐이고
  capability가 빈 `Map`이라 판정을 남기는 단계가 없다 — C11대로면 적는 법의 단계가
  `e2e-design`이 되어 `change specification approval-record granted` 단언이 깨진다. **준비 자료만
  고친다**: 흐름의 `e2e-design` 앞에 `{ id: 'specification', capability: 'specification' }`을
  두고, capability `Map`에 `test.e2e.applicability`를 선언한 `specification`을 넣는다(`change`
  흐름의 실제 모양이다). 그 단계(`e2e-design`)의 출력에 `해당 없음 판정의 승인` 제목이 없다는
  단언 하나를 새 테스트로 더한다.
- U18: 실제 워크플로마다, 두 계층이 `not-applicable`인 증거로 `approvalNotice`가 실리는 단계가
  정확히 `applicabilityJudgeStep`이 고른 단계와 capability가 `review`인 단계다.

「넘어간다」 묶음의 적는 법 줄 (C11)

`buildStepBriefing`은 워크플로 단계에 늘 객체를 내므로 `briefing.approvalRecordStep`은 속성으로
읽어도 된다 — 키가 없으면 `undefined`와의 단언 실패로 끝난다.

- U27 (판정 단계가 있는 흐름 → 그 단계): 해당 여부를 선언한 단계의 id가 `specification`이 **아닌**
  흐름(예: `contract`)에서, 그 뒤 계층 단계(`e2e-design`)가 해당 없음으로 넘어가고 승인이 없으면
  `approvalRecordStep`이 `contract`다. 출력의 적는 법 줄이 `npm run record -- <흐름> contract
  approval-record granted --summary "<누가 언제 승인했나>" --artifact <경로>`를 담고, 출력
  어디에도 `specification approval-record`가 없다. 묶음의 제목 · 까닭 줄 · 「역할을 부르지 않고 …」
  줄 · ⚠ 줄(「이 계층의 해당 없음은 …」)은 지금의 글자 그대로 있다.
- U28 (판정 단계가 없는 흐름 → 안내를 낸 단계 자신): `review` 흐름의 꼴 — 단계가 `integration` ·
  `e2e`(capability `test-execution`, 해당 여부를 선언하지 않는다)이고 각 단계의 `expectAnyOf`에
  `from` 없는 `test.<계층>.applicability = not-applicable` 묶음이 있다. 두 계층이 해당 없음이고
  승인이 없는 증거로, `integration` 단계의 `approvalRecordStep`은 `integration`, `e2e` 단계의 것은
  `e2e`다. 각 출력의 적는 법 줄이 `npm run record -- review <그 단계> approval-record granted`를
  담고 `specification`이 없다.
- U29 (키가 있고 없음): `'approvalRecordStep' in briefing`이 거짓인 경우 — 화면 계층의 해당 없음,
  「처음부터 통과」(`moot`)로 넘어가는 단계, 넘어가지 않는 단계, `evidence`를 넘기지 않음, 팩이
  끼운 단계. `passThrough` · `approval`의 값은 U27 · U28의 브리핑에서 지금과
  같다(`{ reason: 'not-applicable', layer }` · `'missing'`).
- U30 (실제 선언): 실제 `workflows/*.yaml`과 실제 `capabilities/`로, 두 계층이 해당 없음이고
  승인이 없는 증거를 넣어 단계마다 브리핑을 만든다. `approval`이 `missing`인 단계마다
  `approvalRecordStep`이 그 흐름의 단계 id 가운데 하나다. `change`의 `e2e-design`은
  `specification`이고 그 출력의 적는 법 줄이 `npm run record -- change specification
  approval-record granted --summary "<누가 언제 승인했나>" --artifact <경로>`를 담는다. `review`의
  `integration` · `e2e`는 그 단계 자신이다.
- U31 (손으로 만든 브리핑 · 승인이 있을 때): `approval: 'missing'`이고 `approvalRecordStep`이
  없는(또는 빈 문자열인) 브리핑을 렌더하면 적는 법의 단계가 `b.step`이다. `approvalRecordStep`을
  붙이면 그 값이다. 승인이 `granted`인 브리핑에는 `approvalRecordStep`이 실려 있고(`approval`이
  `null`이 아니다) 출력에 그 묶음의 적는 법 줄이 없다. 던지지 않는다.

쓰는 도구 줄 (C6)

- U19: `tools`가 `['Read', 'Grep', 'Bash']`인 역할의 출력에 C6의 `readOnly` 줄이 글자 그대로
  있고, `파일을 쓰는 도구` · `남기지 못하면`이 없다. `Write`가 있는 역할과 `tools`를 선언하지
  않은 역할에는 `Write · Edit 도구가 없다`가 없다. **기존 테스트 「쓰는 도구가 없는 역할에는
  읽기 전용이라고 말한다」의 단언을 이 글자로 고친다.** 옛 글자(`파일을 쓰는 도구`)를 보는 단언
  넷이 대상이고, 단언 하나를 더한다.
  - 옛 줄을 보던 `match` 하나는, 출력을 줄로 나눈 것에 C6의 `readOnly` 줄(들여쓰기 포함)이
    통째로 들어 있다는 단언으로 바뀐다. 정규식의 부분 일치보다 세다.
  - `doesNotMatch` 셋의 정규식에서 `파일을 쓰는 도구`가 `Write · Edit 도구가 없다`로 바뀐다 —
    `Write`가 있는 역할, `tools`가 `[]`인 역할, `tools`를 선언하지 않은 역할(이 줄은 `도구가
    없다`도 함께 본다).
  - 더하는 단언 하나: `readOnly` 역할의 출력에 `파일을 쓰는 도구` · `남기지 못하면`이 없다.
  - `tools`가 `[]`인 역할의 출력에 `도구가 없다`가 있다는 `match`는 고치지 않고 통과한다.
- U20: `tools`가 `[]`인 역할의 출력에서 기존 첫 줄 바로 다음 줄이 C6의 둘째 줄이다. `readOnly`
  역할의 출력에는 `읽을 것도`가 없다. 원본 파일이 필수인 증거가 없는 단계에서는 두 줄 다 없다.
- U21: 실제 `capabilities/review` · `capabilities/requirements`의 선언으로 — 판정 역할에는
  `readOnly` 줄, 요구사항 역할에는 두 줄이 나온다.

마지막 줄 (C7 – C9)

- U22: `evidenceLocationLine('.')`와 `evidenceLocationLine('../..')`가 C7의 경로 있는 형태와
  같은 문자열이다.
- U23: `evidenceLocationLine()` · `('')` · `(null)` · `(42)`가 C7의 경로 없는 형태와 같은
  문자열이다.
- U24: `renderStepBriefing`의 마지막 줄이 `evidenceLocationLine(b.evidenceAt)`과 같다 —
  `evidenceAt`이 없는 브리핑은 경로 없는 형태, `evidenceAt = '../..'`를 붙인 브리핑은 그 경로가
  든 형태다. 팩이 끼운 단계의 브리핑도 같다. 어느 출력에도 `주 체크아웃에 쓴다`가 없다.
- U25: `shownEvidenceRoot`가 C9의 표 여섯 줄과 같다.
- U26: `evidenceRoot(['<임시 폴더>/.agent-harness/profile.yaml'])`이 그 임시 폴더이고
  `evidenceRoot([])`가 하네스의 `ROOT`다(지금의 동작 — 처음 생기는 회귀 테스트다). 그 값을
  `shownEvidenceRoot(값, 값)`에 넣으면 `.`이다. 파일을 만들지 않아도 된다 — 두 함수 다 파일
  시스템을 읽지 않는다.

red 기대 (`unit-red`, 껍데기 뒤 · `logic` 앞). 실패는 전부 **단언 실패**여야 한다.

| 테스트 | 기대 | 까닭 |
|---|---|---|
| U1 – U4 · U6 | 실패 | 껍데기가 늘 `null`이다 |
| U7 · U8 | 실패 | 껍데기가 늘 `null`이다 |
| U9 – U11 | 실패 | 껍데기가 `[]`를 낸다 |
| U13 · U14 · U16 · U18 | 실패 | `buildStepBriefing`이 아직 `approvalNotice`를 싣지 않는다 |
| U19 – U21 | 실패 | 렌더가 아직 옛 글자를 낸다 |
| U22 · U23 | 실패 | 껍데기가 `''`를 낸다 |
| U24 | 실패 | 렌더가 아직 옛 마지막 줄을 낸다 |
| U25 · U26 | 실패 | 껍데기가 `''`를 낸다 (`evidenceRoot`를 보는 단언은 통과한다) |
| U27 · U28 · U31 | 실패 | `buildStepBriefing`이 아직 `approvalRecordStep`을 싣지 않고 렌더가 글자 `specification`을 낸다 |
| U30 | 실패 | `review` 흐름의 두 단계에 키가 없다. `change`를 보는 단언은 통과한다 |
| U5 · U12 · U15 · U29 | 통과 | 없음과 지금 있는 값을 보는 단언이라 껍데기로도 선다. red의 근거로 세지 않는다 |
| U17 | 통과 | 고치지 않는 기존 동작이다. 준비 자료에 판정 단계를 더한 뒤에도 지금의 코드로 통과한다 |

#### 고치는 기존 테스트

이 변경이 고치는 기존 테스트는 `tooling/validators/contracts.test.mjs`의 셋이다.

| 테스트 | 고치는 것 | 까닭 |
|---|---|---|
| 「넘어가는 단계의 안내가 승인이 없으면 없다고, 있으면 있다고 말한다」 | 준비 자료 (U17). 단언은 그대로다 | C11 |
| 「쓰는 도구가 없는 역할에는 읽기 전용이라고 말한다」 | 옛 글자를 보는 단언 (U19) | C6 |
| 「단계 안내가 최종 검증에 다시 돌릴 명령을 내고, 판정 단계에서 트리를 견준다」 | `assert.doesNotMatch(build('review'), /작업 트리/)`의 정규식을 `/지금 작업 트리/`로 좁힌다. 그 테스트의 나머지 단언은 그대로다 | C7 |

셋째의 까닭: C7의 마지막 줄은 요청자가 고정한 글자이고 「작업 트리」를 담는다(「… 역할의 작업
트리에는 쓰지 않는다」). 그 줄은 모든 안내 끝에 나오므로, 옛 정규식은 C7을 따르는 어떤 구현으로도
걸린다. 그 단언이 보려던 것은 「지금 트리를 모르면 트리를 견준 문장을 내지 않는다」이다. 렌더가
내는 문장 가운데 「작업 트리」를 담는 대조 문장은 셋이고 — `✓ 지금 작업 트리에서 나온 것이다` ·
`⚠ 지금 작업 트리와 다른 트리에서 나왔다` · `⚠ 지금 작업 트리를 구하지 못해 대조하지 않았다` —
모두 「지금 작업 트리」로 시작한다. 같은 테스트가 그 단언의 위아래에서 이 셋을 본다. C7의 줄에는
「지금」이 없다. 그래서 좁힌 정규식은 옛 정규식이 잡던 대조 문장을 그대로 다 잡고 C7의 줄만
지나친다 — 단언의 뜻은 약해지지 않는다.

이 단언은 `unit-red`가 끝난 뒤에 고쳤다. 껍데기 단계의 렌더는 아직 옛 마지막 줄을 내므로 red에서는
통과했고, `logic`이 C7의 줄을 낸 뒤에 실패가 드러났다. red의 근거로 세지 않는다.

이 셋 밖의 기존 테스트가 이 변경으로 실패하면 기대값을 고치지 않고 이 계약으로 되돌린다.

### ui

해당 없음. 화면이 없고 프로파일에 `test.ui` 명령과 `testing.layers.ui`가 없다. 컴포넌트 ·
상태 · 상호작용 · test-id가 없다.

### integration — `tooling/validators/generation-failure.test.mjs`

경계: 프로파일 경로 · 증거 파일 · capability 선언 → `cli.mjs` 프로세스(인자 해석 →
`evidenceRoot` → 증거 읽기 → 안내 조립 → 경로 싣기 → 렌더) → 표준 출력과 종료 코드. 그리고 같은
프로파일로 돈 `record-cli.mjs` 프로세스가 실제로 쓴 파일. 단위 테스트는 손으로 만든 브리핑에
`evidenceAt`을 붙인다. **`cli.mjs`가 그 값을 싣는지 · 어느 함수에서 구하는지 · 부른 자리가
무엇인지 · 기록 명령이 쓴 폴더와 같은지 · 종료 코드가 그대로인지**는 이 경계에서만 보인다.

준비: 같은 파일의 `crossRepo` · `stepCli` · `git`을 다시 쓰거나 넓힌다. 레코드의 `step`과
`workflow`를 고를 수 있어야 한다(`specification` · `change`). I1 – I15와 `/work`의 테스트는
단언을 고치지 않고 통과한다. 번호는 I15 뒤를 잇는다. 경로를 뽑아 쓰는 테스트는 먼저 그 줄이
있다고 단언한 뒤에 뽑는다 — 줄이 없을 때 단언 실패로 끝나야 한다.

- I16 (기준 5): 임시 저장소의 프로파일로 `change review`를 하네스 폴더에서 돌린다. 표준 출력에
  C7의 경로 있는 줄이 정확히 하나 있고, `<shown>`이 하네스 폴더에서 그 임시 저장소로 가는 상대
  경로(`/` 구분)다. `주 체크아웃에 쓴다`가 없다. 종료 코드 0.
- I17 (기준 5 — 기록 명령과 같은 폴더): I16의 줄에서 뽑은 `<shown>`을 하네스 폴더 기준으로 푼
  경로 아래 `.harness/runs/<새 runId>/evidence.yaml`이 없다는 것을 먼저 확인한다. 같은
  프로파일과 그 `--run`으로 `record-cli.mjs`를 실제로 돌린 뒤(`--dry-run` 없이) 그 파일이 생겨
  있고 방금 적은 레코드가 들어 있다.
- I18 (기준 5 — 부른 자리 기준): 같은 프로파일로 `cli.mjs`를 절대 경로로, 작업 폴더를 그 임시
  저장소로 두고 돌리면 줄이 `증거는 ./.harness/runs/ 아래에 쓴다 — …`다. 작업 폴더를 그 저장소의
  하위 폴더로 두면 `<shown>`이 `..`다.
- I19 (기준 1 · 3): 증거에 `specification` 단계의 `test.integration.applicability` ·
  `test.e2e.applicability`가 `not-applicable`로 있고 승인 기록이 없다. `change specification`과
  `change review`의 표준 출력에 C4의 `missing` 줄 셋(제목 · ⚠ · 적는 법)이 연달아 있고, 제목에
  `integration · e2e`가 있고, 적는 법의 단계가 `specification`이다. 종료 코드는 `--strict`가
  있든 없든 0이다. 돌리기 전후의 `evidence.yaml`이 바이트로 같다.
- I20 (기준 1): I19의 증거에 `approval-record` `granted`를 더하면 두 단계 모두 ✓ 줄이 있고
  `사람의 승인 기록이 없다`가 없다.
- I21 (기준 2 · 3): `해당 없음 판정의 승인`이 없는 경우 — `test.ui.applicability`만
  `not-applicable`, 두 계층이 `applicable`, 증거 파일 없음, 그리고 I19의 증거로 돌린
  `change documentation`. I19의 증거로 돌린 `change e2e-design`에는 기존 「넘어간다 — 이 단계는
  하지 않는다」 묶음과 그 ⚠ 줄(「이 계층의 해당 없음은 …」)이 그대로 있고 새 제목은 없다.
- I22 (기준 4): 하네스의 실제 선언으로 `change review`의 출력에 C6의 `readOnly` 줄이,
  `change requirements`의 출력에 C6의 두 줄이 연달아 있다. 옛 글자 `파일을 쓰는 도구`가 없다.
- I23 (기준 10 — 안내대로 친 명령이 적힌다): 임시 저장소의 프로파일과 새 run으로, 증거에
  `test.e2e.applicability`가 `not-applicable`로 있고(레코드의 `workflow`는 `review`) 승인 기록이
  없다. `review e2e`의 표준 출력에 「넘어간다 — 이 단계는 하지 않는다」 묶음과 그 ⚠ 줄이 있고,
  적는 법 줄이 `npm run record -- review e2e approval-record granted`를 담는다(먼저 그 줄이
  있다고 단언한 뒤에 흐름 · 단계를 뽑는다). 그 줄에서 뽑은 흐름 · 단계 · 종류 · 상태에
  `--summary` · `--artifact`와 같은 프로파일 · `--run`을 채워 `record-cli.mjs`를 실제로 돌리면
  종료 코드 0이고 증거 파일에 `step`이 `e2e`인 `approval-record` `granted`가 있다. 다시 돌린
  `review e2e`의 출력에 ✓ 줄이 있고 `사람의 승인 기록이 없다`가 없다. 견줄 것으로, 단계 자리에
  `specification`을 넣은 같은 명령은 종료 코드 2다(기록 명령의 지금 동작 — 고치지 않는다).
- I24 (기준 10 · 3 — `change`는 글자 그대로): I19의 증거로 돌린 `change e2e-design`의 적는 법
  줄이 `적는 법  npm run record -- change specification approval-record granted --summary "<누가
  언제 승인했나>" --artifact <경로>`로 끝난다. 종료 코드는 `--strict`가 있든 없든 0이다.

red 기대 (`integration-red`). 이 단계는 `logic` · `unit-green` 뒤에 온다. 그때 `step.mjs`는 새
글자를 다 내지만 `cli.mjs`가 `evidenceAt`을 싣지 않아 마지막 줄이 경로 없는 형태다. I16 · I17의
첫 단언 · I18이 **단언 실패**로 red다. I19 – I24는 처음부터 통과한다(C11도 `logic`이 이미
넣었다) — 회귀를 막는 테스트이고 red의 근거로 세지 않는다. `integration-implementation`이 C10의 한 줄을 넣으면 전부 통과한다.
기대값(C4 · C6 · C7의 글자)을 고쳐 통과시키지 않는다.

### e2e

해당 없음. 이 저장소의 e2e 계층(`tooling/validators/*.e2e.test.mjs`)은 **커밋된 생성물**을
읽고, 생성기도 명령도 돌리지 않는다. 이 변경으로 다시 나는 생성물이 없다. 근거는 아래 「E2E
계층의 판정」.

### layers

| 계층 | 판정 | 사유 |
|---|---|---|
| unit | required | 승인 알림의 판정 · 묶음의 글자 · 도구 줄 · 마지막 줄 · 경로 계산이 바뀌는 동작 변경이다 |
| ui | not-applicable | 화면 없음. 프로파일에 `test.ui` 명령과 계층 선언이 없고 `packs: []`다 |
| integration | required | 아래 「통합 계층의 판정」 — 첫째 질문이 참이다 |
| e2e | not-applicable | 아래 「E2E 계층의 판정」 — 커밋된 생성물이 하나도 바뀌지 않는다 |

증거로 남기는 값은 `ui` not-applicable · `integration` applicable · `e2e` not-applicable이다.

**e2e의 해당 없음은 사람의 승인 기록(`approval-record = granted`)이 있어야 판정 단계를 통과한다**
(ADR-0066). 이 단계는 승인을 적지 않았고, 이 실행에 승인 기록이 없다. 부른 쪽이 생략은
승인받지 않았다고 알렸다 — 그 사실은 판정의 근거로 쓰지 않았다.

#### 통합 계층의 판정 — 두 질문 (ADR-0072)

**Q1. 수용 기준의 관찰 지점이 둘 이상의 실제 모듈 또는 프로세스 경계를 지난 뒤에 있고,
unit · ui 테스트가 그 경로를 보지 못하는가 — 참.**

- 기준 1 · 3 · 5의 관찰 지점은 `npm run step`의 표준 출력과 종료 코드다. 그 앞에 `cli.mjs`
  프로세스(인자 해석 → `load.mjs`의 `evidenceRoot` · 증거 읽기 → `step.mjs`의 조립과 렌더)가
  있다. 기준 5의 「기록 명령이 쓰는 폴더와 같다」는 프로세스 둘(`cli.mjs` · `record-cli.mjs`)과
  파일 시스템을 지난 뒤에야 보인다.
- 단위 계층은 그 경로를 보지 못한다. `tooling/briefing/cli.mjs`와 `record-cli.mjs`를 끝까지
  읽었다 — 둘 다 불러오면 곧바로 실행되고 `process.exit`를 부르는 스크립트이고 export가 없다.
  `tooling/validators/contracts.test.mjs`에서 `briefing/`을 불러오는 줄을 찾았다
  (`from '../briefing` · `import('../briefing`): `step.mjs` · `evidence.mjs` · `reviews.mjs` ·
  `record.mjs` · `tree.mjs` · `cross-check.mjs`뿐이고 두 CLI는 없다.
- 그 경로가 실제로 결과를 가른다. `cli.mjs`가 경로를 싣지 않거나 다른 값(`ROOT`)에서 구하면
  단위 테스트는 전부 통과하면서 안내는 경로 없는 줄이나 틀린 폴더를 낸다.
- 화면 계층은 없다.

**Q2. 프로파일이 통합 계층에 배정한 파일이 이 변경이 바꾸는 값 · 동작을 이미 단언하는가 — 거짓.**

- 배정된 파일은 `tooling/validators/generation-failure.test.mjs` 하나다
  (`.agent-harness/profile.yaml`의 `testing.layers.integration.filePatterns`). 수동 절차는 없다.
- 그 파일의 테스트 이름 스물셋을 뽑아 읽었다(`grep "^test("`). 안내 CLI를 돌리는 것은 I1 ·
  I5 – I8 · I11 – I15다. 바뀌는 글자 넷(`주 체크아웃에 쓴다` · `파일을 쓰는 도구` ·
  `글로 반환한다` · `사람의 승인 기록`)을 저장소에서 찾았다 — 테스트 가운데는
  `contracts.test.mjs`에만 있고 이 파일에는 없다.
- I11 · I13 · I15는 판정 단계의 출력을 보지만 대조 경고의 줄과, 같은 증거로 돌린 두 출력이
  같은지만 단언한다. 새 묶음과 마지막 줄은 견주는 두 출력에 똑같이 나오므로 그 단언은 이
  변경의 값을 보지 않고, 깨지지도 않는다.

하나가 참이므로 해당 있음이다. 승인이 필요한 판정이 아니다.

#### E2E 계층의 판정

E2E 계층에는 두 질문 같은 조건이 적혀 있지 않다. 프로파일의 배정과 이 변경이 닿는 곳을 견주어
판정한다.

- 프로파일이 이 계층에 배정한 것은 `tooling/validators/*.e2e.test.mjs`이고 명령의 설명은
  「커밋된 생성물을 읽는다 — 이 저장소에서 흐름 명령을 여는 사람이 보는 것」이다. 맞는 파일은
  `mirror.e2e.test.mjs` 하나다(`ls tooling/validators/*.test.mjs`). 머리 주석과 `read` 도우미를
  읽었다 — `.claude/` 아래의 커밋된 파일만 읽고 생성기도 CLI도 돌리지 않는다.
- 생성물은 `tooling/generators/`가 낸다. 그 폴더의 `import` 줄에서 `briefing`을 찾았다 — 없다.
  생성기의 입력인 `capabilities/` · `workflows/` · `packs/`를 이 변경은 고치지 않는다(범위 밖으로
  적힌 것이기도 하다). 고치는 문서(`docs/` · `README.md`)는 생성물에 옮겨지지 않는다.
- 이 변경의 사용자 여정(명령을 돌리고 표준 출력을 읽는다)은 이 저장소에서 통합 계층에 배정돼
  있고(I1 · I5 – I8 · I11 – I15가 선례다), I16 – I22가 실제 CLI로 끝까지 본다. E2E 계층이 더 볼
  경계가 없다.

같은 꼴의 선례: [`applicability-cross-check.md`](applicability-cross-check.md) ·
[`briefing-step-count.md`](briefing-step-count.md)가 안내의 출력 변경에서 같은 까닭으로 e2e를
해당 없음으로 판정했다.

### targets

프로파일의 어느 계층도 `commands.<key>.targets`를 선언하지 않았다. 계층마다 명령이 하나다:
`test.unit` · `test.integration`.

### 수용 기준과의 대응

| 수용 기준 | 확인 |
|---|---|
| 1. 두 곳에 승인 묶음, 계층 이름 | U1 – U4 · U6 – U11 · U13 · U14 · U18 · I19 · I20 |
| 2. 줄이 더해지지 않는다 | U5 · U12 · U15 · U16 · I21 |
| 3. 「넘어간다」 묶음 그대로 · 종료 코드 | U17 · U27 · I19 · I21 · I24. `git diff tooling/briefing/step.mjs`가 그 묶음에서 적는 법 줄의 단계 자리 밖을 건드리지 않는지 판정이 읽는다 |
| 4. 쓰는 도구 줄 | U19 – U21 · I22 |
| 5. 마지막 줄 · 같은 함수 | U22 – U26 · I16 – I18. `cli.mjs`에 증거 폴더를 구하는 다른 계산이 없는지 판정이 diff를 읽는다 |
| 6. 테스트가 더해지고 기존이 통과 | `test.unit` · `test.integration` · 최종 검증 |
| 7. 문서 | 문서화 단계. README의 행은 `npm run validate`, ADR-0066 · ADR-0069의 삭제 수 0은 `git diff --numstat`, 나머지는 판정이 읽는다 |
| 8. 주석 규칙 | 판정이 diff를 읽는다 |
| 9. 업체 이름 | `npm run validate` |
| 10. 적는 법 줄의 단계 | U17 · U27 – U31 · I23 · I24 |

## documentation-impact

판정: **required**. 단계 안내가 내는 글자 넷이 바뀌고, 운영 문서와 게이트 문서가 그 가운데 셋을
옛 뜻으로 설명한다. 문서 여섯이 낡거나 새로 필요하다. 전부 문서화 단계가 고친다.

| 문서 | 무엇을 고치는가 |
|---|---|
| `docs/adr/0075-step-briefing-gaps.md` | **새로 쓴다.** 머리말은 기존 ADR의 모양(상태: 채택 · 날짜: 2026-12-10 · 다루는 축: 단계 안내 · 관련: ADR-0066 · ADR-0069 · ADR-0018 · ADR-0070 · ADR-0073). 「결정」 넷 — 승인 묶음을 판정을 남기는 단계와 판정 단계에도 낸다(C2 – C5의 조건과 자리), 쓰는 도구 줄의 새 글자(C6), 마지막 줄이 폴더를 말하고 그 폴더가 기록 명령과 같은 함수에서 나온다(C7 – C10), 「넘어간다」 묶음의 적는 법이 단계를 글자로 고정하지 않고 승인 묶음과 같은 규칙으로 정한다 — 판정을 남기는 단계가 있으면 그 단계, 없으면 안내를 낸 단계 자신(C11). 「대가」 둘과 「다시 볼 조건」 — 아래 |
| `README.md` | 「결정 기록」 표에 0075 행을 **ADR-0074 행 바로 뒤**에 더한다. ADR 파일과 같은 단계에서 함께 더한다 |
| `docs/adr/0066-approval-surfaced-early.md` | 0075를 가리키는 줄 하나만 더한다(결정 1의 뒤나 문서 끝). 그 한 줄이, 결정 2(「승인 기록은 계약 고정 단계에 적는다」)가 그 단계가 없는 흐름에서 어떻게 되는지도 0075에 있다고 말한다. 결정 2의 본문은 고치지 않는다. **더한 줄만 있고 지운 줄이 없다** |
| `docs/adr/0069-unattended-run-gaps.md` | 0075를 가리키는 줄 하나만 더한다(결정 3의 뒤). 결정 3이 인용한 옛 글자는 고치지 않는다 — 그때의 기록이다. **지운 줄이 없다** |
| `docs/operations.md` | 세 곳. (1) §1.3.1의 「통합 · E2E를 해당 없음으로 넘어가려면 …」 문단 — 승인이 있는지는 그 계층 단계뿐 아니라 판정을 남기는 단계와 판정 단계의 안내도 말한다는 것과 ADR-0075. 같은 문단의 「받아서 계약 고정 단계에 `approval-record granted`로 적는다」는 그 단계가 없는 흐름(`review`)에서 틀린다 — 안내의 적는 법이 말하는 단계에 적고, 판정을 남기는 단계가 없는 흐름에서는 그것이 안내를 낸 단계라는 뜻으로 맞춘다. (2) §1.4.2의 「도구 없는 역할의 증거 원본은 부른 쪽이 적는다」 문단 — 도구 없는 역할에는 읽을 것도 글로 넘긴다는 것, Write · Edit가 없는 역할은 원본을 남기지 않았을 때 부른 쪽이 옮겨 적는다는 것. (3) §1.4.2의 「격리 안에서 쓰지 않는다」 문단의 「부른 쪽이 주 체크아웃에 남긴다」 — 프로파일이 있는 저장소의 `.harness/runs/`이고 안내의 마지막 줄이 그 폴더를 보여 준다는 뜻으로 맞춘다. §1.4.4의 따옴표 친 "주 체크아웃"은 같은 낱말을 쓰는지 읽고 맞춘다 |
| `workflows/gates/require-test-evidence.md` | 한 문장. 「계약 고정 단계에 `npm run record -- <흐름> specification approval-record granted`로 적고 …」 — 단계를 글자로 고정한 이 문장이 `review` 흐름에서 안내와 어긋난다. 「그 계층의 단계 안내가 적는 법을 낸다 — 판정을 남기는 단계가 있으면 그 단계, 없으면 안내를 낸 단계」의 뜻으로 맞춘다. 게이트의 머리말(소비 증거 · 조건)과 표는 건드리지 않는다. 생성기는 이 본문을 읽지 않아 생성물이 다시 나지 않는다. 고친 뒤 이 파일을 읽는 단위 테스트(`contracts.test.mjs`)가 통과하는지 `test.unit`으로 확인한다 |

ADR-0075의 「대가」에 적을 둘(요구사항이 정했다):

1. 알림은 여전히 막지 않는다. 승인 없이 판정 단계에 가는 것을 막는 것은 판정뿐이다.
2. 쓰는 도구 줄은 역할이 실제로 쓸 수 있는지를 말하지 않는다. 선언한 도구 목록만 본다 — 셸이
   있는 역할은 파일을 쓸 수 있다.

ADR-0075에 함께 적을 것: 「다시 볼 조건」(요구사항이 항목만 정했고 내용은 문서화 단계가 쓴다 —
「가정과 미해결」 5번), 승인이 있는지는 여전히 흐름 전체에서 본다는 것(「가정과 미해결」 2번),
판정을 남기는 단계가 없는 흐름에서 적는 법의 단계가 무엇인지(1번), 그 흐름에서는 승인 기록이
`approval-record`를 선언하지 않은 단계에 적히고 기록 명령이 알림만 낸다는 것(9번).

낡지 않는 것(`주 체크아웃` · `쓰는 도구` · `옮겨 적` · `도구가 없` · `승인 기록`을 `README.md` ·
`docs/*.md` · `tooling/README.md` · `workflows/` · `capabilities/` · `packs/`에서 찾았다):

- `tooling/README.md` — `npm run step` 행은 한 줄 요약이고 안내가 내는 줄을 하나하나 적지 않는다.
- `docs/vocabulary.md` — 증거 종류와 상태가 그대로다.
- `workflows/gates/require-test-evidence.md`의 나머지 — 「그 계층의 단계 안내가 있는지 없는지를
  말한다」는 여전히 참이다. 게이트의 조건은 바뀌지 않는다. 낡는 것은 위 표의 한 문장뿐이다.
- `docs/adr/0063-roles-share-working-tree.md` — 옛 마지막 줄을 인용하지만 그때의 결정 기록이다.
  요구사항이 고칠 ADR을 0066 · 0069로 한정했다.
- `capabilities/review/agents/review.md` · `capabilities/requirements/agents/discussion.md` —
  역할의 일이 바뀌지 않는다. 고치면 생성물이 다시 나고, 범위 밖이다(「가정과 미해결」 6번).
- `.gitignore`의 주석 — 문서가 아니다.
- `.claude/` · `.codex/` — 생성물이고 이 변경으로 다시 나지 않는다.

## 시각 확인

해당 없음. 화면이 바뀌지 않는다.

## 가정과 미해결

1. **판정을 남기는 단계가 없는 흐름에서는 적는 법의 단계가 안내를 낸 단계 자신이다(C5).**
   요구사항은 판정 단계에 적는 법을 내라고만 했다. `review` 흐름에는 `specification` 단계가
   없고, 없는 단계를 적으면 기록 명령이 거절한다(`record-cli.mjs`의 `known.includes(stepId)`).
   선언하지 않은 kind는 거절하지 않고 알리기만 하므로(`undeclaredKind`) 그 단계에 적는 명령은
   돈다. 기존 「넘어간다」 묶음도 그 흐름에서 `specification`을 글자로 적어 왔다 — 요청자가
   범위에 더했고(요구사항 10) C11이 같은 규칙으로 맞춘다.
2. **승인이 있는지는 기존과 같은 규칙으로 본다(C2) — 흐름 전체의 마지막 `approval-record`.**
   요구사항이 「넘어간다」 묶음과 같은 뜻이라고 했고, 규칙이 다르면 한 실행의 두 안내가 서로 다른
   답을 낸다. 치르는 것: Git 단계 · 배포 단계도 `approval-record`를 남기므로, 판정 전에 그런
   기록이 적힌 흐름에서는 계층 생략의 승인이 없어도 ✓가 나온다. ADR-0066의 「대가」가 이미 적은
   한계이고 이 변경이 고치지 않는다. 판정을 남긴 단계의 기록만 세게 하려면 C2와 `approvalOf`를
   함께 고친다 — 다른 변경이다.
3. **도구 없는 역할의 둘째 줄은 새 줄로 낸다(C6).** 요구사항의 「뒤에 더한다」는 같은 줄의 끝과
   다음 줄 둘 다로 읽힌다. 첫 줄을 한 글자도 바꾸지 않는 쪽을 골랐다. 그 줄은 첫 줄과 같은
   조건(원본 파일이 필수인 증거가 있는 단계)에서만 나온다.
4. **부른 자리는 `process.cwd()`다(C10).** `npm run step`으로 부르면 npm이 작업 폴더를 하네스
   폴더로 바꾸므로, 다른 폴더에서 `npm --prefix`로 불러도 경로는 하네스 폴더 기준이다. 기록
   명령의 `--artifact` 경로가 읽히는 기준과 같은 쪽을 골랐다.
5. **「다시 볼 조건」의 내용은 요구사항에 없다.** 항목이 있어야 한다는 것만 정해졌다. 문서화
   단계가 「대가」 둘에서 끌어내 쓴다.
6. **판정 역할의 본문은 「읽기 전용이라 파일을 쓰지 못합니다 … 스스로 쓰려고 하지 않습니다」라고
   말한다**(`capabilities/review/agents/review.md`). 새 도구 줄은 「역할이 … 남기지 않았으면」이라
   그 본문과 어긋나지 않지만, 셸이 있는 다른 역할(테스트 실행)과 판정 역할이 같은 줄을 받고 서로
   다르게 행동한다. 역할 문서는 범위 밖이라 고치지 않는다.
7. **승인 묶음의 제목과 자리(C4 · C5)는 이 계약이 정했다.** 요구사항은 ✓ · 경고 · 적는 법 ·
   계층 이름만 정했다. 「넘어간다」 제목이 없는 단계라 묶음에 제목이 필요하다.
8. 새 ADR의 번호 0075는 지금 `docs/adr/`의 마지막(0074) 다음이다. 같은 날 다른 변경이 먼저 쓰면
   문서화 단계가 다음 번호를 쓰고, 이 계약의 번호도 함께 바뀌어야 하므로 이 계약으로 되돌린다.
9. **판정을 남기는 단계가 없는 흐름에서는 승인 기록이 `approval-record`를 선언하지 않은 단계에
   적힌다(C11).** `review` 흐름의 `integration` · `e2e`(capability `test-execution`)는 그 kind를
   선언하지 않는다. 기록 명령은 적고 「선언한 증거가 아니다」라고 알리기만 한다. 승인이 있는지는
   레코드의 `step`을 보지 않으므로(2번) 어느 단계에 적혀도 ✓로 읽힌다. 선언을 더하려면
   `capabilities/`를 고쳐야 하고 생성물이 다시 난다 — 범위 밖이다.
10. **기존 테스트 하나의 준비 자료를 고친다(U17).** 그 테스트는 판정 단계가 없는 흐름을 손으로
    만들어 `change specification`을 단언한다. C11에서는 그 꼴의 흐름이 「안내를 낸 단계 자신」을
    내야 하므로 단언과 준비 자료 가운데 하나는 바뀌어야 한다. `change`의 실제 모양에 맞춰 준비
    자료를 고치고 단언을 지켰다.
11. **게이트 문서 한 문장을 문서 영향에 넣었다.** 처음 고정한 계약은 `workflows/`를 바꾸지 않는
    것으로 적었다. 그 문장이 단계를 글자로 적어 C11 뒤에 안내와 어긋나므로, 흐름 선언과 게이트의
    조건은 그대로 두고 본문 한 문장만 문서화 단계의 몫으로 열었다. 부른 쪽이 범위 밖으로 보면
    그 행만 뺀다 — 그때 그 문장은 `review` 흐름에서 틀린 채로 남는다.

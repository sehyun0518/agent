# 계약: 흐름 명령이 읽기를 시키지 않고, 기록 뒤 다음 안내를 잇고, 역할에게 단계 id를 넘긴다

실행 `2026-12-21-lean-caller` · 흐름 `change` · 단계 `specification`. 요구사항 스펙은 실행 폴더의
`return-requirements.md`(gitignore)다. 이 문서는 그것을 참조하지 않아도 서도록 필요한 사실을 스스로 담는다.

## 근거

흐름을 돌리는 메인 에이전트가 맥락에 쌓는 도구 결과와 호출 수를 줄인다. `bugfix-light` 10과제에서 잰 과제당 값이다
(측정은 이 저장소 밖에서 했다).

- 메인의 시작 맥락 약 48k 토큰. 그 뒤 쌓이는 도구 결과 약 47KB — 단계 안내 출력 13KB(6.8번), 메인이 증거 · 원본
  파일을 직접 연 것 9.7KB(3.2번), 기록 출력 6.7KB(5.8번).
- 역할 호출 프롬프트 약 12.9KB(7번). 부른 쪽이 단계 안내 전문을 붙여 넘기는 관행 때문이다. 그렇게 하라는 하네스
  규칙은 없다 — 운영 문서도 흐름 명령도 넘길 것을 정하지 않는다.
- 흐름 명령(`.claude/commands/<흐름>.md`)이 「`workflows/<흐름>.yaml`를 읽고 그 순서대로 진행한다」, 「`gate`가
  가리키는 `workflows/gates/*.md`가 무엇을 봐야 하는지 정한다」, 「그 증거를 실제로 남겼는지 직접 확인해야 한다」고
  쓴다. `bugfix-light`에서 그 워크플로 5.6KB와 게이트 셋 20.8KB다. 단계 안내가 같은 선언을 호출 시점에 읽어 전이
  조건과 게이트가 볼 증거를 이미 모아 보인다(ADR-0032).

세 변경을 한다. 셋 다 기존 결정의 운영이고 새 ADR이 없다.

| 이름 | 무엇 |
|---|---|
| C1 | 흐름 명령과 Codex 진입 문서가 워크플로 파일 · 게이트 문서를 직접 읽으라고 시키지 않는다 |
| E | `npm run record --next` — 적은 뒤 다음에 할 일이 있는 단계의 안내를 이어서 찍는다 |
| A1 | 셸을 쓰는 역할에게 안내 전문 대신 흐름 id · 단계 id · 실행 id · 프로파일 경로를 넘긴다 |

## 요구사항 (요약)

수용 기준 아홉이다.

1. 옵션 없는 `npm run record`의 표준 출력 · 종료 코드 · 레코드 모양 · 기록 규칙이 그대로다.
2. `--next`로 기록이 성공하면 기록 출력 뒤에 다음에 할 일이 있는 단계의 안내가 찍히고, 그 안내는 같은 단계를
   `npm run step`으로 연 것과 같다. 「다음」은 ADR-0083의 넘어가는 단계 묶기와 같은 판단이다. 없으면 안내를 찍지 않고
   종료 코드는 그대로다.
3. `--next`로 기록이 거부되면 안내를 찍지 않고 종료 코드는 옵션 없이 거부됐을 때와 같다.
4. 단계 안내의 「적는 법」과 `docs/operations.md`가 `--next`를 보인다.
5. 흐름 명령에 워크플로 파일 · 게이트 문서를 직접 읽으라는 문구가 없다. 안내가 전이 조건과 게이트가 볼 것을 모아
   보인다고 적고, 게이트 문서는 필요한 때만 읽는다. 「순서의 단일 출처는 워크플로 파일」은 남아도 된다.
6. 운영 문서와 흐름 명령이 A1을 적고, 어느 역할이 어느 쪽인지는 선언으로 가려진다.
7. 역할 문서에 이웃 capability id · 단계 id가 없다. `docs/**/*.md` · `README.md` · `tooling/**/*.mjs`에 리뷰 봇
   업체 이름이 없다. `tooling/` 코드 · 테스트에 이력 서술 · PR 번호 · 결정 이유 문단 주석이 없다.
8. `.claude/` · `.codex/`가 `npm run generate`의 결과와 같다.
9. `--next`의 성공 · 거부 · 옵션 없음 · 다음 없음을 덮는 테스트가 있고, 이 변경이 새로 일으키는 실패가 없다.

## 제약

- 하지 않는 것: 역할이 직접 기록하기, 판정 반환을 도구가 받아 적기, 시작 맥락 줄이기, 메인이 안내를 덜 열기,
  캐시 설정, 모델 바꾸기, 판정 게이트 바꾸기, 새 ADR, 증거 레코드 모양 · 기록 규칙 · 종료 코드 바꾸기, 효과 측정.
- 하네스가 지키는 것(실패 먼저 확인 · 계약 고정 · 증거 · 판정 · 사람 승인)과 기존 ADR의 결정은 그대로다.
- 생성물(`.claude/` · `.codex/`)은 손으로 고치지 않는다. 소스를 고치고 `npm run generate`를 돌린다.
- `tooling/` 코드와 테스트에 이력 서술 · PR 번호 · 결정 이유 문단을 주석으로 쓰지 않는다.

## 무엇이 바뀌는가

| 파일 | 바뀌는 것 | 계약 |
|---|---|---|
| `tooling/briefing/step.mjs` | `bundleAfter` (새 export), `passThroughBundleOf`가 그것을 쓴다(동작 같음), `RECORD_NEXT_HINT` (새 export)와 「적는 법」 뒤의 한 줄 | C1 · C2 |
| `tooling/briefing/record.mjs` | `parseRecordArgs`가 `--next`를 받는다 | C3 |
| `tooling/briefing/step-output.mjs` (새) | 단계 안내 CLI의 출력 조립을 옮겨 둔다. `stepOutput` · `nextGuidanceLines` | C4 |
| `tooling/briefing/cli.mjs` | `stepOutput`을 부른다. 출력 · 종료 코드는 같다 | C4 |
| `tooling/briefing/record-cli.mjs` | `--next` 배선, 사용법 줄 | C5 |
| `tooling/generators/commands.mjs` | `firstStepOf` · `flowLeadLine` (새), `commandsFromWorkflows`의 `firstStep`, `transitionParagraph`의 글자, 흐름 명령 문단 상수 셋, `TOOL_COMMANDS`의 `record` | C6 |
| `tooling/generators/generate.mjs` | 흐름 명령 본문 조립(C7), Codex 진입 문서에 첫 단계 줄 넘기기(C8) | C7 · C8 |
| `tooling/generators/flow-entry.mjs` | `CODEX_FLOW_NOTE`의 글자, `codexFirstStepsLine` (새), `renderCodexFlowSection`의 셋째 인자 | C8 |
| `.claude/**` · `.codex/**` | 재생성 | C9 |
| `docs/operations.md` · `README.md` · `tooling/README.md` | 문서 | C10 |

바뀌지 않는 것: 역할 문서(`capabilities/*/agents/*.md`), capability · 워크플로 · 게이트 선언, ADR, 어휘, 증거 레코드
모양, `npm run step`의 출력(「적는 법」 뒤 한 줄 말고는), 옵션 없는 `npm run record`의 출력.

## 고정하는 계약

### C1. 다음 단계 판단의 공유 — `tooling/briefing/step.mjs`

ADR-0083의 묶기를 두 쪽(단계 안내 · 기록 뒤 안내)이 같은 함수로 한다. 지금 `passThroughBundleOf(start, following)`의
루프를 떼어 낸다.

```js
/**
 * 진행 순서로 뒤 단계 안내들을 보고, 할 일이 있는 단계 앞까지 넘어가는 단계를 모은다.
 * @param {object[]} following 진행 순서로 뒤 단계들의 안내(CLI가 exemption을 채운 뒤). 첫 'pass'가 아닌 것 뒤는 보지 않는다
 * @returns {{steps: Array<{step: string, reason: 'not-applicable'|'moot', layer: string, notices: string[]}>, next: null | {step: string, stop: null | Array<'blocked'|'approval'|'deviation'|'stale'>}}}
 */
export function bundleAfter(following)

export function passThroughBundleOf(start, following) // = bundleRoleOf(start).role !== 'pass' ? null : bundleAfter(following)
```

- `bundleAfter`의 본문은 지금 `passThroughBundleOf`가 `start`를 확인한 뒤 하는 일과 같다. 배열이 아니면 `[]`로 본다.
- `passThroughBundleOf`의 결과는 모든 입력에서 지금과 같다.
- 던지지 않는다. 부수효과가 없다.

### C2. 「적는 법」 뒤의 한 줄 — `renderStepBriefing`

```js
export const RECORD_NEXT_HINT =
  '             --next를 끝에 붙이면 적은 뒤 다음에 할 일이 있는 단계의 안내가 이어서 나온다 — 이 단계의 마지막 기록에 붙인다'
```

앞의 공백은 13칸이다(「다시 돌릴 명령」의 `--artifact` 줄과 같은 들여쓰기).

- 「남겨야 하는 증거」 절에서 「적는 법」 줄이 나오면 이 줄이 그 절의 마지막 줄로 한 번 나온다. 계층마다 `--artifact`를
  찍는 안내에서는 그 뒤 줄(`--artifact는 돌린 명령마다 …`) 다음이고, 아니면 「적는 법」 줄 바로 다음이다.
- 그 절 뒤에 오는 묶음(moot 후보 묶음 `renderMootCandidates`의 빈 줄 · 제목, 「내는 토큰」)은 이 줄 다음에 온다. 그래서
  그런 묶음의 자리를 「적는 법」 줄에서 센 기존 단언은 한 줄씩 밀린다 — 아래 test-plan의 「갱신하는 기존 단언」이 그 목록이다.
- 「적는 법」 줄이 나오지 않는 안내(넘어가는 단계, 남길 증거가 없는 단계)에는 없다.
- 승인 · 흐름 밖 증거 묶음 안의 「적는 법」(`approval-record` · `--produced-by`)에는 붙이지 않는다.
- 이 줄을 지우면 지금의 렌더와 바이트로 같다.
- 「적는 법」 줄과 「여러 건」 줄의 글자는 바꾸지 않는다.

### C3. `--next` 인자 — `parseRecordArgs` (`tooling/briefing/record.mjs`)

| 입력 | 결과 |
|---|---|
| `--next`가 어느 자리에든 한 번 이상 있다 | 지금 결과에 `next: true`가 더해진다. 값을 받지 않는다 — 뒤 토큰은 지금처럼 푼다 |
| `--next`가 없다 | 지금 결과와 깊이 같다 — `next` 키가 없다 |
| `--and`와 함께 | 호출 전체의 것이다(`--profile` · `--run` · `--dry-run`과 같다). 어느 건 뒤에 있든 같다 |
| 그 밖 오류 | 지금과 같다 |

`VALUE_FLAGS`에 넣지 않는다. 던지지 않는다.

### C4. 단계 안내 출력의 조립 — `tooling/briefing/step-output.mjs` (새, 파일 · git을 읽는다)

지금 `cli.mjs`의 89 – 202행(워크플로를 읽은 뒤부터 대조 줄 · 대조될 수 없는 레코드 줄까지)을 이 모듈로 옮긴다.
글자 · 순서 · 조건은 바꾸지 않는다.

```js
/**
 * `npm run step -- <workflowId> <stepId>`가 표준 출력에 내는 것.
 * @param {{workflowId: string, stepId: string, profilePaths: string[], requestedRun: string|null, initCwd: string}} input
 * @returns {{status: 'unknown-workflow'} | {status: 'unknown-step', known: string[]} | {status: 'ok', text: string, strictFailure: boolean}}
 */
export function stepOutput(input)

/**
 * 기록한 단계 뒤에 낼 줄. 진행 순서로 그 단계 뒤 단계마다 안내를 만들어(면제 채우기 포함) 첫 'pass'가 아닌 것까지 모으고,
 * bundleAfter → renderPassThroughBundle(…, workflowId, recordSelectors({profilePaths, runId})) 줄을 낸다.
 * next가 있으면 빈 줄 하나와 stepOutput({…, stepId: next.step, requestedRun: runId}).text의 줄을 잇는다.
 * @param {{workflowId: string, stepId: string, profilePaths: string[], runId: string, initCwd: string}} input
 * @returns {string[]}
 */
export function nextGuidanceLines(input)
```

- `stepOutput`의 `text`는 지금 `cli.mjs`가 표준 출력에 쓰는 글자 전부다(마지막 줄바꿈 포함). `strictFailure`는 지금
  `--strict`에서 1로 끝나는 조건(`unreadable || problems.length > 0`)이다.
- `cli.mjs`는 인자를 풀고 `stepOutput`을 불러 `text`를 쓰고, `unknown-workflow` · `unknown-step`이면 지금의 표준 오류와
  종료 코드 2, `--strict`이고 `strictFailure`면 1로 끝난다. **`npm run step`의 표준 출력 · 표준 오류 · 종료 코드는
  모든 입력에서 지금과 같다.**
- `nextGuidanceLines`가 뒤 단계 안내에 채우는 것(`profilePaths` · `runId` · `exemption`)은 지금 `cli.mjs`가 묶음을 만들
  때 채우는 것과 같다. `stepsAfter`가 빈 배열(Git 단계, 진행 순서에 없는 단계, 마지막 단계)이면 `bundleAfter([])`다.
- `nextGuidanceLines`가 낸 줄을 `\n`으로 이어 끝에 줄바꿈을 붙이면, `next`가 있을 때 그 끝부분은 같은 저장소 · 같은
  `INIT_CWD`에서 기록 직후 `npm run step -- <workflowId> <next.step> --profile … --run <runId>`의 표준 출력과 바이트로
  같다.

### C5. 기록 CLI의 배선 — `tooling/briefing/record-cli.mjs`

사용법 셋째 줄이 `'        [--profile <경로>] [--run <runId>] [--dry-run] [--next]'`가 된다. 그 밖의 사용법 글자는 같다.

지금 출력이 모두 끝난 뒤(트리 알림 · 흐름 밖 증거 알림 · 끼운 단계 알림 · 해당 없음 승인 알림 다음), `next`이고
`--dry-run`이 아니면 `nextGuidanceLines`의 줄을 표준 출력에 한 줄씩 낸다.

| 경우 | 표준 출력 | 종료 코드 |
|---|---|---|
| `--next` 없음 | 지금과 같다 | 지금과 같다 |
| 적었다 · 다음이 할 일이 있는 단계 X | 지금 출력 + `''` + (넘어간 단계가 있으면 `이어서 넘어가는 단계  (n개)`와 단계 줄) + `다음 단계  X — 할 일이 있다` + `  npm run step -- <흐름> X <선택자>` + `''` + X의 단계 안내 출력 전부 | 0 |
| 적었다 · 다음 X가 멈출 단계 | 위와 같고 다음 단계 줄이 `다음 단계  X — 넘어가는 단계이지만 여기서 멈춘다: <까닭>` | 0 |
| 적었다 · 다음에 할 일이 있는 단계가 없다 | 지금 출력 + `''` + (넘어간 단계가 있으면 그 묶음) + `다음 단계  없다 — 진행 순서가 여기서 끝난다. Git 단계는 따로 부른다`. **단계 안내는 없다** | 0 |
| `--dry-run --next` | `--dry-run`의 지금 출력. 더하는 것이 없다 | 0 |
| 확인에서 거부(한 건이든 여러 건이든) · 파일을 읽지 · 쓰지 못함 | 지금과 같다. 표준 출력에 아무것도 더하지 않는다 | 1 |
| 사용법 오류 · 모르는 옵션 · 없는 단계 · 실행을 정하지 못함 | 지금과 같다 | 2 |
| 적었는데 안내를 조립하다 예외 | 지금 출력 + `''` + `다음 단계 안내를 내지 못했다 — <예외 메시지 첫 줄>. npm run step으로 연다` | 0 |

`다음 단계 …` · `이어서 넘어가는 단계 …` 줄의 글자는 `renderPassThroughBundle`의 것이다(새 글자가 없다).
기록한 단계 자신의 완료 조건은 보지 않는다 — 넘어가는 단계 묶기와 같은 판단만 한다.

### C6. 흐름 명령의 재료 — `tooling/generators/commands.mjs`

```js
/** 워크플로 파일 순서로 첫 단계 가운데 Git 단계가 아닌 것의 id. 없거나 모양이 틀리면 null. */
export function firstStepOf(workflow) // string | null
```

`steps`가 배열이 아니면 `null`. `capability === 'git-operations'`이거나 `id`가 비어 있지 않은 문자열이 아닌 원소는 건너뛴다.
지금 저장소의 값: `bugfix-light` → `specification`, `bugfix` → `requirements`, `change-light` → `specification`,
`change` → `requirements`, `decide` → `options`, `incident` → `impact`, `investigate` → `question`,
`performance` → `baseline`, `review` → `unit`, `rollout` → `inspect`.

`commandsFromWorkflows`의 각 원소에 `firstStep: firstStepOf(w)`가 더해진다. 다른 키는 같다.

```js
/** 흐름 명령 본문의 첫 줄. */
export function flowLeadLine(command)
```

- `command.firstStep`이 비어 있지 않은 문자열이면
  `` 단계마다 단계 안내(`/step` · `npm run step`)를 열어 진행한다. 첫 단계는 `<firstStep>` 단계다. <stepCountLine(command)> ``
- 아니면 `` 단계마다 단계 안내(`/step` · `npm run step`)를 열어 진행한다. <stepCountLine(command)> ``

`transitionParagraph`의 머리(`head`)가 다음이 된다. 계층 문장을 붙이는 규칙과 끝의 `\n\n`은 그대로다.

```text
각 step의 `expect`·`expectAnyOf`가 전이 조건이고, `gate`가 가리키는
`workflows/gates/*.md`가 무엇을 봐야 하는지 정한다. 단계 안내가 둘을 호출 시점에
모아 보이므로 워크플로 파일은 따로 읽지 않는다. 게이트 문서는 안내에 `gate` 줄이 있는
단계에서 그 게이트의 것만 연다 — 통과 조건의 확인 항목은 안내에 없고 게이트 문서에 있다.
```

문단 상수 셋(각각 한 줄, 줄바꿈 없음):

```js
export const FLOW_RECORD_NEXT_PARAGRAPH =
  '**다음 단계 안내.** 증거를 `npm run record`로 적을 때 `--next`를 붙이면 적은 뒤 다음에 할 일이 있는 단계의 안내가 이어서 나온다. 그 안내를 따로 열지 않는다. `--next`는 한 단계의 증거를 다 적는 마지막 기록에 붙인다.'

export const FLOW_ROLE_HANDOFF_PARAGRAPH =
  '**역할에게 넘기는 것.** 셸을 쓰는 역할(capability가 선언한 `tools`에 `Bash`가 있거나 `tools`를 선언하지 않은 역할)에게는 단계 안내 전문을 붙이지 않는다. 흐름 id · 단계 id · 실행 id · 프로파일 경로와 안내를 여는 명령 한 줄을 넘기고, 역할이 그 명령으로 자기 단계의 안내를 직접 연다. 도구가 없는 역할(`tools`가 비었거나 `Bash`가 없는 역할)에게는 안내를 글로 붙여 넘긴다. 어느 쪽이든 사람의 답처럼 안내에 없는 것은 함께 넘긴다.'

export const FLOW_MANUAL_PARAGRAPH =
  '**자동이 아닌 것.** 이 저장소에는 워크플로 실행 엔진도 증거 저장소도 없다\n(ADR-0002). 단계 호출과 증거 기록은 사람 또는 메인 에이전트가 한다. 증거를\n실제로 남겼는지는 다음 단계 안내의 「먼저 있어야 하는 것」이 ✓ · ⚠로 보인다.'
```

(`FLOW_MANUAL_PARAGRAPH`만 지금 문단처럼 두 곳에서 줄을 바꾼다.)

`TOOL_COMMANDS`의 `record`:

- `script`: `'npm run record -- <workflow> <step> <kind> <status> [--summary "<한 줄>"] [--artifact <경로>]... [--and <kind> <status> ...]... [--next] [--profile <경로>] [--run <runId>]'`
- `description`: 지금 글자 끝에 `' --next를 주면 적은 뒤 다음에 할 일이 있는 단계의 안내를 이어서 찍는다.'`를 붙인다.
  `한 건`이 들어가지 않는다.

### C7. 흐름 명령 본문 — `generate.mjs`의 `renderCommand` (`kind === 'workflow'`)

```text
---
<앞머리 — 지금과 같다>
---

<flowLeadLine(command)>

<transitionParagraph(command)>순서를 여기 옮겨 적지 않는다. 워크플로 파일(`workflows/<id>.yaml`)이 단일 출처다.

<renderInsertionNotice(…) — 지금과 같다><FLOW_RECORD_NEXT_PARAGRAPH>

<FLOW_ROLE_HANDOFF_PARAGRAPH>

<FLOW_MANUAL_PARAGRAPH>

Git 작업은 이 흐름에 자동으로 붙지 않는다. `/git-commit`처럼 따로 부른다.
```

정확한 조립: `` `${flowLeadLine(command)}\n\n` + transitionParagraph(command) + `순서를 여기 옮겨 적지 않는다. 워크플로 파일(\`${source}\`)이 단일 출처다.\n\n` + renderInsertionNotice(command.insertions, CATALOG_LABEL) + `${FLOW_RECORD_NEXT_PARAGRAPH}\n\n` + `${FLOW_ROLE_HANDOFF_PARAGRAPH}\n\n` + `${FLOW_MANUAL_PARAGRAPH}\n\n` + 'Git 작업은 이 흐름에 자동으로 붙지 않는다. `/git-commit`처럼 따로 부른다.\n' ``

결과로 생성된 흐름 명령 어디에도 `를 읽고 그 순서대로 진행한다`와 `직접 확인해야 한다`가 없다.

### C8. Codex 진입 문서 — `tooling/generators/flow-entry.mjs` · `generate.mjs`의 `renderCodexEntry`

```js
export const CODEX_FLOW_NOTE =
  'Codex에는 슬래시 명령이 없다. 「그 흐름의 명령」 자리에서는 그 흐름의 첫 단계부터 `npm run step -- <흐름 id> <단계 id>`로 단계 안내를 열어 진행한다. 순서의 단일 출처는 `workflows/<흐름 id>.yaml`이지만 전이 조건은 안내가 모아 보이므로 그 파일은 따로 읽지 않는다. 게이트 문서는 안내에 `gate` 줄이 있는 단계에서 그 게이트의 것만 연다. 증거를 적을 때 `--next`를 붙이면 다음 단계 안내가 이어서 나온다.'

/** @param {Array<{id: string, step: string|null}>} entries @returns {string} */
export function codexFirstStepsLine(entries)

/** @param {FlowChoice[]} choices @param {string|null} [harnessPath] @param {Array<{id: string, step: string|null}>} [firstSteps] */
export function renderCodexFlowSection(choices, harnessPath, firstSteps)
```

- `codexFlowNote(harnessPath)`는 지금처럼 `` `workflows/<흐름 id>.yaml` ``을 하네스 경로로 바꾼다(새 글자에도 한 번 있다).
- `codexFirstStepsLine`: 배열이 아니거나 `id` · `step`이 둘 다 비어 있지 않은 문자열인 원소가 없으면 `''`. 있으면
  `` '첫 단계 — ' + 원소마다 `\`${id}\` ${step}`를 ' · '로 이은 것 ``. 입력 순서를 지킨다.
- `renderCodexFlowSection`: 본문(`renderFlowEntry`)이 `''`이면 `''`(지금과 같다). 아니면
  `` `## 흐름 고르기\n\n${entry}\n${codexFlowNote(harnessPath)}\n\n` ``에, `choices` 순서로 `firstSteps`에서 같은 `id`를 찾아 만든
  `codexFirstStepsLine`이 비어 있지 않으면 `` `${line}\n\n` ``을 붙인다. 셋째 인자가 없으면 지금 출력과 같다.
- `renderCodexEntry`는 `firstSteps`로 워크플로마다 `{ id, step: firstStepOf(w) }`를 넘긴다.
- `/work` 명령(`renderFlowEntry`)과 `FLOW_ENTRY_RULES`는 바뀌지 않는다.

지금 저장소의 결과 줄: ``첫 단계 — `bugfix-light` specification · `bugfix` requirements · `change-light` specification · `change` requirements · `decide` options · `incident` impact · `investigate` question · `performance` baseline · `review` unit · `rollout` inspect``

### C9. 생성물

`npm run generate`만 돌린다. 바뀌는 것: `.claude/commands/` 흐름 명령 열 개와 `record.md`, `.codex/AGENTS.md`.
그 뒤 `node tooling/generators/generate.mjs --check`가 드리프트 없음이어야 한다.

### C10. 문서 — `documentation` 단계

| 문서 | 고칠 곳 | 담을 것 |
|---|---|---|
| `docs/operations.md` | §1.2 첫 문단(「커맨드는 워크플로 파일을 가리킬 뿐 … 직접 확인한다」) | 커맨드는 순서를 복제하지 않고 첫 단계와 단계 안내를 가리킨다. 전이 조건과 게이트가 볼 것은 안내가 모으므로 워크플로 파일 · 게이트 문서를 따로 읽지 않는다. 게이트 문서는 판정이 게이트에 막혀 되돌아왔을 때 연다. 증거를 남겼는지는 다음 단계 안내의 ✓ · ⚠로 본다 |
| 같은 문서 | §1.3.1 — 새 문단 「역할에게 넘기는 것」 | A1 규칙(C6 상수와 같은 뜻). 가리는 선언은 capability(팩이면 팩 목록)의 역할 `tools`다 — `Bash`가 있거나 선언하지 않았으면 단계 id 등을 넘기고, 비었거나 `Bash`가 없으면 글로 붙인다. 넘길 「안내를 여는 명령 한 줄」은 부른 쪽이 그 단계에서 여는 `npm run step` 명령과 같다(소비 저장소면 하네스로 옮기는 `cd`와 `--profile` 포함). 역할이 안내를 열지 못했다고 반환하면 안내를 글로 붙여 다시 부른다 |
| 같은 문서 | §1.3.1 끝 「남겨야 하는 증거」 문단 | 「적는 법」 다음 줄(C2)이 `--next`를 보인다 |
| 같은 문서 | §1.4.2 「같은 단계의 증거 여럿」 목록 뒤 — 새 문단 「기록 뒤 다음 단계 안내」 | C5 표의 뜻: 적었을 때만 찍는다, 넘어가는 단계 묶기와 같은 판단이다, 그 안내는 `npm run step`과 같다, 다음이 없으면 「다음 단계 없다」 한 줄만, `--dry-run` · 거부 · 오류에서는 아무것도 더하지 않고 종료 코드는 그대로다, 기록한 단계의 완료 조건은 보지 않으므로 그 단계의 마지막 기록에 붙인다. 예시 명령 하나 |
| `README.md` | 198 – 199행 | 흐름 커맨드가 워크플로 파일을 「가리킨다」 대신 첫 단계와 단계 안내로 진행한다. 순서는 워크플로 파일에만 있다 |
| `tooling/README.md` | 94행 `npm run record` 행 | `--next`의 한 문장 |

문서에 리뷰 봇 업체 이름을 적지 않는다. ADR은 고치지 않는다(C11).

### C11. 위임 항목의 결정

| 항목 | 결정 | 까닭 |
|---|---|---|
| 옵션 이름 · `--and`와의 관계 | `--next`. 값 없는 호출 전체의 옵션이다(`--dry-run`과 같은 자리) | 다음 안내는 단계 하나에 하나라 건마다 줄 까닭이 없다 |
| 거부 시 출력 | 지금 출력 그대로, 더하는 것이 없다. 종료 코드 그대로 | 수용 기준 3 |
| 다음 단계 판단의 재사용 | `bundleAfter`(C1)로 떼어 `passThroughBundleOf`와 기록 뒤 안내가 함께 쓰고, 안내 조립은 `step-output.mjs`(C4)로 옮겨 `cli.mjs`와 `record-cli.mjs`가 함께 쓴다 | 「`npm run step`과 같다」를 같은 코드로 보증한다 |
| 다음이 없을 때 | 안내 없이 `renderPassThroughBundle`의 「다음 단계 없다」 줄(넘어간 단계가 있으면 그 묶음)을 낸다 | 넘어간 단계의 알림을 잃지 않고, 흐름이 끝났다는 것을 한 줄로 알린다 |
| 역할 문서에 「받은 단계 id로 안내를 연다」 | 적지 않는다. 부른 쪽이 넘기는 명령 한 줄이 그 지시다 | 역할 문서 열다섯의 맥락을 늘리지 않고, 이웃 capability · 단계 id 금지와 부딪힐 자리를 만들지 않는다 |
| 도구 없는 역할을 가리는 선언 | 새 선언을 두지 않는다. 역할의 `tools` 선언을 쓴다 | `tools: []`(요구사항 역할)가 이미 있고 안내가 그 역할 아래에 「도구가 없다 … 글로 넘긴다」를 찍는다. 지금 `Bash` 없는 비지 않은 목록은 없다 |
| ADR 0002 · 0052 · 0065 · 0083에 한 줄 | 덧붙이지 않는다 | 결정이 바뀌지 않는다 — 기록은 여전히 메인이 명령으로 하고(0002 · 0052), 넘어가는 단계 판단은 0083 그대로다. 운영은 `docs/operations.md`가 갖는다 |
| README | 198 – 199행을 맞춘다(C10) | 「워크플로 파일을 가리킨다」가 낡는다 |
| 「적는 법」에서 옵션 보이기 | 「적는 법」 줄은 그대로 두고 절의 마지막에 한 줄(C2) | 줄 끝에 `[--next]`를 붙이면 그 줄을 글자로 고정한 테스트 열 곳 남짓과 안내를 그대로 쳐 적는 경로가 바뀐다 |
| Codex의 첫 단계 | 진입 문서에 흐름마다 첫 단계 줄(C8) | Codex에는 흐름 명령이 없어 첫 단계를 알 곳이 워크플로 파일뿐이었다 |

### 다루지 않는 것

- 역할 문서 · capability · 워크플로 · 게이트 · 어휘 · ADR.
- 메인이 안내를 여는 횟수를 줄이는 다른 방법, 판정 반환 옮겨 적기, 시작 맥락.
- 소비 저장소에서 Codex 메인이 `npm run step`을 어느 폴더에서 부르는지(지금 진입 문서도 말하지 않는다).

## 단계별 분할

확인한 사실: `contracts.test.mjs`는 소스의 함수를 import한다. `generation-failure.test.mjs`는 CLI를 자식 프로세스로
돌리고 생성기를 임시 폴더로 돌린다. `mirror.e2e.test.mjs`는 커밋된 생성물만 읽는다.

| 단계 | 고치는 것 | 고치지 않는 것 |
|---|---|---|
| `logic-scaffold` | `step.mjs`에 `bundleAfter` → `{steps:[], next:null}`, `RECORD_NEXT_HINT` 상수. `commands.mjs`에 `firstStepOf` → `null`, `flowLeadLine` → `''`, 문단 상수 셋(글자 그대로). `flow-entry.mjs`에 `codexFirstStepsLine` → `''`. `step-output.mjs` 빈 export 둘(`stepOutput` → `{status:'unknown-workflow'}`, `nextGuidanceLines` → `[]`) | 렌더 · CLI · 생성기 조립 |
| `unit-design` | `contracts.test.mjs`에 caller U1 – U9, 깨지는 기존 단언 갱신(아래 — renderStepBriefing U16 포함) | 제품 코드 |
| `logic` | C1 · C2 · C3 · C6 · C8의 `flow-entry.mjs` | CLI · `generate.mjs` · 생성물 · 문서 |
| `integration-design` | `generation-failure.test.mjs`에 caller I1 – I9, 깨지는 기존 단언 갱신 | 제품 코드 |
| `integration-implementation` | C4(`step-output.mjs` · `cli.mjs`) · C5(`record-cli.mjs`) · C7 · C8의 `generate.mjs` | 생성물 · 문서 |
| `e2e-design` | `mirror.e2e.test.mjs`에 caller E1 – E3, bl E1의 첫 줄 단언 갱신 | 제품 코드 · 생성물 |
| `e2e-implementation` | `npm run generate`만. 그 뒤 `npm run validate`와 `node tooling/generators/generate.mjs --check` | 소스 · 생성물 손 편집 |
| `documentation` | C10의 세 파일 | 코드 · 테스트 · 생성기 입력 |

## 작업 단위와 병렬화

| 단위 | 책임 | 파일 | 단계 | 독립성 |
|---|---|---|---|---|
| W1 | 다음 단계 판단 공유 · 적는 법 한 줄 | `step.mjs` — C1 · C2 | `logic` | 독립 |
| W2 | `--next` 인자 | `record.mjs` — C3 | `logic` | 독립 |
| W3 | 흐름 명령 재료 · Codex 줄 | `commands.mjs` · `flow-entry.mjs` — C6 · C8 | `logic` | 독립 |
| W4 | 안내 조립 이전 | `step-output.mjs` · `cli.mjs` — C4 | `integration-implementation` | W1 뒤 |
| W5 | 기록 CLI 배선 | `record-cli.mjs` — C5 | `integration-implementation` | W2 · W4 뒤 |
| W6 | 생성기 조립 | `generate.mjs` — C7 · C8 | `integration-implementation` | W3 뒤 · W4 · W5와 독립 |
| W7 | 문서 | C10 | `documentation` | 내용은 C10에 고정 — 코드와 독립 |

W1 – W3은 서로 기다리지 않는다. W6은 W4 · W5와 독립이다.

## test-plan

### layers

| 계층 | 판정 | 사유 |
|---|---|---|
| `unit` | required | 새 순수 함수 넷(`bundleAfter` · `firstStepOf` · `flowLeadLine` · `codexFirstStepsLine`)과 인자 해석 · 렌더 · 상수 글자가 바뀐다. 동작 변경이라 생략할 수 없다 |
| `ui` | not-applicable | 아래 「화면 계층」 |
| `integration` | required | 아래 「통합 계층 판정」 |
| `e2e` | required | 아래 「E2E 계층 판정」 |

`targets`: 프로파일이 계층 명령을 대상별로 선언하지 않았다(`commands.<key>.targets` 없음). 적을 것이 없다.

### pureFunctions

| 모듈 | export | 입력 | 출력 | 오류 | 부수효과 |
|---|---|---|---|---|---|
| `tooling/briefing/step.mjs` | `bundleAfter` (새) | 뒤 단계 안내들 | `{steps, next}` (C1) | 던지지 않는다 | 없음 |
| 같은 곳 | `passThroughBundleOf` (기존) | 부른 안내 · 뒤 안내들 | 지금과 같다 | 같다 | 없음 |
| 같은 곳 | `renderStepBriefing` (기존) | 안내 | `RECORD_NEXT_HINT` 줄(C2)이 더해진다. 그 밖은 같다 | 같다 | 없음 |
| `tooling/briefing/record.mjs` | `parseRecordArgs` (기존) | 인자 · 쓴 자리 | `next: true`가 더해질 수 있다 (C3) | 던지지 않는다 | 없음 |
| `tooling/generators/commands.mjs` | `firstStepOf` (새) | 워크플로 | 단계 id 또는 `null` (C6) | 던지지 않는다 | 없음 |
| 같은 곳 | `flowLeadLine` (새) | 명령 | 한 줄 (C6) | 던지지 않는다 | 없음 |
| 같은 곳 | `transitionParagraph` (기존) | 명령 | 머리 글자가 바뀐다 (C6) | 같다 | 없음 |
| 같은 곳 | `commandsFromWorkflows` (기존) | 워크플로들 · 프로파일들 | `firstStep`이 더해진다 | 같다 | 없음 |
| `tooling/generators/flow-entry.mjs` | `codexFirstStepsLine` (새) · `renderCodexFlowSection` (기존, 셋째 인자) · `codexFlowNote` (기존) | C8 | 문자열 (C8) | 던지지 않는다 | 없음 |

`step-output.mjs`는 파일 · git을 읽으므로 순수 함수가 아니다 — 통합 계층이 본다.

### unit — `tooling/validators/contracts.test.mjs`

아래 「도착 때」 열은 **예상**이다. 계약의 고정 내용이 아니고, 예상과 다르다는 것만으로는 계약 고정으로 되돌릴 까닭이
아니다. red인지의 판정은 테스트를 실행하는 쪽이 한다.

| id | 단언 | 도착 때 (예상) |
|---|---|---|
| caller U1 | `bundleAfter`: `[]` · `undefined` → `{steps:[], next:null}`. `[pass, pass, work]` → 단계 둘 · `next.stop === null`. `[pass, stop(approval)]` → 단계 하나 · `next.stop` `['approval']`. `[work]` → `{steps:[], next:{step, stop:null}}`. 첫 `work` 뒤 원소는 결과에 영향이 없다. 손으로 만든 안내는 lean U4가 쓰는 모양을 쓴다 | red |
| caller U2 | `passThroughBundleOf(start, f)`가 `start`가 `pass`이면 `bundleAfter(f)`와 깊이 같고, `work` · `stop`이면 `null`이다(lean U4의 입력 전부로) | green — 보호 단언 |
| caller U3 | `parseRecordArgs`: C3 표의 모든 행. `--next`가 첫 자리 · `--and` 뒤 · 끝에 있어도 `next: true`이고 건들이 같다. `--next --summary s`에서 `summary`가 `s`. `--next`가 없으면 결과에 `next` 키가 없다 | red |
| caller U4 | `renderStepBriefing`: `RECORD_NEXT_HINT`의 글자(앞 공백 13칸). 「적는 법」 줄 바로 다음에 나온다(계층 하나). 계층마다 `--artifact`를 찍는 최종 검증 안내(multi-artifact U14의 `finalBrief({commands: THREE})`)에서는 `ARTIFACT_NOTE` 다음에 나온다. 넘어가는 안내 · 남길 증거가 없는 안내에는 없다. 렌더에서 그 줄을 지우면 줄이 없던 렌더와 바이트로 같다(렌더를 둘 만들 수 없으므로 「적는 법」 · 「여러 건」 · 계층 줄의 글자가 지금 테스트 상수와 같은지로 본다) | red |
| caller U5 | `firstStepOf`: 실제 워크플로 열 개가 C6의 값과 같다. Git 단계만 있는 워크플로 → `null`. `steps` 없음 · `null` → `null`. 첫 원소의 `id`가 빈 문자열이면 다음 원소. `commandsFromWorkflows`의 원소에 같은 값의 `firstStep`이 있다 | red |
| caller U6 | `flowLeadLine`: `firstStep` 있음 · 없음의 두 글자(C6), `stepCountLine`의 두 모양과 함께. `transitionParagraph`: 머리가 C6 글자이고 `/전이 조건이고/`가 맞으며 `읽고 그 순서대로`가 없다. `readsApplicability`면 머리 뒤에 ` 계층은 전부 필수다 —`가 붙는다. 문단 상수 셋의 글자가 C6과 같다 | red |
| caller U7 | `CODEX_FLOW_NOTE`의 글자(C8). `codexFlowNote('sub/harness')`가 `` `sub/harness/workflows/<흐름 id>.yaml` ``을 담는다. `codexFirstStepsLine`: `[]` · 모양이 틀린 원소만 → `''`, 두 원소 → `` 첫 단계 — `a` x · `b` y ``. `renderCodexFlowSection(choices, null)`이 지금 출력(본문 + 새 note)과 같고, 셋째 인자를 주면 그 뒤에 첫 단계 줄과 빈 줄이 붙는다. `choices`에 없는 `id`는 줄에 없다 | red |
| caller U8 | `TOOL_COMMANDS`의 `record`: `script`가 `[--next]`를 `[--and …]...` 뒤 · `[--profile <경로>]` 앞에 담고, `description`에 `--next`가 있고 `한 건`이 없다 | red |
| caller U9 | 소스 규칙: `tooling/` 아래 이 변경이 건드린 `*.mjs`(테스트 포함)에 `PR #`, `#1[0-9]{2}` 모양의 PR 번호, `ADR-0083` 이후 「…했기 때문에」 꼴의 결정 이유 주석이 없다는 것은 판정이 본다 — 이 행은 테스트를 두지 않는다 | 해당 없음 |

**갱신하는 기존 단언** (이 변경의 일부다 — 새로 일으키는 실패로 세지 않는다):

- flow-entry U7 「CODEX_FLOW_NOTE의 글자」(6929행 근처)와 그 이웃의 `codexFlowNote` 단언 — C8 글자로.
- `renderCodexFlowSection` 본문 뒤 note 위치 단언(6926행 근처)은 그대로 성립해야 한다(note 뒤에 붙을 뿐이다).
- **renderStepBriefing U16** 「후보 줄은 적는 법 줄 뒤 · 내는 토큰 앞에 놓이고 …」(10695행 근처)의 `lines[at - 2]`가
  「적는 법」이라는 단언 — C2대로 `lines[at - 3].startsWith('  적는 법    ')`이고 `lines[at - 2] === RECORD_NEXT_HINT`로.
  `lines[at - 1] === ''` · `at + 1` · `at + 5` · `at + 6` 단언과 마지막 「묶음을 지우면 키 없는 렌더와 같다」 단언은 그대로
  성립한다(묶음 앞의 hint는 두 렌더에 다 있다). 첫 고정이 빠뜨린 항목이다(아래 contract-diff). 구현(C2)은 고치지 않는다.

그 밖의 기존 unit 테스트는 고치지 않고 통과해야 한다. 특히 multi-artifact U14(「적는 법」 다음 줄이 `ARTIFACT_NOTE`),
template-fill · lean U12 · U13(「여러 건」이 「적는 법」 바로 위), lean U4 · U17, transitionParagraph 6161 – 6164행이다.
깨지면 고치지 않고 계약과의 어긋남으로 반환한다.

### ui

없다. 화면 컴포넌트 · props · test-id가 이 변경에 없다.

### integration — `tooling/validators/generation-failure.test.mjs`

함께 도는 것: 기록 CLI(인자 → 확인 → 파일 쓰기 → 출력) → `step-output.mjs`(실행 · 증거 읽기 → 진행 순서의 뒤 단계마다
`buildStepBriefing` → git으로 면제 · 트리 보강 → `bundleAfter` → 렌더) → 표준 출력 · 종료 코드, 그리고 생성기를 임시
폴더로 돌린 흐름 명령 · Codex 진입 문서. 픽스처는 기존 `evidenceRepo` · `exemptRepo` · `changeInside` · `stepAt` ·
`recordAt` · `selectorsOf` · `generateInto` · `readGenerated`를 쓴다. 이 파일은 30초에서 15분까지 걸린 적이 있다.

| id | 시작점 · 행동 | 단언 | 도착 때 (예상) |
|---|---|---|---|
| caller I1 | `evidenceRepo({records: []})`에서 `change specification`의 여섯 증거(`changed-files recorded` · `contract-diff recorded` · `documentation-impact required` · `test.ui.applicability not-applicable` · `test.integration.applicability applicable` · `test.e2e.applicability applicable`, 각각 `--summary`와 `--artifact`)를 `--and`로 한 번에 적고 `--next` | 종료 코드 0 · 표준 오류 빈 문자열. 표준 출력이 같은 호출을 `--next` 없이 한 다른 저장소의 출력으로 시작하고, 그 뒤가 `''` · `다음 단계  logic-scaffold — 할 일이 있다` · `  npm run step -- change logic-scaffold${selectorsOf(dir)}` · `''`이며, 나머지가 기록 직후 `stepAt(dir, root, 'change', 'logic-scaffold')`의 표준 출력과 바이트로 같다. 증거 파일 바이트가 `--next` 없이 적은 저장소와 같다 | red |
| caller I2 | 증거 `ui n/a · integration n/a · e2e applicable · approval granted`를 둔 저장소에서 `change unit-green`에 한 건 기록 + `--next` | `이어서 넘어가는 단계  (9개)` 묶음(`ui-scaffold · ui-design · ui-red · ui-implementation · ui-green · integration-design · integration-red · integration-implementation · integration-green`)이 나오고, 다음 단계가 `e2e-design — 할 일이 있다`, 그 뒤 `stepAt(... 'e2e-design')`의 표준 출력과 바이트로 같다. 종료 코드 0 | red |
| caller I3 | 같은 증거에서 승인을 빼고 caller I2와 같은 호출 | 다음 단계 줄이 `다음 단계  integration-design — 넘어가는 단계이지만 여기서 멈춘다: 사람의 승인 기록이 없다 (ADR-0066)`이고 그 뒤가 `stepAt(... 'integration-design')` 출력과 같다. 종료 코드 0 | red |
| caller I4 | `change review`에 기록 + `--next` (마지막 단계) | 기록 출력 뒤가 정확히 `''` · `다음 단계  없다 — 진행 순서가 여기서 끝난다. Git 단계는 따로 부른다`로 끝나고, `단계  `로 시작하는 줄(단계 안내 머리줄)이 기록 출력 뒤에 없다. 종료 코드 0 | red |
| caller I5 | `--next`를 주고 (가) status 거절 (나) `--and` 둘째 건 거절 (다) 원본 없음 거절 | 셋 다 종료 코드 1, 표준 출력 빈 문자열, 표준 오류 · 증거 파일이 `--next` 없이 같은 호출을 한 것과 바이트로 같다 | red (모르는 옵션으로 2가 나올 것이라) |
| caller I6 | `--next --dry-run` 성공 | 표준 출력 · 종료 코드가 `--dry-run`만 준 것과 같다. 증거 파일이 생기지 않는다 | red |
| caller I7 | `--next` 없는 한 건 · 여러 건 기록, 성공 · 거부 · 사용법 오류 | 표준 출력 · 표준 오류 · 종료 코드가 이 변경 전과 같다 — I112 · I113 · I114가 그대로 통과한다(새 테스트 없이 기존 셋이 이 행이다) | green — 보호 |
| caller I8 | `change integration-red` 안내 (I87의 증거) | 「적는 법」 줄 바로 다음 줄이 `RECORD_NEXT_HINT`이고 그다음이 `''`. I87의 「moot 후보」 위치 단언은 `at - 3`이 「적는 법」, `at - 2`가 hint로 갱신한다 | red |
| caller I9 | `generateInto`로 임시 저장소에 생성 | `.claude/commands/bugfix-light.md` 본문이 C7 조립과 같은 줄을 이 순서로 담는다 — 첫 줄 `` 단계마다 단계 안내(`/step` · `npm run step`)를 열어 진행한다. 첫 단계는 `specification` 단계다. 단계 6개다. 수동인 Git 단계 6개는 순서에 들지 않는다. ``, `FLOW_RECORD_NEXT_PARAGRAPH`, `FLOW_ROLE_HANDOFF_PARAGRAPH`. 생성된 흐름 명령 열 개 어디에도 `를 읽고 그 순서대로`와 `직접 확인해야 한다`가 없다. `.codex/AGENTS.md`의 「흐름 고르기」 절에 하네스 경로로 바뀐 새 note와 `첫 단계 — ` 줄이 note 뒤에 있다 | red |

**갱신하는 기존 단언** (이것이 전부다 — contract-diff의 견준 결과):

- I12의 note 정규식(519행) — 새 글자에서 `` `(.+)/workflows/<흐름 id>.yaml` ``을 잡는 모양으로. `CODEX_NOTE` 상수(441행)도
  새 글자(하네스 경로로 바꾸지 않은 C8 글자)로 — 그러면 522행 「소비 저장소에는 그 글자가 없다」가 그대로 성립한다.
- I87(2350행) — caller I8대로 `at - 3`이 「적는 법」, `at - 2`가 hint. 나머지 단언은 그대로다.
- bl I6(3506행) `bugfix-light` 생성 명령의 첫 줄 단언 — caller I9의 첫 줄로.

그 밖의 기존 I 테스트는 고치지 않고 통과해야 한다. 깨지면 고치지 않고 계약과의 어긋남으로 반환한다.

### e2e — `tooling/validators/mirror.e2e.test.mjs`

사용자가 시작하는 자리는 흐름 명령(`/change` 등) · Codex 진입 문서이고, 끝은 실행 환경이 읽는 **커밋된** 생성물이다.

| id | 단언 | 도착 때 (예상) |
|---|---|---|
| caller E1 | 커밋된 `.claude/commands/` 흐름 명령 열 개(`bugfix-light` · `bugfix` · `change-light` · `change` · `decide` · `incident` · `investigate` · `performance` · `review` · `rollout`) 모두가 `phrase`로 `FLOW_RECORD_NEXT_PARAGRAPH` · `FLOW_ROLE_HANDOFF_PARAGRAPH`의 글자와 `첫 단계는 \`<C6의 값>\` 단계다.`를 담고, `를 읽고 그 순서대로`와 `직접 확인해야 한다`가 없고, `워크플로 파일과 게이트 문서를 따로 읽지 않는다`가 있다 | red |
| caller E2 | 커밋된 `.codex/AGENTS.md`의 「흐름 고르기」 절이 C8의 note 글자와 C8의 첫 단계 줄을 담는다. E4(표 행이 `/work`와 같다)는 그대로 성립한다 | red |
| caller E3 | 커밋된 `.claude/commands/record.md`가 `[--next]`를 담고 `description:` 줄에 `--next`가 있다(E22는 그대로) | red |

**갱신하는 기존 단언** (이것 하나가 전부다): bl E1의 419행 `phrase('`workflows/bugfix-light.yaml`를 읽고 그 순서대로 진행한다. …')` —
caller I9의 첫 줄로.

그 밖의 E1 – E22는 고치지 않고 통과해야 한다.

### 수용 기준과 계층

| 수용 기준 | 보는 곳 |
|---|---|
| 1 | U3 · I5 · I7 |
| 2 | U1 · U2 · I1 · I2 · I3 · I4 |
| 3 | I5 · I6 |
| 4 | U4 · I8 · 문서화 단계(C10) |
| 5 | U6 · I9 · E1 · E2 |
| 6 | U6 · I9 · E1 · 문서화 단계(C10) |
| 7 | 판정(검색) |
| 8 | E1 – E3 · `generate --check` (C9) |
| 9 | 위 전부 · 전체 검사(`npm run check`) |

## 계층 해당 여부 판정

### 화면 계층 — 해당 없음

`.agent-harness/profile.yaml`에 `commands.test.ui`가 없고 `testing.layers`에 `ui`가 없으며 `packs: []`다. 바뀌는 것은
CLI 표준 출력 · 생성된 명령 · 문서다. 화면 계층의 해당 없음은 승인을 요구하지 않는다(ADR-0066은 통합 · E2E만).

### 통합 계층 판정 — 해당 있음

1. **관찰 지점이 둘 이상의 실제 모듈 또는 프로세스 경계 뒤에 있고 unit이 그 경로를 보지 못하는가 — 참.**
   수용 기준 2 · 3의 관찰 지점은 `npm run record --next`의 표준 출력 · 종료 코드다. 그 출력은 기록 CLI가 파일을 쓴
   뒤 `step-output.mjs`가 증거 파일을 다시 읽고(`load.mjs` `resolveRun` · `evidencePath`), 뒤 단계마다 `buildStepBriefing`을
   부르고, git으로 작업 트리 변경과 HEAD를 구해 면제를 채운 뒤에야 정해진다. 「`npm run step`과 같다」는 두 프로세스의
   출력 비교다. unit은 안내 객체를 손으로 만들어 이 경로를 보지 못한다. `record-cli.mjs` · `cli.mjs` 전체를 읽어 확인했다.
2. **통합 계층에 배정한 파일이 이 변경이 바꾸는 값 · 동작을 이미 단언하는가 — 참.**
   `generation-failure.test.mjs`의 I87(「적는 법」 줄과 그 뒤 줄의 자리, 2350행), I12 · 441행 `CODEX_NOTE`(Codex note
   글자, 519행), 3506행(생성된 `bugfix-light` 명령의 첫 줄 `를 읽고 그 순서대로 진행한다`), I112 – I114(기록 CLI 출력)를
   `적는 법    npm run record` · `CODEX_NOTE` · `읽고 그 순서대로` 검색으로 확인했다.

판정이 해당 있음이라 사람의 승인이 필요 없다.

### E2E 계층 판정 — 해당 있음

1. **관찰 지점이 사용자가 시작하는 자리부터 최종 결과까지 간 끝에 있고 앞 계층이 그 끝을 보지 못하는가 — 참.**
   수용 기준 5 · 6 · 8의 끝은 메인 에이전트가 흐름을 시작할 때 읽는 **커밋된** `.claude/commands/<흐름>.md` ·
   `.codex/AGENTS.md`다. unit은 소스를, integration은 임시 폴더로 낸 생성물을 볼 뿐 커밋된 생성물을 보지 않는다.
2. **E2E 계층에 배정한 파일이 이 변경이 바꾸는 값을 단언하거나 그것이 읽는 입력이 달라지는가 — 참.**
   프로파일의 E2E 파일은 `tooling/validators/*.e2e.test.mjs`(`mirror.e2e.test.mjs` 하나)이고 수동 절차 · 사람 확인은
   선언되지 않았다. 그 파일의 bl E1(419행)이 `.claude/commands/bugfix-light.md`의 `를 읽고 그 순서대로 진행한다` 줄을,
   E22(510행)가 `.claude/commands/record.md`를, E4가 `.codex/AGENTS.md`를 읽는다(`commands/` · `codex/AGENTS` 검색으로
   확인). C6 – C8이 그 소스를 바꾸고 재생성이 그 파일들을 바꾼다. 바뀌는 `tooling/generators/**` · `.claude/**` ·
   `.codex/**`는 프로파일의 `e2eExemptPaths` 밖이다.

판정이 해당 있음이라 사람의 승인이 필요 없다.

## documentation-impact

판정: **required.** 흐름 명령의 진행 방식(첫 단계와 단계 안내), 기록 명령의 옵션, 역할에게 넘기는 운영이 바뀌어
그것을 설명하는 문서가 낡는다.

| 문서 | 무엇을 | 단계 |
|---|---|---|
| `docs/operations.md` | §1.2 첫 문단 · §1.3.1 새 문단과 끝 문단 · §1.4.2 새 문단 (C10) | `documentation` |
| `README.md` | 198 – 199행 (C10) | `documentation` |
| `tooling/README.md` | 94행 `npm run record` 행 (C10) | `documentation` |

생성기 입력이라 구현 단계가 고치는 것: `commands.mjs`(흐름 명령 문단 · `/record` 설명) · `flow-entry.mjs`(Codex note) —
그 생성물은 재생성으로 바뀐다.

낡지 않는 것으로 확인한 문서:

- `docs/adr/0002` · `0052` · `0065` · `0083` · `0074` — 결정의 기록이다. 기록 주체(메인이 명령으로), 기록 규칙, 넘어가는
  단계 판단이 그대로라 결정이 참이다. 0074의 Codex 한 줄은 그때의 결정 서술이다.
- `docs/vocabulary.md` — 어휘 · 레코드 모양이 그대로다.
- `capabilities/*/agents/*.md` — 바꾸지 않는다(C11). `test-runner.md`의 「안내의 「돌리는 법」 줄」은 역할이 안내를
  직접 열어도 참이다.
- `README.md` 204 – 207행 — 세 명령의 설명은 그대로 참이다. ADR 표 — 새 ADR이 없다.
- `docs/operations.md` §3 표의 「워크플로 파일만 읽고 진행함」 — 여전히 맞는 실수다.
- `docs/specs/`의 앞선 계약들 — 각 실행의 고정본이다.

## contract-diff

### 첫 고정

앞선 계약이 없어 견줄 것이 없었다. 이 계약으로 이미 쓰인 테스트가 없었다.

### 다시 고정 (logic 단계에서 되돌아옴)

**까닭.** C2의 hint 줄이 「적는 법」 뒤에 들어가 기존 unit 단언 renderStepBriefing U16(`contracts.test.mjs` 10703행
`lines[at - 2]`가 「적는 법」)이 깨지는데, 첫 고정의 「갱신하는 기존 단언」에 없었다. 같은 모양의 I87만 적혀 있었다.

**고친 절.** C2(묶음이 hint 다음에 온다는 것과 그로 밀리는 단언을 가리키는 한 항목), test-plan unit의 「갱신하는 기존
단언」(U16 추가), integration · e2e의 「갱신하는 기존 단언」(목록이 전부라고 밝힘 · I12의 522행이 그대로 성립하는 까닭),
단계별 분할의 `unit-design` 행. 동작 계약(C1 – C11의 입력 · 출력 · 글자)은 바뀌지 않는다 — `logic` 단계의 구현을 고칠
것이 없다.

**이미 있는 테스트로 견준 결과.** 지금 작업 트리(`logic`의 C1 · C2 · C3 · C6 · C8 구현과 `unit-design`의 caller U 테스트가
들어 있다)에서 돌렸다.

| 돌린 것 | 결과 | 이 계약과 |
|---|---|---|
| `node --test` contracts · mirror.e2e · codex-agent · mcp | U16 한 건만 실패 | U16을 이번에 목록에 더했다 |
| `node --test tooling/validators/generation-failure.test.mjs` | 169건 중 I12 · I87 두 건 실패 | 둘 다 첫 고정의 목록에 있다 |

아직 구현되지 않은 절(C4 · C5 · C7 · C8의 `generate.mjs` · C9 재생성)로 깨질 것은 실행으로 볼 수 없어 검색으로 찾았다.

| 까닭 | 찾은 것(검색어) | 걸리는 기존 단언 |
|---|---|---|
| 「적는 법」 뒤에 줄이 더해짐 | `적는 법` 전부, `[at + 1]` · `[at - N]` · `'내는 토큰'` 자리 단언 | U16 · I87뿐. multi-artifact U14 · lean U12 · template-fill · I61 · I100 · lean I115는 「적는 법」 위 · 바로 다음 `ARTIFACT_NOTE`만 보거나 줄 하나만 찾아 그대로 통과(실행으로도 확인). 승인 · 흐름 밖 묶음의 `    적는 법  `은 C2 대상이 아니다 |
| 흐름 명령 · Codex 진입 문구 | `읽고 그 순서대로` · `직접 확인` · `자동이 아닌 것` · `슬래시 명령이 없다` · `CODEX_NOTE` · `commands/<흐름>.md` 읽기 | I12(441 · 519행), bl I6(3506행), bl E1(419행) — 셋 다 목록에 있다. 팩 삽입 문구(57행 「흐름 명령이 끼운 단계를 팩의 것으로 알린다」), 단계 수 · `계층은 전부 필수다`(bl I6 · bl E1 · bl E4), E4 표 행, 설명 줄(I9 · I11 · mirror 42행)은 C7이 그 조각을 그대로 두므로 성립 |
| record 사용법 · `/record` 문구 | `사용법` · `[--dry-run]` · `TOOL_COMMANDS` · `record.md` | 기존 사용법 셋째 줄을 글자로 단언하는 테스트가 없다(3182행은 `사용법:`으로 시작하는지만). E14 · E22 · multi-artifact U17 · lean U17은 C6의 새 `script` · `description`에서도 성립 |
| 운영 문서 글자 | `operations.md`를 읽는 테스트 | §1.1(6330 · 7065행) · §1.4.2 옮겨 적기 글자(10878행)만 본다. C10은 §1.2 · §1.3.1 · §1.4.2에 새 문단을 더할 뿐 그 글자를 고치지 않는다 — 문서화 단계가 지킨다 |

결과: 빠진 것은 U16 하나였다. 실행 출력 원본은 `.harness/runs/2026-12-21-lean-caller/spec-refix-gf.txt`.

## 시각 확인

해당하지 않는다. 화면이 바뀌지 않는다.

## 가정과 미해결

- **가정 — 기록한 단계의 완료 조건은 보지 않는다.** 넘어가는 단계 묶기와 같은 판단만 하라는 요구사항을 글자대로
  따랐다. 덜 적은 채 `--next`를 쓰면 다음 단계 안내의 「먼저 있어야 하는 것」에 ⚠가 보인다. 운영 문서와 안내의
  한 줄이 「마지막 기록에 붙인다」고 말한다.
- **가정 — 다음이 없을 때의 「다음 단계 없다」 한 줄은 「안내」가 아니다.** 단계 안내는 찍지 않는다.
- **가정 — Codex 읽기 전용 샌드박스에서도 역할이 `npm run step`을 돌릴 수 있다.** 시험하지 않았다. 못 열면 역할이
  그렇다고 반환하고 부른 쪽이 글로 붙여 다시 부른다(C10).
- **가정 — 흐름 명령이 첫 단계 id 하나를 적는 것은 순서를 옮겨 적는 것이 아니다.** 팩이 첫 단계 앞에 단계를 끼우는
  경우는 지금 없다(`packs/packs.yaml`의 `mode: before`는 `documentation` 앞 하나). 끼우면 안내 머리줄의 번호가 1이
  아니게 보인다.
- 미해결 — 없음.

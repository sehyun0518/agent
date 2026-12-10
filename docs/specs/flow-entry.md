# 계약: 흐름을 골라 주는 진입 명령 `/work`

- 흐름: `change` · run `2026-12-10-flow-entry`
- 요구사항: `.harness/runs/2026-12-10-flow-entry/01-requirements.md`
- 결정 기록: ADR-0074 (이 변경이 새로 쓴다. 번호는 0074다 — 0073은 다른 브랜치가 쓴다)

## 무엇이 바뀌는가

흐름마다 「언제 고르나」 한 줄(`when`)을 워크플로 파일에 선언하고, 생성기가 그 선언에서
고르기 표를 만들어 두 곳에 낸다 — Claude Code의 진입 명령 `.claude/commands/work.md`와
Codex 진입 문서 `.codex/AGENTS.md`의 새 절이다. `docs/operations.md` 1.1절의 표는 그대로
두고, `when`과 글자가 같은지 계약 테스트가 대조한다.

화면이 없다. 컴포넌트 · props · API 스키마 · 측정 이벤트는 이 변경에 없다(요구사항의
`measurement`가 「없음」). 타입 계약 파일을 두지 않는다 — 이 저장소에는 `tsconfig`도
TypeScript 소스도 없다. 고정하는 것은 아래의 스키마 필드 · 문자열 · 순수 함수의 이름과
입출력이다. 객체 모양은 JSDoc 타입 줄로 적는다.

## 고정하는 계약

### C1. 워크플로 스키마의 `when`

`packages/manifest-contracts/workflow.schema.json`:

- 최상위 `required`는 `["id", "title", "when", "steps"]`다.
- `properties.when`은 다음이다.

```json
{
  "type": "string",
  "minLength": 1,
  "pattern": "^[^\\s|]([^\\r\\n|]*[^\\s|])?$",
  "description": "언제 이 흐름을 고르나. 한 줄이다. 흐름 고르기 표(/work 명령 · Codex 진입 문서)의 단일 출처이고 docs/operations.md 1.1절 표의 「상황」 칸과 글자가 같다 (ADR-0074)."
}
```

`pattern`이 막는 것은 셋이다 — 줄바꿈(한 줄이 아니다), `|`(표의 칸을 깬다), 앞뒤 공백(글자
대조가 어긋난다). 그 밖의 스키마는 바꾸지 않는다. `steps` 아래는 손대지 않는다.

`when`이 없는 워크플로는 `npm run validate`의 스키마 검사에서 실패한다. 검증기 코드
(`tooling/validators/validate.mjs`)는 고치지 않는다 — 이미 모든 `workflows/*.yaml`을 이
스키마로 본다.

### C2. 각 흐름의 `when` 값

`docs/operations.md` 1.1절 첫 표의 「상황」 칸을 글자 그대로 옮긴다. 아래 표의 값이
정본이다 — 가운뎃점 앞뒤의 공백까지 같다(`새 기능·변경`에는 공백이 없고 나머지 가운뎃점은
앞뒤에 공백이 있다).

| 파일 | `when` |
|---|---|
| `workflows/change.yaml` | `새 기능·변경` |
| `workflows/change-light.yaml` | `통합 경계와 사용자 여정을 건드리지 않는 작은 변경` |
| `workflows/bugfix.yaml` | `버그 수정` |
| `workflows/review.yaml` | `이미 만든 것을 판정만` |
| `workflows/rollout.yaml` | `실제 환경에 적용 (릴리스 빌드 · 마이그레이션 · 원격 설정 · 콘텐츠)` |
| `workflows/investigate.yaml` | `코드를 바꾸지 않고 결론만 (원인 분석 · 진단 · 실험 판독)` |
| `workflows/decide.yaml` | `사용자가 정해야 하는 것 (구조 · 디자인 안 · 정책 값)` |
| `workflows/incident.yaml` | `출시된 것에서 난 문제` |
| `workflows/performance.yaml` | `수치가 예산에 가까워졌거나 느려졌다는 신호` |

적는 자리는 `title:` 바로 다음 줄, `description:` 앞이다. 한 줄 스칼라로 적는다(`>-` 같은
블록 스칼라를 쓰지 않는다). 각 파일에서 바뀌는 것은 이 한 줄뿐이다 — `description` ·
`assumes` · `steps`는 그대로다.

### C3. 새 모듈 `tooling/generators/flow-entry.mjs`

순수 함수와 상수만 둔다. 파일 · 프로세스 · 시각을 읽지 않고 다른 모듈을 import하지 않는다.

```js
/** @typedef {{id: string, when: string}} FlowChoice */
```

| export | 종류 | 입력 | 출력 |
|---|---|---|---|
| `FLOW_ENTRY_COMMAND` | 상수 | — | `'work'` |
| `FLOW_ENTRY_DESCRIPTION` | 상수 | — | C4의 문자열 |
| `FLOW_ENTRY_LEAD` | 상수 | — | C5의 머리 두 문장 |
| `FLOW_ENTRY_RULES` | 상수 | — | C5의 다섯 문장 배열(순서 고정) |
| `CODEX_FLOW_NOTE` | 상수 | — | C6의 한 줄 |
| `flowChoices(workflows)` | 함수 | 워크플로 선언 배열 | `FlowChoice[]` |
| `renderFlowTable(choices)` | 함수 | `FlowChoice[]` | 마크다운 표 문자열 |
| `renderFlowEntry(choices)` | 함수 | `FlowChoice[]` | 고르기 본문 문자열(C5) |
| `renderCodexFlowSection(choices)` | 함수 | `FlowChoice[]` | Codex 진입 문서의 절(C6) |
| `commandsFromFlowEntry(workflows)` | 함수 | 워크플로 선언 배열 | 명령 객체 배열(0개 또는 1개) |

함수별 계약:

- **`flowChoices(workflows)`** — 각 원소에서 `id`와 `when`만 꺼낸다. 입력 순서를 지킨다(정렬하지
  않는다 — 생성기가 워크플로를 읽은 순서가 표의 순서다). `id`나 `when`이 비어 있지 않은
  문자열이 아닌 원소는 뺀다. 배열이 아니면 `[]`다. 던지지 않는다.
- **`renderFlowTable(choices)`** — 머리 두 줄 `| 흐름 | 언제 고르나 |` · `|---|---|` 뒤에 선택지마다
  한 줄 ``| `<id>` | <when> |``. 끝은 줄바꿈 하나다. `choices`가 비면 `''`다. 흐름 id를
  함수 안에 적지 않는다 — 줄은 전부 인자에서 나온다.
- **`renderFlowEntry(choices)`** — C5의 모양. `choices`가 비면 `''`다.
- **`renderCodexFlowSection(choices)`** — C6의 모양. `renderFlowEntry(choices)`의 결과를 글자
  그대로 품는다. `choices`가 비면 `''`다.
- **`commandsFromFlowEntry(workflows)`** — `flowChoices(workflows)`가 비면 `[]`, 아니면 다음
  하나를 담은 배열이다.

```js
/** @returns {Array<{name: 'work', kind: 'entry', title: string, description: string, choices: FlowChoice[]}>} */
```

  `name`은 `FLOW_ENTRY_COMMAND`, `title`은 `'흐름 고르기'`, `description`은
  `FLOW_ENTRY_DESCRIPTION`, `choices`는 `flowChoices(workflows)`다.

### C4. `/work`의 설명 한 줄

`FLOW_ENTRY_DESCRIPTION`은 정확히 다음이다(77자).

```text
일을 받았는데 어느 흐름인지 정해지지 않았으면 먼저 이것을 부른다. 받은 일을 흐름 표에 대어 하나를 고르고 그 흐름의 명령으로 넘어간다.
```

지켜야 하는 성질 — 글자를 고치더라도 이것은 남는다:

- 첫 문장이 `일을 받았는데 어느 흐름인지 정해지지 않았으면 먼저 이것을 부른다.`다.
- 길이가 200 이하이고 마침표로 끝난다. 생성기가 설명을 `replace(/\s+/g, ' ').slice(0, 200)`으로
  다듬으므로, 이 문자열은 그 변환을 거쳐도 같은 글자여야 한다(줄바꿈 · 겹친 공백 없음).

### C5. 고르기 본문 — `renderFlowEntry`의 출력

```text
<FLOW_ENTRY_LEAD>
(빈 줄)
<renderFlowTable(choices)>
(빈 줄)
- <FLOW_ENTRY_RULES[0]>
- <FLOW_ENTRY_RULES[1]>
- <FLOW_ENTRY_RULES[2]>
- <FLOW_ENTRY_RULES[3]>
- <FLOW_ENTRY_RULES[4]>
```

끝은 줄바꿈 하나다. 표와 목록 앞뒤에 빈 줄이 있어야 한다(문서 형식 검사 MD032).

`FLOW_ENTRY_LEAD`는 정확히 다음이다. 첫 문장은 굵게 낸다.

```text
**일을 받으면 먼저 흐름을 고른다.** 받은 일을 아래 표에 대어 흐름 하나를 고른다.
```

`FLOW_ENTRY_RULES`는 정확히 다음 다섯이고 이 순서다.

```text
고른 흐름과 이유를 한 줄로 말하고 그 흐름의 명령(`/change` 등)으로 넘어간다. 매번 확인을 구하지 않는다.
둘 이상에 걸치거나 어느 것에도 맞지 않으면 고르지 않고 사용자에게 묻는다. 후보와 갈리는 점을 함께 말한다.
코드를 바꾸기 전에 사용자가 정해야 하는 것이 있으면 `decide`가 먼저다. 원인을 모르면 `investigate`가 먼저다 — 다만 출시된 것에서 지금 나고 있는 문제는 `incident`가 먼저다.
`change-light`는 그 흐름의 설명에 적힌 시작 조건에 답한 뒤에만 고른다. 망설여지면 `change`다.
고른 뒤의 순서는 여기 옮겨 적지 않는다. 그 흐름의 명령과 워크플로 파일이 단일 출처다.
```

머리 문장과 이 다섯이 수용 기준 4의 「여섯 가지 말」이다. 규칙이 흐름 id 넷(`change` ·
`change-light` · `decide` · `investigate`)을 이름으로 부르는 것은 요구사항이 정한 문장이라서다.
흐름의 **목록**은 어디에도 손으로 적지 않는다 — 표는 `choices`에서만 나온다. 규칙이 부르는
id가 실제로 있는 흐름인지는 단위 테스트 U12가 본다.

### C6. 생성물

**`.claude/commands/work.md`** — `tooling/generators/generate.mjs`의 `renderCommand`가
`command.kind === 'entry'`일 때 낸다.

```text
---
description: <FLOW_ENTRY_DESCRIPTION>
---
(빈 줄)
<renderFlowEntry(command.choices)>
```

머리(frontmatter)는 다른 명령과 같은 방식으로 만든다. 본문은 `renderFlowEntry`의 결과가
전부다 — 흐름의 순서 · 단계 수 · 게이트를 더하지 않는다.

**`.codex/AGENTS.md`** — `renderCodexEntry`가 `renderCodexFlowSection(flowChoices(workflows))`를
끼운다. 자리는 머리의 「이 파일은 생성물이다 …」 문단 다음, `## 단일 출처` 앞이다. 그 밖의
절(`## 워크플로` 목록 · `## 운용 원칙` 등)은 글자 하나 바꾸지 않는다.

`renderCodexFlowSection`의 출력:

```text
## 흐름 고르기
(빈 줄)
<renderFlowEntry(choices)>
(빈 줄)
<CODEX_FLOW_NOTE>
(빈 줄)
```

`CODEX_FLOW_NOTE`는 정확히 다음이다. Codex에는 생성된 슬래시 명령이 없어서
(`platforms.json`의 codex에 `commandDir`가 없다) 규칙 첫 줄의 「그 흐름의 명령」이 무엇인지
알려야 한다.

```text
Codex에는 슬래시 명령이 없다. 「그 흐름의 명령」 자리에서는 `workflows/<흐름 id>.yaml`을 읽고 그 순서대로 진행한다.
```

두 생성물의 표와 규칙은 같은 함수(`renderFlowEntry`)에서 나오므로 글자가 같다.

소비 저장소로 낼 때(`--into`)도 둘 다 나간다. 표는 하네스의 워크플로 선언에서 나오므로
소비 저장소마다 다르지 않다.

### C7. 기존 모듈의 변경

| 파일 | 변경 |
|---|---|
| `tooling/generators/generate.mjs` | (1) `collectSources`의 `commands` 배열에 `commandsFromWorkflows(…)` 바로 다음으로 `...commandsFromFlowEntry(workflows)`를 넣는다. (2) `renderCommand`에 `kind === 'entry'` 가지(C6). (3) `renderCodexEntry`에 절 삽입(C6). |
| `tooling/generators/commands.mjs` | `sourceOf`가 `kind === 'entry'`에 `'tooling/generators/flow-entry.mjs'`를 돌려준다 — `work`라는 id의 워크플로가 생기면 `findDuplicateCommands`가 출처 둘을 댄다. |
| `packages/manifest-contracts/workflow.schema.json` | C1 |
| `workflows/*.yaml` 아홉 개 | C2 |

`tooling/briefing/**`은 고치지 않는다. 단계 안내(`npm run step`)의 출력은 `when`을 읽지
않는다.

### C8. 새 모듈 `tooling/validators/flow-when.mjs`

`when`과 운영 문서 표의 대조를 순수 함수로 둔다. 테스트가 부른다.

```js
/** @typedef {{id: string, situation: string}} GuideRow */
/** @typedef {{id: string, problem: 'differs'|'not-in-guide'|'not-in-workflows', when?: string, situation?: string}} WhenDrift */
```

- **`guideSituations(markdown)`** → `GuideRow[]`. 제목 줄이 `### 1.1 `로 시작하는 절(다음 제목
  줄 전까지)에서 머리 줄이 `| 상황 | 워크플로 |`인 표 하나만 읽는다. 같은 절의 다른 표
  (`| 흐름 | 묻는 것 | …`)와 다른 절의 표는 읽지 않는다. `situation`은 첫 칸을 앞뒤 공백만
  걷어낸 글자, `id`는 둘째 칸에서 백틱을 벗긴 글자다. 절이나 표가 없으면 `[]`다. 던지지 않는다.
- **`findWhenDrift(workflows, markdown)`** → `WhenDrift[]`, `id` 순으로 정렬. 흐름마다
  - 표에 그 id의 행이 없으면 `not-in-guide`(`when`을 싣는다)
  - 행은 있는데 글자가 다르면 `differs`(`when`과 `situation`을 싣는다). 비교는 `===`다 —
    공백 하나도 접지 않는다.
  - 표에는 있는데 워크플로가 없으면 `not-in-workflows`(`situation`을 싣는다)

  어긋남이 없으면 `[]`다.

`validate.mjs`에는 잇지 않는다. 요구사항은 「계약 테스트가 대조한다」이고, `npm run check`가
그 테스트를 돌린다(「가정과 미해결」 2번).

### C9. 코드 규칙 (모든 하류 단계가 따른다)

`tooling/`의 새 코드와 테스트에 다음을 주석으로 쓰지 않는다 — 이력 서술, PR 번호, 결정
이유 문단. 쓰는 것은 셋뿐이다.

- 함수당 많아야 한 줄 설명
- 코드만으로 알 수 없는 함정 한 줄
- 객체 모양을 알리는 타입 줄(`@typedef` · `@returns`)

`docs/**/*.md` · `README.md` · `tooling/**/*.mjs`에 리뷰 봇 업체 이름을 적지 않는다
(`tooling/validators/vendor-names.mjs`가 막는다). `.claude/` · `.codex/`는 손으로 고치지
않고 `npm run generate`로 낸다.

### 바꾸지 않는 것

- 어느 흐름의 `steps`도. 단계 안내의 출력도(`tooling/briefing/**`).
- 소비 저장소에 `CLAUDE.md`를 내지 않는다. 생성기는 지금도 내지 않고, 이 변경 뒤에도 같다.
- 흐름을 자동으로 판별하는 코드를 두지 않는다. `/work`는 표와 규칙을 읽히는 글자일 뿐이다.
- `docs/operations.md` 1.1절 표의 글자.
- 기존 흐름 명령(`.claude/commands/<흐름>.md`)의 본문과 설명.
- 저장소 루트의 `AGENTS.md`(손으로 쓴 가리킴 문서. 「가정과 미해결」 4번).

## 작업 단위와 병렬화

컴포넌트 트리는 없다. 데이터 흐름:

```text
workflows/*.yaml (when)
  └─ generate.mjs collectSources ─ workflows[]
       ├─ commandsFromFlowEntry ─ renderCommand('entry') ─ .claude/commands/work.md
       └─ flowChoices ─ renderCodexFlowSection ───────── .codex/AGENTS.md
                         (둘 다 renderFlowEntry를 거친다)

workflows/*.yaml (when) + docs/operations.md 1.1 ─ findWhenDrift ─ 계약 테스트
```

| 단위 | 파일 | 서로 기다리는가 |
|---|---|---|
| W1 선언 | `workflow.schema.json`(C1), `workflows/*.yaml`(C2) | 독립 |
| W2 고르기 본문 | `tooling/generators/flow-entry.mjs`(C3–C6의 함수 · 상수) | 독립 |
| W3 문서 대조 | `tooling/validators/flow-when.mjs`(C8) | 독립 |
| W4 생성기 배선 | `generate.mjs` · `commands.mjs`(C7), 재생성 | W2의 export 이름에만 기댄다 — 이 문서로 고정됐다. 재생성 결과가 맞으려면 W1이 끝나 있어야 한다 |
| W5 문서 | `documentation-impact` 절의 파일들 | 독립 — 문서화 단계의 몫 |

W1–W3의 단위 테스트는 같은 파일(`tooling/validators/contracts.test.mjs`)에 들어간다. 편집이
겹치므로 한 작업자가 차례로 쓰는 편이 낫다.

스캐폴드(logic-scaffold)는 W2 · W3의 모듈을 무동작으로 둔다 — 함수는 `[]` 또는 `''`를,
문자열 상수는 `''`를, 배열 상수는 `[]`를 낸다. 테스트가 import 실패가 아니라 단언에서
실패해야 red로 인정된다(ADR-0070).

## test-plan

### 작업 단위별 responsibility

- W1: 흐름마다 「언제 고르나」가 한 줄로 선언돼 있고, 없으면 검증이 실패한다.
- W2: 선언에서 고르기 표와 규칙을 만들고, `/work`의 설명 한 줄이 잘리지 않는다.
- W3: 선언과 운영 문서 표의 글자가 다르면 알아낸다.
- W4: 생성기가 두 생성물에 같은 본문을 낸다.
- W5: 운영 문서 · `AGENT.md` · ADR · 색인이 새 사실을 말한다(테스트 없음 — 아래 「수용 기준과의
  대응」의 검색으로 확인).

### pureFunctions

| 모듈 | export | 입력 | 출력 | 오류 | 부수효과 |
|---|---|---|---|---|---|
| `tooling/generators/flow-entry.mjs` | `flowChoices` | 워크플로 선언 배열 | `FlowChoice[]`, 입력 순서 | 던지지 않는다. 모양이 틀린 원소는 뺀다 | 없음 |
| 같은 모듈 | `renderFlowTable` | `FlowChoice[]` | 표 문자열 또는 `''` | 없음 | 없음 |
| 같은 모듈 | `renderFlowEntry` | `FlowChoice[]` | C5 문자열 또는 `''` | 없음 | 없음 |
| 같은 모듈 | `renderCodexFlowSection` | `FlowChoice[]` | C6 문자열 또는 `''` | 없음 | 없음 |
| 같은 모듈 | `commandsFromFlowEntry` | 워크플로 선언 배열 | 명령 객체 0개 또는 1개 | 없음 | 없음 |
| 같은 모듈 | `FLOW_ENTRY_DESCRIPTION` · `FLOW_ENTRY_LEAD` · `FLOW_ENTRY_RULES` · `CODEX_FLOW_NOTE` · `FLOW_ENTRY_COMMAND` | — | C4–C6의 글자 | — | 없음 |
| `tooling/validators/flow-when.mjs` | `guideSituations` | 마크다운 문자열 | `GuideRow[]` | 던지지 않는다 | 없음 |
| 같은 모듈 | `findWhenDrift` | 워크플로 선언 배열, 마크다운 문자열 | `WhenDrift[]`, id 순 | 던지지 않는다 | 없음 |
| `tooling/generators/commands.mjs` | `findDuplicateCommands` (기존) | 명령 객체 배열 | `kind: 'entry'`의 출처가 `tooling/generators/flow-entry.mjs`다 | 없음 | 없음 |

### unit — `tooling/validators/contracts.test.mjs`

합성 입력(실제 흐름 id가 아닌 `alpha` · `beta` 같은 것)으로 본다 — 표가 인자에서만 나온다는
것이 그래야 보인다.

- U1 `flowChoices`: 순서를 지키고 `id` · `when`만 남긴다. `when`이 없거나 빈 문자열이거나
  문자열이 아닌 원소, `id`가 없는 원소를 뺀다. `undefined` · 객체를 넣으면 `[]`다.
- U2 `renderFlowTable`: 선택지 둘에 대해 결과가 통째로 기대 문자열과 같다. 합성 입력의 결과에
  실제 흐름 id(`bugfix` 등)가 없다. `[]`면 `''`다.
- U3 `renderFlowEntry`: `FLOW_ENTRY_LEAD`로 시작하고, `renderFlowTable(choices)`를 품고, 규칙
  다섯이 `-` 로 시작하는 줄로 순서대로 있다. 입력을 바꾸면 표 부분만 바뀌고 규칙은 같다.
  표와 목록 앞뒤에 빈 줄이 있다. `[]`면 `''`다.
- U4 글자 고정: `FLOW_ENTRY_LEAD`와 `FLOW_ENTRY_RULES` 다섯이 C5의 글자와 같다.
- U5 `FLOW_ENTRY_DESCRIPTION`: 길이 200 이하, 마침표로 끝남, C4의 첫 문장으로 시작,
  `replace(/\s+/g, ' ').slice(0, 200)`을 거쳐도 같은 글자.
- U6 `commandsFromFlowEntry`: 명령 하나(`name: 'work'`, `kind: 'entry'`, `description`이 상수와
  같고 `choices`가 `flowChoices`와 같다). 쓸 수 있는 흐름이 없으면 `[]`다. id가 `work`인
  워크플로 명령과 함께 `findDuplicateCommands`에 넣으면
  `sources: ['workflows/work.yaml', 'tooling/generators/flow-entry.mjs']`가 나온다.
- U7 `renderCodexFlowSection`: `## 흐름 고르기`로 시작하고, `renderFlowEntry(choices)`를 글자
  그대로 품고, `CODEX_FLOW_NOTE`가 그 뒤에 있다. `[]`면 `''`다.
- U8 스키마: `workflow.schema.json`을 Ajv로 컴파일한다(이 파일의 기존 방식 —
  `ajv/dist/2020.js`). `id` · `title` · `when` · `steps`를 가진 최소 워크플로는 통과한다. `when`을
  빼면 `required` 오류로 실패한다. 빈 문자열, 줄바꿈이 든 값, `|`가 든 값, 앞이나 뒤에 공백이
  있는 값, 문자열이 아닌 값은 실패한다.
- U9 실제 선언: `workflows/*.yaml`을 전부 읽어 파일마다 `when`이 U8의 스키마 조각을 통과하는
  한 줄 문자열이다. 파일 수를 숫자로 적지 않는다.
- U10 `guideSituations` · `findWhenDrift`(합성 마크다운): 1.1절의 `| 상황 | 워크플로 |` 표만
  읽고 같은 절의 둘째 표 · 다른 절의 표를 읽지 않는다. 글자가 다르면 `differs`, 표에 없으면
  `not-in-guide`, 워크플로가 없으면 `not-in-workflows`. 공백 하나 차이도 `differs`다. 절이
  없으면 `guideSituations`가 `[]`다.
- U11 실제 대조: 실제 `workflows/*.yaml`과 실제 `docs/operations.md`로 `findWhenDrift`가 `[]`이고,
  `guideSituations`가 낸 행 수가 워크플로 파일 수와 같다.
- U12 규칙이 부르는 흐름: `FLOW_ENTRY_RULES`에서 백틱 안의 낱말 가운데 `/`로 시작하는 것은
  `/`를 떼고, 전부 실제 `workflows/*.yaml`의 `id`에 있다.

red 기대(스캐폴드 뒤, 구현 전): U1–U8 · U10 · U12는 단언에서 실패한다. U9는 `when`이 없어
실패한다. U11은 행 수 비교가 있어 실패한다(스캐폴드의 `guideSituations`가 `[]`를 낸다) —
행 수 단언을 빼면 무동작 스캐폴드에서 통과해 버리니 빼지 않는다. U6의 중복 출처 단언은
`sourceOf`가 `undefined`를 내는 지금 코드에서 실패한다.

### ui

해당 없음. 화면이 없고 프로파일에 `test.ui` 명령이 없다. 컴포넌트 · 상태 · 상호작용 ·
test-id가 없다.

### integration — `tooling/validators/generation-failure.test.mjs`

경계: 워크플로 파일 → 생성기 프로세스(`collectSources` → 명령 목록 → `renderCommand`의 설명
다듬기 → 쓰기) → 임시 소비 저장소의 파일. 단위 테스트는 순수 함수만 보므로, 생성기가 그
함수들을 실제 선언에 이어 두 파일을 내는지는 여기서만 보인다. 이 파일의 기존 도우미
`generateInto`를 쓴다.

파일을 읽기 전에 **있는지를 먼저 단언한다**(`assert.ok(existsSync(path))`). 없는 파일을 바로
읽으면 단언 전에 예외가 나고, 그 실패는 red로 인정되지 않는다(ADR-0070).

- I11: 낸 `.claude/commands/work.md`가 있다. `description` 줄의 값이 200자 이하이고 마침표로
  끝나고 C4의 첫 문장으로 시작한다. 본문의 표 행(``| `<id>` | <when> |``)을 집합으로 모으면,
  테스트가 `workflows/*.yaml`을 직접 읽어 만든 (`id`, `when`) 집합과 같고 개수도 같다. 본문에
  C5의 머리 문장과 규칙 다섯이 있다. 본문에 `단계 ` · `expect` 같은 흐름 순서의 글자가 없다.
- I12: 낸 `.codex/AGENTS.md`에 `## 흐름 고르기`가 `## 단일 출처`보다 앞에 있고, `work.md`의
  본문(머리 뒤 전부)이 그 파일 안에 글자 그대로 들어 있고, C6의 Codex 한 줄이 있다.
- I13: 낸 파일 어디에도 이름이 `CLAUDE.md`인 파일이 없다(기존 `snapshot` 도우미의 키로 본다).
  `.agent-harness/generated.json`의 `files`에 `.claude/commands/work.md`가 있다.
- 기존 I5–I8(단계 안내의 머리줄)과 I9(`/change-light` 설명)는 고치지 않고 그대로 통과해야
  한다 — 단계 안내 출력과 기존 흐름 명령이 변경 전과 같다는 확인이다.

red 기대: I11 · I12는 파일 또는 절이 없어 단언에서 실패한다. I13의 `CLAUDE.md` 단언은 지금도
통과한다(없음을 보는 단언). `generated.json` 단언은 실패한다.

### e2e — `tooling/validators/mirror.e2e.test.mjs`

시작점: 이 저장소에서 일을 받은 사람 또는 메인 에이전트. 읽는 것은 커밋된 생성물이다.
생성기를 돌리지 않는다(이 파일의 기존 규칙). 파일이 있는지를 먼저 단언한다(위와 같은 이유).

- E3 (Claude Code): `.claude/commands/work.md`가 있다. 설명 한 줄이 200자 이하이고 마침표로
  끝나고 C4의 첫 문장으로 시작한다. 본문에 표가 있고, 표의 흐름 id마다 커밋된
  `.claude/commands/<id>.md`가 있다 — 고른 뒤 넘어갈 명령이 실제로 있다. `change` 행의 둘째
  칸이 `새 기능·변경`이다. 규칙 다섯이 있다.
- E4 (Codex): `.codex/AGENTS.md`에 `## 흐름 고르기`와 「일을 받으면 먼저 흐름을 고른다」가
  있고, 그 절의 표 줄들이 `work.md`의 표 줄들과 같다.

결과: 일을 받은 실행기가 어느 쪽이든 같은 표와 같은 규칙을 읽는다. 재생성을 빠뜨리면 여기서
걸린다.

### layers

| 계층 | 판정 | 사유 |
|---|---|---|
| unit | required | 스키마 필드 · 새 순수 함수 · 문서 대조가 생기는 동작 변경이다 |
| ui | not-applicable | 화면 없음. 프로파일에 `test.ui` 명령이 없고 `packs: []`다 |
| integration | required | 질문 1이 참이다. 수용 기준 3–6의 관찰 지점(낸 `work.md` · `AGENTS.md`)이 `flow-entry.mjs` → `commands.mjs` → `generate.mjs` → 생성기 프로세스 → 파일을 지난 뒤에 있고, 단위 테스트는 그 경로를 보지 못한다 |
| e2e | required | 사용자가 읽는 것은 커밋된 `work.md`와 `.codex/AGENTS.md`다(수용 기준 4–6). 프로파일이 커밋된 생성물을 e2e 계층에 배정했다 |

통합 계층의 두 질문에 어떻게 답했는지는 `.harness/runs/2026-12-10-flow-entry/` 아래의
`test.integration.applicability` 증거에 적었다.

### targets

프로파일의 어느 계층도 `commands.<key>.targets`를 선언하지 않았다. 계층마다 명령이 하나다:
`test.unit` · `test.integration` · `test.e2e`.

### 수용 기준과의 대응

| 수용 기준 | 확인 |
|---|---|
| 1. 아홉 흐름의 `when`, 스키마 필수 | U8 · U9, `npm run validate` |
| 2. `when`과 1.1절 표의 글자 | U10 · U11 |
| 3. 선언에서 유도, 손으로 적은 목록 없음 | U1 · U2 · U3(합성 입력) · U12, I11(실제 선언과 집합 일치) |
| 4. 본문의 여섯 가지 말 | U3 · U4, I11, E3 |
| 5. 설명 한 줄 200자 | U5, I11, E3 |
| 6. Codex 진입 문서, 같은 함수 | U7, I12, E4 |
| 7. 운영 문서의 `/work` 문단, `AGENT.md` 한 줄 | 문서화 단계. `docs/operations.md` 1.1절에서 `/work` 검색 1건 이상, `AGENT.md` 앞 열 줄에서 `Claude Code` 검색 1건 이상 |
| 8. ADR-0074와 색인 | 문서화 단계. `docs/adr/0074-*.md`가 있고, `npm run validate`의 ADR 색인 검사(`findAdrIndexDrift`)가 통과 |
| 9. 단계 · 단계 안내 · `CLAUDE.md` 불변 | 기존 I5–I8 통과, I13, `git diff workflows/`에 `when` 줄 말고 없음, `git diff --name-only`에 `tooling/briefing/`이 없음 |
| 10. 주석 규칙 · 업체 이름 · `npm run check` | 판정 단계가 새 코드의 주석을 읽는다. 업체 이름은 `npm run validate`가 막는다. 끝에 `npm run check` |

## documentation-impact

판정: **required**. 워크플로 선언에 필수 필드가 늘고, 명령이 하나 늘고, Codex 진입 문서에
절이 늘고, 결정 기록이 하나 는다. 낡는 문서:

- `docs/operations.md` — 1.1절: 표 아래에 `/work`를 소개하는 한 문단(무엇인지, 표가 `when`에서
  나온다는 것, 따르는지는 강제되지 않는다는 것, 표의 「상황」 칸을 고치면 `when`도 같이 고쳐야
  테스트가 통과한다는 것). 2.1절 「무엇을 고치면 무엇을 돌리나」 표: 「흐름을 언제 고르나」를
  고칠 곳(`workflows/*.yaml`의 `when`과 1.1절 표)을 알리는 행.
- `AGENT.md` — 제목 바로 아래에 한 줄. 담을 사실: Claude Code는 이 파일을 자동으로 읽지 않고
  세션에 항상 들어가는 것은 생성된 명령 · 스킬의 설명 한 줄이다. Codex에서는 생성된 서브
  에이전트 설정(`.codex/agents/*.toml`)이 이 파일을 따르라고 가리킨다. 제목의 「상시 로드」는
  지우지 않는다.
- `docs/adr/0074-flow-entry-command.md` — 새로 쓴다. 기존 ADR의 틀을 따른다(머리의 상태 · 날짜 ·
  다루는 축 · 관련, 절은 맥락 · 결정 · 버린 대안 · 대가 · 다시 볼 조건). 버린 대안 둘: 소비
  저장소에 `CLAUDE.md`를 생성한다(저장소 소유의 파일이라 하지 않는다) / 모든 흐름의 첫
  단계에서 흐름이 맞는지 다시 본다(잘못 들어간 사례가 `change-light` 말고 없어 미룬다). 대가
  둘: 따르는지는 강제되지 않는다 / 명령이 하나 는다.
- `README.md` — 「결정 기록」 표에 ADR-0074 행(없으면 `npm run validate`가 실패한다). 슬래시
  커맨드 표(`/change` … 행이 있는 표)에 `/work` 행.
- `tooling/README.md` — `generators/` 절: `flow-entry.mjs`가 워크플로 선언에서 `/work`와 Codex
  진입 문서의 절을 만든다는 것.
- `packages/manifest-contracts/README.md` — 고칠 것이 없는지 확인만 한다. 워크플로 필드를
  나열하지 않는다(스키마 파일을 가리키기만 한다).

생성물(`.claude/commands/work.md` · `.codex/AGENTS.md`)은 문서화 단계가 손대지 않는다. W4의
재생성으로 맞춘다.

낡지 않는 것: `docs/vocabulary.md`(새 토큰 · 증거 종류가 없다), `docs/walkthrough.md` ·
`docs/consumer-profile.md`(흐름 고르기와 워크플로 필드를 말하지 않는다), `docs/adr/`의 기존
기록(그때의 기록).

## 시각 확인

해당 없음. 화면이 바뀌지 않는다.

## 가정과 미해결

1. **표의 순서는 생성기가 워크플로를 읽은 순서다.** 지금 `.codex/AGENTS.md`의 `## 워크플로`
   목록과 같은 순서(파일 이름순)가 된다. 운영 문서 1.1절 표의 순서와는 다르다. 요구사항이
   순서를 정하지 않았고, 정렬 규칙을 새로 들이지 않았다. 테스트는 순서가 아니라 집합을 본다.
2. **`findWhenDrift`를 `npm run validate`에 잇지 않았다.** 요구사항의 글자는 「계약 테스트가
   대조한다」다. 잇고 싶으면 `validate.mjs`에 호출 한 곳을 더하면 되고 이 계약의 다른 부분은
   바뀌지 않는다.
3. **Codex 절에 한 줄(`CODEX_FLOW_NOTE`)을 더했다.** 요구사항은 「같은 표와 『일을 받으면 먼저
   흐름을 고른다』」만 말한다. 규칙 첫 줄이 「그 흐름의 명령(`/change` 등)」이라고 하는데
   Codex에는 생성된 슬래시 명령이 없어, 그대로 두면 없는 것을 가리킨다.
4. **Codex가 자동으로 읽는 것은 저장소 루트의 `AGENTS.md`다.** 이 저장소의 그 파일은 손으로 쓴
   것이고 `.codex/AGENTS.md`를 진입점으로 가리킨다 — 표까지 한 번 건너간다. 소비 저장소에는
   생성기가 루트 `AGENTS.md`를 내지 않으므로, 그 저장소가 스스로 가리키지 않으면 Codex가
   `.codex/AGENTS.md`를 읽는다는 보장이 없다. 루트 파일을 내는 것은 `CLAUDE.md`와 같은
   까닭(저장소 소유)으로 범위 밖이라 손대지 않았다. ADR-0074의 대가나 다루지 않는 것에
   적을지 문서화 단계에서 정한다.
5. **「워크플로를 바꾸고 재생성하면 표가 바뀐다」를 실제 프로세스로 재현하지 않는다.** 생성기는
   자기 위치에서 워크플로를 읽으므로, 재현하려면 하네스를 통째로 임시 폴더에 복사해야 한다.
   대신 합성 입력의 단위 테스트(U1–U3)와 실제 선언과의 집합 일치(I11)로 나눠 본다.
6. `when`의 `pattern`이 `|`와 앞뒤 공백을 막는 것은 요구사항의 「한 줄 문자열」보다 좁다. 표를
   깨거나 글자 대조를 어긋나게 하는 값이라 스키마에서 막았다. 지금의 아홉 값은 모두 통과한다.

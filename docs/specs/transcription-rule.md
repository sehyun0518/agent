# 계약: 역할의 반환을 증거 원본으로 옮겨 적는 모양을 정하고, 테스트 실행 역할의 원본은 실행 출력으로 충분하다

- 흐름: `change` · run `2026-12-14-transcription-rule`
- 요구사항: `requirements` 단계가 낸 작업 스펙이다(완결성 `passed`, 추론 없음). 그 파일은
  커밋되지 않으므로 수용 기준 여덟을 아래 「요구사항」에 옮겨 적었다.
- 근거: 같은 날의 결정(run `2026-12-14-role-return-transcription`, 흐름 `decide`)이 고른 것은
  **A + F**이고, 테스트 작성 역할 문서의 증거 원본 자리를 같은 실행에 묶었다. 그 실행 폴더도
  커밋되지 않으므로 이 계약과 ADR-0082가 필요한 사실을 담는다(「결정에서 넘어온 것」).
- 앞선 계약과의 관계: [`readonly-role-memory.md`](readonly-role-memory.md)의 C6이 정한 세 종류의
  줄(`toolless` 두 줄 · `readOnly` · `memoryWrites`)의 글자는 그대로다. 이 계약은 그 아래에 줄
  하나를 더하고, 「돌리는 법」이 있는 단계에서 `readOnly` 줄 하나를 다른 두 줄로 바꾼다.
  `docs/specs/`의 다른 문서는 고치지 않는다.

## 결정에서 넘어온 것

저장소에서 다시 확인한 사실만 적는다.

- 지금의 규칙은 이미 「반환을 그대로 옮겨 적는다」다 — `tooling/briefing/step.mjs:948-955`의 세
  줄, `docs/operations.md:362-375`, 역할 문서 `review.md:101` · `discussion.md:96` ·
  `test-runner.md:164-166` · `rollout-operator.md:137-139` · `investigator.md:94-95`. **머리에 무엇을
  적는지, 덧붙인 것을 어떻게 표시하는지, 파일 이름은 정해져 있지 않다.**
- 앞선 실행 넷이 같은 일을 네 모양으로 했다. HTML 주석 첫 줄(`2026-12-10-applicability-condition`),
  표시 없음(`2026-12-11-e2e-exempt-paths` — 부른 쪽이 그 자리에서 만든 스크립트가 실행 환경의 대화
  기록에서 뽑아 씀), 제목 줄의 괄호 글과 「부른 쪽이 덧붙인 것」 절(`2026-12-11-refreeze-check`),
  「(부른 쪽 메모: …)」 첫 줄(`2026-12-14-moot-predecessors`). 판정 역할이 부른 쪽이 채운 덧붙임을
  Warning으로 잡은 일이 있다(`2026-12-11-refreeze-check`의 판정).
- `2026-12-14-moot-predecessors`는 red-proof를 옮겨 적지 않고 `npm run exec`이 쓴 `unit-red.txt` ·
  `integration-red.txt`를 `artifact`로 가리켰고 해석은 `summary`에만 두었다(그 실행의 기록에서 확인).
- 기록 명령은 `artifact` 값이 비었는지만 본다. 파일이 있는지 보지 않는다
  (`tooling/briefing/record.mjs:58-68`).
- 테스트 작성 역할은 `Write` · `Edit`을 선언했는데(`capabilities/test-design/capability.yaml:29`)
  역할 문서가 증거 원본의 자리를 말하지 않고 「테스트 파일 경로 안에만 작성합니다」
  (`tester.md:83`)라고 막는다. 그래서 `changed-files`가 테스트 파일을 가리켰다
  (`2026-12-14-moot-predecessors`의 `unit-design` · `integration-design` 기록).
- 고르지 않은 것: B(표준 입력으로 받아 도구가 쓴다) · C(역할에 쓰기 도구를 준다) · D(원본을
  요구하지 않는다) · E(대화 기록에서 도구가 뽑는다). E는 「옮겨 적은 원본이 반환과 달라 판정이
  틀리는 일이 실제로 생기면 다시 본다」.
- 계약에 맡긴 것: 머리 줄과 덧붙임 절의 글자 · 파일 이름 규칙 · 검증이 표시 유무를 볼지 ·
  해석이 한 줄에 다 들어가지 않을 때의 자리 · 안내의 옮겨 적기 줄을 테스트 실행 역할에서 뺄지 ·
  `tester.md` 말고 같은 공백이 있는 쓰기 역할 문서. 기본 방향은 「정보를 잃지 않는 쪽」이다.
  정한 것은 C8.

## 요구사항

1. 옮겨 적기 규칙(머리 줄 글자 · 본문 무수정 · 본문 뒤 「덧붙인 것」 절 · 파일 이름 규칙)이 계약이
   정한 자리에 적혀 있고, 그 자리들이 같은 규칙을 가리킨다. 문서를 보고 확인한다.
2. `npm run step`의 표준 출력에서 옮겨 적기를 말하는 줄이 새 규칙과 일치하고, 테스트 실행 역할의
   단계 안내는 `npm run exec` 출력 파일을 원본으로 충분하다고 말하거나 옮겨 적기 줄을 정리한 상태다.
3. 테스트 실행 역할 문서에 세 증거의 원본으로 실행 출력 파일을 쓴다는 것, 해석이 한 줄에 다 들어가지
   않을 때의 자리, 실행 도구를 쓸 수 없는 환경의 대체 길이 기존 그대로라는 것이 있다.
4. `capabilities/test-design/agents/tester.md`에 (a) `changed-files` 원본이 실행 폴더 아래 파일이고 세
   항목(바꾼 테스트 파일 목록 · 계약과 어긋나지 않음 · 둔 가정)을 담는다는 문장, (b) 쓰기 경계에 실행
   폴더를 예외로 더한 문장, (c) 계약과 다르게 쓴 것은 「둔 가정」이 아니라 계약과의 어긋남으로
   반환한다는 문장이 모두 있다.
5. ADR-0082가 존재하고 결정 · 버린 대안(B · C · D · E와 까닭, E의 다시 볼 조건) · 대가 · 다시 볼 조건 ·
   ADR-0076/0077과의 관계를 모두 담으며, README의 ADR 표에 그 행이 있다.
6. 바뀐 줄을 단언하던 기존 테스트가 새 글자에 맞게 고쳐져 통과하고, 생성물이 소스를 재생성한 결과와
   일치한다.
7. 기록 명령은 원본 파일 존재를 검사하지 않는 지금의 동작 그대로다.
8. 아래 「제약」을 어긴 곳이 없다.

하지 않는 것: 역할에 쓰기 도구를 주기(C), 대화 기록에서 뽑는 도구(E), 표준 입력으로 받아 쓰는
도구(B), 원본 요구를 없애기(D), 기록 명령이 원본 파일이 있는지 검사하기.

## 제약

구현 · 테스트 · 문서화 단계가 모두 지킨다.

- `tooling/` 코드와 테스트에 이력 서술 · PR 번호 · 결정 이유 문단을 주석으로 쓰지 않는다. 함수당
  많아야 한 줄 설명, 코드만으로 알 수 없는 함정 한 줄, 객체 모양을 알리는 타입 줄만 쓴다.
- 역할 문서(`capabilities/*/agents/*.md`)에 이웃 capability의 id와 단계 id를 적지 않는다. 자리표시
  (`<단계 id>`)는 단계 id가 아니다.
- 문서(`docs/**/*.md` · `README.md`)와 `tooling/**/*.mjs`에 리뷰 봇 업체 이름을 적지 않는다.
- `.claude/` · `.codex/`는 손으로 고치지 않는다. 소스를 고치고 `npm run generate`로 갱신한다.
- **`npm run generate`는 E2E red를 확인한 뒤, `e2e-implementation` 단계에서만 돌린다**(「단계별 분할」).

## 무엇이 바뀌는가

| 곳 | 지금 | 바뀐 뒤 |
|---|---|---|
| 옮겨 적기 규칙 | 「그대로 옮겨 적는다」뿐. 머리 · 덧붙임 · 이름이 실행마다 다르다 | C0의 모양 하나. 단일 출처는 `docs/operations.md` §1.4.2, 안내 줄은 그 규칙을 글자로 보인다 |
| 단계 안내의 역할 아래 줄 | 세 종류 가운데 하나(`toolless` 두 줄 · `readOnly` · `memoryWrites`) | 그 줄 다음에 「옮겨 적을 때」 한 줄. 「돌리는 법」이 있는 단계의 `readOnly` 역할에는 `readOnly` 줄 대신 실행 출력 두 줄 (C1 · C2) |
| 테스트 실행 역할 문서 | 원본이 도구가 남긴 파일이라는 말만 있다. rejected 이유를 「원본에 적는다」 | 세 증거의 원본은 실행 출력으로 충분, 해석은 `summary`, 한 줄에 안 들어가면 반환에 전부 적는다. rejected 이유는 `summary`에 (C4) |
| 테스트 작성 역할 문서 | 증거 원본의 자리를 말하지 않고 쓰기 경계가 그것을 막는다 | 자리 · 내용 · 경계 예외 · 어긋남은 가정이 아니라는 문장 (C5) |
| 생성물 | — | `.claude/agents/test-runner.md` · `tester.md`의 본문이 소스를 따라 바뀐다 (C6) |

증거 어휘 · 기록 명령 · CLI 인자 · 스키마 · 흐름의 단계 · 역할 선언(`capability.yaml`) · 생성기 코드는
바뀌지 않는다.

화면이 없다. 컴포넌트 · props · API 스키마 · 측정 이벤트는 이 변경에 없다(요구사항의 `measurement`가
「없음」). 이 저장소에는 `tsconfig`도 TypeScript 소스도 없어 타입 계약 파일을 두지 않는다(기존
`docs/specs/`의 규약과 같다). 고정하는 것은 아래의 함수 입출력과 문자열이다.

## 고정하는 계약

### C0. 옮겨 적는 모양

부른 쪽이 역할의 반환을 증거 원본 파일로 옮길 때는 언제나 이 모양이다. 어느 역할이든(도구 없음 ·
읽기 전용 · 메모리 선언 · 쓰기가 거부된 역할) 같다.

| 항목 | 정한 것 |
|---|---|
| 자리 | 그 실행의 증거 폴더(`.harness/runs/<runId>/`) |
| 파일 이름 | `return-<단계 id>.md`. 같은 이름이 이미 있으면 덮어쓰지 않고 번호를 붙인다 — `return-review.md` → `return-review-2.md` (도구가 쓰는 원본의 번호 규칙과 같다) |
| 첫 줄 | `옮겨 적음 — <역할 agent id>의 반환 · 단계 <단계 id> · <YYYY-MM-DD>` 그리고 빈 줄 하나 |
| 본문 | 반환 본문 그대로. 줄이지도, 고치지도, 사이에 끼워 넣지도 않는다 |
| 덧붙인 것 | 부른 쪽이 더한 것(넘긴 입력의 요약 · 메모)은 본문 뒤의 `## 덧붙인 것` 절에만 둔다. 파일의 마지막 절이다. 더한 것이 없으면 그 절을 두지 않는다 |
| 기록 | 반환 하나로 증거 여럿을 적으면(지적 목록과 판정처럼) 모두 같은 파일을 `--artifact`로 가리킨다 |
| 검사 | 하지 않는다. 기록 명령은 이 모양도 파일이 있는지도 보지 않는다. 지켰는지는 사람이 본다 |

이름이 지금의 이름과 겹치지 않는 까닭: 역할과 도구가 쓰는 원본은 단계 id로 시작한다(`unit-red.txt` ·
`specification-changed-files.md` — 구현 역할 문서의 「증거 원본 파일의 이름은 호출된 단계의 id로
시작합니다」). `return`이라는 단계 id는 `workflows/`에 없다(검색 0건).

### C1. 순수 함수 — `tooling/briefing/step.mjs`

새 export 다섯. 모두 부수효과가 없고 던지지 않는다. 입력을 바꾸지 않는다. 들여쓰기 `INDENT`는 공백
13칸이다(지금의 세 줄과 같다).

```js
/** 옮겨 적은 원본의 덧붙임 절 제목. */
export const TRANSCRIPTION_ADDENDUM_HEADING = '## 덧붙인 것'

/**
 * @param {string} step 단계 id
 * @returns {string|null} `return-<step>.md`. step이 비어 있지 않은 문자열이 아니면 null
 */
export function transcriptionFileName(step)

/**
 * @param {{agent?: string, step?: string, date?: string}} input
 * @returns {string} `옮겨 적음 — <agent>의 반환 · 단계 <step> · <date>`
 */
export function transcriptionHeader({ agent, step, date })

/**
 * 「돌리는 법」 줄이 하나라도 나오는 안내인가. renderStepBriefing이 그 줄을 내는 조건과 같다.
 * @param {object|null|undefined} b buildStepBriefing의 반환
 * @returns {boolean}
 */
export function hasExecOriginal(b)

/**
 * 역할의 `agent:` 줄 바로 아래에 낼 줄들.
 * @param {{id?: string, toolless?: true, readOnly?: true, memoryWrites?: true}} agent
 * @param {{step?: string, leavesArtifact: boolean, execOriginal: boolean}} context
 * @returns {string[]}
 */
export function transcriptionLines(agent, { step, leavesArtifact, execOriginal })
```

**`transcriptionFileName`** — `'review'` → `'return-review.md'`. `''` · `undefined` · `null` · 숫자 →
`null`. 단계 id를 고치거나 거르지 않는다.

**`transcriptionHeader`** — 각 값이 비어 있지 않은 문자열이 아니면 자리표시로 채운다: `agent` →
`<역할 agent id>`, `step` → `<단계 id>`, `date` → `<YYYY-MM-DD>`. 날짜 모양은 검사하지 않는다.

- `{agent:'review', step:'review', date:'2026-12-14'}` → `옮겨 적음 — review의 반환 · 단계 review · 2026-12-14`
- `{}` → `옮겨 적음 — <역할 agent id>의 반환 · 단계 <단계 id> · <YYYY-MM-DD>`

**`hasExecOriginal`** — 아래 둘 가운데 하나면 `true`, 아니면 `false`. `b`가 객체가 아니면 `false`.

1. `b.command`가 있고 `b.passThrough`가 참이 아니고 `execInvocations(b.command, b).length > 0`.
2. `b.rerun`이 배열이고, `notApplicable`이 참이 아닌 항목 가운데 `execInvocations(layer, b, layer.layer).length > 0`인 것이 있다.

**`transcriptionLines`** — 위에서부터 먼저 맞는 것 하나. `buildStepBriefing`이 세 플래그를 많아야 하나만
주므로(지금과 같다) 순서는 그것을 가정하지 않기 위한 것이다.

| 조건 | 반환 |
|---|---|
| `leavesArtifact`가 참이 아니다 | `[]` |
| `agent.toolless` | `[TOOLLESS_1, TOOLLESS_2, HOW]` |
| `agent.readOnly`이고 `execOriginal` | `[EXEC_1, EXEC_2, HOW]` |
| `agent.readOnly` | `[READ_ONLY, HOW]` |
| `agent.memoryWrites` | `[MEMORY_WRITES, HOW]` (`execOriginal`과 무관) |
| 그 밖 | `[]` |

줄의 글자(모두 `INDENT` 뒤). 앞의 넷은 지금의 글자 그대로다.

```text
TOOLLESS_1     도구가 없다 — 글로 반환한다. 증거 원본 파일은 부른 쪽이 반환을 그대로 옮겨 적는다
TOOLLESS_2     읽을 것도 파일 경로가 아니라 글로 넘긴다
READ_ONLY      Write · Edit 도구가 없다 — 역할이 증거 원본 파일을 남기지 않았으면 부른 쪽이 반환을 그대로 옮겨 적는다
MEMORY_WRITES  Write · Edit를 선언하지 않았지만 메모리 설정 때문에 Claude Code 실행 환경이 쓰기 도구를 준다 — 역할이 증거 원본 파일을 남기지 않았으면 부른 쪽이 반환을 그대로 옮겨 적는다
EXEC_1         Write · Edit 도구가 없다 — test.<layer>.result · test.<layer>.red-proof · test.final.result의 원본은 npm run exec이 쓴 실행 출력 파일로 충분하다. 해석은 기록의 summary에 적는다
EXEC_2         해석이 summary 한 줄에 다 들어가지 않거나 npm run exec이 원본을 쓰지 못했으면 부른 쪽이 반환을 그대로 옮겨 적는다
```

`HOW`는 `s` = `step`이 비어 있지 않은 문자열이면 그것, 아니면 `<단계 id>`, `a` = `agent.id`가 비어 있지
않은 문자열이면 그것, 아니면 `<역할 agent id>`로 아래를 채운 한 줄이다.

```js
`${INDENT}옮겨 적을 때  실행 폴더의 return-${s}.md — 첫 줄 「${transcriptionHeader({ agent: a, step: s })}」, 반환 본문은 고치지 않는다, 부른 쪽이 더한 것은 본문 뒤 「${TRANSCRIPTION_ADDENDUM_HEADING}」 절에만 (docs/operations.md §1.4.2)`
```

예 — `transcriptionLines({id:'review', readOnly:true}, {step:'review', leavesArtifact:true, execOriginal:false})`의 둘째 줄:

```text
             옮겨 적을 때  실행 폴더의 return-review.md — 첫 줄 「옮겨 적음 — review의 반환 · 단계 review · <YYYY-MM-DD>」, 반환 본문은 고치지 않는다, 부른 쪽이 더한 것은 본문 뒤 「## 덧붙인 것」 절에만 (docs/operations.md §1.4.2)
```

`HOW`와 `EXEC_2`에는 「파일을 쓰는 도구」 · 「남기지 못하면」 · 「읽을 것도」가 없고, `HOW`에는 「도구가
없다」도 없다 — 기존 테스트가 그 글자가 없음을 정규식으로 본다(`contracts.test.mjs`
「쓰는 도구가 없는 역할에는 …」 · U9 · 「읽을 것도 줄은 …」).

### C2. 단계 안내의 배선 — `renderStepBriefing`

- 역할마다 `agent:` 줄 바로 다음에 `transcriptionLines(agent, { step: b.step, leavesArtifact, execOriginal: hasExecOriginal(b) })`의
  줄을 차례로 낸다. `leavesArtifact`는 지금의 계산(그 단계 증거에 `artifactRequired`가 하나라도
  있다) 그대로다.
- 지금의 세 `if` 블록은 이 호출 하나로 바뀐다. 다른 줄의 자리와 글자는 바뀌지 않는다.
- `buildStepBriefing`의 반환 모양은 바뀌지 않는다(새 키 없음).

지금의 선언으로 나오는 결과:

| 단계 (`change`) | 역할 | 프로파일에 그 명령이 있을 때 | 없을 때 |
|---|---|---|---|
| `requirements` | discussion | `TOOLLESS_1` · `TOOLLESS_2` · `HOW` | 같다 |
| `unit-red` · `unit-green` · `integration-red` 등 테스트 실행 단계 | test-runner | `EXEC_1` · `EXEC_2` · `HOW` | `READ_ONLY` · `HOW` |
| `final-verification` | test-runner | 다시 돌릴 계층 하나라도 명령이 있으면 `EXEC_1` · `EXEC_2` · `HOW` | `READ_ONLY` · `HOW` |
| `review` | review | `READ_ONLY` · `HOW` | 같다 |
| `commit` (그리고 `rollout`의 `apply`) | git-operator · rollout-operator | `MEMORY_WRITES` · `HOW` | 같다 |

수동 절차만 선언한 계층의 실행 단계는 「돌리는 법」 줄이 없으므로 `READ_ONLY` · `HOW`다 — 그 원본은
옮겨 적는다.

### C3. 규칙의 단일 출처 — `docs/operations.md` §1.4.2

「`memory`를 선언한 역할 …」 문단(지금 371-375행) 다음, 「**손으로 적었으면 직후에 모양을 확인한다.**」
앞에 아래 블록을 넣는다. 지금의 문단은 고치지 않는다. 아래 글자 그대로 쓰고, 줄바꿈은 문서 폭에 맞게
바꿔도 된다(테스트는 공백을 접어 비교한다).

```markdown
**옮겨 적는 모양은 정해져 있다** (ADR-0082). 부른 쪽이 반환을 원본 파일로 옮길 때는 어느 역할이든 이 모양을 따른다.

- 파일은 실행 폴더의 `return-<단계 id>.md`다. 같은 이름이 이미 있으면 덮어쓰지 않고 번호를 붙인다 — `return-review.md` → `return-review-2.md`.
- 첫 줄은 `옮겨 적음 — <역할 agent id>의 반환 · 단계 <단계 id> · <YYYY-MM-DD>`이고 다음 줄은 비운다.
- 그 아래에 반환 본문을 고치지 않고 그대로 둔다. 줄이지도, 고치지도, 사이에 끼워 넣지도 않는다.
- 부른 쪽이 더한 것(넘긴 입력의 요약 · 메모)은 본문 뒤의 `## 덧붙인 것` 절에만 둔다. 더한 것이 없으면 그 절을 두지 않는다.
- 반환 하나로 증거 여럿을 적으면 모두 같은 파일을 `--artifact`로 가리킨다.
- 기록 명령은 이 모양도, 파일이 있는지도 보지 않는다. 지켰는지는 사람이 본다.

테스트 실행 역할의 `test.<layer>.result` · `test.<layer>.red-proof` · `test.final.result`는 `npm run exec`이 쓴 실행 출력 파일이 원본이고, 그것으로 충분하다. 해석은 기록의 `summary`에 적는다. 해석이 한 줄에 다 들어가지 않는다고 반환이 밝혔으면 그 반환을 위 모양으로 옮겨 적고, `--artifact`를 실행 출력 파일, 옮겨 적은 파일 순서로 준다 (ADR-0079). `npm run exec`이 원본을 쓰지 못한 환경에서는 반환을 위 모양으로 옮겨 적어 원본으로 쓴다.
```

이 블록의 첫 줄 · 파일 이름 · 절 제목은 C1의 함수가 내는 글자와 같다 — 단위 테스트가 C1의 함수로
만든 글자가 이 문서에 있는지 본다(수용 기준 1의 「같은 규칙을 가리킨다」).

### C4. 테스트 실행 역할 문서 — `capabilities/test-execution/agents/test-runner.md`

1. 2절 「실패가 여럿이면 …」 문단의 「걸린 테스트 이름과 이유를 원본에 적는다」를 「걸린 테스트 이름과
   이유를 `summary`에 적는다」로 바꾼다. 그 문단의 나머지 글자는 그대로다.
2. 3절의 글머리표 목록 끝(「실패했을 때 `summary`에 …」 다음), 「## 3.1」 앞에 아래 문단을 넣는다.

```markdown
`test.<layer>.result` · `test.<layer>.red-proof` · `test.final.result`의 원본은 `npm run exec`이 쓴 실행 출력 파일이고, 그것으로 충분하다 (ADR-0082).
해석(무엇이 왜 실패했는지 · red로 본 까닭)은 증거 레코드의 `summary`에 적는다.
해석이 한 줄에 다 들어가지 않으면 줄여서 버리지 않는다 — 반환의 증거 레코드 아래에 해석 전체를 적고, 한 줄에 다 들어가지 않았다고 밝힌다.
호출한 쪽이 그 반환을 옮겨 적어 실행 출력 파일과 함께 원본으로 기록한다.
```

고치지 않는 것(테스트가 글자로 지킨다): 5절의 「**도구가 원본을 「쓰지 못했다」고 하면**(읽기 전용
샌드박스에서 도는 실행 환경이 그렇다) 프로파일의 명령을 그대로 한 번 돌리고, 출력과 종료 코드를 반환에
옮긴다. 증거 원본은 호출한 쪽이 그 반환을 옮겨 적는다. 쓸 자리를 찾아 다른 폴더에 쓰지 않는다.」,
`exec U28` · `multi-artifact U16` · E8 · E12가 단언하는 문장 전부, 반환 절의 「읽기 전용이라 실행 출력은
도구가 남긴 파일이 원본입니다.」

### C5. 테스트 작성 역할 문서 — `capabilities/test-design/agents/tester.md`

1. 4절의 글머리표 「- 테스트 파일 경로 안에만 작성합니다(예: `e2e/`, `*.test.ts`, `*.spec.ts`).」를 아래로
   바꾼다.

   ```markdown
   - 테스트 파일 경로 안에만 작성합니다(예: `e2e/`, `*.test.ts`, `*.spec.ts`). 예외는 하나입니다 — 실행 폴더(`.harness/runs/<runId>/`)에 두는 증거 원본 파일.
   ```

2. 반환 절의 「**산출은 작업 폴더에 남긴 테스트 파일입니다.** …」 문단 다음, 「반환에 넣는 것은
   넷입니다.」 앞에 아래 문단을 넣는다.

```markdown
**증거 원본의 자리.** `changed-files`의 원본은 실행 폴더(`.harness/runs/<runId>/`) 아래의 파일입니다. 이름은 호출된 단계의 id로 시작합니다 — `<단계 id>-changed-files.md`.
그 파일에는 셋을 적습니다 — 바꾼 테스트 파일 목록, 계약과 어긋나지 않는다는 것, 둔 가정.
`<runId>`는 호출한 쪽이 준 실행 id입니다. 받지 못했으면 지어내지 않고, 쓰기 전에 막혔다고 반환해 받습니다.
계약과 다르게 쓴 것은 「둔 가정」에 적지 않습니다. 계약과의 어긋남으로 반환합니다.
```

고치지 않는 것: 1절의 「- 계약과 어긋나는 것을 발견하면 스스로 맞추지 않습니다. 그 사실을 반환해 계약
고정 단계로 되돌리게 합니다.」(정확히 한 번 — 기존 테스트), E18 · `refreeze` 테스트의 T1 – T3, 반환 절의
「**산출은 작업 폴더에 남긴 테스트 파일입니다.**」

새 문장에 이웃 capability id와 단계 id가 없다. 백틱 친 `specification`이 없다(E11).

### C6. 생성물

생성기 코드는 고치지 않는다. C4 · C5 뒤 `npm run generate`가 내는 차이는 아래뿐이어야 한다.

- `.claude/agents/test-runner.md` — 본문이 C4를 따른다.
- `.claude/agents/tester.md` — 본문이 C5를 따른다.

`.codex/agents/*.md` · `*.toml`은 소스 경로만 담으므로 바뀌지 않는다. 그 밖의 생성물이 바뀌면(역할
문서를 가리키는 색인 파일은 예외) 멈추고 알린다.

### C7. 기록 명령

`tooling/briefing/record.mjs` · `record-cli.mjs`는 고치지 않는다. `artifact`의 파일이 있는지 보지 않는
지금의 동작이 그대로다(수용 기준 7). 기존 I60이 없는 경로 둘로 기록해 종료 코드 0을 단언한다.

### C8. 위임 항목의 결정

| 위임 항목 | 정한 것 | 까닭 |
|---|---|---|
| 머리 줄 글자 | `옮겨 적음 — <역할 agent id>의 반환 · 단계 <단계 id> · <YYYY-MM-DD>` (C0) | 「누구의 반환을 언제」만 담는다. 이 실행의 `return-requirements.md`가 쓴 모양에 가깝다 |
| 덧붙임 절 | 본문 뒤 마지막 절 `## 덧붙인 것`, 없으면 두지 않는다 | 요구사항의 이름 그대로. 끝에만 두므로 본문과 섞이지 않는다 |
| 파일 이름 | `return-<단계 id>.md`, 있으면 `-2` · `-3` | 역할 · 도구가 쓰는 이름은 단계 id로 시작하므로 겹치지 않는다. 번호 규칙은 실행 도구와 같다 |
| 검증이 표시 유무를 볼지 | 보지 않는다 | 기본값. 요구사항이 기록 명령의 파일 검사를 하지 않는 것으로 두었고, 모양만 봐서는 「그대로인가」를 알 수 없다 |
| 해석이 한 줄에 안 들어갈 때 | 역할은 반환에 전부 적고 그렇다고 밝힌다. 부른 쪽은 반환을 C0으로 옮기고 `--artifact`를 실행 출력, 옮긴 파일 순서로 준다 | 정보를 잃지 않는다. 실행 출력이 여전히 첫 원본이다(ADR-0079가 여러 원본을 허용) |
| 테스트 실행 역할의 안내 줄 | 빼지 않는다. 「돌리는 법」이 있는 단계에서는 `READ_ONLY`를 `EXEC_1` · `EXEC_2`로 바꾸고 `HOW`를 둔다 | 대체 길과 긴 해석의 경우 옮겨 적기가 남으므로, 빼면 그때 따를 글자가 안내에서 사라진다 |
| `tester.md` 말고 같은 공백이 있는 쓰기 역할 문서 | 없다고 보고 이번에 고치지 않는다 | 구현 · 문서화 역할의 `changed-files`는 `2026-12-14-moot-predecessors`에서 실행 폴더 파일(`logic-changed-files.md` · `integration-implementation-changed-files.md` · `documentation-changed-files.md`)을 가리켰다. 구현 역할 문서는 이름 규칙을 이미 갖는다. 조사 역할은 자리를 정했다. 결정 · 사고 · 성능 역할의 증거는 자기 문서이고 잘못 가리킨 기록을 보지 못했다 |

### 다루지 않는 것

- 옮겨 적은 원본이 반환 그대로인지 확인하는 것(E의 일).
- 머리 줄이나 덧붙임 절의 모양을 검사하는 것.
- 역할 선언(`tools` · `readonly` · `memory`)을 바꾸는 것.
- 이 규칙을 판정 · 요구사항 · 배포 · 조사 역할 문서에 다시 적는 것. 그 문서들은 「부른 쪽이 그대로 옮겨
  적는다」만 말하고 지금도 사실이다. 모양은 부른 쪽이 읽는 안내 줄과 운영 문서가 갖는다 — 다섯 곳에
  옮겨 적으면 갈라진다.

## 단계별 분할

확인한 사실: 커밋된 생성물을 읽는 테스트는 `test.e2e`(`mirror.e2e.test.mjs`)에만 있다.
`test.unit`(`contracts.test.mjs`)은 역할 문서 **소스**와 `docs/operations.md`를 읽는다(`exec U28` ·
`multi-artifact U16` · `refreeze` 테스트 · 6341행 · 7075행). `test.integration`은 생성기를 임시 폴더로
돌린다(2309행). 그러므로 역할 문서 소스와 운영 문서는 unit green 전에 바뀌어야 하고, 재생성은 E2E
red 뒤에 한 번이다.

| 단계 | 고치는 것 | 고치지 않는 것 |
|---|---|---|
| `logic-scaffold` | `step.mjs`에 C1의 export 다섯 자리. 동작 없음 — `TRANSCRIPTION_ADDENDUM_HEADING = ''`, `transcriptionFileName` → `null`, `transcriptionHeader` → `''`, `hasExecOriginal` → `false`, `transcriptionLines` → `[]`. `renderStepBriefing`은 건드리지 않는다 | 그 밖 전부 |
| `unit-design` | `contracts.test.mjs`에 transcription U1 – U16 | 제품 코드 |
| `logic` | C1 · C2(`step.mjs`) · **C3(`docs/operations.md`)** · **C4(`test-runner.md`)** · **C5(`tester.md`)** | 생성물 · ADR · README |
| `integration-design` | `generation-failure.test.mjs`에 I95 – I99 | 제품 코드 |
| `integration-implementation` | 없을 것으로 본다. CLI가 이미 `buildStepBriefing` → `renderStepBriefing`을 부른다. red가 나오면 그 까닭을 고친다 | 생성물 · 문서 |
| `e2e-design` | `mirror.e2e.test.mjs`에 E19 · E20 | 제품 코드 · 생성물 |
| `e2e-implementation` | **`npm run generate`만 돌린다.** 그 뒤 `npm run validate`와 `node tooling/generators/generate.mjs --check`로 확인한다 | 소스 · 생성물을 손으로 고치지 않는다 |
| `documentation` | 「documentation-impact」의 문서 | 생성기 입력(`capabilities/*/agents/` · `workflows/` · `packs/`) · C3 블록 |

C3 · C4 · C5를 `logic`에 두는 까닭: transcription U13 – U15가 그 소스를 읽는다. C4 · C5는 생성기의
입력이라 재생성 앞에 있어야 한다. C3은 생성기가 읽지 않지만 U13이 C1과 같은 글자인지 보므로 C1과 같은
단계에서 바뀐다.

`logic` 뒤부터 `e2e-implementation` 앞까지 `generate.mjs --check`는 어긋남을 보고한다. 예정된 상태이고
그 사이에 `npm run check`를 green의 근거로 쓰지 않는다.

`documentation` 단계가 고치는 문서(ADR · README · `capabilities/*/README.md`)는 생성기가 읽지 않는다
(`tooling/generators/`가 읽는 README는 없다 — `generate.mjs:584`는 `.codex/README.md`를 **낸다**). 그
단계 뒤에 다시 생성할 일이 없다.

## 작업 단위와 병렬화

| 단위 | 책임 | 파일 | 단계 | 독립성 |
|---|---|---|---|---|
| W1 | 옮겨 적기 규칙의 글자와 역할 아래 줄을 낸다 | `tooling/briefing/step.mjs` (C1 · C2) | `logic` | 독립 |
| W2 | 운영 문서에 규칙 블록 | `docs/operations.md` (C3) | `logic` | 독립 (글자는 C3에 고정) |
| W3 | 테스트 실행 역할 문서 | `capabilities/test-execution/agents/test-runner.md` (C4) | `logic` | 독립 |
| W4 | 테스트 작성 역할 문서 | `capabilities/test-design/agents/tester.md` (C5) | `logic` | 독립 |
| W5 | 생성물을 소스에 맞춘다 | `npm run generate` | `e2e-implementation` | W3 · W4 뒤 |
| W6 | 문서 | 「documentation-impact」 | `documentation` | W1 – W5 뒤 |

W1 – W4는 파일이 겹치지 않아 병렬로 할 수 있다. unit green은 넷이 다 끝나야 선다. 테스트 파일은
계층마다 하나라 계층 안의 테스트 작성은 한 사람이 한다.

## test-plan

### layers

| 계층 | 판정 | 사유 |
|---|---|---|
| `unit` | required | 새 순수 함수 넷과 상수 하나(C1), 렌더 배선(C2)이 바뀐다. 동작 변경이라 생략할 수 없다 |
| `ui` | not-applicable | 프로파일에 `test.ui` 명령이 없고 `testing.layers`에 `ui`가 없으며 `packs: []`다. 화면이 없다 |
| `integration` | required | 아래 「통합 계층 판정」 |
| `e2e` | required | 아래 「E2E 계층 판정」 |

`targets`: 프로파일이 계층 명령을 대상별로 선언하지 않았다(`commands.<key>.targets` 없음). 적을 것이
없다.

### pureFunctions

| 모듈 | export | 입력 | 출력 | 오류 | 부수효과 |
|---|---|---|---|---|---|
| `tooling/briefing/step.mjs` | `TRANSCRIPTION_ADDENDUM_HEADING` | — | `'## 덧붙인 것'` | — | 없음 |
| 같은 곳 | `transcriptionFileName` | 단계 id | `return-<id>.md` 또는 `null` (C1) | 던지지 않는다 | 없음 |
| 같은 곳 | `transcriptionHeader` | `{agent, step, date}` | 머리 줄 문자열, 빈 값은 자리표시 (C1) | 던지지 않는다 | 없음 |
| 같은 곳 | `hasExecOriginal` | 안내 객체 또는 없음 | boolean (C1) | 던지지 않는다 | 없음 |
| 같은 곳 | `transcriptionLines` | 역할 항목 · `{step, leavesArtifact, execOriginal}` | 줄 배열 (C1 표) | 던지지 않는다 | 없음 |
| 같은 곳 | `renderStepBriefing` (기존) | 안내 객체 | 역할 아래 줄이 C2를 따른다 | 기존과 같다 | 없음 |

### unit — `tooling/validators/contracts.test.mjs`

기존 테스트는 고치지 않는다. 쓰는 도구 줄의 기존 테스트(「쓰는 도구가 없는 역할에는 …」 · 「읽을 것도
줄은 …」 · 「실제 판정 역할은 …」 · readonly 역할과 메모리 U8 – U14), `exec U28`, `multi-artifact U16`,
`refreeze` U1 – U3과 테스트 작성 역할 문장 테스트, 「역할 문서 소스: … 정확히 한 번」이 그대로 통과해야
한다. 이 계약으로 글자가 바뀌는 기존 줄은 없다 — 지금의 네 줄은 글자 그대로이고, `READ_ONLY`가 빠지는
것은 「돌리는 법」이 있는 단계뿐인데 기존 테스트는 명령 없는 입력으로 그 줄을 본다(U14 · I22 · I29를
읽어 확인).

「도착 때」 열은 **예상**이다. 계약의 고정 내용이 아니고, 예상과 다르다는 것만으로는 계약 고정으로
되돌릴 까닭이 아니다. red인지의 판정은 테스트를 실행하는 쪽이 한다.

| id | 단언 | 도착 때 (예상) |
|---|---|---|
| transcription U1 | `transcriptionFileName('review') === 'return-review.md'`, `('unit-red')` → `'return-unit-red.md'`. `''` · `undefined` · `null` · `3` → `null` | red |
| transcription U2 | `transcriptionHeader({agent:'review', step:'review', date:'2026-12-14'})`가 C1의 예와 같다. `{}`는 자리표시 셋. `{agent:'discussion', step:'requirements'}`는 날짜만 `<YYYY-MM-DD>` | red |
| transcription U3 | `TRANSCRIPTION_ADDENDUM_HEADING === '## 덧붙인 것'` | red |
| transcription U4 | `hasExecOriginal`: `{command:{key:'test.unit', command:'node x'}, step:'unit-red'}` → `true`. 같은 것에 `passThrough` 참 → `false`. `command`에 `command`도 `targets`도 없음 → `false`. `targets:[{name:'a', command:'x'}]` → `true`. `rerun:[{layer:'unit', key:'test.unit', command:'x'}]` → `true`. `rerun`의 항목이 모두 `notApplicable` 또는 명령 없음 → `false`. `null` · `undefined` · `{}` → `false` | red(`true` 쪽) |
| transcription U5 | `transcriptionLines({id:'discussion', toolless:true}, {step:'requirements', leavesArtifact:true, execOriginal:false})`가 `[TOOLLESS_1, TOOLLESS_2, HOW('discussion','requirements')]`와 같다 | red |
| transcription U6 | `readOnly` · `execOriginal:false` → `[READ_ONLY, HOW]` | red |
| transcription U7 | `readOnly` · `execOriginal:true` → `[EXEC_1, EXEC_2, HOW]`. `READ_ONLY`가 없다 | red |
| transcription U8 | `memoryWrites` → `[MEMORY_WRITES, HOW]`. `execOriginal`이 참이어도 같다 | red |
| transcription U9 | 세 플래그 각각에서 `leavesArtifact:false` → `[]`. 플래그 없음 → `[]` | (보호 단언 — 껍데기로도 통과) |
| transcription U10 | `step` 없음 · `agent.id` 없음 → `HOW`가 `return-<단계 id>.md`와 `옮겨 적음 — <역할 agent id>의 반환 · 단계 <단계 id> · <YYYY-MM-DD>`를 담는다. `HOW`에 「파일을 쓰는 도구」 · 「남기지 못하면」 · 「읽을 것도」 · 「도구가 없다」가 없다. `EXEC_2`에 앞의 셋이 없다 | red |
| transcription U11 | `renderStepBriefing(buildStepBriefing(…))`: 읽기 전용 역할 · `artifactRequired` 증거 · 명령 없음 → `agent:` 줄 다음이 `READ_ONLY`, 그다음이 `HOW`. 같은 입력에 `profiles`로 그 변형의 명령을 주면 다음이 `EXEC_1` · `EXEC_2` · `HOW`이고 `READ_ONLY`가 없다 | red |
| transcription U12 | 실제 선언 · 실제 흐름(프로파일 없음): `change requirements` → `TOOLLESS_1` 다음 줄 `TOOLLESS_2`, 그다음 `HOW('discussion','requirements')`. `change review` → `READ_ONLY`, `HOW('review','review')`. `change commit` → `MEMORY_WRITES`, `HOW('git-operator','commit')`. 하네스 프로파일(`.agent-harness/profile.yaml`)을 주면 `change unit-red`과 `change final-verification`이 `EXEC_1` · `EXEC_2` · `HOW('test-runner', <그 단계>)`이고 `READ_ONLY`가 없다 | red |
| transcription U13 | `docs/operations.md`(공백을 접어서)에 `transcriptionHeader({})`를 백틱으로 감싼 글자, `` `${transcriptionFileName('<단계 id>')}` ``, `` `${TRANSCRIPTION_ADDENDUM_HEADING}` ``, C3의 문장 「기록 명령은 이 모양도, 파일이 있는지도 보지 않는다.」 · 「테스트 실행 역할의 `test.<layer>.result` · `test.<layer>.red-proof` · `test.final.result`는 `npm run exec`이 쓴 실행 출력 파일이 원본이고, 그것으로 충분하다.」 · 「`--artifact`를 실행 출력 파일, 옮겨 적은 파일 순서로 준다」가 있다. 그 블록은 「**손으로 적었으면 직후에 모양을 확인한다.**」 앞에 있다 | red |
| transcription U14 | `test-runner.md` 소스(공백을 접어서)에 C4의 네 문장이 이 순서로 있고 「## 3.1」 앞이다. 「걸린 테스트 이름과 이유를 `summary`에 적는다」가 있고 「이유를 원본에 적는다」가 없다. 5절의 대체 길 문장(C4 「고치지 않는 것」의 첫 문장 셋)이 글자 그대로 있다 | red(대체 길 문장은 보호) |
| transcription U15 | `tester.md` 소스(공백을 접어서)에 C5-1의 글머리표 한 줄과 C5-2의 네 문장이 이 순서로 있다. C5-2는 「**산출은 작업 폴더에 남긴 테스트 파일입니다.**」 뒤, 「반환에 넣는 것은 넷입니다.」 앞이다. 「예외는 하나입니다」가 없는 옛 글머리표 줄(`… *.spec.ts`).`로 끝나는 줄)이 없다 | red |
| transcription U16 | 두 역할 문서 소스에 이웃 capability id를 백틱 친 글자(`` `<id>` `` — 자기 capability 제외)와 `\b(unit|ui|integration|e2e)-(red|green)\b`가 새로 생기지 않았다 — 지금도 없다 | (보호 단언) |

`HOW(a, s)` · `TOOLLESS_1` 등은 테스트가 C1의 글자로 직접 만든다. 함수로 만들어 함수와 견주지 않는다
(U13만 예외 — 문서가 코드와 같은 글자인지 보는 것이 목적이다).

### ui

없다. 화면 컴포넌트 · props · test-id가 이 변경에 없다.

### integration — `tooling/validators/generation-failure.test.mjs`

함께 도는 것: 단계 안내 CLI(`tooling/briefing/cli.mjs`: 프로파일 읽기 → 실제 `capabilities/` 읽기 →
`buildStepBriefing` → `hasExecOriginal` · `transcriptionLines` → 표준 출력), 생성기(소스 → 임시 폴더의
`.claude/agents/`).

| id | 시작점 · 행동 | 단언 | 도착 때 (예상) |
|---|---|---|---|
| I95 | `test.unit`을 선언한 프로파일로 `cli.mjs change unit-red --profile <p> --run r1` | 종료 코드 0. 표준 출력의 `agent: test-runner` 줄 다음 세 줄이 `EXEC_1` · `EXEC_2` · `HOW('test-runner','unit-red')`이다. `READ_ONLY_LINE`이 없다. 「돌리는 법」 줄이 있다 | red |
| I96 | 명령이 없는 프로파일(`evidenceRepo`)로 `change review` · `change requirements` · `change commit` | review: `READ_ONLY_LINE` 다음 줄이 `HOW('review','review')`. requirements: `TOOLLESS_LINES` 두 줄 다음이 `HOW('discussion','requirements')`. commit: `MEMORY_WRITES_LINE` 다음이 `HOW('git-operator','commit')`. 종료 코드 0 | red |
| I97 | 세 계층 명령을 선언한 프로파일로 `change final-verification` | `EXEC_1` · `EXEC_2` · `HOW('test-runner','final-verification')`가 있고 `READ_ONLY_LINE`이 없다. 명령 없는 프로파일에서는(기존 I29) `READ_ONLY_LINE` 다음이 `HOW`다 | red |
| I98 | `generate.mjs --into <임시 폴더>` | 낸 `.claude/agents/test-runner.md`에 C4의 네 문장, `tester.md`에 C5-2의 네 문장이 있다(공백을 접어서) | green — `logic`이 소스를 이미 고쳤다. 생성 경로의 보호 단언 |
| I99 | `record-cli.mjs`로 `change review review-findings recorded --summary s --artifact .harness/runs/r1/return-review.md` (그 파일을 만들지 않는다) | 종료 코드 0. 증거 파일에 그 `artifact` 경로가 그대로 적혔다 | green — 수용 기준 7의 보호 단언 |

기존 I22 · I29 · I59 · I60은 고치지 않고 그대로 통과해야 한다. I22 · I29의 `READ_ONLY_LINE` ·
`TOOLLESS_LINES` · `MEMORY_WRITES_LINE` 단언은 명령 없는 프로파일이라 바뀌지 않는다.

I95 · I97의 프로파일은 `execFixture`처럼 명령을 선언한 임시 프로파일이다. 그 밖의 검사를 통과하는
최소 모양은 테스트 설계가 기존 픽스처에서 맞춘다.

### e2e — `tooling/validators/mirror.e2e.test.mjs`

시작점: 이 저장소에서 역할을 부르는 실행 환경이 읽는 파일 — 커밋된 생성물. 생성기를 돌리지 않는다.

| id | 읽는 것 | 단언 | 도착 때 (예상) |
|---|---|---|---|
| E19 | `.claude/agents/test-runner.md` | C4의 네 문장이 이 순서로 있다. 「이유를 `summary`에 적는다」가 있고 「이유를 원본에 적는다」가 없다. 대체 길 문장(「**도구가 원본을 「쓰지 못했다」고 하면**」으로 시작하는 문장 셋)이 그대로 있다 | red — 재생성 전 |
| E20 | `.claude/agents/tester.md` | C5-1의 글머리표와 C5-2의 네 문장이 있다. 백틱 친 `specification`이 없다. `.codex/agents/tester.md`가 소스 경로를 담는다 | red — 재생성 전 |

기존 E8 – E12 · E18은 고치지 않고 그대로 통과해야 한다. E19 · E20은 `e2e-implementation`이
`npm run generate`를 돌린 뒤에만 green이 된다. 그 전에 생성물을 손으로 고쳐 green을 만들지 않는다.

### 수용 기준과 계층

| 수용 기준 | 보는 곳 |
|---|---|
| 1 | U1 – U3 · U13(코드와 운영 문서가 같은 글자) · I96(안내가 그 글자를 낸다) |
| 2 | U4 – U12 · I95 – I97 |
| 3 | U14 · I98 · E19 |
| 4 | U15 · U16 · I98 · E20 |
| 5 | 문서화 단계 — `documentation-impact`. README 표는 기존 「결정 기록 표」 검사가 본다 |
| 6 | 기존 테스트 전부(이 계약으로 고칠 기존 테스트는 없다) · `e2e-implementation`의 `--check` · `final-verification` |
| 7 | I99 · 기존 I60 |
| 8 | 판정 단계가 diff로 본다. U16이 역할 문서의 일부를 본다 |

## 계층 해당 여부 판정

### 화면 계층 — 해당 없음

`.agent-harness/profile.yaml`에 `commands.test.ui`가 없고 `testing.layers`에 `ui`가 없으며 `packs: []`다.
바뀌는 것은 CLI의 표준 출력과 문서 · 생성물 파일이다.

### 통합 계층 판정 — 해당 있음

두 질문 모두 참이다.

1. **관찰 지점이 둘 이상의 실제 모듈 또는 프로세스 경계 뒤에 있고 unit이 그 경로를 보지 못하는가 —
   참.** 수용 기준 2의 관찰 지점은 `npm run step`의 표준 출력이다. 실행 출력 두 줄이 나오는지는
   프로파일 파일을 읽은 `commands`가 `buildStepBriefing`의 `command`(`commandFor`)와 `rerun`으로 흘러
   `hasExecOriginal`에 닿아야 정해진다. 단위 테스트는 안내 객체를 손으로 만들어 넘기므로 CLI의 프로파일
   읽기 → 안내 → 렌더 경로를 보지 못한다. `step.mjs:495-510` · `:698` · `:707` · `:1043-1094`와
   지금의 `cli.mjs change unit-red --profile .agent-harness/profile.yaml` 출력을 보고 확인했다.
2. **통합 계층에 배정한 파일이 이 변경이 바꾸는 값 · 동작을 이미 단언하는가 — 참.**
   `generation-failure.test.mjs`의 I22(`:736-748`)와 I29(`:850-866`)가 실제 선언으로 CLI를 돌려 역할 아래
   줄(`READ_ONLY_LINE` · `TOOLLESS_LINES` · `MEMORY_WRITES_LINE`, `:546-549` · `:848`)을 단언한다. 이 변경은
   그 줄 다음에 줄을 더하고 「돌리는 법」 있는 단계에서 `READ_ONLY_LINE`을 바꾼다. 그 파일에서
   `READ_ONLY_LINE` · `TOOLLESS` · `MEMORY_WRITES`를 검색해 확인했다.

### E2E 계층 판정 — 해당 있음

1. **관찰 지점이 사용자가 시작하는 자리부터 최종 결과까지 간 끝에 있고 앞 계층이 그 끝을 보지
   못하는가 — 참.** 수용 기준 3 · 4 · 6의 끝은 실행 환경이 역할을 띄울 때 읽는 커밋된
   `.claude/agents/test-runner.md` · `tester.md`다. unit은 소스를, integration은 임시 폴더에 낸 생성물을
   읽는다. 소스만 고치고 재생성을 빠뜨린 상태는 이 계층과 `--check`만 잡는다.
2. **E2E 계층에 배정한 파일이 이 변경이 바꾸는 값을 단언하거나 그것이 읽는 입력이 달라지는가 — 참.**
   `mirror.e2e.test.mjs`의 E8 · E9 · E12(`.claude/agents/test-runner.md`), E10 · E11 · E18
   (`.claude/agents/tester.md`)이 이 변경으로 본문이 바뀌는 두 생성물을 읽는다. 그 파일에서 `tester` ·
   `test-runner`를 검색해 확인했다.

변경 파일에 `capabilities/**`와 `.claude/**`가 들어 프로파일의 `e2eExemptPaths` 밖이다(면제와 무관하게
위 두 질문으로 해당 있음이다).

## documentation-impact

판정: **required.** 옮겨 적기의 통제(모양) · 단계 안내의 줄 · 두 역할의 증거 원본 규칙이 바뀐다.

| 문서 | 무엇을 | 단계 |
|---|---|---|
| `docs/adr/0082-role-return-transcription.md` (새 파일) | 아래 「ADR-0082가 담을 것」. 머리말 형식은 ADR-0077을 따른다 | `documentation` |
| `README.md` | ADR 표의 0081 행 아래에 0082 행 (아래 글자) | `documentation` |
| `docs/adr/0076-readonly-role-memory.md` | 결정 3의 줄 표 아래에 한 줄 — 세 줄의 글자는 그대로이고 그 아래 「옮겨 적을 때」 줄이 더해졌으며, 「돌리는 법」이 있는 단계의 `readOnly` 줄은 ADR-0082가 바꿨다. 다른 본문은 고치지 않는다 | `documentation` |
| `docs/adr/0077-test-run-tool.md` | 대가의 첫 항목 끝에 한 줄 — 그 옮겨 적기도 ADR-0082의 모양을 따른다. 다른 본문은 고치지 않는다 | `documentation` |
| `capabilities/test-execution/README.md` | 「최종 검증은 …」 문단 뒤에 한 문장 — 세 증거의 원본은 도구가 남긴 실행 출력으로 충분하고 해석은 기록의 `summary`에 둔다(ADR-0082). 표의 red 증거 행 「실패 테스트명과 실패 메시지를 기록합니다」는 그대로 둔다(기록의 `summary`에 남는다) | `documentation` |
| `capabilities/test-design/README.md` | 입출력 표 `changed-files` 행 「작성하거나 수정한 테스트 파일을 기록합니다.」 뒤에 「원본은 실행 폴더 아래의 파일입니다(ADR-0082).」 | `documentation` |
| `docs/operations.md` §1.4.2 | C3. **`logic` 단계가 이미 쓴다.** 문서화 단계는 있는지만 확인하고 고치지 않는다 | `logic` |
| `capabilities/test-execution/agents/test-runner.md` · `capabilities/test-design/agents/tester.md` | C4 · C5. **생성기의 입력이라 `logic` 단계가 이미 고친다.** 문서화 단계는 확인만 한다 | `logic` |

README 행의 글자:

```markdown
| [ADR-0082](docs/adr/0082-role-return-transcription.md) | 쓰기 도구가 없는 역할의 반환은 부른 쪽이 정해진 모양(첫 줄 · 본문 그대로 · 끝의 「덧붙인 것」 절 · `return-<단계 id>.md`)으로 옮겨 적고, 테스트 실행 역할의 원본은 `npm run exec`의 실행 출력으로 충분합니다. 모양은 검사하지 않습니다. |
```

### ADR-0082가 담을 것

실행 폴더(`.harness/`)는 커밋되지 않으므로 아래 사실을 ADR 본문이 스스로 담는다. 근거는 이 계약의
「결정에서 넘어온 것」이다.

- 머리말: 상태 채택 · 날짜 2026-12-14 · 다루는 축(증거 원본 · 단계 안내 · 역할 문서) · 관련(ADR-0018 ·
  ADR-0052 · ADR-0075 · ADR-0076 · ADR-0077 · ADR-0079).
- **맥락**: 원본이 필요한 증거를 역할이 파일로 남기지 못하는 역할(도구 없음 · 읽기 전용 · 쓰기가
  거부된 역할)과 그 반환을 부른 쪽이 옮겨 적는다는 지금의 규칙. 네 실행이 네 모양으로 한 것과 판정
  역할이 부른 쪽의 덧붙임을 지적한 일. 기록 명령은 경로가 비었는지만 본다는 것. 테스트 작성 역할은
  쓰기 도구가 있는데 문서가 원본 자리를 말하지 않아 테스트 파일을 가리켰다는 것. 결정은 요청자가
  2026-12-14에 했다.
- **결정**: (1) C0의 모양 — 이름 · 첫 줄 · 본문 그대로 · `## 덧붙인 것` · 같은 파일을 가리킴. 단일 출처는
  `docs/operations.md` §1.4.2이고 단계 안내가 역할 아래 줄로 그 글자를 보인다. (2) 테스트 실행 역할의 세
  증거는 실행 출력이 원본이고 해석은 `summary`, 한 줄에 다 들어가지 않으면 반환을 옮겨 적어 두 번째
  원본으로. 「돌리는 법」이 있는 단계의 안내 줄이 그렇게 말한다. (3) 테스트 작성 역할의 `changed-files`
  원본은 실행 폴더 아래 파일이고 쓰기 경계의 예외다. 계약과 다르게 쓴 것은 가정이 아니라 어긋남이다.
  (4) 검증은 모양을 보지 않는다.
- **버린 대안**(넷 다 까닭과 함께):
  - B 표준 입력으로 받아 도구가 쓴다 — 도구가 받는 글도 부른 쪽이 준 글이라 「그대로인가」는 여전히
    모르고, 옮기는 수고도 같다. 얻는 것(이름 · 덮어쓰기 방지 · 해시)은 실제로 문제가 된 일이 없다.
    본문을 표준 입력으로 넘기는 모양이 권한 확인에 걸리는지 시험하지 않았다.
  - C 역할에 실행 폴더에만 쓰는 쓰기 도구를 준다 — `readonly`를 내려야 하고(ADR-0007) 「실행 폴더에만」을
    강제할 수단이 생성물에 없다. ADR-0076 · ADR-0077이 같은 대안을 이미 버렸다. 요구사항 역할은 도구가
    없는 것이 설계다.
  - D 원본을 요구하지 않는다 — 판정 · red 확인 · 완결성 검사의 근거를 나중에 다시 볼 수 없게 된다
    (ADR-0018 · ADR-0077).
  - E 실행 환경의 대화 기록에서 도구가 반환을 뽑는다 — 「그대로」를 기계로 확인할 수 있는 길이지만
    기록의 자리와 모양은 실행 환경의 문서화되지 않은 내부 사항이고 한 실행 환경에서만 선다. **옮겨 적은
    원본이 반환과 달라 판정이 틀리는 일이 실제로 생기면 다시 본다.**
- **대가**: 「반환 그대로인가」는 여전히 확인할 수 없다 — 모양은 정직한 덧붙임을 가려 줄 뿐 옮기다
  빠뜨리거나 바꾼 것을 잡지 못한다. 옮겨 적는 수고와 컨텍스트(반환 본문이 쓰기 호출 입력으로 한 번 더
  실린다)가 그대로다. 규칙을 지켰는지는 사람이 본다. 테스트 실행 역할의 red 판정 근거는 보통 `summary`
  한 줄이다(길면 옮겨 적기로 남긴다). 읽기 전용 샌드박스에서 도구가 원본을 못 쓰면 옮겨 적기가 남는다.
- **다시 볼 조건**: 옮겨 적은 원본이 반환과 달라 판정이 틀린 실행이 나오면 E(또는 C)를 본다. 모양을 어긴
  원본이 되풀이되면 검증이 첫 줄을 보는 길을 본다. 다른 쓰기 역할이 증거 원본을 엉뚱한 자리에 남긴
  기록이 나오면 그 역할 문서에 같은 자리 문장을 더한다.
- **ADR-0076 · ADR-0077과의 관계**: 0076이 정한 세 종류의 줄은 글자 그대로 남고, 그 아래에 「옮겨 적을 때」
  줄이 더해진다. 「돌리는 법」이 있는 단계의 `readOnly` 줄만 실행 출력 두 줄로 바뀐다. 0077이 도구가
  원본을 남기게 한 것을 테스트 실행 역할의 세 증거에서 「그것으로 충분하다」는 규칙으로 삼는다. 0077
  대가의 대체 길(읽기 전용 샌드박스)은 그대로이고, 그때의 옮겨 적기도 이 모양을 따른다. 두 ADR이 버린
  「쓰기 도구를 준다」를 이 ADR도 버린다.

낡지 않는 것으로 확인한 문서: `capabilities/review/agents/review.md:101` ·
`capabilities/requirements/agents/discussion.md:96` · `capabilities/rollout/agents/rollout-operator.md:137-139` ·
`capabilities/investigation/agents/investigator.md:94-95`(모두 「부른 쪽이 그대로 옮겨 적는다」만 말하고
여전히 사실이다 — 모양은 부른 쪽이 읽는 곳이 갖는다), `capabilities/implementation/agents/implementation.md`
(C8의 확인), `docs/vocabulary.md`(통제 어휘가 늘지 않는다 — `옮겨 적음`은 kind도 status도 아니다),
`docs/walkthrough.md`(「옮겨 적」 검색 0건) · `docs/consumer-profile.md`(273행의 「옮겨 적지 않는다」는 버전
선언 이야기라 무관), `README.md`의
206행 부근(도구가 원본과 종료 코드를 남긴다 — 그대로 사실).

## 시각 확인

해당하지 않는다. 화면이 바뀌지 않는다.

## 가정과 미해결

- **가정 — 머리 줄에 옮긴 사람은 적지 않는다.** 요구사항은 「누구의 반환을 언제」라고 했다. 옮기는
  쪽은 언제나 부른 쪽이라 적지 않았다.
- **가정 — 날짜는 날까지만.** 같은 날 같은 단계를 다시 옮기면 파일 이름의 번호가 가른다.
- **가정 — 안내의 「옮겨 적을 때」 줄은 날짜를 자리표시로 둔다.** 안내는 언제 옮길지 모른다.
- **가정 — 「돌리는 법」이 있으면 실행 출력이 원본이 된다고 본다.** 실행 환경이 도구를 막아 원본이
  없을 수 있다 — 그 경우는 `EXEC_2`가 말한다.
- 미해결 — 없음. 위임 항목은 C8에서 모두 정했다.

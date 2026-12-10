# 계약: 프로파일 명령을 돌리고 원본과 종료 코드를 남기는 도구 (`npm run exec`)

- 흐름: `change` · run `2026-12-10-test-run-tool`
- 요구사항: `requirements` 단계가 낸 작업 스펙이다(완결성 `passed`, 추론 없음). 그 파일은
  커밋되지 않으므로 수용 기준 열하나를 아래 「요구사항」에 옮겨 적었다.
- 근거: 테스트 실행 역할은 쓰기 도구가 없고(ADR-0076) 리다이렉트 · `;` · `&&` · `$?` 같은 셸
  모양은 실행 환경의 권한 확인에 걸리기 쉽다. 그래서 실행 출력 원본이 파일로 남지 않거나, 종료
  코드를 러너 요약 글에서 추론해 옮기는 일이 생긴다. 새 결정은 ADR-0077에 적는다.
- 앞선 계약과의 관계: [`step-briefing-gaps.md`](step-briefing-gaps.md)의 C11(`recordSelectors`)이
  정한 「안내가 고른 프로파일과 실행을 명령에 붙인다」를 새 줄에도 쓴다. 그 계약의 줄과 글자는
  바꾸지 않는다. `docs/specs/`의 다른 문서는 고치지 않는다.

## 요구사항

1. 프로파일에 있는 키(예: `test.unit`)로 도구를 부르면 프로파일의 명령이 그대로 실행되고, 표준
   출력 · 표준 오류가 합쳐진 원본이 `.harness/runs/<runId>/` 아래 파일에 남으며, 표준 출력 끝에
   돌린 명령 · 종료 코드 · `--artifact`에 그대로 쓸 수 있는 원본 경로 · 걸린 시간이 정해진 줄로
   한 묶음 나온다. 호출은 셸 리다이렉트나 이어 붙인 명령 없이 `npm run … -- …` 한 줄이다.
2. 돌린 명령이 0이 아닌 코드로 끝나도 도구는 원본을 남기고 결과를 알린 뒤 종료 코드 0으로
   끝나며, 알린 줄의 종료 코드는 돌린 명령의 실제 종료 코드와 같다.
3. 키 없음 · 모르는 키(이때 프로파일에 있는 키를 알림) · 실행을 정할 수 없음 · 원본 파일 쓰기
   실패 · 명령 기동 실패에서는 도구가 이유를 말하고 0이 아닌 코드로 끝난다. 프로파일이 선언하지
   않은 임의 명령은 실행되지 않는다.
4. 원본 파일 머리에 돌린 명령 · 시작 시각이, 끝에 종료 코드가 적혀 있다. `--name`으로 이름을 줄
   수 있고 주지 않으면 도구가 정한다. 같은 이름의 파일이 이미 있으면 덮어쓰지 않고 번호를 붙인
   새 이름으로 쓰며, 앞 파일의 내용은 바뀌지 않는다.
5. 대상별 명령 키에서 대상을 고르지 않으면 있는 대상을 알리고 명령을 돌리지 않으며, 대상을
   고르면 해당 대상의 명령이 돌아간다.
6. `--profile` · `--run`이 단계 안내 · 기록 명령과 같은 함수(`evidenceRoot` · `resolveRun`)로
   풀린다.
7. 테스트 실행 단계의 `npm run step` 출력의 「돌릴 명령」 자리에 도구 호출 한 줄이 안내가 고른
   `--profile` · `--run`과 함께 찍히고, 프로파일의 원래 명령도 그대로 보인다.
8. 테스트 실행 역할 문서에 네 가지(테스트는 이 도구로 돌린다 · 종료 코드는 도구가 알린 줄에서
   읽는다 · `artifact`에는 도구가 알린 경로를 적는다 · 도구를 쓸 수 없으면 그 사실과 대신 한 것을
   반환에 적는다)가 들어 있고 이웃 capability 이름이 없으며, `npm run generate` 재생성 결과가
   커밋된 `.claude/` · `.codex/` 생성물과 일치한다.
9. `docs/adr/`의 0077이 결정 · 버린 길 셋 · 대가 셋 · 다시 볼 조건 · 다음 일(status 대조)을
   담고, README의 ADR 표와 README · `docs/operations.md`의 명령 설명에 새 명령이 더해져 있다.
10. 새 도구의 테스트가 프로파일의 `test.unit` · `test.integration` · `test.e2e` 명령으로
    통과한다(회귀 포함).
11. `tooling/` 코드와 테스트에 이력 서술 · PR 번호 · 결정 이유 주석이 없고, `docs/**/*.md` ·
    `README.md` · `tooling/**/*.mjs`에 리뷰 봇 업체 이름이 없다.

하지 않는 것: 증거 기록의 자동화(red 판정과 `npm run record`는 역할과 부른 쪽의 일이다), 종료
코드와 기록된 `status`의 대조(ADR-0077에 다음 일로만 적는다), 다른 역할(구현 · 테스트 작성)
문서의 변경, 소비 저장소 프로파일의 변경.

## 제약

구현 · 테스트 · 문서화 단계가 모두 지킨다.

- `tooling/` 코드와 테스트에 이력 서술 · PR 번호 · 결정 이유 문단을 주석으로 쓰지 않는다. 함수당
  많아야 한 줄 설명, 코드만으로 알 수 없는 함정 한 줄, 객체 모양을 알리는 타입 줄만 쓴다.
- 문서(`docs/**/*.md` · `README.md`)와 `tooling/**/*.mjs`에 리뷰 봇 업체 이름을 적지 않는다.
- 역할 문서는 이웃 capability의 이름을 적지 않는다(백틱으로 감싼 id — `npm run validate`가
  본다).
- `.claude/` · `.codex/`는 손으로 고치지 않는다. 소스를 고치고 `npm run generate`로 갱신한다.
- **`npm run generate`는 E2E red를 확인한 뒤, `e2e-implementation` 단계에서만 돌린다**
  (「단계별 분할」).
- git commit · push는 흐름의 Git 단계에서 사람이 부른다. 그 앞 단계는 하지 않는다.

## 무엇이 바뀌는가

| 곳 | 지금 | 바뀐 뒤 |
|---|---|---|
| npm 스크립트 | `step` · `record` · `reviews` · `init` | `exec`가 더해진다 (C1) |
| `tooling/briefing/` | 명령을 돌리는 코드가 없다 | `exec.mjs`(순수) · `exec-cli.mjs`(부수효과) (C2 – C9) |
| 단계 안내 「돌릴 명령」 | 프로파일의 명령과 `commandKey` 줄 | 그 아래에 「돌리는 법」 줄과 설명 한 줄 (C10 · C11) |
| 단계 안내 「다시 돌릴 명령」 | 계층별 명령 | 돌릴 계층마다 「돌리는 법」 줄 (C11) |
| 테스트 실행 역할 문서 | 명령을 그대로 돌리고 러너가 남긴 파일을 원본으로 본다 | 도구로 돌리고 도구가 알린 줄 · 경로를 쓴다 (C12) |
| 생성물 | `.claude/agents/test-runner.md` 본문 | C12를 따라 바뀐다 (C13) |

증거 어휘 · 스키마 · 흐름의 단계 · 생성기 코드 · `capability.yaml` · 기록 명령 · 슬래시 커맨드
목록(`TOOL_COMMANDS`)은 바뀌지 않는다.

화면이 없다. 컴포넌트 · props · API 스키마 · 측정 이벤트는 이 변경에 없다(요구사항의
`measurement`가 「없음」). 이 저장소에는 `tsconfig`도 TypeScript 소스도 없어 타입 계약 파일을
두지 않는다(기존 `docs/specs/`의 규약과 같다). 고정하는 것은 아래의 함수 입출력 · 문자열 · 종료
코드다.

## 고정하는 계약

### C1. 이름과 인자

```text
npm run exec -- <명령 키> [--target <대상>] [--name <이름>] [--profile <경로>] [--run <runId>]
```

- `package.json`의 `scripts.exec`는 `node tooling/briefing/exec-cli.mjs`다.
- `<명령 키>`는 프로파일 `commands`의 키다(`test.unit` 등). 위치 인자는 이것 하나뿐이다.
- `--target <대상>`은 그 키의 `targets` 아래 이름이다(ADR-0042). 한 번에 대상 하나를 돌린다.
- `--name <이름>`은 원본 파일의 이름 줄기다(C6).
- `--profile <경로>`는 여러 번 줄 수 있고 `profileArgs`가 모은다. `--run <runId>`는 하나다.
  둘의 뜻은 단계 안내 · 기록 명령과 같다(C3).
- 그 밖의 `--`로 시작하는 인자는 모르는 옵션이다. 프로파일의 명령에 인자를 덧붙이는 길은 없다
  (ADR-0042 「인자를 받는 명령」과 같다).

이름을 `exec`로 한 까닭: `run`은 `npm run run -- … --run …`으로 같은 낱말이 세 번 겹친다.
`exec`는 기존 스크립트 이름 · 문서의 명령 이름과 겹치지 않는다(저장소 검색 0건).

### C2. 모듈과 책임 경계

| 파일 | 책임 | 부수효과 |
|---|---|---|
| `tooling/briefing/exec.mjs` | 인자 해석 · 명령 고르기 · 이름 정하기 · 머리 · 꼬리 · 결과 묶음 · 거절 문장을 만든다 | 없다. `node:` 모듈도 다른 `tooling/` 모듈도 불러오지 않는다 |
| `tooling/briefing/exec-cli.mjs` | 인자를 읽고, 프로파일과 실행을 풀고, 파일을 만들고, 명령을 띄우고, 찍고, 종료 코드를 정한다 | 전부 여기 있다 |
| `tooling/briefing/step.mjs` | 안내에 「돌리는 법」 줄을 낸다. `commandFor`를 export한다 | 없다 |

`exec-cli.mjs`는 판정 · 문자열 조립을 스스로 하지 않는다. `exec.mjs`의 결과를 받아 파일 · 프로세스 ·
표준 출력에 옮길 뿐이다. `exec.mjs`는 `step.mjs`를 불러오지 않는다(`step.mjs`가 `exec.mjs`를
불러온다).

### C3. 프로파일 · 실행 · 명령을 푸는 길 (`exec-cli.mjs`)

기록 명령(`record-cli.mjs`)과 같은 함수를 같은 순서로 쓴다. 따로 계산하지 않는다.

1. `profileArgs(args)` → `paths` · `used`. (경로가 없거나 값이 빠지면 그 함수가 2로 끝낸다.)
2. `parseExecArgs(args, used)` (C4).
3. `loadProfiles(paths)` → `commandFor({ commandKey: key }, profiles)` → `selectCommand(found,
   target)` (C5). `commandFor`는 `step.mjs`가 지금 가진 함수 그대로이고 export만 더한다. 단계
   안내가 보여 주는 명령과 도구가 돌리는 명령이 같은 함수에서 나온다.
4. `artifactStem({ key, target, name })` (C6).
5. `base = evidenceRoot(paths)` → `run = resolveRun(flags.run, base)`. `run.ambiguous`이거나
   `run.runId`가 없으면 돌리지 않는다. `runId`는 기록 명령과 같은 정규식
   `^[A-Za-z0-9][A-Za-z0-9._-]*$`을 통과해야 한다.
6. 원본 폴더는 `join(base, '.harness', 'runs', runId)`다. 없으면 만든다(`recursive`).
7. 명령의 작업 폴더는 `resolve(base, cwd ?? '.')`다 — 프로파일이 있는 저장소의 뿌리 기준이다.

1 – 5에서 걸리면 파일을 만들지 않고 명령도 띄우지 않는다.

### C4. `parseExecArgs` — `tooling/briefing/exec.mjs`

```js
/**
 * @param {string[]} args
 * @param {Set<number>} [used] 이미 쓰인 인자 자리(`--profile`과 그 값)
 * @returns {{key: string, target?: string, name?: string, run?: string} | {error: string, detail?: string}}
 */
export function parseExecArgs(args, used)
```

- 값 옵션은 `--target` · `--name` · `--run`이다. 값이 없거나 `-`로 시작하면
  `{ error: 'missing-value', detail: '<옵션>' }`.
- 같은 옵션을 두 번 주면 뒤의 것이 남는다.
- `used`의 자리는 건너뛴다. `used`가 없으면 빈 집합으로 본다.
- 남은 인자 가운데 `--`로 시작하는 것이 있으면 `{ error: 'unknown-option', detail: '<인자>' }`.
- 위치 인자가 없으면 `{ error: 'missing-key' }`, 둘 이상이면
  `{ error: 'extra-argument', detail: '<둘째 인자>' }`.
- 오류를 보는 순서는 위에 적은 순서다(`missing-value` → `unknown-option` → `missing-key` →
  `extra-argument`).
- 주지 않은 옵션은 키 자체를 두지 않는다. `args`가 배열이 아니면 `{ error: 'missing-key' }`다.
  던지지 않는다.

### C5. 명령 고르기 — `tooling/briefing/exec.mjs`

```js
/**
 * @param {Array<{kind?: string, commands?: object}>} profiles
 * @returns {string[]} 돌릴 수 있는 명령 키. 정렬돼 있고 겹치지 않는다
 */
export function commandKeys(profiles)

/**
 * @param {{key: string, command: string|null, cwd?: string, from?: string, targets?: Array<{name: string, command: string|null, cwd?: string}>}|null} found `commandFor`의 반환
 * @param {string} [target]
 * @returns {{key: string, command: string, cwd?: string, target?: string, from?: string} | {error: string, key?: string, target?: string, targets?: string[]}}
 */
export function selectCommand(found, target)
```

`commandKeys`: `kind`가 `repository` 또는 `domain`인 프로파일의 `commands`에서, 값이 비어 있지 않은
문자열 `command`를 갖거나 `targets`가 하나라도 있는 키만 모은다. `profiles`가 배열이 아니면 `[]`다.

`selectCommand`는 위에서부터 먼저 맞는 것 하나를 낸다.

| 순서 | 조건 | 반환 |
|---|---|---|
| 1 | `found`가 없거나, `found.command`가 falsy이고 `found.targets`가 없다 | `{ error: 'unknown-key', key }` (`found`가 없으면 `key`도 없다) |
| 2 | `target`을 줬고 `found.targets`에 그 이름이 없다 | `{ error: 'unknown-target', key, target, targets: [이름…] }` — 대상이 하나도 없는 키면 `targets: []` |
| 3 | `target`을 줬고 그 대상의 `command`가 문자열이 아니다 | `{ error: 'empty-target', key, target }` |
| 4 | `target`을 줬다 | `{ key, command: <대상의 command>, target, from }` + 대상이 `cwd`를 가졌으면 `cwd` |
| 5 | `target`을 주지 않았고 `found.command`가 있다 | `{ key, command: found.command, from }` + `found.cwd`가 있으면 `cwd` |
| 6 | `target`을 주지 않았고 기본 명령 없이 대상만 있다 | `{ error: 'target-required', key, targets: [이름…] }` |

- `targets`의 이름 순서는 프로파일이 선언한 순서다.
- 대상은 키의 `cwd`를 물려받지 않는다. 단계 안내가 대상 줄에 보이는 것(그 대상의 `cwd`)과 같다.
- 기본 명령과 대상을 둘 다 가진 키에서 대상을 고르지 않으면 기본 명령이 돈다(5번). 대상만 가진
  키에서만 「고르라」고 한다(6번).
- 없는 값의 키(`cwd` · `target`)는 두지 않는다. 두 함수 모두 던지지 않고 입력을 바꾸지 않는다.

`commandFor`(`tooling/briefing/step.mjs`)는 시그니처 · 반환 · 동작이 바뀌지 않는다. `export`만
붙는다.

### C6. 원본 파일의 이름 — `tooling/briefing/exec.mjs`

```js
/**
 * @param {{key: string, target?: string, name?: string}} input
 * @returns {{stem: string} | {error: 'bad-name', detail: string}}
 */
export function artifactStem(input)

/** @param {string} stem @param {number} attempt 1부터 @returns {string} */
export function artifactFileName(stem, attempt)
```

`artifactStem`:

- `name`을 줬으면: 끝의 `.txt` 하나를 떼고, 남은 것이 `^[A-Za-z0-9][A-Za-z0-9._-]*$`에 맞으면
  그것이 줄기다. 맞지 않으면(빈 값 · 경로 구분자 · `..` 시작 · 그 밖의 글자)
  `{ error: 'bad-name', detail: <준 값> }`.
- `name`을 주지 않았으면 기본 줄기는 `<key>`이고, 대상을 골랐으면 `<key>.<target>`이다. 거기서
  `[A-Za-z0-9._-]` 밖의 글자는 하나씩 `-`로 바꾸고, 첫 글자가 영문 · 숫자가 아니면 앞에 `run-`을
  붙인다. 예: `test.unit` → `test.unit`, `test.e2e` + `ios` → `test.e2e.ios`.

`artifactFileName`: `attempt`가 1 이하면 `<stem>.txt`, 2 이상이면 `<stem>-<attempt>.txt`다.
확장자는 언제나 `.txt`다.

번호 붙이는 규칙(`exec-cli.mjs`): `attempt`를 1부터 하나씩 올리며 **배타 생성**(`wx`)으로 연다.
이미 있다(`EEXIST`)면 다음 번호로 간다. 다른 오류면 쓰기 실패다(C9). 그래서 있는 파일은 열리지도
않고, 새 파일은 비어 있는 가장 작은 번호를 받는다 — `test.unit.txt` → `test.unit-2.txt` →
`test.unit-3.txt`. 번호는 이름을 준 때에도 같은 규칙으로 붙는다(`unit-red.txt` →
`unit-red-2.txt`).

### C7. 원본 파일의 머리와 꼬리 — `tooling/briefing/exec.mjs`

```js
/** @param {{command: string, key: string, target?: string, cwd?: string, startedAt: string}} input @returns {string} */
export function renderArtifactHead(input)

/** @param {{code: number} | {signal: string} | {spawnError: string}} outcome @returns {string} */
export function renderArtifactTail(outcome)
```

머리(마지막은 빈 줄 하나다):

```text
# 명령: <command>
# 키: <key>
# 대상: <target>
# 작업 폴더: <cwd>
# 시작: <startedAt>

```

- `# 대상:` 줄은 대상을 골랐을 때만, `# 작업 폴더:` 줄은 그 명령이 `cwd`를 선언했을 때만 있다.
  줄 순서는 위와 같다.
- `<command>`의 줄바꿈은 공백 하나로 보인다(돌리는 문자열은 그대로다). 결과 묶음(C8)도 같다.
- `<startedAt>`은 명령을 띄우기 직전의 `new Date().toISOString()`이다(UTC, `…Z`).

꼬리는 **파일의 마지막 줄**이다. 출력이 줄바꿈으로 끝났는지 알 수 없으므로 줄바꿈 하나를 먼저
쓴다 — 꼬리 앞에 빈 줄이 하나 있을 수 있다.

| `outcome` | 반환 |
|---|---|
| `{ code: 3 }` | `"\n# 종료 코드: 3\n"` |
| `{ signal: 'SIGKILL' }` | `"\n# 종료 코드: 없음 (신호 SIGKILL)\n"` |
| `{ spawnError: '…' }` | `"\n# 기동 실패: <첫 줄>\n"` |

머리와 꼬리 사이는 돌린 명령의 표준 출력과 표준 오류가 **쓰인 순서대로** 섞인 것이다. 도구가 그
사이를 고치거나 자르지 않는다. 꼬리가 없는 파일은 끝나지 않은(중간에 끊긴) 실행이다.

쓰는 법(`exec-cli.mjs`): 배타 생성으로 연 파일 기술자에 머리를 쓰고, 같은 기술자를 자식의 표준
출력과 표준 오류로 넘기고(표준 입력은 닫는다), 자식이 끝나면 같은 기술자에 꼬리를 쓴다. 명령은
셸로 띄운다(`shell: true`) — 프로파일의 명령은 셸 문자열이다. 환경 변수는 물려받은 그대로다.
출력을 메모리에 모으지 않는다.

### C8. 결과 묶음 — `tooling/briefing/exec.mjs`

```js
/** @param {number} ms @returns {string} */
export function formatElapsed(ms)

/**
 * @param {{key: string, target?: string, command: string, cwd?: string, outcome: {code: number} | {signal: string}, artifact: string, elapsedMs: number}} input
 * @returns {string} 줄바꿈으로 이은 묶음. 끝에 줄바꿈이 없다
 */
export function renderExecReport(input)
```

`formatElapsed`: `(ms / 1000).toFixed(1) + '초'`. 음수나 숫자가 아닌 값은 `0.0초`다.

묶음의 글자를 고정한다. 값 줄은 공백 두 칸으로 들여 쓰고 `<이름>: <값>` 모양이다.

```text
실행했다 — test.unit
  돌린 명령: node --test tooling/validators/contracts.test.mjs
  종료 코드: 1
  원본: .harness/runs/2026-12-10-test-run-tool/test.unit.txt
  걸린 시간: 3.2초
```

- 첫 줄은 `실행했다 — <key>`이고, 대상을 골랐으면 `실행했다 — <key> (대상 <target>)`이다.
- 명령이 `cwd`를 선언했으면 `돌린 명령` 줄 바로 아래에 `  작업 폴더: <cwd>` 줄이 하나 더 있다.
  선언한 글자 그대로다.
- `종료 코드` 줄의 값은 자식의 종료 코드 숫자 그대로다. 신호로 끝났으면
  `  종료 코드: 없음 (신호 <신호 이름>)`이다.
- `원본` 줄의 값은 `relative(base, <파일>)`을 `/`로 이은 것이다 — `.harness/runs/<runId>/<파일
  이름>`. 기록 명령의 `--artifact`에 그대로 쓴다(운영 문서 §1.4.2의 예와 같은 모양이다). 프로파일이
  있는 저장소의 뿌리 기준이고, 부른 자리 기준이 아니다.
- 읽는 쪽이 쓸 수 있는 모양:
  `^  종료 코드: (\d+|없음 \(신호 [A-Z0-9]+\))$` · `^  원본: (\.harness/runs/[^/]+/[^/]+\.txt)$` ·
  `^  걸린 시간: \d+\.\d초$`.

**이 묶음이 도구가 표준 출력에 쓰는 전부다.** 돌린 명령의 출력은 표준 출력에 옮기지 않는다 —
원본 파일에만 있다. `npm run`이 앞에 찍는 머리 줄이 있으므로 묶음은 표준 출력의 **끝**이다.
거절과 실패의 글(C9)은 표준 오류에 쓴다.

### C9. 도구의 종료 코드와 거절 문장

```js
/**
 * @param {{error: string, detail?: string, key?: string, target?: string, targets?: string[]}} problem
 * @param {{keys?: string[]}} [known] `commandKeys`의 결과
 * @returns {string[]} 표준 오류에 쓸 줄
 */
export function describeExecRefusal(problem, known)

/** @param {{key: string, target?: string, selectors?: string}} input @returns {string} */
export function execInvocation(input)

export const EXEC_USAGE
```

`EXEC_USAGE`는 C1의 한 줄 앞에 `사용법:`을 붙인 것이다 —
`사용법: npm run exec -- <명령 키> [--target <대상>] [--name <이름>] [--profile <경로>] [--run <runId>]`.

아래에서 `<키 줄>`은 `known.keys`가 있으면 `프로파일에 있는 키: a · b · c`, 비어 있거나 없으면
`읽은 프로파일에 명령이 없다 — --profile <경로>로 프로파일을 준다`다.

| 상황 | 종료 코드 | 표준 오류 | 명령 | 원본 파일 |
|---|---|---|---|---|
| 돌렸고 원본을 남겼고 알렸다 (자식의 종료 코드 · 신호와 무관) | **0** | 없다 | 돌았다 | 머리 · 출력 · 꼬리 |
| `missing-key` | 2 | `EXEC_USAGE` · `<키 줄>` | 돌지 않는다 | 없다 |
| `extra-argument` | 2 | `인자가 너무 많다: <detail>` · `EXEC_USAGE` | 돌지 않는다 | 없다 |
| `missing-value` | 2 | `<detail> 뒤에 값이 없다.` | 돌지 않는다 | 없다 |
| `unknown-option` | 2 | `모르는 옵션: <detail>` · `EXEC_USAGE` | 돌지 않는다 | 없다 |
| `unknown-key` | 2 | `명령 키 '<key>'가 프로파일에 없다.` · `<키 줄>` | 돌지 않는다 | 없다 |
| `target-required` | 2 | `'<key>'는 대상별 명령이다. --target으로 고른다:` · 대상마다 `  <이름>` | 돌지 않는다 | 없다 |
| `unknown-target` (대상이 있는 키) | 2 | `'<key>'에 대상 '<target>'이 없다. 있는 것: a · b` | 돌지 않는다 | 없다 |
| `unknown-target` (대상이 없는 키) | 2 | `'<key>'는 대상별 명령이 아니다 — --target 없이 부른다.` | 돌지 않는다 | 없다 |
| `empty-target` | 2 | `'<key>'의 대상 '<target>'에 명령이 채워지지 않았다.` | 돌지 않는다 | 없다 |
| `bad-name` | 2 | `--name '<detail>'은 쓸 수 없다 — 영문 · 숫자 · . _ - 만 쓰고 경로를 적지 않는다.` | 돌지 않는다 | 없다 |
| 실행이 여럿이다 | 2 | `흐름이 여럿이다. --run으로 고른다:` · 실행마다 `  <runId>` | 돌지 않는다 | 없다 |
| 실행이 없다 | 2 | `흐름이 없다. 새로 시작하면 --run <runId>로 이름을 준다 (ADR-0033).` | 돌지 않는다 | 없다 |
| `runId`에 쓸 수 없는 글자 | 2 | 기록 명령과 같은 줄 | 돌지 않는다 | 없다 |
| 원본 폴더 · 파일을 만들지 못했다 · 머리를 쓰지 못했다 | 1 | `돌리지 않았다 — <원본 경로>을 쓰지 못했다` · `  <오류 글>` | 돌지 않는다 | 없거나 비어 있다 |
| 명령을 띄우지 못했다 (작업 폴더가 없다 등 — 자식이 생기지 않았다) | 1 | `돌리지 못했다 — 명령을 띄우지 못했다` · `  <오류 글>` · `  원본: <원본 경로>` | 돌지 않았다 | 머리 + `# 기동 실패:` 꼬리 |
| 돌았는데 꼬리를 쓰지 못했다 | 1 | `원본의 꼬리를 쓰지 못했다 — <원본 경로>` · `  <오류 글>` | 돌았다 | 꼬리가 없다. 결과 묶음은 표준 출력에 그대로 낸다 |

- 2는 부른 쪽이 인자 · 실행을 고쳐 다시 부르면 되는 것이고, 1은 환경이 막은 것이다. 단계 안내 ·
  기록 명령의 구분과 같다.
- 표의 `missing-key`부터 `bad-name`까지 열 줄은 `describeExecRefusal`이 만든다. 실행 · 파일 ·
  기동에 관한 줄은 `exec-cli.mjs`가 쓴다(실행에 관한 세 줄은 `record-cli.mjs`의 글자와 같다).
- 셸이 명령을 찾지 못한 것(`127`)은 기동 실패가 아니다. 셸이 떴고 종료 코드가 있다 — 0으로
  끝나고 `종료 코드: 127`을 알린다.
- 위 표의 어느 거절에서도 표준 출력에 `실행했다` 줄이 나오지 않는다.
- 보는 순서는 C3의 1 – 5다. 인자 → 키 · 대상 → 이름 → 실행.
- 도구는 판정하지 않는다. 통과 · 실패 · 오류를 가르지 않고 증거를 적지 않는다.

`execInvocation`: `npm run exec -- <key>` + (대상이 있으면 ` --target <target>`) + `selectors`
(없으면 빈 문자열). `selectors`는 `recordSelectors`의 반환처럼 앞에 공백이 붙은 문자열이다.

### C10. 단계 안내의 「돌리는 법」 줄을 고르는 함수 — `tooling/briefing/step.mjs`

```js
/**
 * @param {{key: string, command: string|null, targets?: Array<{name: string, command: string|null}>}|null} command
 * @param {{profilePaths?: string[], runId?: string}} b 안내 객체
 * @returns {string[]} 도구 호출 한 줄들. 돌릴 것이 없으면 빈 배열
 */
export function execInvocations(command, b)
```

- 기본 명령(`command.command`가 truthy)이 있으면 그 호출 한 줄, 이어서 `command`가 문자열인
  대상마다 선언 순서대로 `--target <이름>`을 단 한 줄씩이다. 명령이 채워지지 않은 대상에는 줄이
  없다.
- 각 줄은 `execInvocation({ key, target, selectors })`다. `selectors`는 `recordSelectors(b)`이고,
  `b.runId`가 비어 있지 않은 문자열이 아니면 그 뒤에 ` --run <runId>`(자리표 글자 그대로)를
  붙인다. 도구는 실행을 정하지 못하면 돌리지 않기 때문이다.
- `command`가 없거나 기본 명령도 대상도 없으면 `[]`다. 던지지 않는다.

### C11. 단계 안내의 줄 — `tooling/briefing/step.mjs` `renderStepBriefing`

**「돌릴 명령」.** 지금의 줄(명령 줄 · 대상 줄 · `commandKey: … ← …` 줄)은 글자도 순서도 그대로다.
명령이 채워진 경우에만, `commandKey:` 줄 **바로 아래**에 다음을 더한다.

```text
돌릴 명령
  node --test tooling/validators/contracts.test.mjs
  commandKey: test.unit  ←  agent-harness
  돌리는 법  npm run exec -- test.unit --profile .agent-harness/profile.yaml --run 2026-12-10-test-run-tool
             원본 파일과 종료 코드는 이 명령이 남기고 알린다 — 종료 코드는 「종료 코드:」 줄에서 읽는다 (ADR-0077)
```

- `execInvocations(b.command, b)`의 줄마다 `  돌리는 법  <줄>` 하나다(들여쓰기 두 칸, 「돌리는 법」
  뒤 공백 두 칸).
- 그 줄들 뒤에 설명 한 줄이 한 번 나온다. 들여쓰기는 공백 13칸이다.
- `execInvocations`가 `[]`면(명령이 채워지지 않았다) 두 종류의 줄 모두 없다. 넘어가는 단계
  (`passThrough`)는 「돌릴 명령」 자체가 없으므로 줄도 없다.

**「다시 돌릴 명령 (계층별)」.** 돌리지 않는 계층(해당 없음 · 명령 없음)의 줄은 그대로다. 돌릴
계층은 그 계층의 명령 줄 · 대상 줄 **뒤**에 `execInvocations(layer, b)`의 줄마다 다음 한 줄을 더한다
(들여쓰기 두 칸 + 공백 12칸 + 공백 한 칸 — 대상 줄과 같은 칸에서 시작한다).

```text
  unit         node --test tooling/validators/contracts.test.mjs   ←  agent-harness
               돌리는 법  npm run exec -- test.unit --profile .agent-harness/profile.yaml --run 2026-12-10-test-run-tool
```

맺음 줄(「어느 트리에서 돌렸는지는 npm run record가 적는다 (ADR-0064).」)은 그대로 마지막이다.
설명 줄은 이 묶음에 더하지 않는다.

안내의 다른 묶음 · 종료 코드 · `--strict`의 동작은 바뀌지 않는다. capability 이름으로 가르지
않는다 — 「돌릴 명령」과 「다시 돌릴 명령」은 명령 키를 선언한 변형에만 나오고, 지금 그것은 테스트
실행 단계뿐이다.

### C12. 역할 문서 — `capabilities/test-execution/agents/test-runner.md`

아래 다섯 문장이 문서에 있다. 글자를 고정하고 줄바꿈 위치는 고정하지 않는다(낱말 사이는 공백
하나 이상). 자리는 괄호 안이다. 그 밖의 문장은 구현이 맞춘다.

- **R1** (「호출되면」 3번 「실행한다」): `단계 안내의 「돌리는 법」 줄(npm run exec)을 그대로 돌린다.`
  — `npm run exec`는 문서에서 백틱으로 감싼다.
- **R2** (같은 3번): `명령 문자열을 직접 치지 않고, 출력을 리다이렉트나 이어 붙인 명령으로 받지 않는다.`
- **R3** (4번): `종료 코드는 도구가 알린 「종료 코드:」 줄에서 읽는다. 러너의 요약 글에서 추론하지 않는다.`
- **R4** (「증거 기록」의 `artifact` 항목): `도구가 알린 「원본:」 줄의 경로를 그대로 적는다.`
- **R5** (「제약」): `도구를 쓸 수 없으면 그 사실과 대신 한 것을 반환에 적는다.`

함께 맞추는 것:

- 3번의 「실패했다고 명령을 바꿔 다시 돌리지 않는다」는 남는다.
- 4번은 통과 · 실패 수와 실패한 테스트 이름을 **원본 파일에서** 읽는다고 말한다.
- 「반환」의 `읽기 전용이라 실행 출력은 러너가 남긴 파일이 원본입니다.`는
  `실행 출력은 도구가 남긴 파일이 원본입니다.`로 바꾼다. 옛 문장(「러너가 남긴 파일이 원본」)은
  남지 않는다.
- 「최종 검증」 절의 「돌릴 명령은 단계 안내의 「다시 돌릴 명령」에 계층별로 나옵니다.」 뒤에 그
  계층마다 「돌리는 법」 줄로 돌린다는 말을 잇는다.
- 도구가 0이 아닌 코드로 끝난 것은 테스트 결과가 아니라 도구가 일을 못 한 것이라고 한 문장으로
  말한다(R5 가까이).
- 「명령이나 러너 설정을 이 문서에 적지 않는다」는 그대로다. 프로파일의 명령 문자열은 여전히
  적지 않는다.
- 이웃 capability의 id를 백틱으로 적지 않는다. 지금처럼 「계약 고정 단계」 같은 말로 쓴다.

`capabilities/test-execution/capability.yaml`은 고치지 않는다(도구 목록 · `readonly` · 증거 ·
설명 그대로).

### C13. 생성물

생성기 코드는 고치지 않는다. C12 뒤 `npm run generate`가 내는 차이는
`.claude/agents/test-runner.md`의 본문뿐이어야 한다. `.codex/agents/test-runner.{md,toml}`은 역할
원본을 가리키기만 하므로 바뀌지 않는다. 그 밖의 생성물이 바뀌면 멈추고 알린다.

### 다루지 않는 것

- 슬래시 커맨드(`/exec`). `TOOL_COMMANDS`에 더하지 않는다 — 요구사항에 없고, 이 도구를 부르는
  것은 단계 안내의 줄을 받은 역할이다.
- 돌린 명령의 출력을 표준 출력으로 함께 보이는 것 · 끝 몇 줄을 보이는 것.
- 시간 제한 · 재시도 · 여러 대상을 한 번에 돌리는 것.
- 종료 코드를 `status`로 옮기는 것, 기록하는 것, 기록된 `status`와 대조하는 것.
- 소비 저장소에서 도구를 부르는 자리(하네스 폴더 밖에서 `npm run`을 부르는 법). 단계 안내 ·
  기록 명령과 같은 전제다.

## 단계별 분할

생성기의 입력(`capabilities/`)을 고치는 변경이라 계층마다 누가 무엇을 고치는지 고정한다.

확인한 사실: 커밋된 생성물을 읽는 테스트는 `test.e2e`(`mirror.e2e.test.mjs`)에만 있다.
`test.integration`(`generation-failure.test.mjs`)은 CLI와 생성기를 임시 폴더로 돌리고 커밋된
생성물을 읽지 않는다. 생성물과 소스의 대조(`generate.mjs --check`)는 세 계층 명령 어디에도 없고
`npm run check`와 CI에만 있다. 그러므로 역할 문서를 먼저 고쳐도 unit · integration의 green은
재생성 없이 성립한다.

| 단계 | 고치는 것 | 고치지 않는 것 |
|---|---|---|
| `logic-scaffold` | `tooling/briefing/exec.mjs`를 만들고 C4 – C9의 export를 무동작으로 둔다(함수는 빈 문자열 · 빈 배열 · 빈 객체를 내고 `EXEC_USAGE`는 빈 문자열). `step.mjs`에 `execInvocations`(빈 배열)와 `commandFor`의 `export` | 그 밖 전부 |
| `unit-design` | `contracts.test.mjs`에 U1 – U28 | 제품 코드 |
| `logic` | C4 – C9(`exec.mjs`) · C10 · C11(`step.mjs`) · **C12(`test-runner.md`)** | `exec-cli.mjs` · `package.json` · 생성물 · 문서 |
| `integration-design` | `generation-failure.test.mjs`에 I31 – I43 | 제품 코드 |
| `integration-implementation` | `tooling/briefing/exec-cli.mjs`(C3 · C6의 번호 규칙 · C7의 쓰는 법 · C9) · `package.json`의 `scripts.exec` | 생성물 · 문서 |
| `e2e-design` | `mirror.e2e.test.mjs`에 E8 · E9 | 제품 코드 · 생성물 |
| `e2e-implementation` | **`npm run generate`만 돌린다.** 그 뒤 `npm run validate`와 `node tooling/generators/generate.mjs --check`로 확인한다 | 소스 · 생성물을 손으로 고치지 않는다 |
| `documentation` | 「documentation-impact」의 문서 | 생성기 입력(`capabilities/**/agents/` · `capability.yaml` · `workflows/` · `packs/`) |

C12를 `logic`에 두는 까닭: 단위 테스트가 역할 문서의 원본을 글자로 본다(U28 — 기존에도 같은
파일을 읽는 단위 테스트가 있다). 역할 문서는 생성기의 입력이라 재생성 앞에 있어야 한다.

`logic` 뒤부터 `e2e-implementation` 앞까지 `generate.mjs --check`는 어긋남을 보고한다. 예정된
상태이고 그 사이에 `npm run check`를 green의 근거로 쓰지 않는다.

`documentation` 단계가 고치는 문서는 생성기가 읽지 않는다. 그 단계 뒤에 다시 생성할 일이 없다.

## 작업 단위와 병렬화

| 단위 | 책임 | 파일 | 단계 | 독립성 |
|---|---|---|---|---|
| W1 | 인자 · 명령 · 이름 · 머리 · 꼬리 · 묶음 · 거절 문장을 만든다 | `tooling/briefing/exec.mjs` | `logic` | 독립 |
| W2 | 안내에 도구 호출 줄을 낸다 | `tooling/briefing/step.mjs` | `logic` | W1의 `execInvocation` 시그니처에만 기댄다(스캐폴드가 이미 둔다) |
| W3 | 역할이 도구로 돌리고 도구가 알린 것을 쓰게 한다 | `capabilities/test-execution/agents/test-runner.md` | `logic` | 독립 |
| W4 | 프로파일 명령을 실제로 띄우고 원본을 남기고 알린다 | `tooling/briefing/exec-cli.mjs` · `package.json` | `integration-implementation` | W1 뒤 |
| W5 | 생성물을 역할 문서에 맞춘다 | `npm run generate` | `e2e-implementation` | W3 뒤 |
| W6 | 문서 | 「documentation-impact」 | `documentation` | W1 – W5 뒤 |

W1 · W2 · W3은 파일이 겹치지 않아 병렬로 할 수 있다. 다만 unit green은 셋이 다 끝나야 선다.
테스트 파일은 계층마다 하나라 계층 안의 테스트 작성은 한 사람이 한다.

## test-plan

### layers

| 계층 | 판정 | 사유 |
|---|---|---|
| `unit` | required | 순수 함수 열둘(C4 – C10)과 안내의 줄(C11)이 새로 생긴다. 동작 변경이라 생략할 수 없다 |
| `ui` | not-applicable | 프로파일에 `test.ui` 명령이 없고 `packs: []`다. 화면이 없다 |
| `integration` | required | 아래 「통합 계층 판정」 |
| `e2e` | required | 아래 「E2E 계층 판정」 |

`targets`: 프로파일이 계층 명령을 대상별로 선언하지 않았다(`.agent-harness/profile.yaml`의
`commands.<key>.targets` 없음). 적을 것이 없다.

### pureFunctions

| 모듈 | export | 입력 | 출력 | 오류 | 부수효과 |
|---|---|---|---|---|---|
| `tooling/briefing/exec.mjs` | `parseExecArgs` | 인자 배열 · 쓰인 자리 | 인자 객체 또는 `{error}` (C4) | 던지지 않는다 | 없음 |
| 〃 | `commandKeys` | 프로파일 배열 | 정렬된 키 배열 (C5) | 던지지 않는다 | 없음 |
| 〃 | `selectCommand` | `commandFor`의 반환 · 대상 | 돌릴 명령 또는 `{error}` (C5) | 던지지 않는다 | 없음 |
| 〃 | `artifactStem` | 키 · 대상 · 이름 | `{stem}` 또는 `{error}` (C6) | 던지지 않는다 | 없음 |
| 〃 | `artifactFileName` | 줄기 · 번호 | 파일 이름 (C6) | 던지지 않는다 | 없음 |
| 〃 | `renderArtifactHead` | 명령 · 키 · 대상 · 작업 폴더 · 시작 시각 | 머리 문자열 (C7) | 던지지 않는다 | 없음 (시각은 인자로 받는다) |
| 〃 | `renderArtifactTail` | 끝난 모양 | 꼬리 문자열 (C7) | 던지지 않는다 | 없음 |
| 〃 | `formatElapsed` | 밀리초 | `N.N초` (C8) | 던지지 않는다 | 없음 |
| 〃 | `renderExecReport` | 키 · 명령 · 끝난 모양 · 원본 경로 · 걸린 시간 | 묶음 문자열 (C8) | 던지지 않는다 | 없음 |
| 〃 | `describeExecRefusal` | 거절 객체 · 아는 키 | 줄 배열 (C9) | 던지지 않는다 | 없음 |
| 〃 | `execInvocation` | 키 · 대상 · 고름 문자열 | 호출 한 줄 (C9) | 던지지 않는다 | 없음 |
| `tooling/briefing/step.mjs` | `execInvocations` | 명령 객체 · 안내 객체 | 호출 줄 배열 (C10) | 던지지 않는다 | 없음 |
| 〃 | `commandFor` (기존, export만) | 변형 · 프로파일 | 기존과 같다 | 기존과 같다 | 없음 |
| 〃 | `renderStepBriefing` (기존) | 안내 객체 | 문자열. 「돌리는 법」 줄이 C11을 따른다 | 기존과 같다 | 없음 |

### unit — `tooling/validators/contracts.test.mjs`

기존 테스트는 고치지 않는다. 「돌릴 명령」 · 「다시 돌릴 명령」의 기존 단언이 그대로 통과해야 한다.
깨지는 기존 단언이 있으면 고치지 말고 멈춰 알린다.

「도착 때」가 비어 있으면 **red**다(스캐폴드는 빈 값을 낸다).

| id | 단언 | 도착 때 |
|---|---|---|
| U1 | `parseExecArgs(['test.unit'])`가 `{key:'test.unit'}`와 같다(다른 키가 없다) | |
| U2 | `['--target','ios','test.e2e','--name','e2e-red','--run','r1']` → `{key:'test.e2e', target:'ios', name:'e2e-red', run:'r1'}`. 같은 옵션을 두 번 주면 뒤의 값이다 | |
| U3 | `['test.unit','--profile','p.yaml']` · `used = {1,2}` → `{key:'test.unit'}` | |
| U4 | `[]` → `missing-key` · `['a','b']` → `extra-argument`(detail `b`) · `['a','--target']`과 `['a','--name','--run','r']` → `missing-value`(detail은 그 옵션) · `['a','--bogus']` → `unknown-option`(detail `--bogus`). 배열이 아닌 입력도 `missing-key`이고 던지지 않는다 | |
| U5 | `commandKeys`: 두 프로파일의 키를 정렬해 겹치지 않게 낸다. `command`도 `targets`도 없는 값 · 빈 문자열 `command` · `kind`가 없는 프로파일은 뺀다. `undefined` · `null` · `[]`에서 `[]` | |
| U6 | `selectCommand({key:'k', command:'c', cwd:'w', from:'p'})` → `{key:'k', command:'c', cwd:'w', from:'p'}`. `cwd`가 없으면 `cwd` 키가 없다 | |
| U7 | 대상만 있는 키 · 대상 없음 → `{error:'target-required', key, targets:['ios','android']}`(선언 순서) | |
| U8 | 대상을 고르면 그 대상의 `command` · `cwd`다. 키의 `cwd`를 물려받지 않는다 | |
| U9 | 없는 대상 → `unknown-target`과 있는 이름. 대상이 없는 키에 대상을 주면 `targets: []` | |
| U10 | 고른 대상의 `command`가 `null` → `empty-target` | |
| U11 | `{key:'k', command:null, sawCommands:true}` → `{error:'unknown-key', key:'k'}`. `null` · `undefined` → `error === 'unknown-key'` | |
| U12 | 기본 명령과 대상을 둘 다 가진 키 · 대상 없음 → 기본 명령 | |
| U13 | `artifactStem`: `{key:'test.unit'}` → `test.unit` · 대상 `ios` → `test.e2e.ios` · `{key:'a:b/c'}` → `a-b-c` · `{key:'.x'}` → `run-.x` · `name:'unit-red'`와 `name:'unit-red.txt'` → `unit-red` | |
| U14 | `artifactStem`의 `name`이 `a/b` · `../x` · `.hidden` · `-x` · `''` · `.txt`면 `bad-name`이고 `detail`이 준 값이다 | |
| U15 | `artifactFileName('s',1)` → `s.txt` · `('s',2)` → `s-2.txt` · `('s',11)` → `s-11.txt` · `('s',0)` → `s.txt` | |
| U16 | `renderArtifactHead`가 최소 입력에서 `# 명령: c\n# 키: k\n# 시작: 2026-12-10T00:00:00.000Z\n\n`과 글자 그대로 같다. 대상 · 작업 폴더를 주면 그 두 줄이 C7의 순서로 끼고, 명령의 줄바꿈은 공백 하나다 | |
| U17 | `renderArtifactTail`의 세 모양이 C7 표와 글자 그대로 같다. `spawnError`가 여러 줄이면 첫 줄만 | |
| U18 | `formatElapsed(3210)` → `3.2초` · `(0)` → `0.0초` · `(59999)` → `60.0초` · `(-5)` · `(NaN)` · `(undefined)` → `0.0초` | |
| U19 | `renderExecReport`가 C8의 다섯 줄과 글자 그대로 같다(종료 코드 1). 종료 코드 0도 `  종료 코드: 0`이다 | |
| U20 | `renderExecReport`: 대상이 있으면 첫 줄이 `실행했다 — k (대상 ios)`, `cwd`가 있으면 둘째 값 줄이 `  작업 폴더: w`, 신호면 `  종료 코드: 없음 (신호 SIGKILL)`. 세 줄이 C8의 정규식에 맞는다 | |
| U21 | `execInvocation({key:'test.unit'})` → `npm run exec -- test.unit` · 대상과 `selectors: ' --profile p --run r'` → `npm run exec -- test.e2e --target ios --profile p --run r` | |
| U22 | `describeExecRefusal`: C9 표의 `missing-key`부터 `bad-name`까지 열 줄 각각이 표의 줄과 글자 그대로 같다. `keys`가 있으면 `프로파일에 있는 키: a · b`, 없으면 「읽은 프로파일에 명령이 없다 …」. `EXEC_USAGE`가 C9의 글자와 같다 | |
| U23 | `commandFor`가 `step.mjs`에서 불러와지고, `commandFor({commandKey:'test.e2e'}, [대상을 가진 저장소 프로파일])`이 `key` · `targets[].name` · `targets[].command`를 낸다 | green — 동작이 그대로라는 보호 단언(스캐폴드가 export를 붙인다) |
| U24 | `execInvocations`: 기본 명령만 → 한 줄 · 대상 둘 → 두 줄(선언 순서) · 둘 다 → 기본 줄 뒤에 대상 줄 · `command`가 `null`인 대상은 건너뛴다 · `null`과 채워지지 않은 명령 → `[]` | |
| U25 | `execInvocations`: `b.profilePaths` · `b.runId`가 있으면 줄 끝이 `recordSelectors(b)`와 같다. `runId`가 없으면 줄 끝이 ` --run <runId>`다 | |
| U26 | `renderStepBriefing`: 명령이 채워진 단계에서 `commandKey:` 줄의 **바로 다음 줄**이 `  돌리는 법  npm run exec -- test.unit …`이고 그다음 줄이 C11의 설명 줄(공백 13칸)이다. 원래 명령 줄이 그대로 있다. 설명 줄은 한 번만 나온다(대상이 둘이어도) | |
| U27 | `renderStepBriefing`: (a) 명령이 채워지지 않은 단계 · 넘어가는 단계에는 `돌리는 법`이 없다 — green(보호 단언). (b) 「다시 돌릴 명령」에서 돌릴 계층의 명령 줄 다음 줄이 C11의 줄(공백 15칸 뒤 `돌리는 법  npm run exec -- test.unit`)이고, 해당 없음 계층 · 명령 없는 계층에는 줄이 없고, 맺음 줄이 묶음의 마지막이다 — red | (a) green · (b) red |
| U28 | 역할 문서 원본(`capabilities/test-execution/agents/test-runner.md`)에 R1 – R5가 있고(낱말 사이 `\s+`) 「러너가 남긴 파일이 원본」이 없다. 「실패했다고 명령을 바꿔 다시 돌리지 않는다」와 「명령이나 러너 설정을 이 문서에 적지 않는다」가 남아 있다 | |

### ui

없다. 화면 컴포넌트 · props · test-id가 이 변경에 없다.

### integration — `tooling/validators/generation-failure.test.mjs`

함께 도는 것: 도구 CLI(`exec-cli.mjs`: 인자 → 실제 프로파일 파일 읽기 → `evidenceRoot` ·
`resolveRun` → 파일 생성 → 셸로 자식 프로세스 → 파일과 표준 출력 → 종료 코드), 기록
CLI(`record-cli.mjs`), 단계 안내 CLI(`cli.mjs`).

고정 장치: 임시 폴더에 `.agent-harness/profile.yaml`(`kind: repository`)과 작은 스크립트를 쓴다.
프로파일의 명령은 그 스크립트를 `node`로 돌린다(예: 표준 출력에 `out-line`, 표준 오류에
`err-line`을 쓰고, 돌았다는 표시 파일을 남기고, 받은 코드로 끝난다). 「돌지 않았다」는 표시 파일이
없는 것으로 본다. 도구는 그 파일의 기존 방식대로 `spawnSync(process.execPath,
[join(root, 'tooling/briefing/exec-cli.mjs'), …])`로 띄운다. 프로파일의 `node` 자리에는 테스트가
`process.execPath`를 따옴표로 감싸 넣는다 — 경로에 공백이 있어도 돈다.

「도착 때」가 비어 있으면 **red**다(`exec-cli.mjs`가 아직 없다 — 자식이 0이 아닌 코드로 끝나고
단언이 실패한다. 테스트 파일 자체는 불러와지고 돈다).

| id | 시작점 · 행동 | 단언 | 도착 때 |
|---|---|---|---|
| I31 | 0으로 끝나는 명령의 키로 `--profile <임시>/.agent-harness/profile.yaml --run r1` | 종료 코드 0. 표준 출력의 마지막 다섯 줄이 C8의 묶음이다(명령 줄은 프로파일의 글자 그대로, `종료 코드: 0`, 걸린 시간은 정규식). `원본` 줄의 경로를 임시 폴더에 이으면 파일이 있고, 그 파일이 `# 명령: <프로파일의 명령>` 줄로 시작하고 `# 시작: <ISO 시각>` 줄 · `out-line` · `err-line`을 담고 마지막 줄이 `# 종료 코드: 0`이다. 표준 출력에 `out-line`이 없다. 표시 파일이 있다 | |
| I32 | 3으로 끝나는 명령 | **도구의 종료 코드 0.** 묶음의 `종료 코드: 3`. 원본의 마지막 줄 `# 종료 코드: 3`. 원본에 출력이 남아 있다 | |
| I33 | (a) 키 없이 (b) 프로파일에 없는 키 (c) 명령 문자열 자체를 키로(`'node x.mjs'`) | 셋 다 종료 코드 2, 표준 오류에 프로파일에 있는 키가 모두 있다((b)는 C9의 `unknown-key` 첫 줄도). 표준 출력에 `실행했다`가 없다. 표시 파일이 없다. `runs/r1` 아래에 `.txt`가 없다 | |
| I34 | (a) 실행 폴더가 둘이고 `--run` 없음 (b) 실행 폴더가 없고 `--run` 없음 (c) `--run ../x` | 셋 다 종료 코드 2. (a)는 두 실행 이름이 표준 오류에 있다. 표시 파일이 없다. `.harness` 밖에 생긴 것이 없다 | |
| I35 | `.harness/runs/r1`을 폴더가 아니라 **파일**로 만들어 두고 `--run r1` | 종료 코드 1. 표준 오류에 `돌리지 않았다 —`. 표시 파일이 없다. 표준 출력에 `실행했다`가 없다 | |
| I36 | 프로파일이 그 키에 `cwd: no-such-dir`를 선언했다 | 종료 코드 1. 표준 오류에 `돌리지 못했다 — 명령을 띄우지 못했다`와 `원본:` 줄. 그 원본 파일이 있고 마지막 줄이 `# 기동 실패:`로 시작한다. 표준 출력에 `실행했다`가 없다 | |
| I37 | `--name unit-red`로 두 번, 이름 없이 두 번, `--name a/b` 한 번 | 원본이 차례로 `unit-red.txt` · `unit-red-2.txt` · `<키>.txt` · `<키>-2.txt`다. 둘째 실행 뒤 첫 파일의 바이트가 실행 전과 같다. `a/b`는 종료 코드 2이고 표시 파일 수가 늘지 않는다 | |
| I38 | 대상 둘(`a` · `b`)만 가진 키: (a) `--target` 없음 (b) `--target a` (c) `--target zz` | (a) 종료 코드 2, 표준 오류에 `a` · `b`, 표시 파일 없음. (b) 종료 코드 0, 대상 `a`의 명령만 돌았다(표시가 `a`의 것뿐), 원본 이름 `<키>.a.txt`, 머리에 `# 대상: a`, 묶음 첫 줄 `실행했다 — <키> (대상 a)`. (c) 종료 코드 2, 표시가 늘지 않는다 | |
| I39 | 도구를 `--profile` · `--run r1`으로 돌리고, 알린 `원본` 경로를 그대로 `record-cli.mjs … --artifact <그 경로> --profile <같은 것> --run r1`에 준다. 이어서 실행 폴더가 하나뿐인 상태에서 `--run` 없이 도구를 돈다 | 기록 명령이 종료 코드 0이고, `evidence.yaml`이 있는 폴더가 원본 파일이 있는 폴더와 같다. 레코드의 `artifact`가 알린 경로와 글자 그대로 같다. `--run` 없는 실행의 원본도 `runs/r1/` 아래에 생긴다 | |
| I40 | 단계 안내 CLI `change unit-red`를 그 임시 프로파일(`test.unit` 선언)과 `--run r1`으로 | 표준 출력에 프로파일의 원래 명령 줄이 있고, `  돌리는 법  npm run exec -- test.unit --profile <준 경로> --run r1`이 한 줄 있다. 그 줄의 `--` 뒤 인자를 그대로 `exec-cli.mjs`에 주면 종료 코드 0이고 원본이 `runs/r1/` 아래에 생긴다. `change final-verification`의 「다시 돌릴 명령」에도 `test.unit`의 `돌리는 법` 줄이 있다 | 안내 줄 단언은 green(`logic`이 이미 세웠다), 도구를 돌리는 단언은 red |
| I41 | `package.json`을 읽는다 | `scripts.exec === 'node tooling/briefing/exec-cli.mjs'`이고 그 파일이 있다 | |
| I42 | 스스로를 `SIGKILL`로 끝내는 명령 | 도구의 종료 코드 0. 묶음에 `  종료 코드: 없음 (신호 SIGKILL)`. 원본의 마지막 줄도 같은 값이다 | |
| I43 | 프로파일이 `cwd: sub`를 선언하고 스크립트가 자기 작업 폴더를 출력한다 | 원본에 찍힌 작업 폴더가 `<임시>/sub`의 실제 경로다. 묶음에 `  작업 폴더: sub` | |

기존 I1 – I30은 고치지 않고 그대로 통과해야 한다.

I40의 안내 줄처럼 도착 때 green인 단언은 `logic` 단계가 이미 성립시킨 것을 프로세스 경계
너머에서 다시 보는 것이다. red 단계가 놀라지 않도록 여기 적는다.

### e2e — `tooling/validators/mirror.e2e.test.mjs`

시작점: 이 저장소에서 테스트 실행 역할을 부르는 사람의 실행 환경이 읽는 파일 — 커밋된 생성물.
생성기를 돌리지 않는다.

| id | 읽는 것 | 단언 | 도착 때 |
|---|---|---|---|
| E8 | `.claude/agents/test-runner.md` 본문 | R1 – R5가 있다(`phrase` — 낱말 사이 `\s+`). 「러너가 남긴 파일이 원본」이 없다 | **red** — 재생성 전이다 |
| E9 | `.claude/agents/test-runner.md` 앞머리 · `.codex/agents/test-runner.md` · `.codex/agents/test-runner.toml` | 앞머리의 `tools:` 줄에 `Write` · `Edit` · `NotebookEdit`가 없고 `memory:` 줄이 없다. Codex 래퍼가 `capabilities/test-execution/agents/test-runner.md`를 가리키고 `sandbox_mode = "read-only"`다 | green — 도구를 얻으려고 역할의 선언을 넓히지 않았다는 보호 단언 |

E8은 `e2e-implementation`이 `npm run generate`를 돌린 뒤에만 green이 된다. 그 전에 생성물을 손으로
고쳐 green을 만들지 않는다.

### 수용 기준과 계층

| 수용 기준 | 보는 곳 |
|---|---|
| 1 | U16 · U19 · U21(모양) · I31(실행 · 파일 · 묶음) · I39(`--artifact`에 그대로) · I41(스크립트) |
| 2 | I32 · I42 · U17 · U20 |
| 3 | U4 · U11 · U22(문장) · I33(키) · I34(실행) · I35(쓰기) · I36(기동) |
| 4 | U13 – U17 · I31(머리 · 꼬리) · I37(이름 · 번호 · 앞 파일 보존) |
| 5 | U7 – U10 · U12 · I38 |
| 6 | I39(기록 명령과 같은 폴더 · 같은 실행) · I34. 같은 함수를 부르는지는 판정 단계가 diff로 본다(C3) |
| 7 | U24 – U27 · I40 |
| 8 | U28(원본) · E8 · E9(커밋된 생성물) · `e2e-implementation`의 `validate`(이웃 이름) · `--check`(일치) |
| 9 | 문서화 단계 — `documentation-impact` |
| 10 | 세 계층의 green 단계와 `final-verification` |
| 11 | 주석 규칙은 판정 단계가 diff로 본다. 업체 이름은 `npm run validate`가 본다(`vendor-names.mjs`) |

## 계층 해당 여부 판정

### 화면 계층 — 해당 없음

`.agent-harness/profile.yaml`에 `commands.test.ui`가 없고 `testing.layers`에 `ui`가 없으며
`packs: []`다. 바뀌는 것은 CLI의 표준 출력 · 종료 코드 · 파일과 역할 문서 · 생성물이다.

### 통합 계층 판정 — 해당 있음

첫째 질문이 참이다. 둘째 질문은 거짓이다.

1. **관찰 지점이 둘 이상의 실제 모듈 또는 프로세스 경계 뒤에 있고 unit이 그 경로를 보지
   못하는가 — 참.** 수용 기준 1 – 6의 관찰 지점은 도구 프로세스의 종료 코드, 그 프로세스가 띄운
   자식 프로세스의 종료 코드, 디스크에 남은 원본 파일, 표준 출력의 묶음이다. 경로는 인자 →
   프로파일 파일 → `evidenceRoot` · `resolveRun` → 배타 생성 → 셸 → 자식 → 파일 → 종료 코드로,
   프로세스 경계를 둘(테스트 → 도구 → 돌린 명령) 지난다. 단위 계층(`contracts.test.mjs`)은
   `exec.mjs`의 순수 함수만 불러올 수 있다 — `exec-cli.mjs`는 불러오면 곧바로 인자를 읽고
   `process.exit`를 부르는 스크립트다(`cli.mjs` · `record-cli.mjs`를 읽어 같은 모양임을 확인했다).
   「실패한 명령에도 도구가 0으로 끝난다」 · 「있는 파일을 덮어쓰지 않는다」 · 「돌리지 않는다」는
   프로세스를 띄워야 보인다.
2. **통합 계층에 배정한 파일이 이 변경이 바꾸는 값 · 동작을 이미 단언하는가 — 거짓.**
   `generation-failure.test.mjs`에서 `돌릴 명령` · `commandKey:` · `돌리는 법` · `exec-cli` ·
   `npm run exec`를 검색했다(0건). 그 파일의
   단계 안내 단언(I16 – I26 · I29)은 마지막 줄 · 승인 묶음 · 쓰는 도구 줄을 보고 명령 묶음은 보지
   않는다.

프로파일은 이 계층을 「생성기를 임시 저장소에 실제로 돌린다」로 적었지만, 배정된 파일은 이미 단계
안내 · 기록 · 검증 CLI를 임시 저장소에 돌리는 단언(I1 · I3 · I16 – I29)을 담고 있다. 새 CLI의
단언이 같은 자리에 들어간다.

### E2E 계층 판정 — 해당 있음

수용 기준 8의 관찰 지점이 커밋된 생성물이다 — 실행 환경이 테스트 실행 역할을 띄울 때 읽는
`.claude/agents/test-runner.md`의 본문. 역할이 도구로 돌리는지는 그 파일에 R1 – R5가 실렸는지에
달려 있다. 프로파일은 E2E 계층을 「커밋된 생성물을 읽는다 — 이 저장소에서 흐름 명령을 여는 사람이
보는 것」으로 배정했고(`mirror.e2e.test.mjs`), 그 파일은 이미 같은 생성물의 앞머리를 읽는 단언
(E5)을 갖고 있다. unit · integration은 커밋된 생성물을 읽지 않으므로(「단계별 분할」의 확인) 역할
문서만 고치고 재생성을 빠뜨린 상태를 잡는 것은 이 계층과 `--check`뿐이다.

통합 · E2E를 해당 있음으로 판정했으므로 사람의 승인(`approval-record`)이 필요한 계층이 없다.

## documentation-impact

판정: **required.** 명령 하나가 늘고, 단계 안내의 줄이 늘고, 테스트 실행 역할이 일하는 방식이
바뀐다.

| 문서 | 무엇을 | 단계 |
|---|---|---|
| `docs/adr/0077-test-run-tool.md` (새 파일) | **결정**: 프로파일이 선언한 명령을 돌리고 원본과 종료 코드를 남기는 도구를 두고, 테스트 실행 역할은 그것으로 돌린다 · 도구는 테스트가 실패해도 0으로 끝나고 종료 코드는 정해진 줄로 알린다 · 단계 안내가 호출 한 줄을 찍는다. **버린 길 셋**: 역할에 쓰기 도구를 준다 · 권한 설정으로 셸 모양(리다이렉트 등)을 허용한다 · 러너 요약에서 종료 코드를 읽는 것을 인정한다. **대가 셋**: 프로파일이 선언한 명령만 돌릴 수 있다 · 도구가 판정하지 않으므로 역할이 종료 코드를 틀리게 옮길 수 있다 · 출력이 크면 파일이 커진다(자르지 않는다). 그 밖에 적을 사실: 대상은 한 번에 하나다 · 출력을 표준 출력에 옮기지 않는다 · 원본 경로는 프로파일이 있는 저장소 기준이다(ADR-0075의 대가와 같다) · 돌린 명령은 `npm run`이 준 환경을 물려받는다 · 슬래시 커맨드를 내지 않는다. **다시 볼 조건.** **다음 일**: 알린 종료 코드와 기록된 `status`의 대조(이 결정은 하지 않는다). 머리말 형식은 ADR-0076을 따른다(상태 · 날짜 · 다루는 축 · 관련: ADR-0042 · ADR-0052 · ADR-0075 · ADR-0076) | `documentation` |
| `README.md` | (1) ADR 표의 0076 행 아래에 0077 행. (2) 「하네스를 유지보수할 때」 절의 마지막 문단(`npm run validate`는 …) 뒤에 한 문단 — 흐름을 돌릴 때 쓰는 명령 셋(`npm run step` · `npm run record` · `npm run exec`)과 각각 한 구절, 자세한 것은 운영 안내서와 도구 안내서 | `documentation` |
| `docs/operations.md` | (1) §0 표에 `명령 실행 (npm run exec)` 행 — 자동이 아니다 · 부르면 돌리고 원본과 종료 코드를 남긴다. (2) §1.4.2에 「테스트 명령은 도구로 돌린다 (ADR-0077)」 문단과 호출 예 한 블록 — 인자, 원본 파일의 머리 · 꼬리, 번호 규칙, 결과 묶음 네 값, 도구의 종료 코드(0 · 1 · 2)의 뜻, 판정하지도 기록하지도 않는다는 것. 같은 절 기록 명령 예의 `--artifact` 경로를 도구가 내는 이름(`.harness/runs/<runId>/unit-red.txt`)과 어긋나지 않게 확인한다(지금 글자와 같다 — 그대로 둔다). (3) §1.3.1에 「돌릴 명령」 · 「다시 돌릴 명령」에 「돌리는 법」 줄이 안내가 고른 `--profile` · `--run`과 함께 나온다는 문단. (4) §2.4 「안 막아준다」에 한 줄 — 역할이 도구가 알린 종료 코드를 `status`로 옳게 옮겼는지(대조하는 장치가 없다 — ADR-0077) | `documentation` |
| `tooling/README.md` | `briefing/` 표에 `npm run exec` 행(프로파일이 선언한 명령을 돌리고 출력 원본과 종료 코드를 남긴다. 판정하지 않는다 — ADR-0077). 표 아래 문단에 `exec`가 프로파일에 없는 명령을 돌리지 않는다는 한 문장 | `documentation` |
| `capabilities/test-execution/README.md` | 「실행 단위」 표 아래 문단(「명령 문자열과 작업 디렉터리는 …」)에 그 명령을 `npm run exec`로 돌리고 원본 로그와 종료 코드를 도구가 남긴다는 한 문장. 생성기가 읽지 않는 파일이다 | `documentation` |
| `docs/consumer-profile.md` | 「명령이 왜 여기 있나」 절에 한 문단 — 명령은 셸 문자열로 돌고, `cwd`는 프로파일이 있는 저장소의 뿌리 기준이며, 하네스는 인자를 붙이지 않는다. 프로파일의 계약은 바뀌지 않는다 | `documentation` |
| `capabilities/test-execution/agents/test-runner.md` | C12. **생성기의 입력이라 `logic` 단계가 이미 고친다.** 문서화 단계는 고쳐졌는지만 확인한다 | `logic` |

낡지 않는 것으로 확인한 문서: `docs/vocabulary.md`(토큰 · 증거 종류 · 레코드 형식이 늘지 않는다.
§5의 `unit.json`은 원본 이름의 예이고 이름은 규약이 아니다), `docs/walkthrough.md`(「실행 출력」 ·
「원본」 · 「종료 코드」 검색 0건 — 호출 순서와 레코드만 말한다), `workflows/gates/require-red-evidence.md` ·
`require-test-evidence.md`(「종료 코드」 검색 0건 — 원본을 누가 어떻게 남기는지 말하지 않는다),
`docs/adr/0042-command-targets.md` · `0052-evidence-record-command.md` · `0075-step-briefing-gaps.md` ·
`0076-readonly-role-memory.md`(결정 기록이다. 요구사항이 가리키는 줄을 더하라고 하지 않았다),
`.claude/commands/step.md`의 설명(「돌릴 명령」을 말하고 줄의 구성은 말하지 않는다 —
`TOOL_COMMANDS`를 고치지 않는다), `AGENT.md` · `DESIGN.md`.

## 시각 확인

해당하지 않는다. 화면이 바뀌지 않는다.

## 가정과 미해결

요구사항이 계약에 맡겼거나 말하지 않아 이 계약이 정한 것이다.

- **이름은 `exec`다(C1).** 요구사항의 예(`run`)를 쓰지 않았다.
- **돌린 명령의 출력을 표준 출력에 옮기지 않는다(C8).** 요구사항은 「표준 출력 끝에 묶음」까지만
  정했다. 역할의 반환과 대화에 실행 로그가 쌓이지 않게 하려는 것이고(ADR-0047), 역할은 원본
  파일을 읽는 도구(Read · Grep)를 갖고 있다.
- **원본 경로는 프로파일이 있는 저장소의 뿌리 기준 상대 경로다(C8).** 「`--artifact`에 그대로 쓸 수
  있는 모양」을 운영 문서의 예와 같은 모양으로 읽었다. 하네스 폴더와 그 저장소가 다르면 부른 자리
  기준의 경로가 아니다.
- **확장자는 언제나 `.txt`이고 `--name`은 줄기다(C6).** 번호는 비어 있는 가장 작은 수다. 앞
  번호의 파일을 지우면 그 번호가 다시 쓰인다 — 순서는 머리의 시작 시각으로 가린다.
- **기본 명령과 대상을 둘 다 가진 키는 대상을 고르지 않으면 기본 명령이 돈다(C5).** 요구사항 5는
  「대상별 명령」을 대상만 가진 키로 읽었다. 대상은 한 번에 하나다 — 계획이 지목한 대상이 여럿이면
  역할이 대상마다 부른다.
- **신호로 끝난 명령도 도구는 0으로 끝난다(C9).** 명령은 떴고 원본과 결과를 남겼다. 종료 코드
  줄이 「없음 (신호 …)」이다.
- **기동 실패에서도 원본 파일은 남는다(C9).** 머리와 `# 기동 실패:` 꼬리만 있다. 이름 하나를
  쓴다.
- **도구의 0이 아닌 코드를 2와 1로 갈랐다(C9).** 요구사항은 「0이 아닌 코드」까지만 정했다.
- **「다시 돌릴 명령」에도 줄을 낸다(C11).** 요구사항 7은 「돌릴 명령」 자리만 말한다. 최종 검증도
  같은 역할이 같은 명령을 돌리는 단계라 넣었다. 범위를 좁히려면 C11의 둘째 묶음 · U27(b) · I40의
  마지막 단언 · C12의 최종 검증 줄을 함께 뺀다.
- **실행을 고르지 못한 안내는 `--run <runId>` 자리표를 붙인다(C10).**
- **`commandFor`를 export한다(C3 · C5).** 도구가 명령을 찾는 길을 따로 두지 않으려는 것이다.
- **슬래시 커맨드를 내지 않는다.** 생성기와 생성물 목록이 바뀌지 않는다.
- **README의 「명령 설명」 자리.** README에는 지금 `npm run step` · `npm run record`의 설명이 없다.
  「하네스를 유지보수할 때」 절 끝에 세 명령을 함께 적는 문단을 두기로 했다.
- 미해결 — 돌린 명령은 `npm run`이 준 환경(앞에 하네스의 `node_modules/.bin`이 붙은 `PATH`,
  `npm_*` 변수)을 물려받는다. 소비 저장소의 명령이 그것에 영향받는지는 이 저장소에서 볼 수 없다.
  ADR-0077의 「다시 볼 조건」에 적는다.
- 미해결 — 실행 환경의 권한 확인이 `npm run exec -- …` 한 줄을 묻지 않고 통과시키는지는 그
  환경의 설정에 달려 있고 테스트 계층의 대상이 아니다. 구현 뒤 실제 역할 호출에서 메인이
  확인해 보고에 적는다.

## 판정 뒤에 바뀐 것

- 단계 안내의 「돌리는 법」 줄이 `--name <단계 id>`를 담는다. 최종 검증은 `<단계 id>-<계층>`,
  대상별 명령은 끝에 `-<대상>`을 붙인다. 위 본문의 줄 글자는 이 줄로 읽는다.
- 프로파일의 `command`가 글자가 아니면 도구가 모르는 키와 같은 문장으로 거절한다.

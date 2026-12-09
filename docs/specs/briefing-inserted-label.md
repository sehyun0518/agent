# 계약: 단계 안내의 「프로파일 삽입」을 「팩이 끼운 단계」로 정정

- 흐름: `change` · run `2026-12-09-briefing-label-3`
- 요구사항: `.harness/runs/2026-12-09-briefing-label-3/requirements-completeness-check.md`
- 근거: ADR-0059 뒤로 단계를 끼우는 주체는 프로파일이 아니라 팩이다.

## 무엇이 바뀌는가

단계 안내(`npm run step`)가 앵커 단계의 안내 끝에 붙이는 절의 **제목 문자열 하나**와, 그
제목을 그대로 옮겨 적은 설명 문구가 바뀐다. 판정 · 데이터 모양 · 함수 시그니처 · 증거
어휘는 바뀌지 않는다.

화면이 없다. 컴포넌트 · props · API 스키마 · 측정 이벤트는 이 변경에 없다(요구사항의
`measurement`가 "없음"). 그래서 타입 계약 파일을 두지 않는다 — 이 저장소에는
`tsconfig`도 TypeScript 소스도 없고, 고정할 것은 아래의 문자열뿐이다.

## 고정하는 계약

### C1. 절 제목 (관찰되는 출력)

`tooling/briefing/step.mjs`의 `renderStepBriefing(b)`는 `b.insertions`가 하나 이상일 때
다음을 낸다.

- 빈 줄 하나 뒤에, 줄 전체가 정확히 `팩이 끼운 단계`인 제목 줄.
- 그 아래 항목 줄의 모양은 지금과 같다: `<id>  (<팩 id> · <mode> · runner: <runner>)`,
  이어서 `note`의 첫 줄.
- 출력 어디에도 `프로파일 삽입`이 없다.

`b.insertions`가 비어 있으면 제목 줄도 항목도 내지 않는다(지금과 같다).

팩이 끼운 단계 **자신의** 안내는 머리줄에 이미 `(… · 팩이 끼운 단계 — <앵커> 앞|뒤)`를
쓴다. 그 줄은 바꾸지 않는다. 그 안내는 `insertions`가 늘 비어 있어 C1의 제목 줄과 한
출력에 같이 나오지 않는다. 테스트는 제목을 **줄 전체 일치**(`/^팩이 끼운 단계$/m`)로
가려야 한다.

### C2. `/step` 명령의 설명

`tooling/generators/commands.mjs`의 `TOOL_COMMANDS` 중 `name: 'step'` 항목의
`description`은 정확히 다음이다.

```text
워크플로 단계 하나에 필요한 것을 한 화면으로 모은다 — 돌릴 명령·계층 규약·게이트·선행 증거·남길 증거·내는 토큰·팩이 끼운 단계.
```

`.claude/commands/step.md`는 생성물이다. 손으로 고치지 않고 `npm run generate`로 다시
낸다. `npm run check`의 `generate --check`가 어긋남을 잡는다.

### C3. 문서 문구

| 파일 | 지금 | 바꾼 뒤 |
|---|---|---|
| `docs/operations.md` §1.3.1 | `…내는 토큰·프로파일 삽입을 한 화면에 모은다.` | `…내는 토큰·팩이 끼운 단계를 한 화면에 모은다.` |
| `tooling/README.md` 「삽입 단계 계약」 행 | `프로파일 삽입이 증거·완료 조건 없이 선언되는 것 (ADR-0017)` | `팩이 끼운 단계가 증거·완료 조건 없이 선언되는 것 (ADR-0017)` |
| `README.md` ADR 색인의 ADR-0017 행 | `프로파일 삽입 단계도 증거로 완료를 판정합니다.` | `팩이 끼운 단계도 증거로 완료를 판정합니다.` |

### C4. 주석

`tooling/briefing/step.mjs`의 `insertionsFor` 문서 주석 첫 줄 `이 단계에 걸리는 프로파일
삽입.` → `이 단계에 걸리는, 팩이 끼운 단계.` 동작과 무관하다.

### 바꾸지 않는 것

- `docs/adr/` 아래 전부(요구사항 scope_out). 변경 파일 목록에 나오면 수용 기준 3 위반이다.
- `insertions` · `insertionsFor` · `profiles` · 항목의 `profile` 같은 **식별자 이름**.
  제목만 바꾼다.
- 표현이 다른 낡은 말(「프로파일이 끼운 단계」 「프로파일이 삽입 단계로 넣은」 등). 아래
  「가정과 미해결」 2번.

## 작업 단위와 병렬화

컴포넌트 트리는 없다. 데이터 흐름은 한 줄이다: 팩 목록(`packs/packs.yaml`) →
`loadProfiles` → `buildStepBriefing`의 `insertions` → `renderStepBriefing`의 제목 줄.

| 단위 | 파일 | 서로 기다리는가 |
|---|---|---|
| W1 단계 안내 출력 | `tooling/briefing/step.mjs` (C1 · C4) | 독립 |
| W2 `/step` 설명과 생성물 | `tooling/generators/commands.mjs` (C2), `.claude/commands/step.md` 재생성 | 독립 |
| W3 문서 | `docs/operations.md`, `tooling/README.md`, `README.md` (C3) | 독립 — 문서화 단계의 몫 |

W1 · W2의 테스트는 같은 파일(`tooling/validators/contracts.test.mjs`)에 들어간다. 편집이
겹치므로 한 작업자가 차례로 하는 편이 낫다. W3은 어느 것과도 파일이 겹치지 않는다.

## test-plan

### 작업 단위별 responsibility

- W1: 앵커 단계의 안내가 팩이 끼운 단계를 「팩이 끼운 단계」라는 제목 아래 보여 준다.
- W2: `/step` 명령의 설명이 같은 말을 쓴다.
- W3: 운영 문서와 색인이 같은 말을 쓴다(테스트 없음 — 수용 기준 2의 문서 쪽은 검색으로 확인).

### pureFunctions

| 모듈 | export | 입력 | 출력 | 오류 | 부수효과 |
|---|---|---|---|---|---|
| `tooling/briefing/step.mjs` | `renderStepBriefing` | `buildStepBriefing`이 만든 안내 객체 | 문자열. C1의 제목 줄 규칙을 따른다 | 없음 | 없음 |
| `tooling/generators/commands.mjs` | `TOOL_COMMANDS` (상수) | — | `name: 'step'` 항목의 `description`이 C2와 같다 | — | 없음 |

새 함수를 만들지 않는다. 제목을 상수로 빼는 것은 구현의 선택이고 계약이 아니다.

### unit — `tooling/validators/contracts.test.mjs`

- U1 (새로): 한 단계에 끼우는 `workflowExtensions`를 가진 `profiles`로
  `buildStepBriefing` → `renderStepBriefing`. `/^팩이 끼운 단계$/m`에 맞고, 바로 다음 줄에
  끼운 단계의 id가 있고, `/프로파일 삽입/`에 맞지 않는다. 지금은 이 절이 나오는 경우를 보는
  테스트가 없다.
- U2 (고침): 기존 「렌더가 선언에 없는 것을 지어내지 않는다」의
  `assert.doesNotMatch(text, /프로파일 삽입/)`는 제목이 바뀌면 무엇이 와도 통과한다.
  `/^팩이 끼운 단계$/m`에 맞지 않는다는 단언으로 바꾸고, 옛 말이 없다는 단언은 남긴다.
- U3 (새로): `TOOL_COMMANDS`의 `step` 항목 `description`이 `팩이 끼운 단계`를 담고
  `프로파일 삽입`을 담지 않는다.

red 기대: U1 · U3은 지금 코드에서 실패한다. U2는 지금도 통과한다(없음을 보는 단언이라).

### ui

해당 없음. 화면이 없고 프로파일에 `test.ui` 명령이 없다. 컴포넌트 · 상태 · 상호작용 ·
test-id가 없다.

### integration — `tooling/validators/generation-failure.test.mjs`

경계: 팩 목록 → 프로파일 읽기 → 안내 조립 → CLI 출력, 그리고 생성기 → 소비 저장소의
명령 파일. 순수 함수 테스트는 손으로 만든 `profiles`를 넣으므로, 실제 팩 목록을 읽어
그 절이 나오는지는 여기서만 본다.

- I1: 임시 폴더에 `packs: [ui]`인 `.agent-harness/profile.yaml`을 두고
  `node tooling/briefing/cli.mjs change documentation --profile <그 파일>`을 돌린다. 종료
  코드 0, 표준 출력이 `/^팩이 끼운 단계$/m`에 맞고 그 아래에 `accessibility`가 있고
  `프로파일 삽입`이 없다. (지금 코드로 돌려 그 자리에 「프로파일 삽입」과 `accessibility`가
  나오는 것을 확인했다.)
- I2: 같은 임시 폴더에 `generate.mjs --into`로 낸 `.claude/commands/step.md`의
  `description`이 `팩이 끼운 단계`를 담고 `프로파일 삽입`을 담지 않는다. 같은 파일의 기존
  「소비 저장소로 낸 흐름 명령이…」 테스트와 준비 과정을 나눠 써도 된다.

### e2e — `tooling/validators/mirror.e2e.test.mjs`

시작점: 이 저장소에서 `/step`을 여는 사람. 읽는 것은 커밋된 `.claude/commands/step.md`다.

- E1: 그 파일의 `description`이 `팩이 끼운 단계`를 담고 `프로파일 삽입`을 담지 않는다.
  생성기를 돌리지 않는다(이 파일의 기존 규칙).

하네스 자신의 프로파일은 `packs: []`라 자기 `npm run step` 출력에는 그 절이 나오지
않는다. 수용 기준 1의 실제 출력은 I1이 본다.

### layers

| 계층 | 판정 | 사유 |
|---|---|---|
| unit | required | 출력 문자열이 바뀌는 동작 변경이고, 그 절이 나오는 경우를 보는 테스트가 지금 없다 |
| ui | not-applicable | 화면 없음. 프로파일에 `test.ui` 명령 없음 |
| integration | required | 실제 팩 목록과 CLI를 거친 출력(수용 기준 1), 생성기가 낸 명령 파일(수용 기준 2) |
| e2e | required | 커밋된 `/step` 명령 파일이 사용자가 읽는 것이다(수용 기준 2). 재생성을 빠뜨리면 여기서 걸린다 |

### targets

프로파일의 어느 계층도 `commands.<key>.targets`를 선언하지 않았다. 계층마다 명령이
하나다: `test.unit` · `test.integration` · `test.e2e`.

### 수용 기준과의 대응

| 수용 기준 | 확인 |
|---|---|
| 1. 출력의 절 제목 | U1 · U2 · I1 |
| 2. `/step` 설명과 운영 문서 | U3 · I2 · E1, 문서는 `docs/adr` 밖에서 `프로파일 삽입` 검색 0건 |
| 3. 과거 ADR 불변 | `git diff --name-only`에 `docs/adr/`가 없다 |

## documentation-impact

판정: **required**. 절 제목은 문서가 그대로 옮겨 적은 말이라, 출력이 바뀌면 다음이 낡는다.

- `docs/operations.md` — §1.3.1 「단계 하나를 시작할 때」의 첫 문장
- `tooling/README.md` — 검증 항목 표의 「삽입 단계 계약」 행
- `README.md` — ADR 색인의 ADR-0017 행
- `.claude/commands/step.md` — 생성물. 문서화 단계가 손대지 않고 W2의 재생성으로 맞춘다

낡지 않는 것: `docs/adr/**`(그때의 기록), `docs/walkthrough.md` · `docs/consumer-profile.md`
(이 말을 쓰지 않는다).

## 시각 확인

해당 없음. 화면이 바뀌지 않는다.

## 가정과 미해결

1. **「같은 말」은 글자 그대로 `프로파일 삽입`으로 읽었다.** 요구사항 scope_in 4번과 수용
   기준이 그 말을 가리킨다. `docs/adr` 밖에서 찾은 곳은 여덟 줄이고 전부 위 C1–C4(생성물
   `.claude/commands/step.md` 포함)와 테스트 U2에 들어 있다.
2. **표현이 다른 낡은 말은 범위 밖으로 두었다.** 같은 이유로 낡았지만 「같은 말」은 아니고,
   둘은 통제 어휘와 텔레메트리 계약이라 문구만 고치는 일로 묶기 어렵다. 따로 정할 일이다.
   - `docs/vocabulary.md` 167–168행 「프로파일이 끼운 단계」
   - `packages/telemetry-contracts/event.schema.json` 83행 「프로파일이 끼운 단계면」
   - `tooling/briefing/cli.mjs` 134행, `tooling/generators/commands.mjs` 153행,
     `tooling/briefing/evidence.mjs` 100행, `tooling/validators/contracts.test.mjs` 3287행의 주석
3. **`README.md`의 ADR-0017 색인 행을 범위에 넣었다.** ADR 문서가 아니라 살아 있는 색인이고
   같은 말을 쓴다. 다만 과거 ADR의 결정을 요약한 줄이라, 그 줄도 "그때의 기록"으로 본다면
   C3에서 그 행만 빼면 된다. 다른 계약에 영향이 없다.
4. 안내 항목 줄의 괄호 안 첫 값은 지금도 팩 목록이 준 id(`ui` 팩이면 `frontend`)다. 내부 필드 이름은
   `profile`이지만 출력에 그 이름이 나오지 않아 손대지 않는다.

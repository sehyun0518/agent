# 계약: 기록 명령의 알림과 남은 낡은 말을 「팩이 끼운 단계」로 통일

- 흐름: `change` · run `2026-12-09-inserted-wording`
- 요구사항: `.harness/runs/2026-12-09-inserted-wording/requirements-spec.md`
- 근거: ADR-0059 뒤로 단계를 끼우는 주체는 프로파일이 아니라 팩이다.
- 앞선 계약: `docs/specs/briefing-inserted-label.md`가 단계 안내의 절 제목을 고쳤고, 표현이
  다른 낡은 말은 범위 밖으로 남겼다. 이 계약이 그 나머지를 맡는다. 그 문서는 고치지 않는다.

## 무엇이 바뀌는가

기록 명령(`npm run record`)이 팩이 끼운 단계에 증거를 적을 때 덧붙이는 **알림 한 문장**과,
같은 낡은 말을 적은 주석 · 테스트 이름 · 문서 · 스키마 설명이 바뀐다. 언제 알리는지, 무엇을
적는지, 종료 코드, 증거 레코드의 모양은 바뀌지 않는다.

화면이 없다. 컴포넌트 · props · API 스키마 · 측정 이벤트는 이 변경에 없다(요구사항의
`measurement`가 "없음"). 타입 계약 파일을 두지 않는다 — 이 저장소에는 `tsconfig`도
TypeScript 소스도 없어 `tsc --noEmit`의 대상이 없다. 고정할 것은 아래의 문자열과 함수 하나다.

**표기.** 이 문서는 낡은 말을 글자 그대로 적지 않는다. 적으면 수용 기준 2의 검색에 이 문서가
걸린다. 낡은 말의 주어인 「프로파일」 + 조사 「이」 자리를 `{옛}`으로 적는다. 예: `{옛} 끼운
단계`. 같은 이유로 **새 테스트도 낡은 말을 글자 그대로 담지 않는다**(아래 test-plan).

## 고정하는 계약

### C1. 알림 문장 (관찰되는 출력)

`tooling/briefing/record-cli.mjs`는 `<step>`이 워크플로 파일의 단계가 아니고 팩이 끼운
단계일 때, 표준 출력의 끝에 다음을 낸다.

```text
<빈 줄>
<단계> 는 팩이 끼운 단계다 (<id>).
```

- `<단계>`는 명령줄의 `<step>` 인자 그대로다(코드의 `stepId`).
- `<단계>`와 `는` 사이에 공백이 하나 있다(지금과 같다 — 같은 파일의 다른 알림도 그렇게 쓴다).
- 문장은 마침표로 끝나고 그 뒤에 아무것도 붙지 않는다.
- 출력 어디에도 옛 문장(`<단계> 는 <id> {옛} 끼워 넣은 단계다.`)이 없다.
- 알림을 내는 조건과 자리는 지금과 같다: 적은 뒤에도, `--dry-run`에서도 나온다. 거부해서
  0이 아닌 코드로 끝나면 나오지 않는다. 워크플로 파일의 단계면 나오지 않는다. 표준 오류가
  아니라 표준 출력이다.
- 이 줄에는 `알림:` 머리말이 없다(지금과 같다). 붙이지 않는다.

### C2. `<id>`가 코드의 어느 값인가

`<id>`는 `insertedStep(workflow, stepId, profiles).profile`이다 — 지금 문장의 첫머리에 있던
바로 그 값이고, 자리만 문장 끝의 괄호 안으로 옮긴다.

그 값은 **그 단계를 `workflowExtensions`로 선언한 프로파일 객체의 `id`**다
(`tooling/briefing/step.mjs`의 `insertedStep`이 `profile: profile.id`로 채운다). 기록 명령을
거치면 그 객체는 `loadProfiles`가 팩 목록에서 만든 것이고, 그 `id`는
`baseProfile`이 준 **팩 목록의 `namespace`**다(`tooling/validators/pack-catalog.mjs`).
지금 팩 목록에서는 `frontend`다.

**팩의 id(`ui`)가 아니다.** `ui` 팩이 끼운 `accessibility` 단계에 적으면 알림은 다음이다.

```text
accessibility 는 팩이 끼운 단계다 (frontend).
```

단계 안내는 같은 값을 `(팩 목록 frontend)`라고 이름 붙여 보여 준다
(`renderStepBriefing`의 「실행자」 줄). 요구사항이 괄호 안을 `<id>`만으로 정했으므로 여기서는
이름표를 붙이지 않는다. 「가정과 미해결」 1번.

`insertedStep`의 반환 필드 이름 `profile`은 바꾸지 않는다. 그 이름을 보는 테스트와 단계
안내(`inserted.by`)가 있고, 출력에는 이름이 나오지 않는다.

### C3. 순수 함수로 빼는 책임

문장을 만드는 일을 `tooling/briefing/record.mjs`로 옮긴다. 이 파일의 머리말이 정한 규칙이다
— 판단과 문구는 `record.mjs`에 있고 회귀 케이스가 거기 붙는다 (ADR-0052). 같은 파일의
`undeclaredKind` · `describeRefusal`과 같은 자리다.

```js
/**
 * 팩이 끼운 단계에 적었을 때의 알림 한 줄. 끼운 단계가 아니면 null.
 *
 * @param {string} stepId 명령줄의 단계 id
 * @param {{profile?: string} | null | undefined} inserted `insertedStep`의 결과
 * @returns {string | null}
 */
export function insertedStepNotice(stepId, inserted)
```

| 입력 | 출력 |
|---|---|
| `('accessibility', { profile: 'frontend' })` | `'accessibility 는 팩이 끼운 단계다 (frontend).'` |
| `('accessibility', null)` · `('accessibility', undefined)` | `null` |
| `('accessibility', {})` · `{ profile: '' }` · `{ profile: 42 }` | `'accessibility 는 팩이 끼운 단계다.'` |

- 반환값에 줄바꿈이 없다. 앞의 빈 줄은 CLI가 붙인다.
- 던지지 않는다. 부수효과가 없다 — 읽지도 쓰지도 출력하지도 않는다.
- 셋째 행: `profile`이 비지 않은 문자열이 아니면 괄호를 통째로 뺀다. `(undefined)`를 내지
  않기 위해서다. 「가정과 미해결」 2번.

CLI는 `inserted`를 지금처럼 구해 이 함수에 넘기고, `null`이 아니면 빈 줄 뒤에 찍는다.
`inserted`는 워크플로 파일의 단계면 이미 `null`이다(`step ? null : insertedStep(…)`).
지금의 `!stepIds(workflow).includes(stepId)` 검사를 남길지는 구현의 선택이고, 관찰되는
출력은 C1과 같아야 한다.

### C4. 주석 · 테스트 이름 (동작과 무관)

행 번호는 이 계약을 쓴 시점의 것이다. 구현은 문구로 찾는다.

| 파일 | 지금 | 바꾼 뒤 |
|---|---|---|
| `tooling/briefing/cli.mjs` 147행 주석 | `{옛} 끼워 넣은 단계도 이 흐름의 단계다.` | `팩이 끼운 단계도 이 흐름의 단계다.` |
| `tooling/briefing/step.mjs` 340행 `knownStepIds` 문서 주석 | `…워크플로의 단계와 {옛} 끼워 넣은 단계.` | `…워크플로의 단계와 팩이 끼운 단계.` |
| `tooling/briefing/evidence.mjs` 100행 문서 주석 | `{옛} 삽입 단계로 넣은 네임스페이스 kind(…)는 어휘 밖이라` | `팩이 끼운 단계의 네임스페이스 kind(…)는 어휘 밖이라` |
| `tooling/validators/contracts.test.mjs` 3326행 주석 | `{옛} 삽입 단계로 넣은 kind는 어휘 밖이다.` | `팩이 끼운 단계의 kind는 어휘 밖이다.` |
| `tooling/validators/contracts.test.mjs` 3475행 테스트 이름 | `{옛} 끼워 넣은 단계도 이 흐름의 단계다` | `팩이 끼운 단계도 이 흐름의 단계다` |

바꾼 테스트 이름은 그 파일의 다른 테스트 이름과 겹치지 않는다(확인했다 — 같은 말은
`tooling/briefing/cli.mjs` 105행의 주석에만 있다). 그 테스트의 단언은 고치지 않는다.

### C5. 문서 · 스키마 설명

| 파일 | 지금 | 바꾼 뒤 |
|---|---|---|
| `docs/vocabulary.md` 167행 | `**`specification`은 {옛} 끼운 단계를 모른다**` | `**`specification`은 팩이 끼운 단계를 모른다**` |
| `docs/vocabulary.md` 168행 | `그래서 {옛} 끼운 단계는 자기 네임스페이스에…` | `그래서 팩이 끼운 단계는 자기 네임스페이스에…` |
| `docs/walkthrough.md` 259행 제목 | `## 6. accessibility — {옛} 끼워 넣은 단계` | `## 6. accessibility — 팩이 끼운 단계` |
| `packages/telemetry-contracts/event.schema.json` 83행 `producedBy.description` | `…또는 {옛} 끼운 단계면 그 runner.` | `…또는 팩이 끼운 단계면 그 runner.` |

- 스키마는 `description` 문자열만 바뀐다. `type` · `pattern` · `required` 등 검증에 쓰이는
  키는 그대로다. 파일은 유효한 JSON으로 남는다.
- `docs/walkthrough.md`의 제목이 바뀌면 그 제목의 앵커도 바뀐다. 저장소 안에 그 앵커를
  가리키는 링크는 없다(`docs/adr` · `docs/specs` 밖에서 `6. accessibility`를 찾아 그 한 줄만
  나왔다).

### 바꾸지 않는 것

- `docs/adr/` 아래 전부, `docs/specs/briefing-inserted-label.md` (요구사항 scope_out).
  변경 파일 목록에 나오면 수용 기준 3 위반이다.
- 식별자 이름: `insertedStep` · `inserted.profile` · `inserted.by` · `profiles` · `insertionsFor`.
- 세 가지 낡은 말에 **들지 않는** 「끼워 넣은 단계」: `tooling/briefing/record-cli.mjs`
  79–80 · 86행, `tooling/briefing/step.mjs` 342 · 360행의 주석. 주체를 프로파일이라고 적지
  않아 수용 기준 2의 검색에 걸리지 않는다. 「가정과 미해결」 3번.
- 생성물(`.claude/` · `.codex/`). 세 가지 낡은 말이 거기 없고, 이 변경이 고치는 소스 중
  생성기의 입력은 없다. `npm run generate`를 다시 돌릴 일이 없다.

## 작업 단위와 병렬화

컴포넌트 트리는 없다. 데이터 흐름은 한 줄이다: 팩 목록(`packs/packs.yaml`) →
`loadProfiles` → `insertedStep`의 `profile` → `insertedStepNotice` → 기록 명령의 표준 출력.

| 단위 | 파일 | 서로 기다리는가 |
|---|---|---|
| W1 알림 문장 | `tooling/briefing/record.mjs` (C3), `tooling/briefing/record-cli.mjs` (C1 · C2) | 독립 |
| W2 주석 · 테스트 이름 | `tooling/briefing/cli.mjs`, `tooling/briefing/step.mjs`, `tooling/briefing/evidence.mjs`, `tooling/validators/contracts.test.mjs` (C4) | W1과 파일이 겹치지 않는다. 단 아래 참고 |
| W3 문서 · 스키마 설명 | `docs/vocabulary.md`, `docs/walkthrough.md`, `packages/telemetry-contracts/event.schema.json` (C5) | 독립 — 문서화 단계의 몫 |

W1의 단위 테스트와 W2의 테스트 이름 · 주석이 같은 파일(`tooling/validators/contracts.test.mjs`)에
들어간다. 편집이 겹치므로 그 파일은 한 작업자가 차례로 고친다. W3은 어느 것과도 겹치지 않는다.

## test-plan

### 작업 단위별 responsibility

- W1: 기록 명령이 팩이 끼운 단계에 적을 때 「<단계> 는 팩이 끼운 단계다 (<id>).」라고 알린다.
- W2: 주석과 테스트 이름이 같은 말을 쓴다(동작 없음 — 검색으로 확인).
- W3: 통제 어휘 문서 · 워크스루 · 텔레메트리 스키마 설명이 같은 말을 쓴다(동작 없음 — 검색으로 확인).

### pureFunctions

| 모듈 | export | 입력 | 출력 | 오류 | 부수효과 |
|---|---|---|---|---|---|
| `tooling/briefing/record.mjs` | `insertedStepNotice` (새로) | `stepId: string`, `inserted: {profile?: string} \| null \| undefined` | C3의 표. 문자열 또는 `null` | 없음(던지지 않는다) | 없음 |

### unit — `tooling/validators/contracts.test.mjs`

- U1 (새로): `insertedStepNotice('accessibility', { profile: 'frontend' })`가 정확히
  `'accessibility 는 팩이 끼운 단계다 (frontend).'`와 같다. 정확히 같다는 단언이 옛 문장이
  아님도 함께 본다 — 옛 말을 따로 적어 견주지 않는다.
- U2 (새로): `inserted`가 `null` · `undefined`면 `null`.
- U3 (새로): `profile`이 없거나 빈 문자열이면 정확히 `'accessibility 는 팩이 끼운 단계다.'`.
  `undefined`라는 글자를 담지 않는다.
- U4 (새로): 기존 「…단계도 이 흐름의 단계다」 테스트가 쓰는 `insertedStep(…)`의 결과를
  그대로 넘겨 `'design 는 팩이 끼운 단계다 (fe).'`가 나온다 — `<id>`가 `insertedStep`의
  `profile`이라는 C2를 고정한다. 새 테스트로 두든 그 테스트에 단언을 더하든 설계의 선택이다.

red 기대: U1–U4는 지금 코드에서 실패한다(`insertedStepNotice`라는 export가 없다).

### ui

해당 없음. 화면이 없고 프로파일에 `test.ui` 명령이 없다. 컴포넌트 · 상태 · 상호작용 ·
test-id가 없다.

### integration — `tooling/validators/generation-failure.test.mjs`

경계: 팩 목록 → 프로파일 읽기(`loadProfiles`) → `insertedStep` → 기록 명령의 표준 출력.
단위 테스트는 손으로 만든 `inserted`를 넣으므로, 실제 팩 목록을 읽은 명령이 그 문장을
내는지와 `<id>`에 실제로 무엇이 오는지는 여기서만 본다. 같은 파일의 I1(단계 안내 CLI)이
같은 준비 과정을 쓴다.

- I3: 임시 폴더에 `packs: [ui]`인 `.agent-harness/profile.yaml`을 두고
  `node tooling/briefing/record-cli.mjs change accessibility review-findings <어휘가 허용하는 status> --artifact <아무 경로> --run r1 --profile <그 파일>`을
  돌린다(`--dry-run`을 붙여도 된다 — 알림은 그때도 나온다). 종료 코드 0, 표준 출력이
  `/^accessibility 는 팩이 끼운 단계다 \(frontend\)\.$/m`에 맞고 `/끼워 넣은 단계다/`에 맞지
  않는다(옛 문장이 없다는 단언 — 낡은 말을 글자 그대로 적지 않으려고 뒷부분만 본다).
- I4: 같은 폴더에서 워크플로 파일의 단계(예: `unit-red`에 `test.unit.result failed`)에 적으면
  표준 출력이 `팩이 끼운 단계다`를 담지 않는다.

`frontend`는 지금 팩 목록의 `namespace`다. 테스트가 그 값을 `packs/packs.yaml`에서 읽어
견줄지 글자로 적을지는 설계의 선택이다.

red 기대: I3은 지금 코드에서 실패한다(옛 문장이 나온다). I4는 지금도 통과한다(없음을 보는
단언이라).

### e2e — 해당 없음

이 저장소의 e2e 계층(`tooling/validators/*.e2e.test.mjs`)은 **커밋된 생성물**을 읽는다 —
이 저장소에서 흐름 명령을 여는 사람이 보는 `.claude/commands/*.md`다. 생성기도 명령도 돌리지
않는 것이 그 파일의 규칙이다.

이 변경은 그 계층에서 관찰되지 않는다.

- 알림은 명령을 돌려야 나오는 출력이다. 커밋된 어느 파일에도 적혀 있지 않다.
- 세 가지 낡은 말은 생성물에 없다(`git grep`이 `.claude/` · `.codex/`에서 찾지 못했다).
- 하네스 자신의 프로파일은 `packs: []`라 이 저장소에서 `npm run record`를 돌려도 그 알림은
  나오지 않는다. 사용자가 그 문장을 만나는 길은 팩을 고른 소비 저장소뿐이고, 그것은 I3이 본다.

### layers

| 계층 | 판정 | 사유 |
|---|---|---|
| unit | required | 출력 문자열이 바뀌는 동작 변경이고, 문장을 만드는 순수 함수가 새로 생긴다. 지금은 이 알림을 보는 테스트가 없다 |
| ui | not-applicable | 화면 없음. 프로파일에 `test.ui` 명령 없음 |
| integration | required | 실제 팩 목록과 CLI를 거친 출력이 수용 기준 1이다. `<id>`에 팩 목록의 `namespace`가 온다는 것은 이 경계에서만 드러난다 |
| e2e | not-applicable | 그 계층이 읽는 커밋된 생성물에 알림도 낡은 말도 없다. 생성기의 입력이 바뀌지 않아 생성물이 달라지지 않는다 |

### targets

프로파일의 어느 계층도 `commands.<key>.targets`를 선언하지 않았다. 계층마다 명령이
하나다: `test.unit` · `test.integration`. `test.e2e`는 이 변경의 대상이 아니지만 최종 검증이
회귀를 보려고 돌리는 것은 막지 않는다.

### 수용 기준과의 대응

| 수용 기준 | 확인 |
|---|---|
| 1. 알림 문장 | U1–U4 · I3 · I4 |
| 2. 낡은 말 0건 | `git grep -n -E "프로파일이 (끼운\|끼워 넣은\|삽입 단계로 넣은)" -- . ':!docs/adr' ':!docs/specs/briefing-inserted-label.md'`가 0건. 아래 「가정과 미해결」 4번 |
| 3. 과거 기록 불변 | `git diff --name-only`에 `docs/adr/`와 `docs/specs/briefing-inserted-label.md`가 없다 |
| 4. commit · push · PR 없음 | `git log`의 머리가 시작할 때와 같다(`abe4bc4`) |

## documentation-impact

판정: **required**. 고칠 대상 자체가 문서다.

- `docs/vocabulary.md` — 「도메인 단계의 생략 어휘는 여기 온다」 문단의 두 곳 (C5)
- `docs/walkthrough.md` — 6절의 제목 (C5)
- `packages/telemetry-contracts/event.schema.json` — `producedBy`의 `description` (C5).
  문서 파일은 아니지만 계약을 읽는 사람이 보는 설명이라 문서화 단계의 몫으로 둔다

낡지 않는 것:

- `docs/operations.md` · `README.md` · `tooling/README.md` · `.claude/commands/record.md` —
  기록 명령의 쓰는 법은 적지만 이 알림의 문장을 옮겨 적지 않았다.
- `docs/adr/**` · `docs/specs/briefing-inserted-label.md` — 그때의 기록이다.

## 시각 확인

해당 없음. 화면이 바뀌지 않는다.

## 가정과 미해결

1. **`<id>`에는 팩의 id가 아니라 팩 목록의 `namespace`가 온다.** 요구사항은 `<id>`가 무엇인지
   구현 단계가 코드에서 확인하라고 했고, 코드의 값은 C2와 같다. 「팩이 끼운 단계다
   (frontend)」는 `frontend`라는 팩이 끼웠다고 읽히기 쉬운데, 실제로 끼운 팩은 `ui`다.
   이 계약은 요구사항대로 **지금 문장에 있던 값을 그대로 옮긴다.** 팩의 id를 보이려면
   `applyPacks`가 끼운 단계마다 어느 팩의 것인지를 남겨야 하고, 그것은 문구 정정의 범위를
   넘는다. 따로 정할 일이다.
2. **`profile`이 없을 때 괄호를 뺀다(C3 셋째 행).** 요구사항에 없는 경우다. 기록 명령을 거치면
   팩 목록의 `namespace`가 늘 문자열이라 이 경우는 나오지 않는다. 함수가 `(undefined)`를 내지
   않도록 정했을 뿐이고, 빼려면 C3의 셋째 행과 U3만 지우면 된다.
3. **주체를 적지 않은 「끼워 넣은 단계」는 그대로 둔다.** `record-cli.mjs` 79–80행의
   `끼워 넣은 단계면 프로파일에서 온다`는 같은 이유로 낡았을 수 있지만 요구사항의 세 가지
   말에 들지 않는다. `docs/walkthrough.md` 6절 본문의 `프로파일은 스킬에 "따로 돈다 · …"만
   적고`도 같다. 고치지 않는다.
4. **이 문서와 새 테스트가 수용 기준 2를 스스로 깨지 않게 했다.** 요구사항이 검색에서 빼는
   곳은 `docs/adr/`와 `docs/specs/briefing-inserted-label.md` 둘뿐이라, 이 문서나 새 테스트가
   낡은 말을 인용하면 0건이 되지 않는다. 그래서 이 문서는 `{옛}` 표기를 쓰고(위 「표기」),
   테스트는 옛 문장이 없다는 단언을 `/끼워 넣은 단계다/`처럼 주어를 뺀 모양으로 적는다.
   뒤 단계(테스트 설계 · 구현 · 문서화 · 판정)가 남기는 커밋되는 글도 같은 규칙을 따라야 한다.
   `.harness/`는 git이 무시하므로 `git grep`에 걸리지 않는다.

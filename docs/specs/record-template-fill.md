# 계약: 단계 안내의 「적는 법」 · 「옮겨 적을 때」 줄을 정해진 값으로 채워 찍는다

- 흐름: `change` · run `2026-12-14-record-template-fill`
- 요구사항: `requirements` 단계가 낸 작업 스펙이다(완결성 `passed`, 추론 없음). 그 파일은 커밋되지
  않으므로 수용 기준 다섯을 아래 「요구사항」에 옮겨 적었다.
- 앞선 계약과의 관계: [`transcription-rule.md`](transcription-rule.md)의 C1이 정한 `HOW` 줄의 글자는
  파일 이름 자리만 빼고 그대로다. [`record-multiple-artifacts.md`](record-multiple-artifacts.md)가 정한
  최종 검증의 `--artifact` 여럿은 그대로다. `docs/specs/`의 다른 문서는 고치지 않는다.

## 요구사항

1. 남길 증거의 kind가 하나이고 status가 하나로 정해진 단계(예: `decide`의 `options` →
   `decision-options recorded`, `record` → `decision-record recorded`)의 `npm run step` 출력에서
   「적는 법」 줄이 `<kind> <status>` 대신 그 값을 찍는다.
2. kind · status가 여럿인 단계의 「적는 법」 줄은 전과 같이 `<kind> <status>`를 찍는다. 이미 값을 채워
   찍는 자리(최종 검증의 `--artifact` 여럿, 흐름 밖에서 오는 증거의 적는 법)의 출력도 전과 같다.
3. 증거를 대조한 안내에서 실행 폴더에 `return-<단계>.md`가 이미 있으면 「옮겨 적을 때」 줄이 `-2`부터
   비어 있는 첫 이름을 찍는다. 없으면 `return-<단계>.md`, 대조하지 않은 안내도 `return-<단계>.md`다.
4. 위 1 – 3 이외의 안내 줄은 전과 같고, 종료 코드는 모든 경우에 전과 같다. 테스트로 확인한다.
5. ADR은 ADR-0052와 ADR-0082에 한 줄씩 반영된다. 1이 대조하지 않은 안내에도 적용되는지의 근거가 이
   계약에 적혀 있다(C3).

하지 않는 것: 기록 명령(`npm run record`)의 동작 변경, 역할 문서 · 게이트 · 흐름 선언의 변경, 위 1 – 3
이외의 안내 줄과 종료 코드의 변경, 최종 검증의 `--artifact` 여럿 · 흐름 밖에서 오는 증거의 적는 법의 변경.

## 제약

구현 · 테스트 · 문서화 단계가 모두 지킨다.

- `tooling/` 코드와 테스트에 이력 서술 · PR 번호 · 결정 이유 문단을 주석으로 쓰지 않는다. 함수당 많아야
  한 줄 설명, 코드만으로 알 수 없는 함정 한 줄, 객체 모양을 알리는 타입 줄만 쓴다.
- 문서(`docs/**/*.md` · `README.md`)와 `tooling/**/*.mjs`에 리뷰 봇 업체 이름을 적지 않는다.
- `.claude/` · `.codex/`는 손으로 고치지 않는다. 이 변경은 생성기 입력을 건드리지 않으므로
  `npm run generate`가 낼 차이가 없어야 한다(C6).

## 무엇이 바뀌는가

| 곳 | 지금 | 바뀐 뒤 |
|---|---|---|
| 「남겨야 하는 증거」의 「적는 법」 줄 | 언제나 `<kind> <status>` | 선언한 kind가 하나이고 어휘가 그 kind에 status를 하나만 허용하면 그 두 값. 아니면 그대로 (C1 · C2) |
| 역할 아래 「옮겨 적을 때」 줄 | 언제나 `return-<단계 id>.md` | 안내가 실행 폴더의 목록을 가졌으면 그 폴더에서 비어 있는 첫 이름(`return-<id>.md` → `-2` → `-3` …). 목록이 없으면 그대로 (C1 · C2) |
| `docs/adr/0052-…` · `docs/adr/0082-…` · `docs/operations.md` | — | 한 줄 · 한 줄 · 두 자리 (「documentation-impact」) |

`buildStepBriefing`의 반환 모양 · CLI 인자 · 종료 코드 · 증거 어휘 · 기록 명령 · 흐름 · 역할 선언 ·
생성기는 바뀌지 않는다. CLI(`tooling/briefing/cli.mjs`)도 고치지 않는다 — 실행 폴더 목록은 이미
`briefing.existingArtifacts`로 실린다(`cli.mjs:111-112`).

화면이 없다. 컴포넌트 · props · API 스키마 · 측정 이벤트는 이 변경에 없다(요구사항의 `measurement`가
「없음」). 이 저장소에는 `tsconfig`도 TypeScript 소스도 없어 타입 계약 파일을 두지 않는다(기존
`docs/specs/`의 규약과 같다). 고정하는 것은 아래의 함수 입출력과 문자열이다.

## 고정하는 계약

### C1. 순수 함수 — `tooling/briefing/step.mjs`

새 export 하나, 기존 export 둘의 인자 하나씩. 모두 부수효과가 없고 던지지 않으며 입력을 바꾸지 않는다.

```js
/**
 * 「적는 법」 줄에 채울 kind와 status. 정해지지 않았으면 null.
 * @param {Array<{kind?: string, statuses?: string[]}>|null|undefined} evidence buildStepBriefing이 낸 `evidence`
 * @returns {{kind: string, status: string} | null}
 */
export function fixedKindStatus(evidence)

/**
 * @param {string} step 단계 id
 * @param {string[]} [existing] 실행 폴더에 이미 있는 이름들. 배열이 아니면 번호를 붙이지 않는다
 * @returns {string|null}
 */
export function transcriptionFileName(step, existing)

/** @param {{step?: string, leavesArtifact: boolean, execOriginal: boolean, existing?: string[]}} context */
export function transcriptionLines(agent, { step, leavesArtifact, execOriginal, existing })
```

**`fixedKindStatus`** — 아래를 차례로 본다.

1. `evidence`가 배열이 아니면 `null`.
2. 객체이고 `kind`가 비어 있지 않은 문자열인 항목만 센다. 서로 다른 `kind`가 정확히 하나가 아니면 `null`.
   같은 `kind`가 두 번 선언됐으면 하나로 센다. `required`가 거짓인 선언도 센다.
3. 그 `kind`의 항목 가운데 `statuses`가 배열인 첫 항목을 본다. 그 배열의 길이가 1이고 원소가 비어 있지
   않은 문자열이면 `{ kind, status: statuses[0] }`, 아니면(배열이 없거나 · 비었거나 · 둘 이상) `null`.

| 입력 | 반환 |
|---|---|
| `[{kind:'decision-options', statuses:['recorded']}]` | `{kind:'decision-options', status:'recorded'}` |
| `[{kind:'changed-files', statuses:['recorded']}, {kind:'contract-deviation', required:false, statuses:['recorded']}]` | `null` (kind 둘) |
| `[{kind:'test.final.result', statuses:['passed','failed','errored']}]` | `null` (status 셋 — kind만 채우지 않는다) |
| `[{kind:'x'}]` · `[{kind:'x', statuses:[]}]` · `[{kind:'x', statuses:['']}]` | `null` |
| `[null, 3, {kind:''}, {kind:'x', statuses:['recorded']}]` | `{kind:'x', status:'recorded'}` |
| `[{kind:'x', statuses:['recorded']}, {kind:'x', statuses:['recorded']}]` | `{kind:'x', status:'recorded'}` |
| `null` · `undefined` · `{}` · `[]` | `null` |

**`transcriptionFileName(step, existing)`** — `step`이 비어 있지 않은 문자열이 아니면 `null`(지금과 같다).
`existing`이 배열이 아니면 `return-<step>.md`(지금과 같다). 배열이면 그 안의 문자열만 보고,
`return-<step>.md`가 없으면 그것, 있으면 `n = 2, 3, …` 가운데 `return-<step>-<n>.md`가 없는 첫 이름이다.
`n`은 `existing.length + 2`를 넘지 않으므로 반드시 끝난다.

| `step` · `existing` | 반환 |
|---|---|
| `'review'` · 없음 | `return-review.md` |
| `'review'` · `[]` | `return-review.md` |
| `'review'` · `['evidence.yaml', '_session', 'return-unit-red.md']` | `return-review.md` |
| `'review'` · `['return-review.md']` | `return-review-2.md` |
| `'review'` · `['return-review.md', 'return-review-2.md']` | `return-review-3.md` |
| `'review'` · `['return-review.md', 'return-review-3.md']` | `return-review-2.md` |
| `'review'` · `['return-review-2.md']` | `return-review.md` |
| `'review'` · `[null, 3, 'return-review.md']` | `return-review-2.md` |
| `''` · `undefined` · `null` · `3` · (어느 `existing`이든) | `null` |

**`transcriptionLines`** — 지금의 표(어느 줄을 내는지)와 줄의 글자는 그대로다. 바뀌는 것은 `HOW`의 파일
이름 자리 하나다.

- `step`이 비어 있지 않은 문자열이면 그 자리는 `transcriptionFileName(step, existing)`이다.
- 아니면 지금처럼 `return-<단계 id>.md`다. 자리표시에는 번호를 붙이지 않는다.
- 머리 줄 `「옮겨 적음 — <a>의 반환 · 단계 <s> · <YYYY-MM-DD>」`의 `<s>`는 언제나 단계 id다 — 번호가 붙지 않는다.

```js
`${INDENT}옮겨 적을 때  실행 폴더의 ${name} — 첫 줄 「${transcriptionHeader({ agent: a, step: s })}」, 반환 본문은 고치지 않는다, 부른 쪽이 더한 것은 본문 뒤 「${TRANSCRIPTION_ADDENDUM_HEADING}」 절에만 (docs/operations.md §1.4.2)`
```

`existing`을 주지 않은 호출(지금의 테스트 U5 – U12)은 글자 하나 바뀌지 않는다.

### C2. 단계 안내의 배선 — `renderStepBriefing`

- 역할 아래 줄: `transcriptionLines(agent, { step: b.step, leavesArtifact, execOriginal: hasExecOriginal(b), existing: b.existingArtifacts })`.
- 「적는 법」 줄(지금 `step.mjs:1278`): `<kind> <status>` 자리에 `fixedKindStatus(b.evidence)`가 `null`이
  아니면 `${kind} ${status}`, `null`이면 지금의 `<kind> <status>`. 앞뒤 글자(`--summary "<한 줄>"`,
  `--artifact` 자리, 선택 인자 자리)는 그대로다. 최종 검증의 `--artifact` 여럿과 그 아래 한 줄도 그대로다.
- 「흐름 밖에서 오는 증거」의 적는 법(`step.mjs:1235`) · 승인 묶음 · 이탈 묶음의 적는 법은 건드리지 않는다.
- `buildStepBriefing` · `insertedStepBriefing`의 반환 모양은 그대로다. `statuses`는 지금처럼 어휘에서
  붙는다(`step.mjs:729-733` · `:786`). `existingArtifacts`는 지금처럼 CLI가 붙인다.

### C3. 위임 항목의 결정

| 위임 항목 | 정한 것 | 까닭 |
|---|---|---|
| 「하나로 정해져 있다」를 어디서 읽는가 | **증거 어휘**(`packages/manifest-contracts/vocabulary.json`의 `evidence.<kind>.statuses`)를 안내가 이미 붙여 둔 `evidence[].statuses`로 읽는다. kind의 수는 **capability(또는 변형 · 끼운 단계)의 증거 선언**으로 센다 | 어휘는 기록 명령이 허용하지 않는 status를 거절하는 바로 그 목록이다(`record.mjs:53-62` → `evidence.mjs:133-137` `status-not-allowed`). 허용 값이 하나면 다른 값은 적을 수 없으므로 「정해져 있다」가 참이다. 흐름의 전이 조건(`expect`)은 뒤 단계가 **바라는** 값일 뿐 다른 값도 적을 수 있다(예: `contract-diff`는 `recorded`를 바라지만 `violated`도 허용). capability의 `completion.expectedStatus`도 같은 까닭으로 쓰지 않는다 |
| kind는 하나인데 status가 여럿이면 kind만 채우는가 | **채우지 않는다** — `<kind> <status>` 그대로 | 수용 기준 2가 「kind · status가 여럿인 단계」를 전과 같이 두라고 한다. status를 고르는 것은 판정이라 부른 쪽이 어차피 그 줄을 고친다. 반만 채운 셋째 모양을 만들지 않는다. 해당 단계: `final-verification`(`test.final.result`), `incident`의 `mitigation` · `cause`, `investigate`의 `findings`, `performance`의 `verdict`, `rollout`의 `verify` · `record` |
| 1이 대조하지 않은 안내에도 적용되는가 | **적용된다.** 증거를 대조했는지와 무관하다 | 채우는 값은 선언과 어휘에서만 온다. 둘 다 안내가 `--run` 없이도 언제나 읽는다(`cli.mjs:85-97`). 증거 파일은 그 값을 바꾸지 못한다 — 기록 명령이 같은 어휘로 거절하므로 대조 여부와 무관하게 적을 수 있는 값은 그것 하나다. 같은 안내의 「흐름 밖에서 오는 증거」 적는 법도 이미 대조와 무관하게 선언의 값을 채워 찍는다(`step.mjs:1229-1239`, `externalConditions`는 증거를 받지 않는다). 2(이름 번호)가 대조에 기대는 것은 실행 폴더라는 관찰 대상이 있어야 하기 때문이고, 1에는 그런 대상이 없다 |
| 「옮겨 적을 때」 이름 계산에 `existingArtifacts`를 쓰는가 | **쓴다.** `b.existingArtifacts`를 그대로 넘긴다. CLI를 고치지 않는다 | CLI가 실행 id를 정했고 그 폴더가 있으면 어느 단계 안내에든 그 폴더의 이름 목록을 싣는다(`cli.mjs:111-112`). 최종 검증 전용이 아니다. 렌더는 파일을 읽지 않고 순수로 남는다 |

그 밖에 스스로 정한 것:

- **「증거를 대조한 안내」의 경계는 `b.existingArtifacts`가 배열인가다.** CLI는 실행 id가 정해지고(`--run`
  이거나 흐름이 하나) 그 폴더가 있을 때만 그것을 싣는다. 실행 id를 정하지 못한 안내(흐름이 여럿 · 없음)와
  `--run`이 가리킨 폴더가 없는 안내는 `return-<단계 id>.md`다. 폴더는 있는데 `evidence.yaml`이 없는 안내는
  표준 출력 끝이 「증거를 대조하지 않았다 — … 이 없다」여도 폴더를 보고 번호를 붙인다 — 요구사항이
  「증거를 대조한 안내(실행 폴더가 있다)」로 정의했고, 덮어쓰기를 막는 것이 이 줄의 목적이다.
- **kind의 수에 선택 증거를 센다.** 구현 · 테스트 작성 단계는 `changed-files`와 선택인 `contract-deviation`을
  선언한다. 하나만 채우면 어긋남을 적을 때 줄이 틀린 값을 권한다.
- **어휘를 못 읽었으면 채우지 않는다.** `statuses`가 붙지 않으므로 `null`이다. 네임스페이스 kind(`ns:kind`)도
  어휘 밖이라 채우지 않는다.
- **번호의 모양은 실행 도구와 같은 `-<n>`이고 `-2`부터다**(ADR-0082 결정 1 · `exec.mjs:82-84`). 빈 번호가
  있으면 그것을 쓴다(`-3`만 있으면 `-2`). 확장자 · 대소문자는 바꾸지 않고 문자열 그대로 견준다.
- **번호를 붙이는 것은 역할 아래의 「옮겨 적을 때」 줄뿐이다.** 그 줄을 내지 않는 역할(쓰기 도구를 선언한
  역할)에는 줄이 없다 — 지금과 같다.
- **새 ADR을 두지 않는다.** 바뀌는 것은 두 ADR이 이미 정한 규칙(결정 5의 적는 명령, 결정 1의 번호)을 안내가
  더 채워 보이는 것이고, 새 통제 · 대가가 없다. ADR-0052와 ADR-0082에 한 줄씩이다.

지금의 선언으로 「적는 법」이 채워지는 단계(어휘 · 흐름 파일을 읽어 확인):

| 흐름 | 단계 | 채워지는 값 |
|---|---|---|
| `change` · `change-light` · `bugfix` | `documentation` · `inspect` · `commit` | `changed-files recorded` |
| `change` · `change-light` · `review` | `pr-preview` | `changed-files recorded` |
| `review` | `inspect` · `pr-preview` | `changed-files recorded` |
| `decide` | `options` · `record` | `decision-options recorded` · `decision-record recorded` |
| `incident` | `impact` · `prevention` | `incident-impact recorded` · `incident-prevention recorded` |
| `investigate` | `question` | `investigation-question recorded` |
| `performance` | `baseline` · `hypothesis` · `remeasure` | `performance-baseline recorded` · `performance-hypothesis recorded` · `performance-remeasurement recorded` |
| `rollout` | `inspect` · `plan` | `rollout-target recorded` · `rollout-plan recorded` |

그 밖의 단계는 모두 `<kind> <status>` 그대로다 — kind가 둘 이상(`requirements` · `specification` · 구현 ·
테스트 작성 · red/green · `review` · `push` · `pr-create` · `pr-update` · `rollout`의 `apply`)이거나 status가
여럿(위 표의 kind만 채우지 않는 단계)이다. 팩이 끼운 단계도 같은 규칙이다.

### C4. 바뀔 줄의 전후 (지금 코드를 돌려 본 것)

「지금」은 이 저장소에서 `node tooling/briefing/cli.mjs`를 돌려 받은 글자다.

**채워지는 경우** — `decide options` (프로파일 · `--run` 없음):

```text
지금  :   적는 법    npm run record -- decide options <kind> <status> --summary "<한 줄>" --artifact <경로> [--profile <경로>] [--run <runId>]
바뀐 뒤:   적는 법    npm run record -- decide options decision-options recorded --summary "<한 줄>" --artifact <경로> [--profile <경로>] [--run <runId>]
```

`change commit --run 2026-12-14-record-template-fill`:

```text
지금  :   적는 법    npm run record -- change commit <kind> <status> --summary "<한 줄>" --artifact <경로> [--profile <경로>] --run 2026-12-14-record-template-fill
바뀐 뒤:   적는 법    npm run record -- change commit changed-files recorded --summary "<한 줄>" --artifact <경로> [--profile <경로>] --run 2026-12-14-record-template-fill
```

같은 안내의 「옮겨 적을 때」 줄은 실행 폴더에 `return-commit.md`가 없으므로 그대로다.

**빈칸으로 남는 경우** — `change requirements --profile .agent-harness/profile.yaml --run 2026-12-14-record-template-fill`
(kind 둘). 바뀌지 않는다:

```text
  적는 법    npm run record -- change requirements <kind> <status> --summary "<한 줄>" --artifact <경로> --profile <프로파일> --run 2026-12-14-record-template-fill
```

`change final-verification`(kind 하나 · status 셋)도, 계층 명령이 둘 이상일 때의 `--artifact` 여럿도
바뀌지 않는다. `decide record`의 「흐름 밖에서 오는 증거」 적는 법(`decision-choice chosen … --produced-by <남긴 쪽>`)도 그대로다.

**번호가 붙는 경우** — 같은 `change requirements` 안내. 이 실행 폴더에 `return-requirements.md`가 이미 있다:

```text
지금  :              옮겨 적을 때  실행 폴더의 return-requirements.md — 첫 줄 「옮겨 적음 — discussion의 반환 · 단계 requirements · <YYYY-MM-DD>」, 반환 본문은 고치지 않는다, 부른 쪽이 더한 것은 본문 뒤 「## 덧붙인 것」 절에만 (docs/operations.md §1.4.2)
바뀐 뒤:              옮겨 적을 때  실행 폴더의 return-requirements-2.md — 첫 줄 「옮겨 적음 — discussion의 반환 · 단계 requirements · <YYYY-MM-DD>」, 반환 본문은 고치지 않는다, 부른 쪽이 더한 것은 본문 뒤 「## 덧붙인 것」 절에만 (docs/operations.md §1.4.2)
```

(앞의 「지금 :」 · 「바뀐 뒤:」는 이 문서의 표시다. 줄은 공백 13칸으로 시작한다.) 같은 단계를 `--run` 없이
흐름이 여럿인 저장소에서 부르면 실행 폴더를 모르므로 `return-requirements.md` 그대로다.

### C5. 문서 — `documentation` 단계

아래 글자 그대로 쓴다. 줄바꿈은 문서 폭에 맞게 바꿔도 된다.

**`docs/adr/0052-evidence-record-command.md`** — 결정 5의 「`kind`만 보이면 값은 지어내게 된다.」 바로 다음
줄에 한 줄:

```markdown
그 단계가 선언한 `kind`가 하나이고 어휘가 그 `kind`에 허용하는 `status`가 하나뿐이면 적는 명령의 `<kind> <status>` 자리를 그 값으로 채운다. 값은 선언과 어휘에서만 오므로 증거를 대조하지 않은 안내도 같다 ([계약](../specs/record-template-fill.md)).
```

**`docs/adr/0082-role-return-transcription.md`** — 결정 1의 「안내의 날짜는 자리표시다.」 바로 다음에 한 문장:

```markdown
안내가 실행 폴더를 알면(증거를 대조한 안내) 그 폴더에 같은 이름이 있을 때 `-2`부터 비어 있는 첫 이름을 찍고, 모르면 `return-<단계 id>.md` 그대로다 ([계약](../specs/record-template-fill.md)).
```

**`docs/operations.md`** 두 자리:

1. §1.3.1의 「**「다시 돌릴 명령」에서 돌릴 계층이 둘 이상이면 …**」 문단(「… 적는 법은 `--artifact <경로>`
   하나 그대로다.」로 끝난다) 바로 뒤에 새 문단:

   ```markdown
   **남길 증거의 `kind`가 하나이고 어휘가 그 `kind`에 허용하는 `status`가 하나뿐이면 적는 법이 그 값을 찍는다** (ADR-0052). `decide`의 `options`는 `decision-options recorded`, `documentation` · `commit`은 `changed-files recorded`다. `kind`가 둘 이상이거나 `status`가 여럿이면 `<kind> <status>` 자리표 그대로다 — `kind`만 채우지 않는다. 값은 선언과 어휘에서 오므로 증거를 대조하지 않은 안내도 같다.
   ```

2. §1.4.2 「**옮겨 적는 모양은 정해져 있다**」 목록의 첫 글머리표(「- 파일은 실행 폴더의 `return-<단계 id>.md`다. …」)
   바로 다음에 글머리표 하나:

   ```markdown
   - 단계 안내의 「옮겨 적을 때」 줄은 실행 폴더를 알면 그 폴더를 보고 비어 있는 이름을 찍는다 — `return-review.md`가 있으면 `return-review-2.md`. 실행 폴더를 모르는 안내(흐름을 고르지 못했거나 폴더가 없다)는 `return-<단계 id>.md` 그대로다.
   ```

   이 글머리표는 기존 단언(transcription U13 — 그 블록의 글자들이 「**손으로 적었으면 직후에 모양을 확인한다.**」
   앞에 있다)을 깨지 않는다.

### C6. 생성물

생성기 입력(`capabilities/` · `workflows/` · `packs/` · `policies/`)을 고치지 않는다. 이 변경 뒤
`node tooling/generators/generate.mjs --check`는 어긋남이 없어야 한다. 있으면 멈추고 알린다.

### 다루지 않는 것

- 기록 명령이 kind · status를 채워 주는 것(`npm run record`의 동작은 그대로).
- 「흐름 밖에서 오는 증거」 · 승인 묶음 · 이탈 묶음의 적는 법.
- 역할 아래 줄이 없는 역할(쓰기 도구를 선언한 역할)에 「옮겨 적을 때」 줄을 더하는 것.
- 실행 도구(`npm run exec`)가 찍는 원본 이름.

## 단계별 분할

| 단계 | 고치는 것 | 고치지 않는 것 |
|---|---|---|
| `logic-scaffold` | `step.mjs`에 `export function fixedKindStatus(evidence) { return null }` 자리 하나. `transcriptionFileName` · `transcriptionLines`는 새 인자를 받기만 하고 무시한다(지금 동작 그대로). `renderStepBriefing`은 건드리지 않는다 | 그 밖 전부 |
| `unit-design` | `contracts.test.mjs`에 template-fill U1 – U8, 기존 4479행의 단언 한 줄을 C3에 맞게 고친다(U8) | 제품 코드 |
| `logic` | C1 · C2 (`step.mjs`) | 문서 · CLI |
| `integration-design` | `generation-failure.test.mjs`에 I100 – I103 | 제품 코드 |
| `integration-implementation` | 없을 것으로 본다. CLI가 이미 `existingArtifacts`를 싣고 어휘를 넘긴다. red가 나오면 그 까닭을 고친다 | 문서 |
| `documentation` | C5의 세 파일 | 코드 · 테스트 · 생성기 입력 |

## 작업 단위와 병렬화

| 단위 | 책임 | 파일 | 단계 | 독립성 |
|---|---|---|---|---|
| W1 | 적는 법의 kind · status를 정한다 | `step.mjs` — `fixedKindStatus`와 「적는 법」 줄 | `logic` | 독립 |
| W2 | 옮겨 적을 이름을 정한다 | `step.mjs` — `transcriptionFileName` · `transcriptionLines`와 역할 아래 줄의 배선 | `logic` | 독립 (같은 파일의 다른 함수) |
| W3 | 문서 | C5 | `documentation` | W1 · W2 뒤 (글자는 C5에 고정) |

W1 · W2는 같은 파일이지만 함수가 겹치지 않아 나눠 할 수 있다. 합칠 때 `renderStepBriefing`의 두 줄만 겹친다.

## test-plan

### layers

| 계층 | 판정 | 사유 |
|---|---|---|
| `unit` | required | 새 순수 함수 하나와 기존 순수 함수 둘의 동작, 렌더의 두 줄이 바뀐다. 동작 변경이라 생략할 수 없다 |
| `ui` | not-applicable | 프로파일에 `commands.test.ui`가 없고 `testing.layers`에 `ui`가 없으며 `packs: []`다. 화면이 없다 |
| `integration` | required | 아래 「통합 계층 판정」 |
| `e2e` | not-applicable | 아래 「E2E 계층 판정」 |

`targets`: 프로파일이 계층 명령을 대상별로 선언하지 않았다(`commands.<key>.targets` 없음). 적을 것이 없다.

### pureFunctions

| 모듈 | export | 입력 | 출력 | 오류 | 부수효과 |
|---|---|---|---|---|---|
| `tooling/briefing/step.mjs` | `fixedKindStatus` (새) | 안내의 `evidence` | `{kind, status}` 또는 `null` (C1 표) | 던지지 않는다 | 없음 |
| 같은 곳 | `transcriptionFileName` (인자 더함) | 단계 id · 이미 있는 이름들 | 이름 또는 `null` (C1 표) | 던지지 않는다 | 없음 |
| 같은 곳 | `transcriptionLines` (인자 더함) | 역할 · `{step, leavesArtifact, execOriginal, existing}` | 줄 배열. `HOW`의 이름 자리만 C1 | 던지지 않는다 | 없음 |
| 같은 곳 | `renderStepBriefing` (기존) | 안내 객체 | 두 줄이 C2를 따른다 | 기존과 같다 | 없음 |

### unit — `tooling/validators/contracts.test.mjs`

`existing`을 주지 않는 기존 transcription U1 – U16, 「적는 법」을 보는 기존 단언(3561행 `change unit-red`,
`multi-artifact` U14 계열 8844행, 6124행 `decision-choice chosen`)은 고치지 않고 그대로 통과해야 한다.
**고치는 기존 단언은 하나다** — 4479행 `change accessibility <kind> <status>`(U8).

**단언하는 「적는 법」 줄은 「남겨야 하는 증거」 절의 줄 하나다.** 표준 출력(또는 렌더한 줄 배열)에서
`  적는 법    npm run record -- `(공백 둘 · 「적는 법」 · 공백 넷)로 **시작하는** 줄이다. 같은 안내에 「적는 법」을 담은
다른 줄이 있을 수 있다 — 「흐름 밖에서 오는 증거」의 `    적는 법  npm run record -- …`(`decide record`의
`decision-choice chosen …`), 승인 묶음 · 이탈 묶음의 `approval-record granted …`. 그 줄들은 C2가 건드리지 않는
줄이므로 U6 · U7 · I100 · I101(앞의 넷) · I103(가)의 관찰 대상이 아니다. 「`npm run record -- `와 「적는 법」을
담은 첫 줄」처럼 들여쓰기를 보지 않는 선택자는 `decide record`에서 흐름 밖 줄을 먼저 집으므로 쓰지 않는다. 기존
`recordLineAt`(`contracts.test.mjs`의 multi-artifact 블록)이 이 선택자와 같다.

「도착 때」 열은 **예상**이다. 계약의 고정 내용이 아니고, 예상과 다르다는 것만으로는 계약 고정으로 되돌릴
까닭이 아니다. red인지의 판정은 테스트를 실행하는 쪽이 한다.

| id | 단언 | 도착 때 (예상) |
|---|---|---|
| template-fill U1 | `fixedKindStatus`가 C1 표의 모든 행과 같다 | red (채워지는 행) |
| template-fill U2 | `transcriptionFileName`이 C1 표의 모든 행과 같다 | red (번호 행) |
| template-fill U3 | `transcriptionLines({id:'review', readOnly:true}, {step:'review', leavesArtifact:true, execOriginal:false, existing:['return-review.md']})`가 `[READ_ONLY, HOW_AT('review','review','return-review-2.md')]`. `toolless` · `memoryWrites` · `readOnly`+`execOriginal`에서도 마지막 줄만 같은 식으로 바뀐다. 머리 줄의 단계는 `review`다(번호 없음) | red |
| template-fill U4 | `step`이 없으면 `existing:['return-<단계 id>.md']`여도 `HOW_BLANK` 그대로다. `existing`이 배열이 아니면(`null` · `'x'` · 없음) 지금의 `HOW`와 같다 | 보호 단언 |
| template-fill U5 | `renderStepBriefing`: 읽기 전용 역할 · `artifactRequired` 증거의 안내 객체에 `existingArtifacts:['return-unit-red.md','return-unit-red-2.md']`를 더하면 「옮겨 적을 때」 줄의 이름이 `return-unit-red-3.md`다. 더하기 전후의 출력은 그 한 줄만 다르다(줄 배열을 견준다) | red |
| template-fill U6 | `renderStepBriefing(buildStepBriefing(…))`: 증거 선언 `[{kind:'k', required:true, artifactRequired:true}]`, `evidenceVocabulary:{k:{statuses:['recorded']}}` → 「적는 법」 줄이 `… <workflow> <step> k recorded --summary "<한 줄>" --artifact <경로> …`. 같은 입력에 `statuses:['a','b']`면 `<kind> <status>`. 어휘를 주지 않으면 `<kind> <status>`. 증거를 넘긴 안내(`evidence:[]`)와 넘기지 않은 안내(`evidence` 없음)의 「적는 법」 줄이 같다(C3 — 대조와 무관) | red (채워지는 쪽) |
| template-fill U7 | 실제 선언 · 실제 흐름 · `loadEvidenceVocabulary()`: C3 표의 단계마다 「남겨야 하는 증거」 절의 「적는 법」 줄(위 선택자)에 그 값이 있다(최소 `decide options` · `decide record` · `change documentation` · `change commit` · `incident impact` · `rollout plan`). `change requirements` · `change specification` · `change unit-red` · `change final-verification` · `change review` · `incident mitigation` · `rollout verify`는 `<kind> <status>`다 | red (채워지는 쪽) |
| template-fill U8 | 기존 4479행을 `assert.match(text, /npm run record -- change accessibility review-findings recorded --summary/)`로 바꾼다(그 테스트의 어휘가 `review-findings: ['recorded']`이고 끼운 단계의 kind가 하나다). 그 테스트의 다른 단언은 그대로다 | red |

`HOW_AT(a, s, name)`은 테스트가 C1의 글자로 직접 만든다 — 기존 `HOW(a, s)`의 `return-${s}.md` 자리를 `name`으로
바꾼 것이다.

### ui

없다. 화면 컴포넌트 · props · test-id가 이 변경에 없다.

### integration — `tooling/validators/generation-failure.test.mjs`

함께 도는 것: 단계 안내 CLI(`tooling/briefing/cli.mjs`: 실행 결정 → 실행 폴더 목록 읽기 → 어휘 읽기 →
실제 `capabilities/` · `workflows/` → `buildStepBriefing` → `renderStepBriefing` → 표준 출력과 종료 코드).
픽스처는 기존 `evidenceRepo` · `stepAt` · `selectorsOf`를 쓴다.

| id | 시작점 · 행동 | 단언 | 도착 때 (예상) |
|---|---|---|---|
| I100 | `evidenceRepo({records: []})`로 `decide options` · `decide record` · `change documentation` · `change commit` | 종료 코드 0, 표준 오류 빈 문자열. 「적는 법」 줄이 정확히 `  적는 법    npm run record -- <흐름> <단계> <kind> <status> --summary "<한 줄>" --artifact <경로>${selectorsOf(dir)}`이고 `<kind> <status>`가 C3 표의 값이다. `--strict`를 더해도 종료 코드 0 | red |
| I101 | 같은 저장소로 `change requirements` · `change unit-red` · `change final-verification` · `incident mitigation`, 그리고 `decide record` | 앞의 넷은 「적는 법」 줄에 `<kind> <status>`가 그대로 있다. `decide record`의 「흐름 밖에서 오는 증거」 적는 법 줄이 `decision-choice chosen … --produced-by <남긴 쪽>${selectorsOf(dir)}`로 전과 같다. 모두 종료 코드 0 | green — 수용 기준 2의 보호 단언 |
| I102 | `evidenceRepo({records: []})`의 `.harness/runs/r1/`에 (가) 아무것도 더하지 않고 (나) `return-review.md`를 (다) `return-review.md` · `return-review-2.md`를 만든 뒤 `change review` | 「옮겨 적을 때」 줄(`agent: review` 다음 둘째 줄)의 이름이 (가) `return-review.md` (나) `return-review-2.md` (다) `return-review-3.md`. 머리 줄 글자는 셋 다 `옮겨 적음 — review의 반환 · 단계 review · <YYYY-MM-DD>`. (가)와 (나)의 표준 출력은 그 한 줄만 다르다. 종료 코드 셋 다 0, `--strict`도 0 | red ((나) · (다)) |
| I103 | 대조하지 않은 안내: (가) `.harness/runs/`에 `r1` · `r2`를 만들고 둘 다 `return-review.md`를 둔 저장소에서 `--run` 없이 `change review` (나) `return-review.md`가 있는 `r1`이 아니라 없는 `--run r9`로 `change review` | (가) 「흐름이 여럿이라 증거를 대조하지 않았다」가 나오고 이름이 `return-review.md`. (나) 이름이 `return-review.md`. 둘 다 종료 코드 0. (가)의 「적는 법」은 `<kind> <status>`(review는 kind 둘) | green — 대조 없는 쪽의 보호 단언 |

기존 I22 · I29 · I61 · I87 · I95 – I99는 고치지 않고 그대로 통과해야 한다. 그 픽스처의 실행 폴더에는
`return-*.md`가 없으므로 `T_HOW`가 그대로다.

### e2e

없다. 아래 「E2E 계층 판정」.

### 수용 기준과 계층

| 수용 기준 | 보는 곳 |
|---|---|
| 1 | U1 · U6 · U7 · U8 · I100 |
| 2 | U1 · U6 · U7 · I101 · 기존 8844행 · I61 · I87 · 6124행 |
| 3 | U2 – U5 · I102 · I103 |
| 4 | U5(한 줄만 다르다) · I102(한 줄만 다르다) · 모든 I의 종료 코드 · 기존 테스트 전부(고치는 것은 4479행 하나) |
| 5 | 문서화 단계(C5) · 이 문서의 C3 |

## 계층 해당 여부 판정

### 화면 계층 — 해당 없음

`.agent-harness/profile.yaml`에 `commands.test.ui`가 없고 `testing.layers`에 `ui`가 없으며 `packs: []`다.
바뀌는 것은 CLI의 표준 출력과 문서다.

### 통합 계층 판정 — 해당 있음

1. **관찰 지점이 둘 이상의 실제 모듈 또는 프로세스 경계 뒤에 있고 unit이 그 경로를 보지 못하는가 — 참.**
   수용 기준 3의 관찰 지점은 `npm run step`의 표준 출력이다. 번호는 CLI가 실행을 정하고(`load.mjs:78-87`
   `resolveRun`) 실제 폴더를 읽어(`cli.mjs:111-112`) 안내 객체에 실은 목록으로 정해진다. 수용 기준 1의 값은
   CLI가 읽은 `vocabulary.json`(`load.mjs:58-65`)이 `buildStepBriefing`에서 `statuses`로 붙어야 정해진다.
   단위 테스트는 안내 객체를 손으로 만들므로 이 경로를 보지 못한다. `cli.mjs` 전체와
   `node tooling/briefing/cli.mjs change requirements --profile .agent-harness/profile.yaml --run 2026-12-14-record-template-fill`의
   출력을 보고 확인했다.
2. **통합 계층에 배정한 파일이 이 변경이 바꾸는 값 · 동작을 이미 단언하는가 — 참.**
   `generation-failure.test.mjs`의 I95 – I97(`:2556-2601`)이 CLI 출력의 「옮겨 적을 때」 줄(`T_HOW`, `:2519`)을,
   I61(`:1634-1700`) · I87(`:2337-2349`)이 「적는 법」 줄의 글자를 단언한다. 그 파일에서 `적는 법` ·
   `<kind>` · `T_HOW`를 검색해 확인했다.

### E2E 계층 판정 — 해당 없음

1. **관찰 지점이 사용자가 시작하는 자리부터 최종 결과까지 간 끝에 있고 앞 계층이 그 끝을 보지 못하는가 —
   거짓.** 사용자가 시작하는 자리는 `npm run step`이고 끝은 그 표준 출력과 종료 코드다(요구사항의 대상 ·
   측정). 통합 계층이 바로 그 CLI를 자식 프로세스로 돌려 표준 출력과 종료 코드를 본다(I100 – I103, 기존
   I95 등의 `stepAt`). 그 뒤에 더 가는 끝(생성물 · 다른 도구)이 없다.
2. **E2E 계층에 배정한 파일 · 수동 절차 · 사람 확인이 이 변경이 바꾸는 값을 단언하거나 그것이 읽는 입력이
   달라지는가 — 거짓.** 프로파일의 E2E 파일은 `tooling/validators/*.e2e.test.mjs` 하나(`mirror.e2e.test.mjs`)이고
   수동 절차 · 사람 확인은 선언되지 않았다. 그 파일에서 `operations` · `cli.mjs` · `briefing` · `docs/adr` ·
   `step.mjs` · `README`를 검색해 0건이었다 — 커밋된 생성물(`.claude/` · `.codex/`)만 읽는다. 이 변경은
   생성기 입력을 고치지 않고(C6) 생성기는 `docs/operations.md` · ADR을 읽지 않는다(`tooling/generators/`에서
   `operations.md` · `docs/adr` · `briefing/` 검색 0건). 그러므로 그 파일이 읽는 입력은 달라지지 않는다.

예상 변경 파일은 `tooling/briefing/step.mjs` · `tooling/validators/contracts.test.mjs` ·
`tooling/validators/generation-failure.test.mjs` · `docs/**`이고 모두 프로파일의 `e2eExemptPaths` 안이다. 면제인지는
이 문서가 정하지 않는다 — 판정을 적을 때 기록 명령과 그 뒤 단계 안내가 변경 파일을 대조해 알린다.

## documentation-impact

판정: **required.** 단계 안내의 두 줄이 바뀌어, 그 줄과 규칙을 설명하는 운영 문서와 두 ADR이 낡는다.

| 문서 | 무엇을 | 단계 |
|---|---|---|
| `docs/adr/0052-evidence-record-command.md` | 결정 5에 한 줄 (C5) | `documentation` |
| `docs/adr/0082-role-return-transcription.md` | 결정 1에 한 문장 (C5) | `documentation` |
| `docs/operations.md` | §1.3.1에 문단 하나, §1.4.2 목록에 글머리표 하나 (C5) | `documentation` |

낡지 않는 것으로 확인한 문서:

- `README.md` — ADR 표의 0052 · 0082 행(`:303` · `:308`)은 결정의 요지만 말하고 여전히 사실이다. 204-207행의
  명령 설명도 그대로다. 새 ADR이 없어 행이 늘지 않는다.
- `docs/adr/0079-record-multiple-artifacts.md:84` · `docs/specs/record-multiple-artifacts.md:283` — 예시가
  `final-verification`이고 kind 하나 · status 셋이라 `<kind> <status>` 그대로다.
- `docs/specs/moot-predecessors.md:176` · `:424` — `integration-red`는 kind 셋이라 그대로다.
- `docs/specs/transcription-rule.md` · `docs/adr/0082-…`의 결정 1 표 — 「있으면 번호를 붙인다」는 규칙은 그대로이고
  안내가 그 이름을 미리 찍는 것만 더해진다(0082에는 C5의 한 문장).
- `.claude/commands/record.md`(생성물, `tooling/generators/commands.mjs:124`) · `tooling/briefing/record-cli.mjs`의
  사용법 — 기록 명령의 인자 모양이라 바뀌지 않는다.
- `docs/vocabulary.md` — 어휘가 늘지 않는다. `docs/walkthrough.md` · `tooling/` 아래 `*.md` — 「적는 법」 ·
  「옮겨 적」 · `return-` 검색 0건.
- 역할 문서(`capabilities/*/agents/*.md`) — 「적는 법」 · 「옮겨 적을 때」 줄을 글자로 옮기지 않는다(검색 0건).

## 시각 확인

해당하지 않는다. 화면이 바뀌지 않는다.

## 가정과 미해결

- **가정 — 실행 폴더 목록은 안내를 찍은 순간의 것이다.** 안내를 본 뒤 다른 쪽이 같은 이름을 쓰면 찍힌 이름이
  낡는다. 실행 도구의 예상 경로(ADR-0079)와 같은 성질이고, 옮겨 적는 쪽은 덮어쓰지 않는다는 규칙(ADR-0082)을
  그대로 따른다.
- **가정 — 「kind가 하나」는 선언한 증거 항목 기준이다.** 흐름 밖에서 오는 증거(`decision-choice`)는 그 단계가
  선언한 것이 아니므로 세지 않는다. 그래서 `decide record`는 `decision-record recorded`로 채워진다 — 요구사항의 예와 같다.
- 미해결 — 없음. 위임 항목 넷은 C3에서 모두 정했다.

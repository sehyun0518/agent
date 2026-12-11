# 계약: 증거 한 건이 원본 여럿을 가리키고, 최종 검증 안내와 역할 문서 둘이 그것을 말한다

- 흐름: `change` · 실행: `2026-12-11-record-multiple-artifacts`
- 요구사항: `.harness/runs/2026-12-11-record-multiple-artifacts/requirements.md`
- 관련 결정: ADR-0033(증거 파일) · ADR-0052(기록 명령) · ADR-0064(트리) · ADR-0077(실행 도구) ·
  ADR-0078(계약 이탈 묶음). 이 변경의 결정 기록은 문서화 단계가
  `docs/adr/0079-record-multiple-artifacts.md`로 쓴다.

화면이 없다. 컴포넌트 · props · test-id · API 스키마 · TypeScript 타입이 없고, 고정하는 것은
**증거 파일의 모양 · 순수 함수의 시그니처 · 출력 글자(줄 단위) · CLI가 그 함수를 부르는 자리 ·
역할 문서의 문장**이다. 저장소에 TypeScript가 없어(`tooling/**/*.mjs`) 타입은 JSDoc 줄로 적는다.
`tsc --noEmit`의 대상이 없다.

## 요구사항

수용 기준 열둘(요구사항 파일의 번호 그대로)을 줄여 적는다.

1. `--artifact`를 한 번만 준 `npm run record`는 증거 파일 내용과 표준 출력이 변경 전과 바이트로 같다.
2. 둘 이상 주면 한 건의 증거에 준 순서대로 모두 담긴다.
3. 같은 경로를 두 번 주면 한 번만 담긴다.
4. 빈 값의 `--artifact`는 변경 전과 같은 메시지 · 종료 코드로 거절된다.
5. 원본이 하나인 기존 기록을 읽는 모든 코드가 같은 결과를 낸다.
6. `artifact`를 읽는 모든 자리가 원본이 여럿인 증거에도 예외 없이 끝나고, 경로를 모두 보이거나
   첫째 경로와 개수를 보인다.
7. 최종 검증의 안내에서 다시 돌릴 계층이 둘 이상이면 적는 법이 `--artifact`를 계층 수만큼 보이고
   이름이 달라질 수 있다는 한 줄이 있다. 하나이면 지금과 같다.
8. 생성된 테스트 실행 역할 문서에 (가) 계층별 원본을 모두 적고 색인 파일을 만들지 않는다,
   (나) 반환의 요약에 통과 · 실패 건수를 담고 읽지 못했으면 그렇다고 적는다.
9. 생성된 구현 역할 문서에 원본 이름이 자기 단계 id로 시작한다는 규칙이 있고 이웃의 이름이 없다.
10. ADR-0079 · README의 ADR 표 · `docs/operations.md` · `docs/vocabulary.md`.
11. 재생성 대조 통과 · 기존 테스트 통과 · 새 테스트.
12. 리뷰 봇 업체 이름이 없다.

## 무엇이 바뀌는가

| 지금 | 바뀐 뒤 |
|---|---|
| `--artifact`를 여러 번 주면 마지막 것만 남는다. 원본이 여럿인 단계는 부른 쪽이 색인 파일을 손으로 만들어 그것을 가리킨다 | 준 순서대로 한 건의 증거에 모두 남는다 (C1 – C4) |
| 계약 이탈 묶음은 `artifact`가 문자열일 때만 경로를 보인다 | 여럿이면 첫째와 나머지 개수를 보인다 (C6) |
| 최종 검증의 적는 법은 `--artifact <경로>` 하나다 | 다시 돌릴 계층이 둘 이상이면 계층마다 하나씩 찍고 한 줄을 더한다 (C7) |
| 테스트 실행 역할 문서가 최종 검증의 원본 여럿을 어떻게 적는지, 요약에 건수를 담는지 말하지 않는다 | 문장 넷을 더한다 (C8) |
| 구현 역할 문서가 자기 증거 원본의 이름을 말하지 않는다 | 문장 둘을 더한다 (C8) |

## 고정하는 계약

### C1. 증거 파일의 모양 (열린 결정 1)

원본이 하나면 지금 모양 그대로다. 둘 이상이면 `artifact`는 **첫째 경로(문자열)** 로 그대로 두고,
바로 아래에 `artifacts` 목록을 더한다. 목록은 첫째를 포함한 **전부**이고 준 순서다.

```yaml
- kind: test.final.result
  status: passed
  step: final-verification
  workflow: change
  summary: "unit 142 · integration 23 · e2e 11 passed"
  tree: "4b825dc642cb6eb9a060e54bf8d69288fbee4904"
  artifact: .harness/runs/r1/final-verification-unit.txt
  artifacts:
    - .harness/runs/r1/final-verification-unit.txt
    - .harness/runs/r1/final-verification-integration.txt
    - .harness/runs/r1/final-verification-e2e.txt
  producedBy: test-execution#final
```

불변식. 기록 명령이 적는 레코드는 언제나 이것을 지킨다.

- `artifact`는 있으면 비어 있지 않은 문자열이다. 목록이 되지 않는다.
- `artifacts`는 경로가 **둘 이상일 때만** 있다. 있으면 `artifacts[0] === artifact`이고 같은 경로가
  두 번 들지 않는다.
- 필드 순서는 `kind · status · step · workflow · summary · tree · artifact · artifacts · producedBy`다.
- `artifacts`는 블록 목록으로 적는다(한 줄 목록 `[a, b]`로 적지 않는다). 항목마다 한 줄이고,
  들여쓰기는 필드 줄보다 두 칸 더 들어간 `- `다. 값의 따옴표 규칙은 다른 필드와 같다(`scalar`).
- **`scalar`를 고치지 않는다.** 따옴표 규칙은 지금 코드 그대로다 — 값이 (앞의 `.` 0 – 2개와 `/` 0 – 1개
  뒤에) **영문자로 시작하고** `A-Za-z0-9_.:#/-`만 담고 `:`로 끝나지 않으며 YAML 예약어(`true` ·
  `false` · `null` · `yes` · `no` · `on` · `off` · `y` · `n`)가 아니면 그대로 적고, 아니면 큰따옴표로
  감싼다(`JSON.stringify`). 그래서 `tree`는 **첫 글자에 따라 다르게 적힌다** — 숫자로 시작하는 SHA는
  `tree: "4b825dc6…"`, `a` – `f`로 시작하는 SHA는 `tree: ab9b601a…`다. 위 예의 `tree` 줄에 따옴표가
  있는 것은 그 값이 숫자로 시작해서다. 이 변경은 `tree` 줄을 건드리지 않는다(수용 기준 1).

손으로 적은 파일이 불변식을 어겨도(`artifacts`만 있다, 첫째가 다르다) 읽는 쪽은 죽지 않는다 —
C2의 `artifactsOf`가 한 가지 규칙으로 읽는다.

버린 모양.

- **`artifact`를 목록으로 바꾼다.** `typeof record.artifact === 'string'`으로 읽는 자리
  (`step.mjs`의 계약 이탈 묶음)가 여럿인 기록을 「원본 경로 없음」으로 말하게 되고,
  `packages/telemetry-contracts/event.schema.json`의 `evidence.artifact: string`과 어긋난다. 고치지
  못한 읽는 쪽(이 저장소 밖의 것 포함)이 조용히 틀린다.
- **나머지만 담는 둘째 필드.** 읽는 쪽이 언제나 두 필드를 이어 붙여야 하고, 둘째 필드만 본 사람은
  첫째를 놓친다.
- **구분자로 이은 문자열.** 경로에 구분자가 들 수 있고, 옛 읽는 쪽이 경로가 아닌 글자를 경로로
  보인다.

### C2. 읽고 고르는 순수 함수 — `tooling/briefing/evidence.mjs`

```js
/** 원본 경로 값들을 다듬는다 — 앞뒤 공백을 떼고, 빈 것과 문자열이 아닌 것을 빼고, 먼저 나온 것만 남긴다. @returns {string[]} */
export function normalizeArtifacts(values)

/** 레코드가 가리키는 원본 전부. 첫째가 `artifact`다. @returns {string[]} */
export function artifactsOf(record)
```

`normalizeArtifacts`.

1. `values`가 배열이 아니면 `[]`.
2. 문자열만 남기고 `trim()`한다. 빈 문자열은 뺀다.
3. 같은 글자의 경로는 먼저 나온 것만 남긴다(다듬은 뒤 비교). 순서는 남은 것들의 원래 순서다.
4. 경로를 정규화하지 않는다 — `./a.txt`와 `a.txt`는 다른 경로다.

`artifactsOf`.

1. `record`가 객체가 아니면(`null` · 문자열 · 숫자 · 없음) `[]`.
2. `normalizeArtifacts([record.artifact, ...(Array.isArray(record.artifacts) ? record.artifacts : [])])`
   를 돌려준다. `artifact`가 문자열이 아니면 2번 규칙이 그것을 뺀다.
3. 던지지 않는다.

원본이 하나인 기존 기록은 `[그 경로]`로, 원본이 없는 기록은 `[]`로 읽힌다.

### C3. 적는 순수 함수 — `tooling/briefing/record.mjs`

| export | 바뀌는 것 |
|---|---|
| `buildRecord(input)` | `input.artifact`가 **문자열이면 지금과 같다.** **배열이면** `normalizeArtifacts`로 다듬어 0개면 `artifact` 없음, 1개면 `artifact`만, 2개 이상이면 `artifact`(첫째)와 `artifacts`(전부). 다른 필드는 그대로다. JSDoc의 `artifact` 타입은 `string \| string[]`, 반환에 `artifacts?: string[]` |
| `renderRecord(record, indent)` | `artifacts`가 배열이면 `artifact` 줄 다음에 `${indent}  artifacts:` 한 줄과 항목마다 `${indent}    - ${scalar(경로)}` 한 줄을 낸다. `artifacts`가 없는 레코드의 출력은 지금과 바이트로 같다 |
| `appendRecord(text, record, parse)` | 덧붙인 뒤 다시 읽어 견줄 때 배열 값은 길이와 항목을 차례로 견준다. 그 밖의 규칙 · 반환 · 오류는 그대로다 |
| `checkRecord` | 고치지 않는다. `artifactRequired`는 지금처럼 `record.artifact`가 있는지만 본다 |
| `checkArtifactValues(values)` (새로) | 아래 |
| `describeRefusal` | `artifact-empty` 한 줄이 는다. 기존 문장은 한 글자도 바꾸지 않는다 |

```js
/** `--artifact`를 여럿 주면서 빈 값을 섞었는가. 빈 배열이면 된다. @returns {Array<{problem: 'artifact-empty'}>} */
export function checkArtifactValues(values)
```

1. `values`가 배열이 아니거나 길이가 2보다 작으면 `[]`. (한 번만 준 호출은 지금의 규칙이 본다 — C4.)
2. 항목 가운데 문자열이 아니거나 `trim()`해서 빈 것이 하나라도 있으면
   `[{ problem: 'artifact-empty' }]` 한 건. 여러 개가 비어도 한 건이다.
3. 아니면 `[]`.

거절 문장(글자 고정).

```text
--artifact 값이 비어 있다 — 여럿을 줄 때 빈 값을 섞지 않는다
```

### C4. 기록 명령 — `tooling/briefing/record-cli.mjs`

- `--artifact`만 여러 번 받는다. 나온 순서대로 모은다. `--summary` · `--produced-by` · `--run`은
  지금처럼 마지막 값이 남는다.
- `--artifact` 뒤에 값이 없거나 다음 인자가 `--`로 시작하면 지금처럼
  `--artifact 뒤에 값이 없다.`를 내고 2로 끝난다. 몇 번째 것이든 같다.
- 모은 값이 하나면 그 **문자열**을, 둘 이상이면 **배열**을 `buildRecord`의 `artifact`에 넘긴다.
  하나일 때의 경로는 지금 코드와 같은 길을 지난다.
- 검사 순서: `checkArtifactValues(모은 값)`의 결과를 `checkRecord`의 결과 앞에 이어 붙인다. 하나라도
  있으면 지금처럼 `적지 않았다.`와 문제마다 `  <문장>` 한 줄을 표준 오류에 내고 1로 끝난다. 파일을
  만들지도 고치지도 않는다.
- 적었을 때와 `--dry-run`의 표준 출력은 지금처럼 `renderRecord(record).trimEnd()`를 낸다. 여럿이면
  `artifacts` 목록이 함께 보인다. 줄을 더하지 않는다.
- 원본 파일이 실제로 있는지는 지금도 보지 않는다. 더하지 않는다.
- `USAGE`의 `[--artifact <경로>]`를 `[--artifact <경로>]...`로 바꾼다. 그 밖의 글자는 그대로다.

빈 값의 표(수용 기준 4).

| 호출 | 결과 |
|---|---|
| `--artifact ''` 한 번, 원본이 필수인 kind | 지금과 같다 — `적지 않았다.` · `  <kind> 는 원본 경로가 필수다 — --artifact <경로>` · 종료 코드 1 |
| `--artifact ''` 한 번, 원본이 필수가 아닌 kind | 지금과 같다 — `artifact` 없이 적힌다 (수용 기준 1이 한 번 준 호출을 그대로 두라고 한다) |
| `--artifact`가 마지막 인자이거나 다음이 `--…` | 지금과 같다 — `--artifact 뒤에 값이 없다.` · 종료 코드 2 |
| 둘 이상 주고 그 가운데 빈 값이 있다 | `적지 않았다.` · `  --artifact 값이 비어 있다 — 여럿을 줄 때 빈 값을 섞지 않는다` · 종료 코드 1. 전부 비었고 원본이 필수면 필수 문장이 그 아래 한 줄 더 나온다 |

같은 경로의 표(수용 기준 3).

| 준 값 | 레코드 |
|---|---|
| `a a` | `artifact: a` (목록 없음 — 한 번 준 것과 파일이 바이트로 같다) |
| `a b a` | `artifact: a` · `artifacts: [a, b]` |

### C5. `artifact`를 읽는 자리 전부 (열린 결정 2)

찾은 법: 저장소 전체에서 `artifact`를 검색해(`node_modules` · `.git` · `.harness` · 생성물 제외,
75개 파일 373곳) 갈랐고, `tooling/`에서는 레코드 객체를 받는 함수를 따로 따라갔다.

**레코드의 `artifact` 값을 읽거나 적는 코드.** 여기만 고친다.

| 자리 | 지금 | 여럿인 기록에서 |
|---|---|---|
| `tooling/briefing/record.mjs` `buildRecord` · `renderRecord` · `appendRecord` · `FIELDS` | 문자열 하나를 적는다 | **모두** 적고 모두 보인다 (C3) |
| `tooling/briefing/record.mjs` `checkRecord` | 필수인데 없으면 거절 | 그대로 — 첫째(`artifact`)가 있으면 된다 |
| `tooling/briefing/record-cli.mjs` 인자 · `USAGE` · 적은 뒤의 출력 · `--dry-run` | 하나를 받고 레코드를 그대로 찍는다 | **모두** 보인다 — 찍는 레코드에 목록이 있다 (C4) |
| `tooling/briefing/step.mjs` `deviationNoticeOf` · `renderDeviationNotice` (계약 이탈 묶음) | `(원본 <경로>)` 또는 `(원본 경로 없음)` | **첫째와 개수** — `(원본 <첫째> 외 N개)` (C6) |

**레코드를 받지만 `artifact`를 읽지 않는 코드.** 고치지 않는다. 여럿인 기록을 넣어도 같은 레코드에서
`artifacts`만 뺀 것과 결과가 같아야 한다(U15 · I59).

| 자리 | 읽는 필드 |
|---|---|
| `tooling/briefing/evidence.mjs` `matchExpectations` · `readEvidenceRecords` · `lintEvidenceRecords` | `kind` · `status` · `step` · `from` |
| `tooling/briefing/step.mjs` 「✓ 있다」 줄 (`renderStepBriefing`의 `expect`) | `summary` — **원본 경로를 지금도 보이지 않는다.** 그대로 둔다 |
| `tooling/briefing/tree.mjs` `compareTree`, `tooling/briefing/cli.mjs`의 트리 대조 | `kind` · `tree` |
| `tooling/briefing/cross-check.mjs` `crossCheckTarget` | `kind` · `status` |
| `tooling/briefing/step.mjs` `approvalState` · `rerunFor` · 넘어간다 판정 | `kind` · `status` · `step` |
| `tooling/briefing/cli.mjs` `loadEvidence` · `--strict` | 위 함수들에 넘기기만 한다 |

**`--artifact`라는 글자를 찍는 코드.**

| 자리 | 결정 |
|---|---|
| `tooling/briefing/step.mjs` 「남겨야 하는 증거」의 적는 법 줄 | 다시 돌릴 계층이 둘 이상인 안내에서만 바뀐다 (C7) |
| `tooling/briefing/step.mjs` 승인 묶음 · 계약 이탈 묶음 · 넘어간다 묶음 · 흐름 밖 증거의 적는 법 줄 (네 곳) | 그대로 — 원본이 하나인 기록을 적는 자리다 |
| `tooling/briefing/record.mjs` `REFUSAL['artifact-required']` | 그대로 (수용 기준 4) |
| `tooling/generators/commands.mjs` `TOOL_COMMANDS`의 `record` `script` | `[--artifact <경로>]` → `[--artifact <경로>]...` (C9) |

**이름에 `artifact`가 들었지만 레코드의 그 필드가 아닌 코드.** 고치지 않는다.

| 자리 | 무엇인가 |
|---|---|
| `tooling/briefing/exec.mjs` · `exec-cli.mjs` (`artifactStem` · `artifactFileName` · 「원본:」 줄) | 원본 파일을 **만드는** 쪽이다. 레코드를 읽지 않는다. 한 번에 파일 하나를 낸다 |
| `tooling/validators/evidence-artifact.mjs` · `validate.mjs` · `packages/manifest-contracts/capability.schema.json` · `profile.schema.json` | 선언의 `artifactRequired`다. 요구사항이 선언 변경을 뺐다 |
| `packages/manifest-contracts/vocabulary.json`의 `artifacts` | 산출물 토큰 어휘(`docs/vocabulary.md` §2)다. 증거의 원본 경로와 다른 말이다 |
| `packages/telemetry-contracts/event.schema.json`의 `evidence.artifact: string` | 이벤트 본문의 계약이다. 증거 파일을 이 스키마로 검증하는 코드는 없다(`validate.mjs`는 집계 입력과 이벤트 이름만 읽는다). `artifact`가 문자열로 남으므로 어긋나지 않는다. **고치지 않는다** — `workflow` · `tree`도 이 스키마에 없다(「가정과 미해결」) |
| `capabilities/**/capability.yaml`의 `artifactRequired: true` | 선언. 그대로 |

**문서.** 「documentation-impact」가 고칠 것과 낡지 않는 것을 가른다.

### C6. 계약 이탈 묶음 — `tooling/briefing/step.mjs`

`deviationNoticeOf`의 기록 한 건.

- `artifact`는 `artifactsOf(record)[0] ?? null`이다.
- `artifactsOf(record)`의 길이가 2 이상일 때만 `others: 길이 - 1`을 더한다. 길이가 0 · 1이면
  **키를 두지 않는다** — 원본이 하나인 기록의 반환은 지금과 `deepEqual`로 같다.
- JSDoc의 기록 모양은 `{step: string|null, summary: string|null, artifact: string|null, others?: number}`.

`renderDeviationNotice`의 기록 줄.

```text
  <step> — <summary>  (원본 <첫째> 외 <others>개)
```

`others`가 없거나 1보다 작으면 지금 줄 그대로다(`(원본 <경로>)` · `(원본 경로 없음)`).

### C7. 최종 검증의 적는 법 — `tooling/briefing/step.mjs`

```js
/**
 * 다시 돌릴 계층이 둘 이상일 때 계층마다 적을 원본. 경로를 미리 알 수 없으면 path가 null이다.
 * @param {{step?: string, runId?: string, rerun?: Array<object>|null}} b
 * @returns {null | Array<{layer: string, path: string|null}>}
 */
export function rerunArtifacts(b)
```

1. `b.rerun`이 배열이 아니면 `null`.
2. **돌릴 계층**을 순서대로 모은다 — `notApplicable`이 아니고 `execInvocations(계층, b, 계층.layer)`가
   한 줄 이상인 것. (안내가 그 계층에 「돌리는 법」 줄을 찍는 것과 같은 조건이다.)
3. 돌릴 계층이 2개보다 적으면 `null`.
4. 계층마다 `path`를 정한다. 아래가 **전부** 참이면 `.harness/runs/<runId>/<파일 이름>`이고 하나라도
   거짓이면 `null`이다.
   - `b.runId`가 `/^[A-Za-z0-9][A-Za-z0-9._-]*$/`에 맞는 문자열이다.
   - 그 계층의 「돌리는 법」 줄이 정확히 하나이고 대상(`--target`)이 없는 줄이다.
   - 그 줄이 `--name <이름>`을 담고, `artifactStem({ name: 이름 })`이 줄기를 낸다.
   - 파일 이름은 `artifactFileName(줄기, 1)`이다(`tooling/briefing/exec.mjs`). 이름을 여기서 다시
     짓지 않는다 — 「돌리는 법」 줄이 쓰는 이름과 같은 값에서 나와야 한다.
5. 던지지 않는다. 부수효과가 없다(파일이 있는지 보지 않는다).

`renderStepBriefing`의 「남겨야 하는 증거」 묶음.

- `rerunArtifacts(b)`가 `null`이면 적는 법 줄은 **지금과 바이트로 같다.**
- 아니면 적는 법 줄의 `--artifact <경로>` 자리에 계층마다 `--artifact <값>`을 공백 하나로 이어
  찍는다. 값은 `path`가 있으면 그 경로, 없으면 자리표 `<{layer} 원본 경로>`다. 선언한 증거 가운데
  원본이 필수가 아닌 것이 있으면 지금처럼 전체를 `[` `]`로 감싼다. 줄의 나머지 글자는 그대로다.
- 그 줄 바로 다음에 한 줄을 더한다(글자 고정, 앞은 `bullet`의 두 칸 뒤 공백 열한 칸).

```text
             --artifact는 돌린 명령마다 한 번씩 준다 — 경로는 도구가 알린 「원본:」 줄에서 읽는다. 같은 이름이 이미 있으면 번호가 붙어 달라진다
```

이 저장소의 프로파일로 낸 `change`의 `final-verification` 안내(`--run r1`).

```text
  적는 법    npm run record -- change final-verification <kind> <status> --summary "<한 줄>" --artifact .harness/runs/r1/final-verification-unit.txt --artifact .harness/runs/r1/final-verification-integration.txt --artifact .harness/runs/r1/final-verification-e2e.txt [--profile <경로>] [--run <runId>]
             --artifact는 돌린 명령마다 한 번씩 준다 — 경로는 도구가 알린 「원본:」 줄에서 읽는다. 같은 이름이 이미 있으면 번호가 붙어 달라진다
```

실행을 고르지 못한 안내(`runId` 없음)는 `--artifact <unit 원본 경로> --artifact <integration 원본 경로> …`다.

### C8. 역할 문서의 문장

글자를 고정하고 줄바꿈 위치는 고정하지 않는다(낱말 사이는 공백 하나 이상). 자리는 괄호 안이다.
그 밖의 문장은 구현이 맞춘다.

`capabilities/test-execution/agents/test-runner.md`

- **R1** (「3.1 최종 검증」): `원본은 계층마다 따로 나옵니다. 증거 한 건에 계층별 원본을 모두 적습니다 — 기록 명령의 --artifact를 계층마다 한 번씩 줍니다.`
  — `--artifact`는 문서에서 백틱으로 감싼다.
- **R2** (같은 절, R1 바로 뒤): `원본들을 가리키는 색인 파일을 따로 만들지 않습니다.`
- **R3** (「반환」의 「이 역할은 반환이 곧 산출입니다.」 문단): `증거 레코드의 summary에는 통과 · 실패 건수를 반드시 담습니다.`
  — `summary`는 백틱으로 감싼다.
- **R4** (R3 바로 뒤): `건수는 원본 파일에 남은 러너의 요약에서 읽고, 읽지 못했으면 읽지 못했다고 적습니다.`

함께 맞추는 것: 3.1절 예의 `artifact: <계층별 실행 출력 원본 경로>`를 C1의 모양(첫째 `artifact`와
`artifacts` 목록)으로 바꾸고 「기록 명령이 적는다」고 덧붙인다. 「종료 코드는 … 러너의 요약 글에서
추론하지 않는다」(1절 4번)는 그대로다 — R4는 건수이고 그 문장은 종료 코드다.

`capabilities/implementation/agents/implementation.md`

- **R5** (「제약」): `증거 원본 파일의 이름은 호출된 단계의 id로 시작합니다.`
- **R6** (R5 바로 뒤): `다른 단계가 쓰는 이름으로 짓지 않습니다.`

두 문서 모두 이웃 capability의 id를 백틱으로 적지 않는다(`npm run validate`의 이웃 이름 검사).
구현 역할 문서는 다른 단계의 id도 예로 들지 않는다 — `(unit|ui|integration|e2e)-(red|green)` 모양의
낱말이 소스와 생성물에 없어야 한다. `capability.yaml` 둘은 고치지 않는다.

### C9. 생성기 입력과 생성물

- `tooling/generators/commands.mjs`의 `TOOL_COMMANDS`에서 `record`의 `script` 글자만 C5대로 바꾼다.
  생성기의 다른 코드는 고치지 않는다.
- C8 · C9 뒤 `npm run generate`가 내는 차이는 `.claude/agents/test-runner.md` ·
  `.claude/agents/implementation.md` · `.claude/commands/record.md` 셋의 본문뿐이어야 한다.
  `.codex/agents/*`는 역할 원본을 가리키기만 하므로 바뀌지 않는다. 그 밖의 생성물이 바뀌면 멈추고
  알린다.

### 바꾸지 않는 것

- 증거 kind의 선언 · 어휘(`vocabulary.json`) · 스키마 넷 · 워크플로의 단계.
- 원본 파일이 실제로 있는지의 검사(지금 없다. 더하지 않는다).
- 「✓ 있다」 줄 · 트리 대조 · 통합 계층 대조 · `--strict`의 출력과 종료 코드.
- `npm run exec` — 한 번에 원본 하나를 낸다.
- 적는 법 줄 가운데 승인 · 흐름 밖 증거의 것.

### 코드 규칙 (새 `tooling/` 코드와 테스트 파일에 함께 적용)

- `tooling/` 코드와 테스트에 이력 서술 · PR 번호 · 결정 이유 문단을 주석으로 쓰지 않는다.
- 주석은 함수당 많아야 한 줄 설명, 코드만으로 알 수 없는 함정 한 줄, 객체 모양을 알리는 타입 줄만
  쓴다.
- 문서(`docs/**/*.md` · `README.md`)와 `tooling/**/*.mjs`에 리뷰 봇 업체 이름을 적지 않는다.
- `.claude/` · `.codex/`를 손으로 고치지 않는다.

## 단계별 분할

생성기의 입력을 고치는 변경이라 계층마다 누가 무엇을 고치는지 고정한다. 커밋된 생성물을 읽는
테스트는 `test.e2e`(`mirror.e2e.test.mjs`)에만 있다. unit · integration의 green은 재생성 없이 선다.

| 단계 | 고치는 것 | 고치지 않는 것 |
|---|---|---|
| `logic-scaffold` | 새 export 넷을 무동작으로 둔다 — `evidence.mjs`의 `normalizeArtifacts` · `artifactsOf`(빈 배열), `record.mjs`의 `checkArtifactValues`(빈 배열), `step.mjs`의 `rerunArtifacts`(`null`) | 기존 함수의 동작 |
| `unit-design` | `contracts.test.mjs`에 U1 – U17 | 제품 코드 |
| `logic` | C2 · C3 · C6 · C7 · **C8(역할 문서 둘)** · **C9의 `commands.mjs` 한 줄** | `record-cli.mjs` · 생성물 · 문서 |
| `integration-design` | `generation-failure.test.mjs`에 I55 – I61 | 제품 코드 |
| `integration-implementation` | `tooling/briefing/record-cli.mjs` (C4) | 생성물 · 문서 |
| `e2e-design` | `mirror.e2e.test.mjs`에 E12 – E14 | 제품 코드 · 생성물 |
| `e2e-implementation` | **`npm run generate`만 돌린다.** 그 뒤 `npm run validate`와 `node tooling/generators/generate.mjs --check`로 확인한다 | 소스 · 생성물을 손으로 고치지 않는다 |
| `documentation` | 「documentation-impact」의 문서 | 생성기 입력 |

`logic` 뒤부터 `e2e-implementation` 앞까지 `generate.mjs --check`는 어긋남을 보고한다. 예정된
상태이고 그 사이에 `npm run check`를 green의 근거로 쓰지 않는다.

## 작업 단위와 병렬화

| 단위 | 책임 | 파일 | 단계 | 독립성 |
|---|---|---|---|---|
| W1 | 원본 경로를 다듬고 레코드에서 읽는다 | `tooling/briefing/evidence.mjs` | `logic` | 독립 |
| W2 | 원본 여럿을 레코드로 만들고 찍고 덧붙이고 빈 값을 가린다 | `tooling/briefing/record.mjs` | `logic` | W1의 시그니처에만 기댄다(스캐폴드가 둔다) |
| W3 | 계약 이탈 묶음과 최종 검증의 적는 법을 낸다 | `tooling/briefing/step.mjs` | `logic` | W1의 시그니처에만 기댄다 |
| W4 | 역할 문서 둘 · `commands.mjs`의 한 줄 | `capabilities/test-execution/agents/test-runner.md` · `capabilities/implementation/agents/implementation.md` · `tooling/generators/commands.mjs` | `logic` | 독립 |
| W5 | 기록 명령이 여럿을 받는다 | `tooling/briefing/record-cli.mjs` | `integration-implementation` | W2 뒤 |
| W6 | 생성물 | `npm run generate` | `e2e-implementation` | W4 뒤 |
| W7 | 문서 | 「documentation-impact」 | `documentation` | W1 – W6 뒤 |

W1 – W4는 파일이 겹치지 않아 병렬로 할 수 있다. unit green은 넷이 다 끝나야 선다. 테스트 파일은
계층마다 하나라 계층 안의 테스트 작성은 한 사람이 한다.

## test-plan

### layers

| 계층 | 판정 | 사유 |
|---|---|---|
| `unit` | required | 순수 함수 넷이 새로 생기고 넷의 동작이 바뀐다. 동작 변경이라 생략할 수 없다 |
| `ui` | not-applicable | 프로파일에 `test.ui` 명령이 없고 `packs: []`다. 화면이 없다 |
| `integration` | required | 아래 「통합 계층의 판정」 |
| `e2e` | required | 아래 「E2E 계층의 판정」 |

### targets

프로파일이 계층 명령을 대상별로 선언하지 않았다(`.agent-harness/profile.yaml`에
`commands.<key>.targets` 없음). 적을 것이 없다.

### 작업 단위별 responsibility

W1 – W7의 「책임」 열이다.

### pureFunctions

| 모듈 | export | 입력 | 출력 | 오류 | 부수효과 |
|---|---|---|---|---|---|
| `tooling/briefing/evidence.mjs` | `normalizeArtifacts` (새로) | 아무 값 | 다듬은 경로 배열 (C2) | 던지지 않는다 | 없음 |
| 〃 | `artifactsOf` (새로) | 레코드 | 원본 경로 배열 (C2) | 던지지 않는다 | 없음 |
| `tooling/briefing/record.mjs` | `buildRecord` | 필드 묶음(`artifact`는 문자열 또는 배열) | 레코드 (C3) | 던지지 않는다 | 없음 |
| 〃 | `renderRecord` | 레코드 · 들여쓰기 | YAML 글자 (C1 · C3) | 던지지 않는다 | 없음 |
| 〃 | `appendRecord` | 본문 · 레코드 · 파서 | `{text, count}` 또는 `{error}` | 던지지 않는다 | 없음 |
| 〃 | `checkArtifactValues` (새로) | 모은 `--artifact` 값 | 문제 배열 (C3) | 던지지 않는다 | 없음 |
| 〃 | `describeRefusal` | 문제 | 한 줄 | 던지지 않는다 | 없음 |
| `tooling/briefing/step.mjs` | `deviationNoticeOf` | 순서 · 단계 · 증거 | 묶음 또는 `null` (C6) | 던지지 않는다 | 없음 |
| 〃 | `renderDeviationNotice` | 묶음 | 줄 배열 (C6) | 던지지 않는다 | 없음 |
| 〃 | `rerunArtifacts` (새로) | 안내 객체 | 계층별 원본 또는 `null` (C7) | 던지지 않는다 | 없음 |
| 〃 | `renderStepBriefing` | 안내 객체 | 안내 글자 (C7) | 기존과 같다 | 없음 |

### unit — `tooling/validators/contracts.test.mjs`

기존 테스트는 한 글자도 고치지 않는다. 그대로 통과하는 것이 수용 기준 5의 근거다.

| id | 대상 | 단언 |
|---|---|---|
| U1 | `normalizeArtifacts` | 배열이 아니면 `[]` · 앞뒤 공백을 뗀다 · 빈 것과 문자열 아닌 것을 뺀다 · 같은 경로는 먼저 나온 것만 · 순서 유지 · `./a`와 `a`는 다르다 |
| U2 | `artifactsOf` | `{artifact:'a'}` → `['a']` · 없으면 `[]` · `null` · 문자열 · 숫자 레코드에 `[]` · `artifact`가 숫자나 배열이면 뺀다 · `{artifact:'a', artifacts:['a','b']}` → `['a','b']` · `{artifact:'a', artifacts:['b']}` → `['a','b']` · `{artifacts:['b','c']}` → `['b','c']` · `artifacts`가 문자열이면 무시 |
| U3 | `buildRecord` 문자열 | `artifact: ' a '` → `'a'`, 키와 순서가 지금과 같고 `artifacts` 키가 없다 |
| U4 | `buildRecord` 배열 | `[]` → 두 키 없음 · `['a']` → `artifact`만 · `['a','b']` → `artifact:'a'` · `artifacts:['a','b']` · `['a','a']` → `artifact`만 · `[' a ','b','a']` → `['a','b']` · 키 순서가 `artifact` · `artifacts` · `producedBy` |
| U5 | `renderRecord` | `artifacts` 없는 레코드는 기존 글자 그대로 · 있는 레코드는 C1의 블록 글자 그대로(`tree` 줄은 C1의 예대로 `tree: "4b825dc642cb6eb9a060e54bf8d69288fbee4904"` — 숫자로 시작해 큰따옴표가 붙는다) · `indent`를 주면 목록 항목도 그만큼 들어간다 · 공백이 든 경로는 큰따옴표로 적힌다 |
| U6 | `renderRecord` | 낸 글자를 YAML로 다시 읽으면 레코드와 `deepEqual`이다(`artifacts` 포함) |
| U7 | `appendRecord` | 여럿인 레코드를 빈 본문 · 목록 본문 · `evidence:` 본문에 덧붙이면 `{text, count}`를 내고 마지막 레코드가 같다 · 원본이 하나인 레코드의 `text`는 기존 글자 그대로다 |
| U8 | `checkArtifactValues` | `[]` · `['a']` · `['']` · 배열 아님 → `[]` · `['a','']` · `['  ','b']` · `['','']` → 한 건 |
| U9 | `describeRefusal` | `artifact-empty`의 글자(C3) · `artifact-required`의 글자가 그대로 |
| U10 | `checkRecord` | 여럿인 레코드는 원본이 필수여도 `[]` · `artifact` 없는 레코드는 지금처럼 `artifact-required` |
| U11 | `deviationNoticeOf` | 원본 하나 · 없음이면 기록에 `others` 키가 없다 · 셋이면 `artifact`가 첫째이고 `others: 2` · `artifacts`만 있는 기록은 목록의 첫째 |
| U12 | `renderDeviationNotice` | `others: 2` → `(원본 a.md 외 2개)` · 없으면 기존 줄 |
| U13 | `rerunArtifacts` | `rerun` 없음 → `null` · 돌릴 계층 하나 → `null` · 해당 없음과 명령 없는 계층은 세지 않는다 · 둘 이상이고 `runId`가 있으면 `.harness/runs/<runId>/<step>-<layer>.txt` · `runId`가 없거나 경로 글자를 담으면 `path: null` · 대상별 계층은 `path: null` · 순서가 `rerun`의 순서 |
| U14 | `renderStepBriefing` | 돌릴 계층 하나인 안내의 적는 법 줄은 기존 글자 그대로이고 더한 줄이 없다 · 둘 이상이면 C7의 두 줄이 글자 그대로 · `runId` 없으면 자리표가 계층 수만큼 · 원본이 필수가 아닌 증거가 섞이면 전체가 `[` `]` · `rerun`이 없는 단계의 안내는 그대로 |
| U15 | 읽지 않는 자리 | 여럿인 기록과 그 기록에서 `artifacts`를 뺀 기록을 각각 넣은 `matchExpectations` · `readEvidenceRecords` · `lintEvidenceRecords` · `compareTree` · `crossCheckTarget`의 결과가 같다(`found`는 레코드 자신이므로 그 밖의 필드를 견준다) · 「✓ 있다」 줄이 같다 |
| U16 | 역할 문서 원본 | `test-runner.md`에 R1 – R4, `implementation.md`에 R5 · R6이 있다 · `implementation.md`에 `(unit\|ui\|integration\|e2e)-(red\|green)` 낱말이 없다 |
| U17 | `TOOL_COMMANDS` | `record`의 `script`가 `[--artifact <경로>]...`를 담는다 |

### ui

해당 없음. 컴포넌트 · 상태 · 상호작용 · test-id가 없다.

### integration — `tooling/validators/generation-failure.test.mjs`

임시 저장소에 `record-cli.mjs` · `cli.mjs` · `exec-cli.mjs`를 프로세스로 띄운다. 기존 도우미
(`recordAt` · `stepAt` 등)를 쓴다. 기존 테스트는 고치지 않는다.

기록 명령이 실제 트리를 적는 kind(`test.final.result` 등)의 파일 글자를 견줄 때 `tree` 줄의 따옴표를
고정하지 않는다 — 임시 저장소의 트리 SHA가 숫자로 시작하면 따옴표가 붙고 영문자로 시작하면 붙지
않는다(C1). 「C1의 블록 글자」(I56)는 `artifact` 줄과 `artifacts` 목록의 줄을 말하고, `tree` 값은 다시
읽은 레코드로 견준다.

| id | 경계 | 단언 |
|---|---|---|
| I55 | 인자 → 레코드 → 파일 · 표준 출력 | `--artifact x.log` 한 번: 증거 파일이 아래 글자와 바이트로 같고 표준 출력이 `적었다 — .harness/runs/r1/evidence.yaml  (1번째)` 줄과 같은 레코드 글자다. 변경 전에도 통과하는 지킴이다 |
| I56 | 〃 | `--artifact a.txt --artifact b.txt`: 종료 코드 0 · 레코드가 한 건 늘고 · 다시 읽은 레코드의 `artifact`가 `a.txt`, `artifacts`가 `['a.txt','b.txt']` · 파일 끝이 C1의 블록 글자 · 표준 출력에 같은 블록 · `--dry-run`은 파일을 만들지 않고 같은 블록을 보인다 |
| I57 | 〃 | `a.txt a.txt`의 증거 파일이 `a.txt` 한 번의 것과 바이트로 같다 · `a b a`는 `['a','b']` |
| I58 | 인자 → 거절 | C4의 빈 값 표 넷 — 표준 오류 글자 · 종료 코드 · 증거 파일이 생기지 않거나 그대로다 |
| I59 | 여럿인 기록 → 단계 안내 | 여럿인 `test.final.result`(트리 포함) · `contract-deviation` · 다른 kind의 기록이 든 실행에서 그 기록에 기대는 단계 · 판정 단계 · 뒤 단계의 안내가 종료 코드 0이고 표준 오류가 비며, 「✓ 있다」 줄 · 트리 줄이 나오고 계약 이탈 줄이 `(원본 <첫째> 외 1개)`다. `--strict`도 0이다(대조될 수 없는 레코드가 없다) |
| I60 | 기록 명령이 적은 것 → 단계 안내 | I56의 호출로 적은 파일을 손대지 않고 안내에 넣어도 I59와 같다(손으로 적은 모양과 도구가 적은 모양이 같은 길로 읽힌다) |
| I61 | 안내 → 실행 도구 → 기록 명령 | 계층 명령이 둘 이상인 프로파일의 `final-verification` 안내에 C7의 두 줄이 있다 · 안내의 「돌리는 법」을 계층마다 돌려 얻은 「원본:」 경로들이 적는 법 줄의 경로들과 같다 · 그 적는 법 줄을 값만 채워 그대로 치면 한 건이 적히고 `artifacts`가 그 경로들이다 · 계층 명령이 하나뿐인 프로파일의 안내는 적는 법 줄이 `--artifact <경로>` 하나이고 더한 줄이 없다 |

I55의 글자.

```yaml
- kind: test.unit.result
  status: failed
  step: unit-red
  workflow: change
  summary: "확인"
  artifact: x.log
  producedBy: test-execution#unit
```

### e2e — `tooling/validators/mirror.e2e.test.mjs`

사용자 시작점은 이 저장소에서 역할과 명령을 여는 실행 환경이고, 관찰하는 것은 커밋된 생성물이다.

| id | 읽는 것 | 단언 |
|---|---|---|
| E12 | `.claude/agents/test-runner.md` | R1 – R4가 있다 |
| E13 | `.claude/agents/implementation.md` | R5 · R6이 있다 · `(unit\|ui\|integration\|e2e)-(red\|green)` 낱말이 없다 · `capabilities/` 아래 다른 capability의 id가 백틱으로 적혀 있지 않다 |
| E14 | `.claude/commands/record.md` | 명령 줄이 `[--artifact <경로>]...`를 담는다 |

### 수용 기준과의 대응

| 기준 | 보는 것 |
|---|---|
| 1 | U3 · U5 · U7 · I55 |
| 2 | U4 – U7 · I56 |
| 3 | U1 · U4 · I57 |
| 4 | U8 – U10 · I58 |
| 5 | 고치지 않은 기존 테스트 전부(unit · integration) · U2 · U11 · U15 |
| 6 | U2 · U11 · U12 · U15 · I59 · I60 |
| 7 | U13 · U14 · I61 |
| 8 | U16 · E12 |
| 9 | U16 · E13 · `npm run validate`(이웃 이름) |
| 10 | 문서화 단계 · `npm run validate`(`adr-index.mjs`) |
| 11 | 세 계층의 green · `final-verification` · `generate.mjs --check` |
| 12 | `npm run validate`(`vendor-names.mjs`). 주석 규칙은 판정 단계가 diff로 본다 |

## 계층 해당 여부 판정

### 화면 계층의 판정 — 해당 없음

`.agent-harness/profile.yaml`에 `commands.test.ui`가 없고 `testing.layers`에 `ui`가 없으며
`packs: []`다. 바뀌는 것은 CLI의 표준 출력 · 표준 오류 · 종료 코드 · 증거 파일과 역할 문서 ·
생성물이다.

### 통합 계층의 판정 — 해당 있음 (두 질문, ADR-0072)

둘 다 참이다.

1. **관찰 지점이 둘 이상의 실제 모듈 또는 프로세스 경계 뒤에 있고 unit이 그 경로를 보지 못하는가
   — 참.** 수용 기준 1 – 4의 관찰 지점은 `npm run record` 프로세스의 표준 출력 · 표준 오류 · 종료
   코드와 디스크의 `evidence.yaml`이다. 경로는 인자 → `record-cli.mjs`의 인자 읽기 → `record.mjs` →
   YAML 파서 → 파일이다. `record-cli.mjs`를 읽었다 — 불러오면 곧바로 `process.argv`를 읽고
   `process.exit`를 부르는 스크립트라 단위 계층(`contracts.test.mjs`)이 불러올 수 없다. 「여러 번 준
   인자가 순서대로 모인다」 · 「한 번 준 호출의 파일이 바이트로 같다」는 프로세스를 띄워야 보인다.
   수용 기준 7의 「안내가 채운 경로가 도구가 실제로 내는 경로와 같다」도 `cli.mjs` → `exec-cli.mjs`
   → `record-cli.mjs` 세 프로세스를 지난 뒤에 보인다.
2. **통합 계층에 배정한 파일이 이 변경이 바꾸는 값 · 동작을 이미 단언하는가 — 참.**
   `tooling/validators/generation-failure.test.mjs`에서 `artifact` · `record-cli`를 검색했다. I39가
   기록 명령이 적은 레코드의 `artifact` 값을 단언하고(`records.at(-1).artifact`), I44 – I49가 계약
   이탈 묶음의 줄을, I40이 `final-verification` 안내를 단언하며, I3 · I17 · I23 · I25 · I49 – I53이
   `--artifact`를 주어 기록 명령을 띄운다.

### E2E 계층의 판정 — 해당 있음

수용 기준 8 · 9 · 11의 관찰 지점이 커밋된 생성물이다 — 실행 환경이 테스트 실행 역할과 구현 역할을
띄울 때 읽는 `.claude/agents/test-runner.md` · `.claude/agents/implementation.md`. 프로파일은 이
계층을 「커밋된 생성물을 읽는다」로 배정했고(`mirror.e2e.test.mjs`), 그 파일은 이미 같은 두 생성물의
문장을 단언한다(E8 · E10). unit · integration은 커밋된 생성물을 읽지 않으므로 역할 문서만 고치고
재생성을 빠뜨린 상태를 잡는 것은 이 계층과 `--check`뿐이다.

통합 · E2E를 해당 있음으로 판정했으므로 사람의 승인(`approval-record`)이 필요한 계층이 없다.

## documentation-impact

판정: **required.** 증거 레코드의 형식에 필드가 늘고, 기록 명령의 인자가 바뀌고, 단계 안내의 줄이
늘고, 역할 둘의 규칙이 는다.

| 문서 | 무엇을 | 단계 |
|---|---|---|
| `docs/adr/0079-record-multiple-artifacts.md` (새 파일) | **결정**: 증거 한 건이 원본 여럿을 가리킨다 — `--artifact`를 여러 번 받고, `artifact`는 첫째 문자열로 두고 `artifacts` 목록을 더한다(C1) · 읽는 쪽은 `artifactsOf` 한 규칙으로 읽는다 · 최종 검증의 안내가 계층마다 `--artifact`를 찍는다 · 테스트 실행 역할은 요약에 건수를 담고 구현 역할은 원본 이름을 자기 단계 id로 시작한다. **버린 길 둘(요구사항이 지목)**: 색인 파일을 관례로 두기 · 계층마다 증거를 한 건씩 남기기. 그 밖에 C1의 버린 모양 셋을 적는다. **대가**: 레코드에 같은 경로가 두 번 적힌다(첫째) · 손으로 적은 파일은 불변식을 어길 수 있다 · 「✓ 있다」 줄은 여전히 경로를 보이지 않는다 · 안내가 채운 경로는 예상이고 번호가 붙으면 다르다 · 원본 파일이 있는지는 여전히 보지 않는다. **다시 볼 조건**: 「가정과 미해결」의 미해결 둘. 머리말 형식은 ADR-0078을 따른다(상태 · 날짜 · 다루는 축 · 관련: ADR-0033 · ADR-0052 · ADR-0064 · ADR-0077 · ADR-0078) | `documentation` |
| `README.md` | (1) 「결정 기록」 표의 0078 행 아래에 0079 행. (2) 「증거와 완료 판정」 절의 필드 나열 문장 뒤에 원본이 여럿이면 `artifacts` 목록이 더해진다는 한 문장(ADR-0079) | `documentation` |
| `docs/vocabulary.md` | §5 「증거 레코드 형식」: 예 블록 아래 항목에 `artifacts` 한 항목 — 원본이 둘 이상일 때만 있고, 첫째가 `artifact`와 같고, 기록 명령이 적는다(ADR-0079). §3의 `artifact가 원본을 가리킨다` 문장은 그대로 참이다(확인만) | `documentation` |
| `docs/operations.md` | (1) §1.4.2 「레코드는 명령으로 적는다」: `--artifact`를 여러 번 줄 수 있고 한 건에 순서대로 남는다는 문단과 최종 검증의 호출 예 한 블록, 같은 경로는 한 번으로 줄고 여럿 가운데 빈 값은 거절된다는 것, 색인 파일을 만들지 않는다는 것. (2) 같은 절 `npm run exec`의 「결과 묶음」 항목: 「원본:」 줄의 경로를 `--artifact`에 쓴다는 문장에 「여러 번 돌렸으면 돌린 만큼 준다」를 잇는다. (3) §1.3.1의 「다시 돌릴 명령」 문단: 다시 돌릴 계층이 둘 이상이면 적는 법이 계층마다 `--artifact`를 찍고 경로는 예상이라는 것. (4) §2.4 「안 막아준다」의 `artifact` 경로 줄은 그대로 참이다(확인만) | `documentation` |
| `tooling/README.md` | `npm run record` 행 또는 표 아래 문단에 `--artifact`를 여러 번 받는다는 한 구절(ADR-0079) | `documentation` |
| `docs/walkthrough.md` | 최종 검증의 증거를 예로 드는 곳이 있으면 C1의 모양으로 맞춘다. 없으면(지금 네 예는 계약 · 문서 영향 · ui 결과 · 변경 파일이다) 고치지 않고 확인했다고 적는다 | `documentation` |
| `capabilities/test-execution/README.md` | 「결과 증거」 행 아래에 최종 검증은 계층별 원본을 한 건에 모두 적는다는 한 문장. 생성기가 읽지 않는 파일이다 | `documentation` |
| `capabilities/test-execution/agents/test-runner.md` · `capabilities/implementation/agents/implementation.md` | C8. **생성기의 입력이라 `logic` 단계가 이미 고친다.** 문서화 단계는 고쳐졌는지만 확인한다 | `logic` |

낡지 않는 것으로 확인한 문서: `AGENT.md`(17 · 68행 — 코어 증거는 `artifact` 경로 없이 선언할 수
없다는 불변식이고 그대로 참이다), `docs/adr/0018` · `0033` · `0052` · `0064` · `0077` · `0078` 등
기존 결정 기록(결정 당시의 기록이다. `0052`의 사용법 줄도 고치지 않는다), `docs/specs/`의 다른
계약, `workflows/gates/*.md`(`artifact`에 무엇이 들어야 하는지를 말하고 개수는 말하지 않는다),
`capabilities/specification/hooks/contract-freeze.md` · `capabilities/requirements/hooks/completeness-gate.md`
· 다른 역할 문서의 레코드 예(원본이 하나인 증거다), `packages/telemetry-contracts/README.md`
(`artifact` · 레코드 필드 검색 0건), `docs/consumer-profile.md`(검색 0건), `packs/skills/**`(빌드
산출물이라는 다른 뜻이다).

## 시각 확인

해당하지 않는다. 화면이 바뀌지 않는다.

## 가정과 미해결

요구사항이 계약에 맡긴 것(열린 결정 셋)은 C1 · C5 · 「계층 해당 여부 판정」이 정했다. 아래는
**요구사항이 말하지 않아 이 계약이 스스로 정한 것**이다.

- **「✓ 있다」 줄과 트리 대조는 `artifact`를 읽지 않는다.** 요구사항은 둘을 읽는 자리의 예로 들었지만
  코드를 따라가 보니 「✓ 있다」 줄은 `summary`만, 트리 대조는 `tree`만 읽는다. 원본 경로를 새로
  보이게 하지 않았다 — 모든 안내의 출력이 바뀌고 수용 기준 5 · 7의 「지금과 같다」와 부딪힌다. 두
  자리는 「여럿인 기록에 죽지 않는다」만 테스트로 지킨다(U15 · I59).
- **여럿 가운데 빈 값은 새 문장으로 거절한다(C3 · C4).** 요구사항은 「빈 값은 지금처럼 거절한다」만
  말한다. 한 번만 준 빈 값은 글자 그대로 지금과 같게 두었고(필수가 아닌 kind에서는 지금도 거절되지
  않고 원본 없이 적힌다 — 그대로다), 여럿에 섞인 빈 값은 조용히 빼지 않고 거절한다. 빼면 주려던
  원본 하나가 소리 없이 빠진 증거가 남는다.
- **계약 이탈 묶음은 첫째와 개수다(C6).** 기록당 한 줄인 묶음이라 모두 보이지 않았다.
- **`others` 키는 둘 이상일 때만 둔다(C6).** 원본이 하나인 기록의 반환을 지금과 같게 하려는 것이다.
- **같은 경로의 판단은 다듬은 글자의 일치다(C2).** `./a`와 `a`를 같게 보지 않는다.
- **다른 값 옵션은 여전히 마지막 값이 남는다(C4).** `--artifact`만 모은다.
- **`USAGE`와 `/record` 명령의 사용법 줄에 `...`를 붙인다(C4 · C9).** 생성물 하나
  (`.claude/commands/record.md`)가 더 바뀐다.
- **대상별 계층은 자리표 하나다(C7).** 어느 대상을 돌릴지는 테스트 계획이 정하므로 안내가 개수를
  알 수 없다. 대상마다 원본이 나오면 역할이 그만큼 `--artifact`를 준다(더한 줄이 「돌린 … 마다」라고
  말한다).
- **더한 한 줄은 경로를 채웠든 자리표든 나온다(C7).** 수용 기준 7이 조건 없이 그 줄을 요구한다.
- **`rerunArtifacts`는 변형을 가리지 않는다(C7).** 「다시 돌릴 명령」을 내는 안내면 어느 흐름의 어느
  단계든 같다. 지금 그런 변형은 최종 검증 하나다.
- **R3 · R4는 최종 검증만이 아니라 테스트 실행 역할의 모든 변형에 적용된다(C8).** 요구사항이
  「반환의 요약」이라고만 했다.
- **이벤트 스키마를 고치지 않는다(C5).** `event.schema.json`의 `evidence`에는 `artifacts`가 없다.
- 미해결 — `event.schema.json`의 `evidence`는 `additionalProperties: false`이고 `workflow` ·
  `tree`에 이어 `artifacts`도 갖지 않는다. 증거 파일을 이벤트로 내보내는 Adapter가 생기면 세 필드를
  함께 정해야 한다. ADR-0079의 「다시 볼 조건」에 적는다.
- 미해결 — 안내가 채운 경로는 그 이름의 파일이 아직 없을 때만 맞다. 최종 검증을 같은 실행에서 두
  번 돌리면 둘째는 `-2`가 붙는다. 안내는 파일이 있는지 보지 않는다(순수 함수다). ADR-0079의 「다시
  볼 조건」에 적는다.

## 판정 뒤에 바뀐 것

- 「남길 증거」의 적는 법 줄 끝이 자리표(`[--profile <경로>] [--run <runId>]`) 대신 안내가 고른
  `--profile` · `--run`을 담는다. 고르지 않은 쪽만 자리표로 남는다. 위 본문의 줄 글자는 이 줄로
  읽는다.
- 적는 법의 `--artifact`는 계층이 아니라 돌릴 명령마다 하나다 — 대상별 명령은 대상마다 찍는다.
  실행 폴더에 그 이름의 파일이 이미 있으면 경로 대신 자리표를 낸다. 더한 한 줄은 「돌린
  명령마다」로 말한다.

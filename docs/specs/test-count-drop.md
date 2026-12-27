# 계약: 돈 테스트 수를 기준선과 견주어, 줄었거나 0개인 통과를 알린다 (ADR-0088)

- 흐름: `change` · run `2026-12-27-test-count-drop`
- 요구사항: `requirements` 단계가 낸 작업 스펙이다(완결성 `passed`, 추론 없음). 실행 폴더는 커밋되지 않으므로 필요한
  사실을 아래에 옮겨 적었다.
- 앞선 계약과의 관계: `docs/specs/`의 다른 문서는 고치지 않는다. [`baseline-red.md`](baseline-red.md)가 정한 글자와 동작은
  그대로다.
- 언어 · 타입: 바뀌는 코드는 `tooling/`의 ES 모듈(`.mjs`)과 Markdown이다. TypeScript가 없어 `tsc --noEmit`을 돌릴
  대상이 없다. 계약은 아래의 함수 시그니처(JSDoc 모양) · 글자 · 표다.

## 근거

요청자가 2026-12-27에 이 변경을 만들기로 정했다. 그 답은 계층 생략의 승인이 아니다.

| 사실 | 확인 |
|---|---|
| 한 소비 저장소에서 테스트 파일 6개 가운데 1개만 돌았는데 종료 코드가 0이라 통과로 기록됐다 | 요청자가 전한 것이다. 이 저장소에서는 확인할 수 없다 |
| 그때의 원인이던 격리 작업 폴더는 이제 없다 | ADR-0063 결정 1이 두 역할의 `isolation`을 뺐다 |
| 결과 값으로는 「1/6만 돈 통과」와 「6/6 통과」를 가르지 못한다 | `vocabulary.json`의 `test.<layer>.result` · `test.final.result`는 `passed` · `failed` · `errored` · `baseline-only`뿐이다 |
| 기준선은 실패 목록만 견준다 | `baselineOf`는 기준선이 `failed`가 아니면 쓰지 않는다(`not-failed`) |
| 건수는 지금 `summary`의 자유 글자로만 남는다 | `test-runner.md` 「반환」 절. 견주는 코드가 없다 |

설정 변경, 파일 이름이 패턴에서 빠짐, 테스트 삭제, skip 전환으로도 같은 일이 난다.

## 요구사항

1. 기준선과 최종 검증이 명령 키(대상별이면 대상)마다 돈 테스트 수를 증거에 남긴다. skip · todo는 세지 않는다. 테스트 실행
   역할이 원본에서 옮겨 적고 도구는 원본을 파싱하지 않는다.
2. 수가 기준선보다 적거나 0이면 기록 명령과 판정 단계의 안내가 알린다. 판정 역할은 까닭이 계약이나 diff로 설명되는지
   확인하고, 설명되지 않으면 통과로 판정하지 않는다.
3. 그 이유로 기록을 거절하거나 사람의 승인을 요구하지 않는다.
4. 수를 모르면 「견주지 못했다」고 말한다. 옛 기록은 그대로 읽힌다.
5. ADR 0088과 README의 ADR 표.

범위 밖: 원본 파싱, 새 단계 · 새 흐름, 승인 규칙(면제 포함), 역할 나누기, 커버리지, 이슈 댓글.

## 요구사항 밖에서 계약이 정한 것

| # | 정한 것 | 까닭 |
|---|---|---|
| D1 | 기록 명령의 새 옵션 `--count "<명령 키>[#<대상>] <수>"`와 레코드 필드 `counts` | `--failure`의 자리 표기와 정규식을 그대로 쓴다. 항목 하나가 글자 한 줄이라 `failures`와 같은 방식으로 적히고 읽힌다 |
| D2 | 수를 모르면 수 자리에 `unknown`을 적는다 | 아예 적지 않으면 양쪽 다 빠진 명령을 도구가 모른다. `--failure`의 `unknown`과 같은 뜻이다 |
| D3 | `test.baseline.result` · `test.final.result`에만 붙인다. 계층 green · red에는 두지 않는다 | 최종 검증이 같은 명령을 다시 돈다. red는 일부러 실패를 만드는 중이라 견줄 뜻이 없다 |
| D4 | 돈 테스트 수는 통과와 실패를 더한 것이다 | 기준선이 `failed`여도 같은 뜻으로 견준다. 실패하던 테스트를 고쳐도 수가 바뀌지 않는다 |
| D5 | 견줄 때 기준선의 `status`를 보지 않는다. 돌지 못한 명령은 `unknown`이라 그 명령만 견주지 못한다 | `errored`는 레코드 전체의 값이라 명령 하나 때문에 나머지를 버리게 된다 |
| D6 | 늦게 적힌 기준선은 쓰지 않고 「견주지 못했다」고 한다 | 지금 `baselineOf`의 경계 규칙과 같다. 기록 명령은 늦은 기준선을 이미 거절하므로 손으로 고친 파일에서만 난다 |
| D7 | 한쪽에만 있는 키는 「견주지 못했다」에 있는 쪽의 수를 붙인다. 기준선에서 돈 명령이 최종 검증에서 돌지 않았으면 판정 역할이 줄어든 것으로 본다 | 도구는 적기를 빠뜨린 것과 돌지 않은 것을 가르지 못한다 |
| D8 | 견주는 자리는 단계 id가 아니라 `test.final.result`다 | `bugfix-light`는 `unit-green`이 이 증거를 남긴다. 그 기록과 `review` 안내에서 따로 다룰 것 없이 견준다 |
| D9 | 0개 알림은 `status`를 가리지 않는다. 기준선에도 낸다 | 레코드의 `status`는 명령 하나의 것이 아니다 |
| D10 | 모양이 틀린 `--count`, 다른 kind에 붙은 것, 같은 자리에 다른 수를 둘 준 것은 거절한다 | 적는 모양의 문제다. 수가 줄었거나 0인 것 · 모르는 것 · 빠뜨린 것은 거절하지 않는다 |
| D11 | 기준선에 수가 하나도 없으면 기록 명령이 알린다 | 다음 단계의 기록이 생기면 기준선을 다시 적을 수 없다. 고칠 수 있는 때가 그때뿐이다 |
| D12 | 기록 명령의 사용법 글자(`USAGE`)는 바꾸지 않는다 | `--failure`도 거기 없다. 쓰는 단계의 안내가 모양을 보인다 |
| D13 | 판정 안내는 줄지 않은 명령도 두 수를 보인다. 기록 명령은 알릴 것만 낸다 | 판정 역할이 무엇을 견줬는지 알아야 빠진 명령을 안다 |

**한계.** 새 테스트가 더해져 전체 수가 같거나 늘었으면 옛 테스트가 빠진 것을 수로 잡지 못한다. ADR에 적는다.

## 무엇이 바뀌는가

```text
기준선      --count → counts            수가 없거나 0개면 알림
최종 검증   --count → counts            기준선과 견줘 줄었거나 · 0개거나 · 견주지 못했으면 알림
판정 안내   test.final.result의 counts ↔ 기준선의 counts   「돈 테스트 수」 묶음
판정 역할   까닭이 계약 · diff로 설명되는가 → 아니면 passed가 아니다
```

## 고정하는 계약

### C1. 레코드와 옵션

```yaml
- kind: test.final.result
  counts:
    - "test.unit 812"
    - "test.e2e#web 14"
    - "test.integration unknown"
```

- 항목은 `<명령 키>[#<대상>] <수>`다. 자리는 `--failure`와 같은 정규식이고, 수는 `0`, 앞에 0이 없는 십진수, `unknown` 가운데
  하나다. 쉼표 · 부호 · 소수는 틀린 모양이다.
- `counts`는 `failures` 바로 뒤, `producedBy` 앞이다. 없으면 필드를 두지 않는다.
- `buildRecord`가 `failures`처럼 다듬는다(문자열만 · 앞뒤 공백 · 똑같은 글자의 중복 제거). 빈 값은 빼지 않는다 —
  `--count ""`가 조용히 사라지지 않고 `count-malformed`로 거절된다.
- `parseRecordArgs`가 `--count`를 값 있는 옵션으로 반복해 받는다. 건마다 `counts` 배열이고, 없는 건에는 키가 없다. 값이
  없으면 `{error: 'missing-value', flag: '--count'}`다.
- 어휘 파일과 capability 선언은 바꾸지 않는다. 증거 레코드의 필드는 거기에 없다.

### C2. `tooling/briefing/baseline.mjs`

`baselineOf`의 앞부분을 떼어 낸다. `baselineOf`의 입출력은 지금과 같다.

```js
export const KEY_PATTERN   // 지금의 정규식을 내보내기만 한다

/**
 * 다음 단계의 기록보다 먼저 적힌 마지막 기준선 레코드. status는 보지 않는다.
 * @returns {{ok: true, step: string, record: object}
 *   | {ok: false, problem: 'no-baseline-step'|'missing'|'late', step?: string}}
 */
export function baselineRecordOf(steps, evidence)
```

### C3. 순수 함수 — `tooling/briefing/test-count.mjs` (새 모듈)

파일을 읽거나 git을 부르지 않는다. 입력을 고치지 않는다. 배열이 아닌 `counts` · `steps` · `evidence`에 예외를 내지 않는다.

```js
export const FINAL_KIND = 'test.final.result'

/** 항목 한 줄. 모양이 틀리면 null. place는 `<명령 키>[#<대상>]`, count는 unknown이면 null이다.
 * @returns {{place: string, count: number|null} | null} */
export function parseCount(text)

/** 레코드의 수를 이 실행의 기준선과 견준다.
 * @param {{record: object, steps: object[], evidence: object[]}} input
 * @returns {{problem: string|null, rows: Array<{place: string, before: number|null, after: number|null}>}} */
export function compareCounts(input)

/** 견준 결과의 줄. warn이 거짓이면 줄지 않은 것이다.
 * @returns {Array<{warn: boolean, text: string}>} */
export function countLines(result)

/** 기록 명령이 적기 전에 본다.
 * @param {{record: object, steps: object[], evidence: object[]}} input evidence는 이 레코드를 적기 전의 것
 * @returns {{problems: Array<{problem: string, detail: string}>, notices: string[]}} */
export function checkCountRecord(input)
```

`compareCounts`:

1. 모양이 틀린 항목은 없는 것으로 친다. 같은 자리가 둘이면 나중 것이다.
2. `rows`는 기준선에 나온 자리 순서, 그다음 이 레코드에만 있는 자리 순서다. 한쪽에 없거나 `unknown`이면 `null`이다.
3. `problem`은 견줄 것이 아예 없을 때의 까닭이다. 기준선 레코드를 쓸 수 없으면 `baselineProblemText`가 내는 글자, 쓸 수 있는데 두
   쪽 다 읽히는 항목이 하나도 없으면 `기준선에도 이 기록에도 돈 테스트 수가 없다`이다. 아니면 `null`이다.

`countLines`의 글자. `problem`이 있으면 그 줄을 맨 앞에 내고, 자리마다의 줄은 그대로 낸다 — 있는 쪽의 수가 보인다(D7).
자리 하나에 견줌 줄과 0개 줄이 이 순서로 함께 나올 수 있다.

| 경우 | warn | 글자 |
|---|---|---|
| `problem`이 있다 | 참 | `돈 테스트 수를 견주지 못했다 — <problem>` |
| 줄었다 | 참 | `<place> — 돈 테스트가 기준선 <before>개에서 <after>개로 줄었다` |
| 같거나 늘었다 | 거짓 | `<place> — 돈 테스트가 기준선 <before>개, 지금 <after>개다` |
| 기준선만 모른다 | 참 | `<place> — 돈 테스트 수를 견주지 못했다: 기준선에 수가 없다 (지금 <after>개)` |
| 이 기록만 모른다 | 참 | `<place> — 돈 테스트 수를 견주지 못했다: 이 기록에 수가 없다 (기준선 <before>개)` |
| 둘 다 모른다 | 참 | `<place> — 돈 테스트 수를 견주지 못했다: 기준선에도 이 기록에도 수가 없다` |
| `after`가 0이다 | 참 | `<place> — 돈 테스트가 0개다. 통과로 끝났어도 확인한 것이 없다` |

`checkCountRecord`의 `problems`는 항목 순서의 `count-malformed`(`detail`은 항목 글자), 그다음 `counts-not-allowed`(`detail`은
kind) 또는 `count-repeated`(자리마다 하나, `detail`은 place)다. `notices`:

- `test.final.result`: `countLines(compareCounts(…))`에서 `warn`이 참인 줄마다 `알림: <글자>`.
- `test.baseline.result`: 읽히는 항목이 하나도 없으면 `알림: 기준선에 돈 테스트 수(--count)가 없다 — 최종 검증이 견주지 못한다`.
  수가 0인 자리마다 위 표의 0개 글자에 `알림:`과 빈칸 하나를 앞에 붙인다. `unknown`은 알리지 않는다.
- 다른 kind: 빈 배열이다. `counts`가 있으면 `counts-not-allowed`다.

### C4. 기록 명령 — `record.mjs` · `record-cli.mjs`

`record.mjs`는 C1과 거절 글자 셋이다.

| problem | 글자 |
|---|---|
| `count-malformed` | `--count 값의 모양이 틀렸다 — "<명령 키>[#<대상>] <수>", 수를 모르면 unknown (<detail>)` |
| `counts-not-allowed` | `--count는 <detail> 에 붙일 수 없다 — test.baseline.result · test.final.result에만 붙인다` |
| `count-repeated` | `<detail> 의 --count가 둘 이상이다 — 명령(대상)마다 하나만 준다` |

첫 두 줄의 `<명령 키>[#<대상>] <수>`는 글자 그대로이고 `<detail>`만 채운다.

`record-cli.mjs`:

1. `entry.counts`를 `buildRecord`에 넘긴다.
2. `checkBaselineRecord`를 부르는 자리에서 `checkCountRecord`도 같은 증거로 부른다. 문제는 `checkBaselineRecord`의 것 바로 뒤에
   붙여 같은 거절 경로로 낸다(종료 코드 1, 묶음 전체를 적지 않는다).
3. 알림은 `checkBaselineRecord`의 알림이 모두 나온 뒤에 같은 모양(빈 줄 하나와 글자)으로 표준 출력에 낸다. 종료 코드는 0이다.
   `--dry-run`에서도 낸다.

### C5. 단계 안내 — `step.mjs`

**다시 돌릴 명령.** `rerun`이 있는 안내(기준선 · 최종 검증 · 최종 검증을 대신하는 단계)가 제목과 대신하는 단계의 두 줄 다음,
첫 계층 줄 앞에 한 줄을 낸다. 이 자리면 이미 있는 단언과 부딪히지 않는다.

```text
  · 명령(대상)마다 돈 테스트 수를 --count "<명령 키>[#<대상>] <수>"로 붙인다 — 통과와 실패를 더한 수다. skip · todo는 세지 않고, 러너가 수를 내지 않으면 수 자리에 unknown을 적는다 (ADR-0088)
```

**돈 테스트 수.** `buildStepBriefing`이 이 단계의 조건(`expect` · `expectAnyOf`)이 찾은 첫 `test.final.result` 기록을 견주어
`testCounts`에 `countLines`의 결과를 싣는다. 찾은 기록이 없거나 증거를 넘기지 않았으면 키를 두지 않는다. 「기준선과 견준 결과」
묶음 바로 뒤에 낸다. `warn`이면 `⚠`, 아니면 `·`다.

```text

돈 테스트 수  (기준선과 견준 것)
  ⚠ test.unit — 돈 테스트가 기준선 12개에서 9개로 줄었다
  · test.integration — 돈 테스트가 기준선 5개, 지금 6개다
  · 줄었거나 0개면 까닭이 계약이나 diff로 설명되는지 본다. 설명되지 않으면 판정은 failed다 (ADR-0088)
  · 견주지 못한 명령과 여기 없는 명령은 줄지 않았다는 뜻이 아니다 — 두 원본의 러너 요약을 읽어 직접 견준다
```

끝의 두 줄은 capability가 `review`일 때만 낸다. 묶음은 증거가 수를 담지 않은 옛 기록에서도 나오고, 그때는 「견주지 못했다」 한
줄이다. 전이 조건과 막힘은 바뀌지 않는다.

### C6. 역할 문서와 게이트 문서

문장은 글자 그대로 고정이다. 줄바꿈 자리는 자유다. 새 문장에 이웃 capability의 id와 단계 id를 넣지 않는다.

**`capabilities/test-execution/agents/test-runner.md`** — 3.1절 목록의 끝(lint 항목 바로 뒤):

> - 명령마다(대상별 명령이면 대상마다) 실제로 돈 테스트 수를 원본 출력의 러너 요약에서 옮겨 적습니다. 기록 명령의 `--count "<명령 키>[#<대상>] <수>"`를 명령마다 한 번씩 붙이고, 반환의 증거에도 같은 글자를 적습니다. 수는 통과와 실패를 더한 것입니다. skip · todo처럼 돌지 않은 테스트와 취소된 테스트는 세지 않습니다. 파일 수가 아니라 테스트 수이고, 요약이 여럿이면 더합니다. 러너가 수를 내지 않거나 명령이 돌지 못했으면 짐작하지 않고 수 자리에 `unknown`을 적습니다. lint에는 붙이지 않습니다 (ADR-0088).

3.3절 목록의 끝:

> - 돈 테스트 수를 3.1절과 똑같이 명령마다 붙입니다. 수가 없으면 최종 검증이 견주지 못합니다 (ADR-0088).

3.2절은 고치지 않는다. 「3.1절의 규칙이 그대로 붙습니다」가 이미 덮는다.

**`capabilities/review/agents/review.md`** — `baseline-only` 항목 바로 뒤, `test.ui.result` 항목 앞:

> - 이 단계의 안내가 「돈 테스트 수」를 보입니다. 기준선보다 줄었거나 0개면 까닭이 계약이나 diff로 설명되는지 확인하고, 설명되지 않으면 `passed`로 판정하지 않습니다. 설명되면 그 까닭을 판정에 적습니다. 「견주지 못했다」와 묶음에 없는 명령은 줄지 않았다는 뜻이 아닙니다 — 기준선과 최종 검증의 원본에서 러너 요약을 읽어 직접 견줍니다. 기준선에서 돈 명령이 최종 검증에서 돌지 않았으면 줄어든 것으로 봅니다. 읽어도 알 수 없으면 견주지 못했다고 후속 항목으로 싣습니다 (ADR-0088).

**`workflows/gates/require-test-evidence.md`** — 「최종 검증」 절의 lint 문단 바로 뒤. 표의 행은 바꾸지 않는다.

> 최종 검증에서 돈 테스트 수가 기준선보다 적거나 0개면 판정 역할이 까닭을 확인한다. 계약이나 diff로 설명되지 않으면 `passed`로 판정하지 않는다. 수를 견주지 못한 것은 줄지 않았다는 뜻이 아니다. 기록 명령은 알리기만 한다 — 거절하지 않고 사람의 승인도 요구하지 않는다 (ADR-0088).

### C7. 코드 규칙

`tooling/`의 코드와 테스트에 이력 서술 · PR 번호 · 결정 이유 문단을 주석으로 쓰지 않는다. 바뀐 파일에 리뷰 봇 업체 이름,
소비 저장소의 이름과 그 저장소의 이슈 번호를 쓰지 않는다.

## 작업 단위와 병렬화

| # | 단위 | 파일 | 기대는 것 |
|---|---|---|---|
| P1 | 견주는 함수 | `tooling/briefing/test-count.mjs` · `baseline.mjs` | C2 · C3 |
| P2 | 레코드 모양과 인자 | `tooling/briefing/record.mjs` | C1 · C4 |
| P3 | 안내 | `tooling/briefing/step.mjs` | P1의 시그니처 |
| P4 | 역할 · 게이트 문서 | 역할 문서 둘 · 게이트 문서 하나 | C6 |
| P5 | 명령 연결 | `tooling/briefing/record-cli.mjs` | P1 · P2의 시그니처 |

P1 · P2 · P4는 서로 기다리지 않는다. P3 · P5는 시그니처만 있으면 시작할 수 있다. 이 흐름의 단계는 한 줄로 이어지므로 실제
작업은 아래 순서를 따른다.

| 단계 | 파일 |
|---|---|
| `logic-scaffold` | `test-count.mjs`(새 파일)의 export 껍데기, `baseline.mjs`의 `baselineRecordOf` 껍데기와 `KEY_PATTERN` 내보내기. `baselineOf`는 건드리지 않는다 |
| `unit-design` | `contracts.test.mjs` |
| `logic` | P1 – P4 |
| ui 단계들 | 해당 없음 — 넘어간다 |
| `integration-design` | `generation-failure.test.mjs` |
| `integration-implementation` | `record-cli.mjs` |
| `e2e-design` | `mirror.e2e.test.mjs` |
| `e2e-implementation` | `npm run generate`가 쓰는 생성물. **E2E red를 확인한 뒤에만** 돌린다 |
| `documentation` | 「documentation-impact」의 문서 |

`logic`이 생성기의 소스(역할 문서)를 바꾸므로 그때부터 E2E 구현까지 `generate --check`는 실패한다. 정상이다. 생성물을 그 전에
다시 만들지 않는다. 판정 전에 `npm run check`를 돌린다.

## 갱신할 기존 단언

**없다.** 찾은 방법과 결과:

| 파일 | 방법 | 결과 |
|---|---|---|
| `contracts.test.mjs` | 저장소 파일을 바꾸지 않고, 모듈 로더로 C1 – C5를 메모리에서만 끼워 전부 돌렸다 | 1106건 통과, 실패 0. 끼우기 전에도 1106건 통과 |
| `generation-failure.test.mjs` | 최종 검증 · 기준선 · 판정 안내와 두 kind의 기록을 다루는 단언을 검색해 읽었다. 이 파일은 도구를 자식 프로세스로 돌려 위 방법이 닿지 않는다 | 부딪히는 것 없음. 지금 221건 통과 |
| `mirror.e2e.test.mjs` | 두 역할 문서와 `generate --check`를 보는 단언을 검색해 읽었다 | 부딪히는 것 없음 |

부딪힐 뻔해 자리나 글자를 정하게 만든 단언이다. 구현이 자리를 옮기면 깨진다.

| 단언 | 지켜야 하는 것 |
|---|---|
| `contracts.test.mjs` 12318 (`bl U4`) | 다시 돌릴 명령의 새 줄은 「어느 트리에서…」 줄보다 앞이다. 뒤에 두고 돌려 보니 이 단언이 깨졌다 |
| `generation-failure.test.mjs` 3965 (`rg I1`) | lint의 「돌리는 법」 바로 다음 줄이 「어느 트리에서…」다 |
| `generation-failure.test.mjs` 3482 (`bl I4`) | 제목 바로 뒤 두 줄은 대신하는 단계의 두 줄이다 |
| `contracts.test.mjs` 13425 (`br U15 E`) · `generation-failure.test.mjs` 3651 | 기준선의 두 줄은 이어져 있다 |
| `generation-failure.test.mjs` 1703 (`I61`) · `contracts.test.mjs` 8877 – 8891 | 안내에 「돌린 명령마다」라는 글자를 새로 쓰지 않는다 |
| `generation-failure.test.mjs` 3567 (`br I1`) · `contracts.test.mjs` 13352 | 「기준선과 견준 결과」 묶음은 이어진 다섯 줄이고, 새 제목은 그 글자를 담지 않는다 |
| `contracts.test.mjs` 14212 · 14225 (`rg U8`) | 게이트 문서와 운영 문서에서 기준선 문단과 lint 문단은 붙어 있다. 새 문단은 lint 문단 뒤다 |
| `contracts.test.mjs` 13464 (`br U16`) | 3.3절의 항목 넷은 이어져 있다. 새 항목은 끝이다 |
| `contracts.test.mjs` 14242 (`rg U8`) | 3.1절의 lint 항목은 앞 항목 바로 뒤다. 새 항목은 lint 항목 뒤다 |
| `contracts.test.mjs` 6278 | 게이트 「검사」 표는 일곱 행이다 |
| `contracts.test.mjs` 10983 · 13492 | 역할 문서에 이웃 id가 없다. 새 문장에 영어 낱말 `baseline`도 쓰지 않는다 |
| `contracts.test.mjs` 12810 – 12852 (`br U5`) | `checkBaselineRecord`의 알림 배열은 그대로다. 수의 알림은 `checkCountRecord`가 낸다 |

여기 없는 단언이 새 계약과 부딪히면 계약의 규칙과 맞는지 보고, 맞으면 고치고 반환에 적는다.

## test-plan

### layers

| 계층 | 해당 여부 | 사유 |
|---|---|---|
| `unit` | `required` | 견주는 함수가 새로 생기고 레코드 모양과 안내의 출력이 바뀐다 |
| `ui` | `not-applicable` | 화면이 없다 |
| `integration` | `required` | 기록 명령과 단계 안내를 프로세스로 돌려 봐야 한다 |
| `e2e` | `required` | E2E 파일이 읽는 생성 역할 문서가 바뀐다 |

대상별 명령(`targets`)은 프로파일이 선언하지 않았다.

### pureFunctions와 unit

부수효과가 없고 예외를 내지 않는다. 테스트는 모두 `contracts.test.mjs`에 둔다.

| # | 대상 | 단언 |
|---|---|---|
| U1 | `parseCount` | `test.unit 12`, `test.e2e#web 0`, `test.unit unknown`, 앞뒤와 사이의 여러 칸. 틀린 모양(`1,204` · `-1` · `007` · `1.5` · 수 없음 · 셋째 칸 · 문자열 아님)은 `null` |
| U2 | `baselineRecordOf` | `passed` · `failed` · `errored` 모두 레코드를 낸다. 경계 앞의 마지막 것을 쓴다. `no-baseline-step` · `missing` · `late` |
| U3 | `compareCounts` | 줄음 · 같음 · 늘음, 자리 순서, 한쪽만 있는 자리, `unknown`, 대상이 다른 자리는 따로, 틀린 항목 무시, `problem`의 네 까닭 |
| U4 | `compareCounts`와 기준선의 status | 같은 수면 기준선이 `passed` · `failed` · `errored` 어느 것이어도 결과가 같다 |
| U5 | `countLines` | C3 표의 일곱 글자 그대로. 줄어서 0이면 두 줄. `problem`이 있으면 그 줄 다음에 자리마다의 줄이 나온다 |
| U6 | `checkCountRecord` 문제 | 틀린 모양, 허용되지 않는 kind(`test.unit.result` · `review-verdict`), 겹친 자리. 줄었거나 0이거나 모르거나 없는 것은 문제가 아니다 |
| U7 | `checkCountRecord` 알림 | 기준선에 수가 없음 · 0개, 최종 검증의 줄음 · 견주지 못함. 다 같거나 늘었으면 빈 배열 |
| U8 | `buildRecord` · `renderRecord` · `appendRecord` | 필드 자리, 따옴표 친 목록, 왕복, 없으면 키 없음, 빈 항목은 남김 |
| U9 | `parseRecordArgs` · `describeRefusal` | `--count`의 반복과 건마다 나눔, 값 없음, 거절 글자 셋 |
| U10 | 다시 돌릴 명령의 줄 | 기준선 · 최종 검증 · `bugfix-light`의 `unit-green`에 한 번 나오고 자리가 C5와 같다. `change`의 `unit-green`에는 없다 |
| U11 | 판정 안내의 묶음 | C5의 글자와 자리. 꼬리 두 줄은 판정 단계에만. 최종 결과가 없으면 묶음이 없다 |
| U12 | 흐름 | 실제 `change`와 `bugfix-light`에서 `review` 안내가 같은 수를 견준다 |
| U13 | 옛 기록 | `counts`가 없는 기준선과 최종 결과에서 안내가 「견주지 못했다」 한 줄이고 「줄었다」 · 「지금 N개다」 줄이 없다. 전이 조건의 성립은 그대로다 |
| U14 | 문서 글자 | C6의 문장 넷이 정한 자리에 있고 이웃 id가 없다. 바뀐 `tooling` 파일에 리뷰 봇 업체 이름이 없다 |

### ui

해당 없음.

### integration

`generation-failure.test.mjs`에서 실제 CLI를 임시 저장소에 돌린다.

| # | 경계 | 단언 |
|---|---|---|
| I1 | 기록 → 증거 파일 | 기준선과 최종 검증에 준 `--count`가 `counts`에 그대로 남고 다시 읽힌다 |
| I2 | 기록 → 표준 출력 | 12개에서 9개로 줄면 종료 0, 레코드가 적히고, 알림이 자리와 두 수를 말한다. 대상 자리도 같다 |
| I3 | 기록 → 표준 출력 | 0개면 종료 0과 0개 알림. 기준선에 수가 없으면 종료 0과 알림 |
| I4 | 기록 → 거절 | 틀린 모양 · 빈 값 · 허용되지 않는 kind · 겹친 자리는 종료 1이고 증거 파일이 그대로다 |
| I5 | 기록 → 판정 안내 | I2의 증거로 `review` 안내가 같은 줄과 꼬리 두 줄을 낸다. 종료 0이고 승인을 요구하는 줄이 늘지 않는다 |
| I6 | 옛 기록 | 수가 없는 증거에서 기록은 종료 0과 「견주지 못했다」, 판정 안내도 「견주지 못했다」. 통과 묶음은 그대로 성립한다 |
| I7 | `bugfix-light` | `unit-green`에 적은 `test.final.result`가 기준선과 견줘지고 `review` 안내가 보인다 |

### e2e

사용자 시작점은 커밋된 생성물을 여는 사람이다. `mirror.e2e.test.mjs`에서 본다.

| # | 단언 |
|---|---|
| E1 | `.claude/agents/test-runner.md`에 C6의 두 문장이 3.1절과 3.3절에 있다 |
| E2 | `.claude/agents/review.md`에 C6의 문장이 `baseline-only` 항목 뒤에 있다 |
| E3 | 이미 있는 `generate --check` 테스트가 통과한다 |

`.codex/agents/`는 역할 본문을 복제하지 않고 원본을 가리키므로 문장을 단언하지 않는다.

껍데기에서 어느 테스트가 실패할지는 적지 않는다. red 판정은 테스트를 실행하는 쪽의 것이다.

### 수용 기준과 계층

| 기준 | 자리 |
|---|---|
| 1 증거에 수가 남는다 | U8 · I1 |
| 2 테스트 실행 역할의 글 | U14 · E1 |
| 3 기록 명령이 줄어든 것을 알린다 | U5 · U7 · I2 |
| 4 판정 안내가 줄어든 것을 알린다 | U11 · U12 · I5 · I7 |
| 5 0개 | U5 · U7 · I3 |
| 6 거절 · 승인 없음 | U6 · I2 · I3 · I5 |
| 7 견주지 못했다 · 옛 기록 | U3 · U5 · U13 · I6 |
| 8 판정 역할의 글 | U14 · E2 |
| 9 ADR과 README | `documentation` 단계 · ADR 색인 검증기 |

## 계층 해당 여부 판정

| 계층 | 판정 | 질문과 확인 |
|---|---|---|
| unit | `applicable` | 첫째 참 — 견주는 계산과 레코드 변환이 새로 생긴다. 둘째 참 — `contracts.test.mjs`가 바뀌는 `buildRecord` · `parseRecordArgs` · 안내의 줄을 이미 단언한다 |
| ui | `not-applicable` | 프로파일에 `test.ui` 명령이 없고 `packs: []`다. 화면이 없다. 사람의 승인이 필요 없다(ADR-0070) |
| 통합 | `applicable` | 첫째 참 — 수용 기준 1 · 3 – 7의 관찰 지점이 프로세스의 표준 출력 · 종료 코드 · 증거 파일이고 unit은 `record-cli.mjs`의 연결을 보지 못한다. 둘째 참 — `generation-failure.test.mjs`가 같은 안내와 기록을 돌린다 |
| E2E | `applicable` | 첫째 참 — 수용 기준 2 · 8이 생성물의 글자를 본다. 둘째 참 — `mirror.e2e.test.mjs`가 읽는 역할 문서의 소스를 바꾼다. `capabilities/**`와 `workflows/**`는 `e2eExemptPaths` 밖이다 |

사람의 승인이 필요한 생략은 없다.

## documentation-impact

판정: `required`. `documentation` 단계가 고친다.

| 문서 | 무엇이 낡는가 |
|---|---|
| `docs/adr/0088-test-count-drop.md` | 새로 쓴다(아래) |
| `README.md` | ADR 표의 0087 행 뒤에 0088 행 |
| `docs/adr/0085-baseline-failures-and-red-after-refreeze.md` | 머리의 관련 줄에 ADR-0088. 본문은 고치지 않는다 |
| `docs/vocabulary.md` | §5의 `failures` 항목 뒤에 `counts` 항목 |
| `docs/operations.md` | 1.2절 lint 문장 뒤에 돈 테스트 수 문단. 최종 검증 기록 예시에 `--count`. 「모으는 것은 `--artifact`뿐이다」는 `--failure` · `--count`도 모으므로 틀리다 |
| `docs/walkthrough.md` | 3절의 기준선 문단이 실패 목록만 말한다 |
| `tooling/README.md` | `npm run record` 행 |
| `capabilities/test-execution/README.md` · `capabilities/review/README.md` | 기준선이 남기는 것, 판정이 보는 것 |

### ADR-0088이 담을 것

- 결정: 요구사항 1 – 4와 D1 – D5 · D7 · D8. 까닭은 「근거」의 사실로 쓴다. 소비 저장소의 이름은 적지 않는다.
- 버린 대안:
  1. 지금대로 둔다 — 일부만 돈 통과가 온전한 통과와 같은 값으로 남는다. 요약의 건수는 아무도 견주지 않는다.
  2. 원본을 파싱한다 — 러너마다 출력 모양이 달라 파서를 공용 하네스에 둘 수 없다(ADR-0085가 버린 것과 같다).
  3. 줄면 기록을 거절한다 — 테스트를 지우거나 합치는 맞는 변경도 막힌다. 까닭은 도구가 읽지 못한다.
  4. 테스트 이름 목록을 전부 남긴다 — 빠진 테스트를 정확히 알지만 수백 줄을 역할이 옮겨 적어야 하고 이름만 바꿔도 다르다.
  5. 프로파일에 최소 개수를 선언한다 — 테스트가 늘 때마다 고쳐야 하고, 낡으면 줄어든 것을 덮는다.
- 대가: 옮겨 적은 수가 틀릴 수 있고 도구는 확인하지 못한다. 전체 수가 같거나 늘었으면 빠진 옛 테스트를 잡지 못한다. 판정
  역할이 설명을 받아들이면 막는 것이 없다. 기준선보다 앞에서 이미 줄어 있던 것은 보이지 않는다.
- 다시 볼 조건: 수가 줄지 않았는데 옛 테스트가 빠진 채 나간 변경이 나오면(이름 목록을 다시 본다). 옮겨 적은 수가 원본과 다른
  일이 되풀이되면. 알림이 늘 떠서 읽히지 않으면.
- 관계: ADR-0085의 기준선 단계와 경계 규칙을 그대로 쓰고 견주는 것을 하나 더한다. 실패 목록의 비교와 `baseline-only`는
  그대로다. ADR-0077의 도구는 원본과 종료 코드만 남긴다 — 종료 코드 0이 무엇을 돌렸는지는 말하지 않는 빈틈을 메우고, 도구가
  판정하지 않는다는 선은 지킨다. ADR-0043의 최종 검증이 같은 트리에서 green인지 본다면, 이 결정은 그 green이 전만큼 돌았는지를 본다.

## contract-diff

이 기능의 이전 고정본은 없다. 새 문서 하나다.

- 더함: 레코드 필드 `counts`와 옵션 `--count`, 새 모듈 하나, `baselineRecordOf`, 거절 글자 셋, 안내의 줄 하나와 묶음 하나
- 바꿈: 역할 문서 둘, 게이트 문서 하나
- 없앰: 없음. 단계 · 전이 조건 · 어휘 · 승인 규칙은 그대로다

## 시각 확인

해당 없음. 화면이 없다.

## 가정과 미해결

- 가정: 이 실행의 기준선은 옵션이 생기기 전에 적힌다. 그래서 이 실행의 최종 검증과 판정 안내는 「견주지 못했다」고 말한다.
  정상이고, 판정 역할이 두 원본의 요약을 읽어 견준다.
- 미해결: 없음.

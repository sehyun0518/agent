# 계약: 단계 안내가 앞 단계를 다시 한 뒤의 낡은 증거를 알린다

- 흐름: `change` · 실행: `2026-12-11-stale-after-redo`
- 요구사항: `.harness/runs/2026-12-11-stale-after-redo/requirements.md`
- 관련 결정: ADR-0033(증거 파일 · 「마지막 기록」) · ADR-0054 · ADR-0064(트리 대조) · ADR-0075 ·
  ADR-0078(계약 이탈 묶음 · 단계의 앞뒤). 이 변경의 결정 기록은 문서화 단계가
  `docs/adr/0080-stale-after-redo.md`로 쓴다.

화면이 없다. 컴포넌트 · props · test-id · API 스키마 · TypeScript 타입이 없고, 고정하는 것은
**순수 함수의 시그니처 · 출력 글자(줄 단위) · 그 줄이 나오는 자리**다. 저장소에 TypeScript가
없어(`tooling/**/*.mjs`) 타입은 JSDoc 줄로 적는다. `tsc --noEmit`의 대상이 없다.

## 요구사항

수용 기준 아홉(요구사항 파일의 번호 그대로)을 줄여 적는다.

1. 조건을 채운 기록보다 증거 파일에서 뒤에, 흐름 순서상 그 기록을 남긴 단계보다 앞 단계가 자기
   선언 증거(`approval-record` 제외)를 다시 적었으면, 그 조건 아래에 한 줄이 나온다 — 다시 기록된
   앞 단계 · 「무효일 수 있다」 · 이 증거를 남긴 단계를 다시 돌리면 사라진다.
2. 같은 단계가 다시 적은 것, 조건을 채운 기록이 다시 하기보다 뒤인 것, 다시 적은 것이
   `approval-record`뿐인 것에는 그 줄이 없다.
3. 낡은 조건이 하나라도 있으면 다시 돌려야 할 수 있는 단계 목록(흐름 순서 · 중복 없음)과 §1.4.1의
   재개 규칙 한 줄이 묶음으로 나온다. 판정 단계의 안내는 판정 역할에게 넘기라고 말한다. 없으면
   묶음도 없다.
4. 증거를 대조하지 않은 안내와 낡은 것이 없는 안내는 변경 전과 바이트로 같다.
5. 종료 코드는 그대로다(`--strict` 포함). `--strict`가 보는 것이 늘지 않는다.
6. 트리 대조의 낡음 줄과 이 줄이 모두 해당하면 둘 다 나온다.
7. 단계의 앞뒤는 `fileOrderWithInsertions`와 같은 순서다. 팩이 끼운 단계가 있어도 같다.
8. ADR-0080 · README의 ADR 표 · `docs/operations.md` §1.4.1.
9. 주석 규칙과 업체 이름.

## 무엇이 바뀌는가

| 지금 | 바뀐 뒤 |
|---|---|
| 앞 단계를 다시 해도 그 전에 적힌 뒤 단계의 증거는 「✓ 있다」로만 보인다. 대조는 `kind` · `status` · `step`만 본다 | 성립한 조건 아래에 낡았을 수 있다는 한 줄이 붙는다 (C1 · C5 · C6) |
| 어느 단계를 다시 돌려야 할 수 있는지는 증거 파일을 직접 읽어야 안다 | 안내 위쪽의 묶음이 단계 목록과 재개 규칙을 말한다 (C3 · C5 · C6) |

대조 자체(`matchExpectations` · 「마지막 기록」)는 바뀌지 않는다. 더하는 것은 알림뿐이다.

## 고정하는 계약

전부 `tooling/briefing/step.mjs`에 둔다. 낱말을 먼저 정한다.

- **조건을 채운 기록**: `matchExpectations`가 낸 `found` — 증거 배열 안의 그 객체다.
- **남긴 단계**: 그 기록의 `step`.
- **앞 · 뒤(단계)**: `order` 배열에서 처음 나오는 자리의 앞 · 뒤. `order`는
  `fileOrderWithInsertions(workflow, profiles)`다.
- **앞 · 뒤(기록)**: 증거 배열(= 증거 파일에 적힌 순서)에서의 자리.

### C1. `staleMarkOf` — 이 기록은 앞 단계를 다시 하기 전의 것인가

```js
/**
 * 조건을 채운 기록 뒤에 앞 단계가 자기 증거를 다시 적었으면 그 단계들.
 * @param {{order?: Array<string|undefined>|null, declared?: Record<string, string[]>|null, evidence?: object[]|null, found?: object|null}} input
 * @returns {null | {step: string, redone: string[]}}
 */
export function staleMarkOf(input)
```

규칙. 위에서부터 본다.

1. `order` · `evidence`가 배열이 아니거나 `declared`가 객체가 아니거나 `found`가 객체가 아니면
   `null`.
2. `i = evidence.lastIndexOf(found)` — **같은 객체**로 찾는다(모양이 같은 사본은 찾지 못한다).
   `-1`이면 `null`.
3. `found.step`이 문자열이 아니거나 `p = order.indexOf(found.step)`가 `-1`이면 `null`. 남긴 단계의
   자리를 모르면 앞뒤를 가릴 수 없다.
4. `j > i`인 기록 `r = evidence[j]`마다 아래가 **전부** 참이면 `r.step`을 **다시 기록된 앞 단계**로
   센다.
   - `r.step`이 문자열이고 `q = order.indexOf(r.step)`가 `0 <= q < p`다. (같은 단계 `q === p`와 뒤
     단계는 세지 않는다. `order`에 없는 단계도 세지 않는다.)
   - `r.kind`가 문자열이고 `'approval-record'`가 아니며 `declared[r.step]`이 배열이고 그 안에
     `r.kind`가 있다.
   - **다시 적은 것이다** — `k < j`인 기록 가운데 `step`과 `kind`가 `r`과 같은 것이 하나라도 있다.
     `status` · `summary` · `artifact`는 견주지 않는다(아래 「같은 값을 다시 적은 정정」).
5. 센 단계가 없으면 `null`.
6. 반환: `step`은 `found.step`, `redone`은 센 단계를 **`order`의 순서로, 중복 없이** 늘어놓은 것.

레코드의 `workflow` · `producedBy`는 보지 않는다(`matchExpectations`와 같다). 던지지 않는다. 인자가
없어도 `null`이다. 부수효과가 없다.

#### 같은 값을 다시 적은 정정 (요구사항이 이 계약에 맡긴 결정)

**결정: 낡음으로 본다.** 앞 단계가 자기 선언 증거를 같은 `kind`로 다시 적었으면 `status`가 앞
기록과 같든 다르든 센다. `test.<계층>.applicability`를 같은 값으로 다시 적은 정정도 같다.

근거 — 읽은 것은 `tooling/briefing/evidence.mjs`의 `lastMatch` · `actualOf`,
`tooling/briefing/step.mjs`의 `approvalNoticeOf` · `blockedByJudgement` · `rerunFor` ·
`approvalState`, `docs/operations.md` §1.4.2다.

1. **지금의 「마지막 기록」 규칙이 값을 보지 않는다.** `lastMatch`는 「같은 단계 · 같은 kind」의
   기록을 뒤에서부터 훑어 단계마다 맨 뒤 것 하나만 본다. 앞 기록과 값이 같은지는 어디서도 견주지
   않는다 — 같은 값으로 다시 적으면 새 기록이 `found`가 되고 안내의 「✓ 있다 — <요약>」도 새
   기록의 요약으로 바뀐다. `approvalNoticeOf` · `blockedByJudgement` · `rerunFor`도 그 kind의
   마지막 `status`만 읽는다. 코드에서 다시 적은 기록은 값과 무관하게 「지금 유효한 기록」이다.
   낡음을 가릴 때만 값을 견주면 규칙이 둘이 된다.
2. **값이 하나뿐인 kind가 대부분이다.** `changed-files`는 `recorded` 하나다. 구현 단계를 다시 하면
   같은 값이 다시 적힌다. 같은 값을 빼면 이 알림이 겨냥한 경우(다시 한 구현 · 다시 고정한 계약)가
   전부 빠진다.
3. **`status`가 같다고 내용이 같은 것이 아니다.** 판정의 근거는 `summary`와 원본에 있고 안내는 그
   둘을 읽지 않는다. `applicable`을 `applicable`로 다시 적은 것이 요약만 고친 것인지, 대상 파일이
   달라진 판정인지 안내가 가릴 수 없다.
4. 알림은 「무효일 수 있다」고만 말하고 막지 않는다. 헛경고의 값은 줄 하나이고, 놓친 낡음의 값은
   다시 하기 전의 증거로 판정까지 가는 것이다.

대가: 요약만 고친 정정에도 그 뒤 단계의 증거 전부에 줄이 붙고, 그 단계들을 다시 돌려 새로 적어야
사라진다. ADR-0080의 「대가」에 적는다.

### C2. `declaredKindsByStep` — 단계마다 그 단계가 선언한 증거

```js
/** 단계마다 그 단계가 선언한 증거의 kind. 워크플로의 단계와 팩이 끼운 단계를 담는다. @returns {Record<string, string[]>} */
export function declaredKindsByStep(workflow, capabilities, profiles)
```

1. `workflow.steps`의 단계마다(`id`가 문자열인 것) — `capabilities.get(step.capability)`의
   `variants[step.variant].evidence`가 있으면 그것, 없으면 capability의 `evidence`, 둘 다 없으면 `[]`.
   `buildStepBriefing`이 `declaredKinds`를 구하는 규칙과 같다.
2. 팩이 끼운 단계마다(`knownStepIds(workflow, profiles)` 가운데 워크플로에 없는 id) —
   `insertedStep(workflow, id, profiles).evidence`.
3. 값은 `kind`가 비어 있지 않은 문자열인 항목의 `kind`를 선언 순서대로 담는다. `approval-record`도
   선언돼 있으면 그대로 담는다 — 빼는 것은 C1이 한다.
4. 같은 id가 워크플로에도 끼운 단계에도 있으면 워크플로의 것이다.
5. `workflow`가 없거나 `steps`가 배열이 아니면 `{}`. 던지지 않는다. 부수효과가 없다.

### C3. `staleNoticeOf` — 이 안내가 말할 낡은 조건

```js
/**
 * 성립한 조건 가운데 앞 단계를 다시 하기 전의 증거로 성립한 것.
 * @param {{order?: Array<string|undefined>|null, declared?: Record<string, string[]>|null, evidence?: object[]|null, matches?: Array<{found?: object|null}>|null, anyOfMatches?: Array<Array<{found?: object|null}>>|null, capability?: string|null}} input
 * @returns {null | {expects: Array<{step: string, redone: string[]}|null>, anyOf: Array<Array<{step: string, redone: string[]}|null>>, rerun: string[], judge: boolean}}
 */
export function staleNoticeOf(input)
```

1. `evidence`가 배열이 아니면 `null`. (증거를 대조하지 않은 안내다.)
2. `expects[i]`는 `matches[i].found`가 있으면 `staleMarkOf({ order, declared, evidence, found })`,
   없으면 `null`. 길이는 `matches`와 같다(`matches`가 배열이 아니면 `[]`).
3. `anyOf[g]`는 `anyOfMatches[g]`와 길이가 같다. 그 묶음이 **성립했을 때만**(길이가 1 이상이고 모든
   조건에 `found`가 있다 — 안내가 묶음에 `✓`를 붙이는 조건과 같다) 조건마다 `staleMarkOf`의 결과를
   담고, 성립하지 않은 묶음은 전부 `null`이다.
4. 표시(`null`이 아닌 것)가 하나도 없으면 `null`.
5. `rerun`은 모든 표시의 `step`을 **`order`의 순서로, 중복 없이** 늘어놓은 것.
6. `judge`는 `capability === 'review'`. (ADR-0075 · ADR-0078이 판정 단계를 가리는 규칙과 같다.)

던지지 않는다. 인자가 없거나 `{}`여도 `null`이다. 부수효과가 없다.

### C4. `buildStepBriefing` — 묶음을 싣는 곳

- `staleNoticeOf({ order, declared, evidence, matches, anyOfMatches, capability: step.capability })`를
  부른다. `order`는 계약 이탈 묶음에 넘기는 것과 같은 `fileOrderWithInsertions(workflow, profiles)`,
  `declared`는 `declaredKindsByStep(workflow, capabilities, profiles)`, `matches` · `anyOfMatches`는
  반환에 싣는 바로 그 값이다.
- 결과가 `null`이 아니면 반환에 `staleNotice` 키로 싣는다. `null`이면 **키를 두지 않는다**
  (`deviationNotice`와 같다).
- 팩이 끼운 단계의 안내(`insertedStepBriefing`)도 같다. `capability`는 `null`이라 `judge`는 거짓이다.
  `declared`를 구하려면 `capabilities`가 필요하므로 `buildStepBriefing`이 그것을 넘긴다.
- 다른 키의 값과 순서는 바뀌지 않는다. `recordStep`을 구하는 조건에 `staleNotice`를 넣지 않는다.

### C5. 줄의 글자

```js
/** 낡은 조건 아래의 한 줄(들여쓰기 없이). @param {{step: string, redone: string[]} | null | undefined} mark @returns {string} */
export function renderStaleMark(mark)

/** 다시 돌려야 할 수 있는 단계 묶음의 줄. @param {{rerun: string[], judge: boolean} | null | undefined} notice @returns {string[]} */
export function renderStaleNotice(notice)
```

`renderStaleMark` — `mark`가 없으면 `''`. 있으면 아래 한 줄이다. `<redone>`은 `redone`을 ` · `로
이은 것이다.

```text
⚠ 이 증거 뒤에 앞 단계가 다시 기록됐다 (<redone>) — 그 다시 하기 전의 것이라 무효일 수 있다. <step> 단계를 다시 돌려 새로 적으면 이 줄이 사라진다 (ADR-0080)
```

`renderStaleNotice` — `notice`가 없으면 `[]`. 있으면 아래 줄을 이 순서로 낸다.

| # | 줄 | 언제 |
|---|---|---|
| 1 | `` (빈 문자열) | 항상 |
| 2 | `다시 돌려야 할 수 있는 단계  (<N>개)` | 항상. `<N>`은 `rerun.length` |
| 3 | `  <rerun을 ' · '로 이은 것>` | 항상 |
| 4 | `  다시 실행한 단계의 산출에 의존하는 하류 증거는 무효다 — 의존하지 않는 계층까지 다시 돌리지 않는다 (operations.md §1.4.1)` | 항상 |
| 5 | `  판정 단계다 — 이 묶음을 판정 역할에게 그대로 넘긴다` | `judge`가 참일 때만 |

5번 줄은 계약 이탈 묶음(ADR-0078)의 판정 줄과 글자가 같다. 둘 다 던지지 않고 부수효과가 없다.

### C6. `renderStepBriefing` — 줄을 내는 자리

**조건 아래의 한 줄 — `expect`.** 조건 `i`에 「✓ 있다」를 낸 갈래(`match.found`) 안에서, 트리 대조
줄(ADR-0064의 네 가지)을 **다 낸 뒤** `b.staleNotice?.expects?.[i]`가 있으면 한 줄을 더한다.

```js
out.push(bullet([`        ${renderStaleMark(mark)}`]))
```

표준 출력에서는 빈칸 열 칸 뒤 `⚠`다(「✓ 있다」와 같은 열). 트리 대조 줄을 고치지도 대신하지도
않는다 — 둘 다 해당하면 트리 줄이 먼저, 이 줄이 다음이다.

**조건 아래의 한 줄 — `expectAnyOf`.** 묶음 `g`의 줄을 낸 바로 뒤에, 그 묶음의 조건 `c`마다
`b.staleNotice?.anyOf?.[g]?.[c]`가 있으면 조건 순서대로 한 줄씩 더한다. 묶음의 줄은 `bullet`에
넘기는 글자로는 `      · … ✓`(빈칸 여섯 칸)이고, `bullet`이 두 칸을 더해 표준 출력에서는 **빈칸 여덟
칸 뒤 `·`**다.

이 절의 `out.push(bullet([…]))` 안의 글자는 전부 `bullet`에 넘기는 글자다. 표준 출력의 줄은 그보다
두 칸 깊다 — 테스트가 표준 출력과 견줄 때는 아래 보기 블록의 칸 수를 쓴다.

```js
out.push(bullet([`          ${m.expectation.evidence} — ${renderStaleMark(mark)}`]))
```

`m`은 `b.anyOfMatches[g][c]`다. 표준 출력에서는 빈칸 열두 칸 뒤 kind다(다른 값으로 적힌 조건을
말하는 기존 줄과 같은 열).

**묶음.** `out.push(...renderDeviationNotice(…))` 줄 **바로 다음**에
`out.push(...renderStaleNotice(b.staleNotice))`를 둔다. 자리는 「계약 이탈 기록」 묶음 바로 뒤,
「넘어간다」 묶음 바로 앞이다. 「넘어간다」 · 「⚠ 이 흐름으로는 끝까지 갈 수 없다」가 나오는
안내에도 조건이 서면 낸다.

`b.staleNotice`가 없으면 한 글자도 더하지 않는다.

보기 — `change`의 `review`, `logic`을 다시 한 뒤(증거: `logic` 변경 파일 → `unit-green` 결과 →
`final-verification` 결과(트리 없음) → `logic` 변경 파일).

```text

다시 돌려야 할 수 있는 단계  (2개)
  unit-green · final-verification
  다시 실행한 단계의 산출에 의존하는 하류 증거는 무효다 — 의존하지 않는 계층까지 다시 돌리지 않는다 (operations.md §1.4.1)
  판정 단계다 — 이 묶음을 판정 역할에게 그대로 넘긴다
```

```text
  expect  test.unit.result = passed  (from: unit-green)
          ✓ 있다 — 단위 통과
          ⚠ 이 증거 뒤에 앞 단계가 다시 기록됐다 (logic) — 그 다시 하기 전의 것이라 무효일 수 있다. unit-green 단계를 다시 돌려 새로 적으면 이 줄이 사라진다 (ADR-0080)
  expect  test.final.result = passed  (from: final-verification)
          ✓ 있다 — 최종 통과
          ⚠ tree가 없다 — 어느 트리의 것인지 대조할 수 없다
          ⚠ 이 증거 뒤에 앞 단계가 다시 기록됐다 (logic) — 그 다시 하기 전의 것이라 무효일 수 있다. final-verification 단계를 다시 돌려 새로 적으면 이 줄이 사라진다 (ADR-0080)
```

보기 — 같은 증거의 `ui-scaffold`(`expectAnyOf`).

```text
  expectAnyOf  아래 묶음 중 하나가 성립하면 된다 — 성립했다
        · test.unit.result = passed (from: unit-green)  ✓
            test.unit.result — ⚠ 이 증거 뒤에 앞 단계가 다시 기록됐다 (logic) — 그 다시 하기 전의 것이라 무효일 수 있다. unit-green 단계를 다시 돌려 새로 적으면 이 줄이 사라진다 (ADR-0080)
        · test.ui.applicability = not-applicable (from: specification)
```

### 바꾸지 않는 것

- `tooling/briefing/cli.mjs` — 종료 코드를 정하는 줄(`--strict`)도, 안내에 싣는 값도 그대로다.
  `buildStepBriefing`이 이미 받는 `workflow` · `capabilities` · `profiles` · `evidence`만으로 된다.
- `tooling/briefing/evidence.mjs`(`matchExpectations` · 「마지막 기록」) · `tree.mjs` · `record*.mjs` ·
  `exec*.mjs` · `cross-check.mjs` · `load.mjs`.
- 증거 파일의 형식 · 기록 명령 · 흐름의 단계 · 게이트 · 증거 어휘 · capability 선언 · 역할 문서 ·
  생성기와 생성물.
- 「✓ 있다」 줄 · 트리 대조 줄 · 승인 묶음 · 계약 이탈 묶음 · 「넘어간다」 묶음의 글자와 조건.
- 안내는 낡은 증거를 이유로 막지 않는다.

### 코드 규칙 (새 `tooling/` 코드와 테스트 파일에 함께 적용)

- `tooling/` 코드와 테스트에 이력 서술 · PR 번호 · 결정 이유 문단을 주석으로 쓰지 않는다. 이유는
  ADR-0080에 있다.
- 주석은 함수당 많아야 한 줄 설명, 코드만으로 알 수 없는 함정 한 줄, 객체 모양을 알리는 타입
  줄(`@param` · `@returns`)만 쓴다.
- 문서(`docs/**/*.md` · `README.md`)와 `tooling/**/*.mjs`에 리뷰 봇 업체 이름을 적지 않는다
  (`npm run validate`가 막는다).
- `.claude/` · `.codex/`를 손으로 고치지 않는다. 이 변경은 `npm run generate`를 돌릴 일이 없다.

## 작업 단위와 병렬화

컴포넌트 트리는 없다. 데이터 흐름:

```text
evidence.yaml ─┐
워크플로 ──────┤                         ┌─ fileOrderWithInsertions ─→ order
capability ────┼─ cli.mjs ─ buildStepBriefing ─┼─ declaredKindsByStep ─────→ declared
프로파일(팩) ──┘                         ├─ matchExpectations ───────→ matches · anyOfMatches
                                         └─ staleNoticeOf ─ staleMarkOf ─→ briefing.staleNotice
                  renderStepBriefing ─ renderStaleMark · renderStaleNotice ─→ 표준 출력
```

| 단위 | 책임 | 파일 | 계약 | 단계 | 서로 기다리는가 |
|---|---|---|---|---|---|
| W1 | 기록 하나가 앞 단계를 다시 하기 전의 것인지 가리고, 단계마다 선언한 증거를 모은다 | `tooling/briefing/step.mjs` | C1 · C2 | `logic` | 독립 |
| W2 | 이 안내의 성립한 조건에서 낡은 것을 고르고 다시 돌릴 단계를 모은다 | 같다 | C3 | `logic` | W1의 시그니처에만 기댄다 |
| W3 | 줄의 글자를 만든다 | 같다 | C5 | `logic` | 독립 |
| W4 | 묶음을 안내에 싣고 정해진 자리에 낸다 | 같다 | C4 · C6 | `logic` | W1 – W3 뒤 |
| W5 | 문서 | 아래 documentation-impact | — | `documentation` | 독립 |

W1 – W4는 한 파일이라 한 사람이 차례로 한다. 함수 경계는 서로 독립이라 테스트는 함수별로 쓴다.

### `logic-scaffold`가 만들 껍데기

테스트 파일이 `import` 해석에서 죽지 않게 export만 둔다. `buildStepBriefing` · `renderStepBriefing`은
건드리지 않는다.

| export | 껍데기가 돌려주는 값 |
|---|---|
| `staleMarkOf` | `null` |
| `declaredKindsByStep` | `{}` |
| `staleNoticeOf` | `null` |
| `renderStaleMark` | `''` |
| `renderStaleNotice` | `[]` |

### `change`의 단계와의 대응

| 단계 | 이 변경에서 하는 일 |
|---|---|
| `logic-scaffold` | 위 껍데기 다섯 |
| `unit-design` · `unit-red` | U1 – U24를 `tooling/validators/contracts.test.mjs`에 쓴다 |
| `logic` | W1 – W4 |
| `unit-green` | `test.unit` |
| `ui-scaffold` – `ui-green` | 넘어간다 (ui 해당 없음) |
| `integration-design` · `integration-red` | I63 – I69를 `tooling/validators/generation-failure.test.mjs`에 쓴다 |
| `integration-implementation` · `integration-green` | 고칠 제품 코드가 없다 — 아래 「red 기대 (`integration-red`)」 |
| `e2e-design` – `e2e-green` | 넘어간다 (e2e 해당 없음. 사람의 승인 기록이 있어야 한다 — ADR-0066) |
| `documentation` | W5 |

## test-plan

### 작업 단위별 responsibility

W1 – W5의 「책임」 열이다.

### pureFunctions

| 모듈 | export | 입력 | 출력 | 오류 | 부수효과 |
|---|---|---|---|---|---|
| `tooling/briefing/step.mjs` | `staleMarkOf` (새로) | `{ order, declared, evidence, found }` | `{ step, redone }` 또는 `null` (C1) | 던지지 않는다 | 없음 |
| 같다 | `declaredKindsByStep` (새로) | `workflow`, `capabilities`, `profiles` | `Record<string, string[]>` (C2) | 던지지 않는다 | 없음 |
| 같다 | `staleNoticeOf` (새로) | `{ order, declared, evidence, matches, anyOfMatches, capability }` | `{ expects, anyOf, rerun, judge }` 또는 `null` (C3) | 던지지 않는다 | 없음 |
| 같다 | `renderStaleMark` (새로) | 표시 | 한 줄 (C5) | 던지지 않는다 | 없음 |
| 같다 | `renderStaleNotice` (새로) | 묶음 | `string[]` (C5) | 던지지 않는다 | 없음 |
| 같다 | `buildStepBriefing` | 지금과 같다 | 조건이 서면 `staleNotice` 키가 더해진다 (C4) | 지금과 같다 | 없음 |
| 같다 | `renderStepBriefing` | 브리핑 객체 | C6의 자리에 C5의 줄 | 던지지 않는다 | 없음 |

### unit — `tooling/validators/contracts.test.mjs`

파일 끝에 묶음 하나(`{ … }`)로 더한다. 준비 자료는 같은 파일의 「계약 이탈 묶음 …」 블록의 모양을
따른다 — 손으로 만든 흐름과 `buildStepBriefing` · `renderStepBriefing`. 그 블록의 지역 상수는 블록
밖에서 보이지 않으므로 필요한 것은 새 블록에 다시 둔다. 테스트 이름은 함수 이름으로 시작한다. 글자
단언은 C5의 줄을 상수로 적어 `deepEqual` · `===`로 견준다. 기존 테스트는 고치지 않는다.

준비(이름은 예). 순서 `ORDER = ['contract', 'build', 'tests', 'review', 'ship']`. 선언
`DECLARED = { contract: ['contract-diff', 'test.e2e.applicability', 'approval-record'], build: ['changed-files', 'contract-deviation'], tests: ['test.unit.result'], review: ['review-verdict'], ship: [] }`.
기록 도우미 `rec(kind, status, step)`. 아래에서 `C` · `B` · `T`는 차례로 `contract`의
`contract-diff`, `build`의 `changed-files`, `tests`의 `test.unit.result` 기록이고 숫자는 따로 만든
객체다.

`staleMarkOf` (C1)

- U1 (기준 1): `[B1, T, B2]`, `found: T` → `{ step: 'tests', redone: ['build'] }`.
- U2 (기준 1): `[C1, B1, T, B2, C2]` → `redone`이 `['contract', 'build']`(파일 순서가 아니라 흐름
  순서). 같은 단계가 뒤에 두 번 다시 적어도 한 번만 든다.
- U3 (기준 2 — 같은 단계): `[T1, T2]`에서 `found`가 `T2`든 `T1`이든 `null`.
- U4 (기준 2 — 다시 하기보다 뒤): `[B1, B2, T]` → `null`. `[B1, Told, B2, Tnew]`에서 `found: Tnew` →
  `null`, `found: Told` → 표시(넘긴 기록을 본다).
- U5 (기준 2 — 승인 기록): `[A1, T, A2]`(`A`는 `contract`의 `approval-record`) → `null`.
  `[C1, A1, T, A2, C2]` → `redone: ['contract']`.
- U6 (선언한 증거만): `build`가 선언하지 않은 kind(`review-findings`)를 `build`가 앞뒤로 두 번 적은
  `[X1, T, X2]` → `null`. `declared`에 그 단계가 없거나 값이 배열이 아니어도 `null`.
- U7 (다시 적은 것만): `[T, B1]`(처음 적은 것) → `null`. `[T, B1, B2]` → 표시(앞 기록이 `found`
  뒤에 있어도 된다). 같은 단계의 다른 kind는 앞 기록으로 치지 않는다 —
  `[D1(build의 contract-deviation), T, B1]` → `null`.
- U8 (같은 값 · 다른 값): `contract`의 `test.e2e.applicability`를 `not-applicable` → `T` →
  `not-applicable`로 적은 것도, `not-applicable` → `T` → `applicable`로 적은 것도 표시가 같다.
- U9 (뒤 단계): `[T, V1, V2]`(`V`는 `review`의 `review-verdict`) → `null`.
- U10 (자리를 모르는 것): `found.step`이 없거나 `order`에 없으면 `null`. 다시 적은 기록의 `step`이
  `order`에 없으면 세지 않는다. `found`와 모양이 같은 사본(배열에 없는 객체) → `null`. 같은 객체가
  배열에 두 번 있으면 뒤 자리로 본다.
- U11: `order`가 배열이 아니다 · `declared`가 `null` · `evidence`가 배열이 아니다 · `found`가
  `null` · 인자 없음 · `{}` → `null`. 던지지 않는다.

`declaredKindsByStep` (C2)

- U12: 손으로 만든 흐름과 capability로 — 변형의 `evidence`가 capability의 것보다 먼저다 · 둘 다
  없으면 `[]` · `kind` 없는 항목과 `null` 항목은 건너뛴다 · `approval-record`는 그대로 든다 · 팩이
  끼운 단계는 팩 목록의 `evidence`다 · 같은 id면 워크플로의 것이다 · `workflow`가 없으면 `{}`.
- U13: 실제 선언(`workflows/change.yaml` · `loadCapabilities()`)으로 `specification`이
  `changed-files` · `contract-diff` · `documentation-impact` · `test.ui.applicability` ·
  `test.integration.applicability` · `test.e2e.applicability` · `approval-record`, `logic`이
  `changed-files` · `contract-deviation`을 담고, `unit-green`이 `test.unit.result`를 담는다.

`staleNoticeOf` (C3)

- U14 (기준 1 · 3): `matches`가 [낡은 것 · 낡지 않은 것 · 없는 것]이면 `expects`가
  `[표시, null, null]`. 성립한 묶음은 조건마다 표시를 담고, 조건 하나가 비어 성립하지 않은 묶음은
  채워진 조건이 낡았어도 전부 `null`. `rerun`은 흐름 순서 · 중복 없음(같은 단계의 증거가 두 조건에
  걸려도 한 번). `capability`가 `review`일 때만 `judge`가 참.
- U15 (기준 3 · 4): 낡은 것이 없다 · `evidence`가 배열이 아니다 · `matches`와 `anyOfMatches`가
  `null` → `null`. 인자 없음 · `{}` → `null`. 던지지 않는다.

`renderStaleMark` · `renderStaleNotice` (C5)

- U16 (기준 1): `{ step: 'tests', redone: ['build'] }`의 줄이 C5의 글자와 `===`다. `redone`이 둘이면
  ` · `로 잇는다. `null` · `undefined` → `''`.
- U17 (기준 3): `judge: false`면 줄 넷(빈 줄 · 제목 `(2개)` · 목록 · 규칙), `judge: true`면 판정 줄이
  맨 끝에 하나 더 — `deepEqual`. 판정 줄이 `renderDeviationNotice`가 내는 판정 줄과 글자가 같다.
  `null` · `undefined` · 인자 없음 → `[]`.

`buildStepBriefing` · `renderStepBriefing` (C4 · C6)

손으로 만든 흐름: `contract` → `build` → `tests`(`expect`: `build`의 `changed-files`) →
`gate`(`expectAnyOf`: [`tests`의 `test.unit.result` = passed] 또는 [`contract`의
`test.e2e.applicability` = not-applicable]) → `review`(capability `review`, `expect`: `tests`의
`test.unit.result` = passed) → `ship`.

- U18 (기준 1 · 3): `[B1, T, B2]`로 `review`의 브리핑에 `staleNotice`가
  `{ expects: [{ step: 'tests', redone: ['build'] }], anyOf: [], rerun: ['tests'], judge: true }`로
  있다. `gate`의 브리핑은 `anyOf[0][0]`에 같은 표시가 있고 `judge`가 거짓이다.
- U19 (기준 2 · 4): `'staleNotice' in briefing === false` — 증거를 넘기지 않은 브리핑, `[B1, T]`,
  `[B1, B2, T]`, `[B1, T, B2, T2]`의 `review`, 그리고 `[B1, T, B2]`의 `tests`(자기 조건은 `build`의
  마지막 기록으로 성립한다).
- U20 (기준 4 — 바이트): `[B1, T, B2]`로 낸 `review`의 렌더에서 `renderStaleNotice`가 낸 줄
  묶음(`\n`으로 이은 것)과 조건 아래의 한 줄(앞의 `\n` 포함)을 한 번씩 지우면, 브리핑에서
  `staleNotice` 키를 뺀 렌더와 `===`다. 낡은 것이 없는 증거(`[B1, B2, T]`)의 렌더에 `다시 기록됐다`
  · `다시 돌려야 할 수 있는 단계`가 없다.
- U21 (기준 1 — 자리): `review`의 렌더에서 `          ✓ 있다`로 시작하는 줄 **바로 다음 줄**이
  `          ` + `renderStaleMark(표시)`와 `===`다. `gate`의 렌더에서 `✓`로 끝나는 묶음 줄 바로 다음
  줄이 `            test.unit.result — ` + `renderStaleMark(표시)`와 `===`다. 묶음의 제목 줄 바로 앞
  줄이 빈 줄이고, 제목이 「먼저 있어야 하는 것」보다 앞에 있다.
- U22 (기준 6): `found`가 `test.final.result`이고 `tree`가 적힌 기록일 때 — 브리핑의 `currentTree`를
  다른 값으로 두면 「✓ 있다」 · `⚠ 지금 작업 트리와 다른 트리에서 나왔다`로 시작하는 줄 · 낡음 줄이
  이 순서로 연달아 있다. 같은 값으로 두면 `✓ 지금 작업 트리에서 나온 것이다` 줄과 낡음 줄이 둘 다
  있다. `tree`가 없으면 `⚠ tree가 없다` 줄과 낡음 줄이 둘 다 있다.
- U23 (기준 7): 팩이 `tests` 앞에 끼운 단계 `audit`(증거 `review-findings`)이 있는 프로파일로 —
  `[F1(audit), T, F2(audit)]`의 `review`는 `redone: ['audit']`이다. 같은 단계를 `tests` **뒤**에
  끼운 프로파일로는 같은 증거에 `staleNotice` 키가 없다. 프로파일을 넘기지 않으면(끼운 단계가
  순서에 없다) 키가 없다. 끼운 단계의 브리핑(앵커의 조건을 받는다)도 앵커의 조건이 낡았으면 키를
  싣고 `judge`가 거짓이다.
- U24 (실제 선언 · 다른 묶음과 함께): `workflows/change.yaml` · `loadCapabilities()`로
  `[logic 변경 파일, unit-green 결과, final-verification 결과, logic 변경 파일]`을 넣으면 `review`의
  `rerun`이 `['unit-green', 'final-verification']`이고 `judge`가 참, `ui-scaffold`는
  `anyOf[0][0]`에 표시, `unit-green` · `logic` · `specification`에는 키가 없다. 통합 · E2E 해당 없음과
  계약 이탈 기록을 더한 증거로 낸 `review`의 렌더에 세 제목(`해당 없음 판정의 승인  (` ·
  `계약 이탈 기록  (` · `다시 돌려야 할 수 있는 단계  (`)이 각각 한 번, 이 순서로 있다.

red 기대 (`unit-red`). 껍데기가 `null` · `{}` · `''` · `[]`를 내므로 U1 · U2 · U4의 셋째 단언 ·
U5의 둘째 · U7의 둘째 · U8 · U12 · U13 · U14 · U16 · U17 · U18 · U20 – U24가 **단언 실패**로
red다(U20은 브리핑에 `staleNotice`가 있음을 먼저 단언한다 — 그 단언이 없으면 껍데기에서 빈 것끼리
같아 통과한다). U3 · U6 · U9 – U11 · U15 · U19는 처음부터 통과한다 — 회귀를 막는 테스트이고 red의
근거로 세지 않는다. 껍데기의 반환 속성을 바로 읽지 않는다 — 반환 전체를 `deepEqual`로
견주거나 `null`이 아님을 먼저 단언한다.

이 변경으로 기존 테스트가 실패하면 기대값을 고치지 않고 이 계약으로 되돌린다. 기존 준비 자료
가운데 앞 단계가 같은 kind를 뒤에 다시 적는 것이 있으면 새 줄이 붙을 수 있다 — 전부 훑어 확인하지는
못했다(「가정과 미해결」).

### ui

해당 없음. 화면이 없고 프로파일에 `test.ui` 명령과 `testing.layers.ui`가 없다. 컴포넌트 · 상태 ·
상호작용 · test-id가 없다.

### integration — `tooling/validators/generation-failure.test.mjs`

경계: 프로파일 경로 · 증거 파일 · 워크플로와 capability · 팩의 실제 선언 → `cli.mjs` 프로세스(인자
해석 → YAML 읽기 → `readEvidenceRecords` → 조립 → 렌더) → 표준 출력 · 종료 코드 · 증거 파일.

준비: 같은 파일의 `evidenceRepo` · `evidenceText` · `stepAt` · `blockFrom` · `evidenceFileOf` ·
`profileOf` · `treeRepo`를 다시 쓴다. 기존 테스트와 도우미는 고치지 않는다. 번호는 I62 뒤를 잇는다.
줄의 글자는 C5를 상수로 적는다.

```js
const REDO = [
  { kind: 'changed-files', status: 'recorded', step: 'logic', summary: '첫 구현' },
  { kind: 'test.unit.result', status: 'passed', step: 'unit-green', summary: '단위 통과' },
  { kind: 'test.final.result', status: 'passed', step: 'final-verification', summary: '최종 통과' },
  { kind: 'changed-files', status: 'recorded', step: 'logic', summary: '다시 구현' },
]
```

- I63 (기준 1 · 3 · 5): `REDO`로 `change review`를 `--strict` 없이 · 있이 돌린다. 둘 다 종료 코드
  0이고 표준 오류가 비었다. 표준 출력에 C6의 첫 보기 묶음 넷(제목 `(2개)` · `  unit-green ·
  final-verification` · 규칙 · 판정 줄)이 **연달아** 있고(`blockFrom`), `          ✓ 있다 — 단위 통과`
  바로 다음 줄이 `unit-green`의 낡음 줄, `          ✓ 있다 — 최종 통과` 다음다음 줄이
  `final-verification`의 낡음 줄이다. 돌리기 전후의 `evidence.yaml`이 바이트로 같다.
- I64 (기준 1 · 3 — `expectAnyOf` · 판정 단계가 아닌 단계): `REDO`로 `change ui-scaffold`. 표준
  출력의 묶음 줄 `        · test.unit.result = passed (from: unit-green)  ✓`(빈칸 여덟 칸 뒤 `·`)
  바로 다음 줄이 C6의 둘째 보기의 낡음 줄(빈칸 열두 칸 뒤 `test.unit.result — ⚠ …`)이다. 묶음은
  제목 `(1개)` · `  unit-green` · 규칙 셋이고 판정 줄이 출력 어디에도 없다.
- I65 (기준 2): 표준 출력에 `다시 기록됐다`도 `다시 돌려야 할 수 있는 단계`도 없다 — `change review`를
  아래 증거로 **`--strict` 없이** 돌린다. 종료 코드는 전부 0이다. (`--strict`의 종료 코드는 I63이
  본다. 증거 파일이 없는 사례는 `--strict`를 붙이면 이 변경 전부터 1로 끝난다 — 대조하지 못한
  안내다, ADR-0044. 그 사례에 `--strict`를 붙여 0을 단언하지 않는다.)
  - 조건을 채운 단계가 스스로 다시 적었다: `unit-green` 결과 · `final-verification` 결과 ·
    `final-verification` 결과. (뒤에 다시 적는 단계가 조건을 채운 **모든** 기록의 단계보다 앞이
    아니어야 한다. `unit-green`이 `final-verification` 결과 뒤에 다시 적으면 C1대로
    `final-verification`의 기록이 낡는다 — 그것은 I66의 경우다.)
  - 조건을 채운 기록이 다시 하기보다 뒤다: `REDO` 뒤에 `unit-green` 결과 · `final-verification` 결과.
  - 다시 적은 것이 승인 기록뿐이다: `specification`의 `approval-record` granted · `unit-green` 결과 ·
    `final-verification` 결과 · `specification`의 `approval-record` granted.
  - 앞 단계가 처음 적었다: `unit-green` 결과 · `final-verification` 결과 · `logic` 변경 파일.
  - 증거 파일이 없다(`records: null`).
- I66 (기준 2 · 3 — 일부만 다시 돌렸다): `REDO` 뒤에 `unit-green` 결과만 더하면 `change review`의
  묶음이 제목 `(1개)` · `  final-verification`이고 `unit-green`의 낡음 줄이 없다(`          ✓ 있다 —
  단위 통과` 바로 다음 줄이 낡음 줄이 아니다). `final-verification`의 낡음 줄은 남고, 다시 기록된
  앞 단계가 **`logic · unit-green`** 둘이다 — 새로 적은 `unit-green` 결과도 `final-verification`
  결과 뒤에 앞 단계가 같은 kind를 다시 적은 것이다(C1의 4번 · 6번).
- I67 (기준 4 — 바이트): `REDO`의 넷째 기록을 `{ kind: 'review-findings', status: 'recorded', step:
  'review' }`로 바꾼 증거(건수가 같고 낡은 것이 없다)로 낸 `change review`의 표준 출력이, `REDO`로 낸
  표준 출력에서 묶음 다섯 줄(빈 줄 포함)과 낡음 줄 둘을 뺀 것과 `===`다.
- I68 (기준 6): `treeRepo()`에 증거를 손으로 적는다 — `REDO`와 같되 `final-verification` 기록에
  `tree: "0000000000000000000000000000000000000000"`을 둔다. `change review`의 표준 출력에
  `          ✓ 있다 — 최종 통과` · `          ⚠ 지금 작업 트리와 다른 트리에서 나왔다`로 시작하는 줄 ·
  `final-verification`의 낡음 줄이 이 순서로 연달아 있다.
- I69 (기준 7 — 팩이 끼운 단계): 프로파일을 `packs: [ui]`로 바꾼다(`accessibility`가
  `documentation` 앞에 끼워진다).
  - `accessibility`의 `review-findings` · `documentation`의 `changed-files` · `accessibility`의
    `review-findings`로 `change final-verification`을 돌리면 성립한 묶음 아래에
    `changed-files — ⚠ 이 증거 뒤에 앞 단계가 다시 기록됐다 (accessibility) — … documentation 단계를 …`
    줄이 있고 묶음의 목록이 `  documentation`이다.
  - 같은 증거를 `packs: []` 프로파일로 돌리면(그 단계가 순서에 없다) 낡음 글자가 없다.
  - `requirements`의 `completeness-check` passed · `specification`의 `documentation-impact`
    required · `requirements`의 `completeness-check` passed로 `change accessibility`(끼운 단계의
    안내)를 돌리면 `documentation-impact — ⚠ … (requirements) — … specification 단계를 …` 줄이 있다.
    기대는 선언 둘을 읽어 확인했다 — `capabilities/requirements/capability.yaml`의 `evidence`가
    `completeness-check`를 선언하고(`change`의 `requirements` 단계에는 변형이 없다),
    `workflows/change.yaml`의 `documentation`(앵커)이 `expectAnyOf`의 첫 묶음으로
    `documentation-impact = required (from: specification)`을 본다.

I64 · I69의 묶음 줄과 그 아래 낡음 줄은 표준 출력의 칸 수(여덟 칸 · 열두 칸)로 견준다.

red 기대 (`integration-red`). 이 단계는 `logic` · `unit-green` 뒤에 온다. 이 변경은 `cli.mjs`를
고치지 않고 `step.mjs`만으로 끝나므로 **I63 – I69는 첫 실행부터 통과할 것으로 본다** — red가
관찰되지 않으면 `test.integration.red-proof`는 `moot`이고(ADR-0012 · ADR-0056) 구현 · green 단계는
넘어간다. 통과하지 않는 테스트가 있으면 그것이 red이고 `integration-implementation`이
`step.mjs`에서 고친다 — `cli.mjs`를 고쳐야 통과한다면 이 계약으로 되돌린다. 기대값(C5의 글자)을 고쳐
통과시키지 않는다.

### e2e

해당 없음. 이 저장소의 e2e 계층(`tooling/validators/*.e2e.test.mjs`)은 **커밋된 생성물**을 읽고
생성기도 명령도 돌리지 않는다. 이 변경으로 다시 나는 생성물이 없다. 근거는 아래 「E2E 계층의 판정」.

### layers

| 계층 | 판정 | 사유 |
|---|---|---|
| unit | required | 낡음의 판정 · 다시 돌릴 단계의 모음 · 줄의 글자와 자리가 새로 생기는 동작 변경이다 |
| ui | not-applicable | 화면 없음. 프로파일에 `test.ui` 명령과 계층 선언이 없고 `packs: []`다 |
| integration | required | 아래 「통합 계층의 판정」 — 첫째 질문이 참이다 |
| e2e | not-applicable | 아래 「E2E 계층의 판정」 — 커밋된 생성물이 하나도 바뀌지 않는다 |

증거로 남기는 값은 `ui` not-applicable · `integration` applicable · `e2e` not-applicable이다.

**e2e의 해당 없음은 사람의 승인 기록(`approval-record = granted`)이 있어야 판정 단계를 통과한다**
(ADR-0066). 이 단계는 승인을 적지 않는다. 첫 고정 때는 승인 기록이 없었고 판정의 근거로 쓰지
않았다. 그 뒤 사람이 적었다(`.harness/runs/2026-12-11-stale-after-redo/specification-approval.md`).

#### 화면 계층의 판정

- `.agent-harness/profile.yaml`을 읽었다. `commands`에 `test.ui`가 없고 주석이 「화면이 없어 그
  계층은 계약 고정 단계가 해당 없음으로 판정한다」고 적는다. `testing.layers`에 `ui`가 없고
  `packs: []`다.
- 이 변경이 고치는 파일(`tooling/briefing/step.mjs` · 문서)에 컴포넌트가 없다.

#### 통합 계층의 판정 — 두 질문 (ADR-0072)

**Q1. 수용 기준의 관찰 지점이 둘 이상의 실제 모듈 또는 프로세스 경계를 지난 뒤에 있고,
unit · ui 테스트가 그 경로를 보지 못하는가 — 참.**

- 기준 1 – 7의 관찰 지점은 `npm run step`의 표준 출력과 종료 코드다. 그 앞에 `cli.mjs` 프로세스가
  있다 — 인자 해석 → `load.mjs`의 프로파일 · 팩 · capability 읽기 → 증거 파일의 YAML 읽기와
  `readEvidenceRecords` → `step.mjs`의 조립과 렌더 → `--strict`의 종료 코드.
- 단위 계층은 그 경로를 보지 못한다. `tooling/briefing/cli.mjs`를 끝까지 읽었다 — 불러오면 곧바로
  실행되고 `process.exit`를 부르는 스크립트이고 export가 없다.
- 그 경로가 실제로 결과를 가른다. 낡음은 **증거 파일에 적힌 순서**와 **조건을 채운 기록이 그 배열의
  어느 객체인가**로 가린다(C1의 2번). 파일을 읽어 거른 배열(`readEvidenceRecords`)이 순서를 지키는지,
  `cli.mjs`가 대조에 넘긴 배열과 같은 배열로 낡음을 가리는지, 팩이 끼운 단계가 실제 팩
  선언(`packs/packs.yaml`)으로 순서에 드는지(기준 7), 묶음이 나와도 종료 코드가 0인지(기준 5)는
  프로세스를 띄워야 보인다.
- 화면 계층은 없다.

**Q2. 프로파일이 통합 계층에 배정한 파일이 이 변경이 바꾸는 값 · 동작을 이미 단언하는가 — 거짓.**

- 배정된 파일은 `tooling/validators/generation-failure.test.mjs` 하나다(프로파일의
  `testing.layers.integration.filePatterns`). 수동 절차는 없다.
- 그 파일의 테스트 이름을 전부 뽑아 읽었다(`^test\(` 검색 — I1 – I62). 안내 CLI를 돌리는 테스트는
  많지만, 앞 단계가 같은 kind를 뒤에 다시 적은 증거로 도는 것을 찾지 못했다 — 준비 자료
  (`evidenceText`의 기본 단계 · `DEVIATION` · `multiEvidenceText`)를 읽었고, `multiEvidenceText`는
  `logic`의 기록이 뒤에 오지만 그 kind의 앞 기록이 없어 C1의 「다시 적은 것」에 맞지 않는다.
- 새 줄의 글자(`다시 기록됐다` · `다시 돌려야 할 수 있는 단계`)는 저장소 어디에도 아직 없다.

하나가 참이므로 해당 있음이다. 승인이 필요한 판정이 아니다.

#### E2E 계층의 판정

E2E 계층에는 두 질문 같은 조건이 적혀 있지 않다. 프로파일의 배정과 이 변경이 닿는 곳을 견주어
판정한다.

- 프로파일이 이 계층에 배정한 것은 `tooling/validators/*.e2e.test.mjs`이고 명령의 설명은 「커밋된
  생성물을 읽는다 — 이 저장소에서 흐름 명령을 여는 사람이 보는 것」이다. 맞는 파일은
  `mirror.e2e.test.mjs` 하나다. 머리 주석과 `read` 도우미, 테스트 이름 전부(E1 – E14)를 읽었다 —
  `.claude/` · `.codex/` 아래의 커밋된 파일만 읽고 생성기도 CLI도 돌리지 않는다.
- 이 변경은 생성기의 입력을 고치지 않는다. 역할 문서 · capability 선언 · 워크플로 · 팩은 범위
  밖이고, `tooling/generators/commands.mjs`의 `step` 명령 설명(「… 선행 증거 · 남길 증거 …」)은
  안내가 내는 줄을 하나하나 적지 않아 그대로 참이다. 고치는 문서(`docs/` · `README.md`)는 생성물에
  옮겨지지 않는다. 다시 나는 생성물이 없다.
- 이 변경의 사용자 여정(명령을 돌리고 표준 출력을 읽는다)은 이 저장소에서 통합 계층에 배정돼 있고
  I63 – I69가 실제 CLI로 끝까지 본다. E2E 계층이 더 볼 경계가 없다.

같은 꼴의 선례: [`step-briefing-gaps.md`](step-briefing-gaps.md) ·
[`applicability-cross-check.md`](applicability-cross-check.md) ·
[`briefing-step-count.md`](briefing-step-count.md)가 안내의 출력만 바꾸는 변경에서 같은 까닭으로
e2e를 해당 없음으로 판정했다.

### targets

프로파일의 어느 계층도 `commands.<key>.targets`를 선언하지 않았다. 계층마다 명령이 하나다:
`test.unit` · `test.integration`.

### 수용 기준과의 대응

| 수용 기준 | 확인 |
|---|---|
| 1. 조건 아래의 한 줄 | U1 · U2 · U14 · U16 · U18 · U21 · I63 · I64 |
| 2. 내지 않는 경우 | U3 – U5 · U9 · U19 · I65 · I66 |
| 3. 묶음 · 판정 줄 | U14 · U15 · U17 · U18 · U24 · I63 · I64 · I66 |
| 4. 바이트 | U15 · U19 · U20 · I65 · I67 · 고치지 않은 기존 테스트 전부(unit · integration) |
| 5. 종료 코드 · `--strict` | I63. `git diff tooling/briefing/cli.mjs`가 비어 있는지 판정이 읽는다 |
| 6. 트리 대조와 함께 | U22 · I68 |
| 7. 단계의 앞뒤 · 팩이 끼운 단계 | U2 · U23 · I69. `buildStepBriefing`이 `fileOrderWithInsertions`의 반환을 그대로 넘기는지 판정이 읽는다 |
| 8. 문서 | 문서화 단계. README의 행은 `npm run validate`, 나머지는 판정이 읽는다 |
| 9. 주석 규칙 · 업체 이름 | 판정이 diff를 읽는다 · `npm run validate` |

## documentation-impact

판정: **required**. 단계 안내에 새 줄과 새 묶음이 생긴다. 운영 문서가 재개 규칙을 말하는 자리에
안내가 그것을 알린다는 것이 없고, 결정 기록이 없다. 문서 셋이 낡거나 새로 필요하다. 전부 문서화
단계가 고친다.

| 문서 | 무엇을 고치는가 |
|---|---|
| `docs/adr/0080-stale-after-redo.md` | **새로 쓴다.** 머리말은 기존 ADR의 모양(상태: 채택 · 날짜: 2026-12-11 · 다루는 축: 단계 안내 · 증거 · 관련: ADR-0033 · ADR-0043 · ADR-0064 · ADR-0075 · ADR-0078). 「결정」 — 낡음의 조건(C1), 성립한 조건 아래의 한 줄과 묶음(C3 · C5 · C6), 같은 값을 다시 적은 정정도 센다는 것과 근거, 알리기만 하고 막지 않는다는 것. 「버린 길」 셋(요구사항이 지목) · 「대가」 · 「다시 볼 조건」 — 아래 |
| `README.md` | 「결정 기록」 표에 0080 행을 **ADR-0079 행 바로 뒤**에 더한다. ADR 파일과 같은 단계에서 함께 더한다(`npm run validate`가 둘을 대조한다) |
| `docs/operations.md` | §1.4.1의 「**재개 규칙은 하나다.** …」 문단 뒤(「계약이 모호해서 멈춘 경우는 …」 문단 앞)에 한 문단 — 앞 단계가 자기 증거를 다시 적은 뒤로 새로 적히지 않은 뒤 단계의 증거로 조건이 성립하면 단계 안내가 그 조건 아래에 「무효일 수 있다」는 줄을 내고 「다시 돌려야 할 수 있는 단계」 묶음으로 모아 보인다, 의존하는지는 가리지 않는다, 그 단계를 다시 돌려 새로 적으면 사라진다, 알리기만 하고 막지 않는다 (ADR-0080) |

ADR-0080의 「버린 길」에 적을 것(요구사항이 셋을 지목했다. 까닭은 문서화 단계가 요구사항 · 이
계약 · ADR-0002 · ADR-0064에서 끌어내 쓴다):

1. **의존 그래프를 선언에 더한다** — 어느 단계의 증거가 어느 단계의 산출에 기대는지를 워크플로나
   capability가 선언하게 하는 길.
2. **기록에 시각을 더한다** — 증거 파일 형식이 바뀐다(범위 밖). 파일 안의 순서로 충분하다.
3. **막는다** — 전이를 집행하는 주체가 없고(ADR-0002), 종료 코드를 바꾸지 않기로 했다.

ADR-0080의 「대가」에 적을 것:

1. **의존하는지를 가리지 않고 넓게 잡는다**(요구사항이 정했다). 다시 한 앞 단계의 산출에 기대지
   않는 계층의 증거에도 줄이 붙고, 그 줄은 그 단계를 다시 돌려 새로 적어야만 사라진다. §1.4.1의
   「의존하지 않는 계층까지 다시 돌리지 않는다」를 따른 실행에는 줄이 남는다 — 그래서 「무효일 수
   있다」고만 말하고 묶음이 그 규칙을 함께 보인다.
2. **같은 값을 다시 적은 정정도 센다.** 요약만 고친 정정에도 그 뒤 단계의 증거 전부에 줄이 붙는다.
3. **처음 적은 기록은 세지 않는다.** 앞 단계의 증거를 늦게 처음 적은 것은 다시 하기가 아니라고
   본다. 앞 단계를 다시 하면서 전에 적은 적 없는 kind만 적으면 놓친다.
4. **이 안내의 조건이 직접 보는 증거만 본다.** 묶음은 흐름 전체의 낡은 증거 목록이 아니다. 판정
   단계의 조건이 보지 않는 단계(계층별 green 등)는 판정 단계의 묶음에 나오지 않는다.
5. **그 단계가 선언한 증거면 무엇이든 센다.** 구현 · 테스트 작성 단계가 `contract-deviation`을 두
   번째로 적은 것도 다시 적은 것으로 센다. 빼는 것은 `approval-record` 하나다.
6. **자리를 모르는 기록은 세지 않는다.** `step`이 없거나 그 흐름에 없는 단계의 기록은 조건을 채운
   쪽이든 다시 적은 쪽이든 낡음을 가리지 못한다.
7. **기록의 앞뒤는 파일 안의 순서뿐이다.** 손으로 순서를 바꿔 적은 파일에서는 틀린다.
8. **알리기만 하고 막지 않는다.** 종료 코드도 그대로다.

ADR-0080의 「다시 볼 조건」은 위 대가에서 끌어내 문서화 단계가 쓴다. 적어도: 줄이 나왔는데도 그
증거로 판정을 통과한 실행이 기록됐을 때, 의존하지 않는 계층의 헛경고 때문에 읽는 쪽이 줄을
건너뛰게 됐을 때(의존 선언의 길을 다시 본다), 요약만 고친 정정의 헛경고가 되풀이될 때, 전이를
집행하는 주체가 생겼을 때.

낡지 않는 것(`낡` · `무효` · `다시 실행` · `npm run step` · `✓ 있다` · `나중 기록`을 `README.md` ·
`docs/*.md` · `tooling/README.md` · `AGENT.md` · `capabilities/review/` · `workflows/gates/`에서
찾았다):

- `docs/operations.md` §1.3.1 — 안내가 말하는 것을 전부 늘어놓는 절이 아니다(계약 이탈 묶음도
  §1.4.1에만 있다). 요구사항이 고칠 자리를 §1.4.1로 정했다.
- `docs/operations.md` §1.4.2의 「마지막」 문단 — 「다른 단계의 기록은 서로를 바꾸지 않는다」가
  그대로 참이다. 대조는 바뀌지 않고 알림만 는다. §1.4.3의 「무효가 되는 것은 … 하류 증거다
  (§1.4.1)」도 그대로다.
- `capabilities/specification/hooks/contract-freeze.md` — 재개 규칙이 그대로 참이다.
- `docs/adr/0033` · `0043` · `0064` · `0078` — 그때의 결정 기록이다.
- `tooling/README.md` — `npm run step` 행은 한 줄 요약이고 내는 줄을 하나하나 적지 않는다.
- `docs/vocabulary.md` — 증거 종류 · 상태 · 레코드 형식이 그대로다.
- `capabilities/review/agents/review.md`와 그 생성물 — 요구사항의 범위에 없다. 판정 역할에게
  넘기라는 말은 안내의 줄이 한다(「가정과 미해결」).
- `.claude/` · `.codex/` — 다시 나는 생성물이 없다.

## 시각 확인

해당 없음. 화면이 바뀌지 않는다.

## 가정과 미해결

### 요구사항이 이 계약에 맡긴 것

- **같은 값을 다시 적은 정정을 낡음으로 본다** — C1의 「같은 값을 다시 적은 정정」.
- **계층 해당 여부** — 「layers」.

### 계약이 스스로 정한 것

요구사항이 말하지 않아 이 계약이 정했다.

1. **`expectAnyOf`의 성립한 묶음에도 한 줄을 낸다(C3 · C6).** 요구사항은 「✓ 있다」로 보이는
   조건이라고 적었고, 그 글자는 `expect` 조건에만 나온다. `change`의 진행 순서 23단계 가운데
   16단계가 `expectAnyOf`만 갖고 `expect`를 가진 것은 6단계다(`workflows/change.yaml`을 세었다) —
   `expect`만 보면 대부분의 단계에서 알림이 나오지 않는다. 묶음에 `✓`가
   붙는 조건(전부 `found`)을 「성립한 조건」으로 읽었다. 성립하지 않은 묶음의 채워진 조건에는 내지
   않는다.
2. **「다시 적은 것」은 같은 단계 · 같은 kind의 앞 기록이 있을 때다(C1).** 요구사항의 「다시」를
   글자대로 읽었다. 앞 단계의 증거를 늦게 처음 적은 것, 팩이 함께 끼운 단계와 앵커가 엇갈려 적은
   것이 다시 하기로 잡히지 않게 하려는 것이다. 앞 기록은 조건을 채운 기록보다 뒤에 있어도 된다.
3. **자리를 모르는 기록은 세지 않는다(C1).** 계약 이탈 묶음(ADR-0078)은 자리를 모르는 기록을
   보이는 쪽으로 골랐지만, 여기서는 앞뒤를 가릴 수 없으면 「앞 단계」라고 말할 수 없다.
4. **조건을 채운 기록은 같은 객체로 찾는다(C1).** `matchExpectations`가 증거 배열의 원소를 그대로
   돌려주는 것에 기댄다.
5. **다시 기록된 앞 단계가 여럿이면 전부, 흐름 순서로 적는다(C1 · C5).**
6. **줄과 묶음의 글자 · 들여쓰기 · 제목의 개수 표기(C5).** 요구사항은 담을 것 세 가지와 묶음의
   내용만 정했다. 판정 줄은 계약 이탈 묶음의 판정 줄과 글자를 같게 했다.
7. **자리(C6).** 조건 아래의 한 줄은 트리 대조 줄 뒤, 묶음은 계약 이탈 묶음 바로 뒤 · 「넘어간다」
   앞이다.
8. **함수 이름 다섯과 브리핑의 키 `staleNotice`, 전부 `step.mjs`에 둔다(C1 – C5).**
9. **팩이 끼운 단계의 안내에도 낸다(C4).** 앵커의 조건을 받는 안내이므로 같은 규칙을 따른다.
10. **판정 단계는 capability가 `review`인 단계다(C3).** ADR-0075 · ADR-0078과 같다.
11. **레코드의 `workflow`는 보지 않는다(C1).** 대조(`matchExpectations`)가 보지 않는 것과 같다.
12. **ADR 파일 이름은 `docs/adr/0080-stale-after-redo.md`다.** 번호는 요구사항이 정했고 지금의
    마지막(0079) 다음이다.
13. **통합 계층의 red는 `moot`일 것으로 본다(test-plan).** 고칠 CLI 코드가 없다.

### 미해결

- **판정 역할 문서는 이 묶음을 어떻게 다룰지 말하지 않는다.** 안내가 「판정 역할에게 그대로
  넘긴다」고 말하지만 `capabilities/review/agents/review.md`는 범위 밖이라 고치지 않는다. 판정
  역할이 그 묶음을 받고도 통과를 내는 일이 생기면 역할 문서를 고치는 변경을 따로 연다(ADR-0080의
  「다시 볼 조건」).
- **기존 테스트의 준비 자료를 전부 훑지는 못했다.** `contracts.test.mjs`의 손으로 만든 증거 가운데
  앞 단계가 같은 kind를 뒤에 다시 적고, 그 출력이나 브리핑 전체를 글자 · `deepEqual`로 견주는
  테스트가 있으면 깨진다. 통합 계층의 준비 자료는 읽어 없음을 확인했다. 깨지면 기대값을 고치지 않고
  이 계약으로 되돌린다.
- (풀렸다) e2e의 해당 없음에 필요한 사람의 승인은 첫 고정 뒤에 적혔다.

## 다시 고정한 기록

### 1차 — `integration-design`이 되돌렸다 (2026-12-11)

통합 테스트를 쓰던 역할이 통합 test-plan의 문구가 C1 · C6 · 실제 출력과 어긋난다고 알렸다. 계약 ·
`tooling/briefing/step.mjs` · capability 선언 · 워크플로를 읽고 I63 – I69를 돌려 확인했다.

**규칙은 바뀌지 않았다.** C1 – C5의 글자는 그대로다. C6은 `bullet`에 넘기는 글자와 표준 출력의 칸
수가 두 칸 다르다는 설명만 더했다 — 줄 · 자리 · 보기 블록은 그대로다. 단위 test-plan(U1 – U24) ·
`pureFunctions` · 계층 판정 · 문서 영향 판정도 그대로다. 고친 것은 통합 test-plan의 문구다.

| 항목 | 어긋난 것 | 고친 것 |
|---|---|---|
| I64 | 묶음 줄을 빈칸 여섯 칸으로 적었다. 그것은 `bullet`에 넘기는 글자이고 표준 출력은 여덟 칸이다(C6의 보기 블록이 옳았다) | 표준 출력의 칸 수(여덟 칸 · 열두 칸)로 적고 C6에 설명을 더했다 |
| I65 첫 사례 | 「`unit-green` · `final-verification` · `unit-green`」은 C1대로면 `final-verification`의 기록이 낡는다 — 「낡음 글자 없음」과 부딪힌다 | 「`unit-green` · `final-verification` · `final-verification`」으로 바꿨다 |
| I65 종료 코드 | `--strict`를 붙이는지 말하지 않았다. 증거 파일이 없는 사례는 `--strict`에서 변경 전부터 1이다(ADR-0044) | `--strict` 없이 돌린다고 적었다 |
| I66 | `final-verification`의 낡음 줄이 이름 붙이는 앞 단계를 적지 않았다 | `logic · unit-green`이라고 적었다 |
| I69 셋째 사례 | 기대는 선언을 확인했다고 적지 않았다 | 읽은 선언 둘을 적었다. 사례는 그대로다 |
| layers · 미해결 | 「승인 기록이 없다」가 낡았다 | 사람이 적었다고 고쳤다. 판정은 그대로다 |

이미 끝난 단계가 다시 할 것:

- `logic-scaffold` · `unit-design` · `unit-red` · `logic` · `unit-green` — **없다.** 그 단계들이 기댄
  C1 – C6 · U1 – U24가 바뀌지 않았다.
- `integration-design` — **I65만 고친다.** 지금 테스트는 다섯 사례 전부를 `--strict`로도 돌려 0을
  단언하고, 증거 파일이 없는 사례에서 1로 끝나 실패한다(돌려 확인했다 — I63 · I64 · I66 – I69는
  통과). I64 · I66 · I69와 I65의 첫 사례는 이미 고친 문구대로 쓰여 있다.

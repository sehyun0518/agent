# 계약: E2E 계층 해당 여부의 질문을 적고, 프로파일이 선언한 경로 안의 변경에는 E2E 해당 없음의 승인을 면제한다

- 흐름: `change` · run `2026-12-11-e2e-exempt-paths`
- 요구사항: `requirements` 단계가 낸 작업 스펙이다(완결성 `passed`, 추론 없음). 그 파일과 결정
  흐름의 기록(`decide`, 2026-12-11)은 커밋되지 않는다. 뒤 단계가 기댈 내용은 아래 「요구사항」과
  「결정에서 넘어온 것」에 옮겨 적었다.
- 앞선 계약: [`integration-applicability-condition.md`](integration-applicability-condition.md)(통합
  계층의 두 질문 · ADR-0072), [`applicability-cross-check.md`](applicability-cross-check.md)(사후
  대조 · ADR-0073), [`step-briefing-gaps.md`](step-briefing-gaps.md)(승인 묶음 · ADR-0075). 이
  계약은 그 문서들을 고치지 않고, 그 위에 E2E 계층의 것을 더한다.

## 요구사항

요구사항 단계의 수용 기준과 번호가 같다.

1. 프로파일에 면제 경로 선언이 없으면 `npm run step`과 `npm run record`의 표준 출력 · 종료
   코드가 변경 전과 바이트로 같다. (기록 명령은 「가정과 미해결」 1번의 범위로 읽는다.)
2. 선언이 있고 변경 파일이 전부 선언 안일 때, 판정 단계의 안내에 `test.e2e` 승인 알림이 나오지
   않고 면제됐다는 줄과 근거(선언, 대조한 파일 수), 판정 역할에게 넘기라는 줄이 나온다. 증거
   파일에는 면제가 적히지 않는다.
3. 다음 각 경우 안내가 지금과 같은 승인 요구를 낸다 — 선언 밖 경로(새 경로 포함)를 하나라도
   건드림 · 프로파일 파일을 고침 · git이 없거나 실패 · 변경 파일을 알 수 없거나 0개 · 선언이
   팩에서 옴.
4. `npm run record`가 통합 · E2E의 `not-applicable`을 적을 때, 승인이 필요하면 그 사실과 적는
   법을, 면제됐으면 면제됐다고 같은 출력에서 알린다. 종료 코드는 그대로다.
5. 계약 고정 역할 문서에 E2E 해당 여부 질문이 통합 계층 「두 질문」과 같은 꼴로 있고, 게이트
   문서에 같은 꼴의 사유 검사 행이 있고, 판정 역할 문서에 면제 묶음을 받았을 때 보는 것을 적은
   단락이 있다. 게이트 문서의 e2e 승인 행과 계약 고정 역할 문서의 승인 문단이 면제에 맞다.
   `change-light`의 시작 조건 문장은 그대로다.
6. 이 저장소 프로파일의 선언에 `capabilities/`가 없고, 선언한 경로마다 E2E 파일과 생성기가 읽지
   않는다는 근거가 남아 있다.
7. ADR-0081이 있고 README의 ADR 표에 올라 있으며, `docs/operations.md` · `docs/vocabulary.md` ·
   프로파일 문서가 새 속성 · 새 알림과 어긋나지 않는다.
8. `npm run generate` 뒤 생성물이 소스와 일치한다. 생성은 E2E red를 확인한 뒤에만 돌린다.
9. 코드 규칙 위반이 없다(아래 「코드 규칙」).

범위 밖: 승인 기록에 대상을 적기(E) · 해당 없음 계층을 최종 검증에서 돌리기(G) · 통합 계층의
면제 선언 · 증거 파일 형식 변경 · `change-light` 시작 조건 문장 · git commit · push.

## 결정에서 넘어온 것

결정 기록은 커밋되지 않는다. ADR-0081과 뒤 단계가 기댈 사실을 여기 둔다.

**고른 것** (2026-12-11, 저장소 소유자. 물음은 「B + D + F로 결정을 기록하고, 안전한 쪽의 딸린
결정대로 구현 실행을 시작할까요?」였고 답의 원문은 「진행」이다. **든 이유는 없다.**)

| | 내용 |
|---|---|
| B | E2E 해당 여부의 기준(질문)을 계약 고정 역할 문서의 통합 계층 두 질문과 같은 자리에 적는다. 사람이 읽어 본다 |
| D | 프로파일이 「이 경로만 바꾼 변경은 E2E가 볼 것이 없다」는 경로를 선언하고 도구가 변경 파일과 대조한다. 전부 선언 안이면 그 해당 없음에 승인을 요구하지 않는다. 하나라도 밖이면 지금처럼 승인이 있어야 한다 |
| F | 기록 명령이 해당 없음 판정을 적는 순간 승인 요구를 알린다 |

**함께 정해진 딸린 결정**: 선언의 방향은 면제 경로다(선언에 없는 경로 — 새 경로 포함 — 를
건드리면 승인). 프로파일 자체를 고친 변경은 면제하지 않는다. 대조가 어긋나거나 대조하지 못하면
승인을 요구한다. 요청 원문이 더 닫은 것: 대조는 사후 대조(ADR-0073)와 같은 기준점 · 같은 수단,
팩은 선언할 수 없다, 면제는 증거로 적지 않는다, `change-light` 시작 조건 문장은 건드리지 않는다.

**고르지 않은 것과 남는 것**

| | 처리 | 남는 것 |
|---|---|---|
| A 지금대로 | 버림 | — |
| C 단독(선언 + 대조, 승인은 그대로) | 버림. 선언과 대조는 D 안에 있다 | C였다면 선언 안의 변경을 실행마다 사람이 한 번 봤다 |
| E 승인 기록이 무엇의 승인인지 말한다 | 고르지 않음. 근거 사례(다른 까닭의 승인 때문에 계약 이탈이 승인 없이 지나감)를 확인하지 못했다 | 승인 기록 하나가 계층 생략과 계약 이탈을 함께 ✓로 만드는 겹침. 선언 안의 변경에서는 승인 기록이 생기지 않아 줄지만 그 밖에서는 그대로다 |
| G 해당 없음이어도 최종 검증이 E2E 러너를 돌린다 | 고르지 않음. 이 저장소는 `npm run check`가 이미 돌리고, 소비 저장소의 값은 가늠할 근거가 없다 | 면제된 계층은 최종 검증에서도 돌지 않는다 |

선택지 문서가 처음부터 넣지 않은 넷: E2E를 늘 해당 있음으로 판정하고 「처음부터 통과」로
넘긴다(볼 것이 없는 변경에는 쓸 테스트가 없다 — ADR-0038) · 승인 요구를 없앤다(ADR-0066이
버렸다) · 승인이 없으면 전이 조건으로 막는다(ADR-0066이 버린 첫째 대안) · 통합 계층에 같은
선언을 둔다(통합의 해당 없음 판정은 한 건도 없다).

**D로 잃는 안전장치** (선택지 문서가 적었고 요청자가 본 뒤에 골랐다)

1. 선언 안의 변경을 실행마다 사람이 한 번 보는 것. 판정이 틀려도 걸리는 자리가 대조와 판정
   역할뿐이다.
2. 선언이 넓거나 낡았을 때의 방어. 프로파일을 고친 변경이 스스로 면제되는 길은 막지만, 이미
   커밋된 넓은 선언은 그대로 통한다.
3. 대조가 보지 못하는 것 — 이미 커밋된 변경(ADR-0073의 한계), 선언 안의 파일이 E2E에 닿는
   드문 길.
4. 면제된 계층은 최종 검증에서도 돌지 않는다(G를 고르지 않았다).

**선택지 문서가 저장소에서 확인한 것**

- E2E 판정이 남은 실행은 11건이고 전부 한 물음으로 갈렸다. 해당 있음 8건의 사유는 「커밋된
  생성물이 바뀐다」 꼴, 해당 없음 3건은 「다시 나는 생성물이 없다」다. 세 건의 승인은 근거가
  같았고 답이 모두 「진행」이었다. 전부 이 저장소 하나의 것이다.
- 프로파일 선언은 ADR-0072가 통합 계층에서 한 번 버린 길이다. 그때 적힌 대가(스키마 · 검증기 ·
  안내 · 문서를 고친다, 사례가 저장소 하나뿐이다, 되돌리기 어렵다)는 그대로 붙는다. 소유자가
  그때 버린 이유는 기록에 없다.
- ADR-0070은 같은 꼴의 이유로 화면 계층의 승인을 뗐다 — 「화면이 있는지는 저장소의 성격이고
  프로파일이 선언한다. 변경마다 사람에게 되묻는 것은 같은 사실을 다시 묻는 일이다.」
- `change`에서 승인은 장치가 아니라 규약이다(판정 단계의 전이 조건에 `approval-record`가 없다).
  전이 조건으로 보는 흐름은 `change-light`뿐이다.
- 소비 저장소에 미치는 영향은 전부 추론이다. 소비 저장소의 실행 기록이 없다.

## 계약이 정한 것

요구사항이 계약 고정 단계에 맡긴 것과, 요구사항에 없어 이 계약이 정한 것이다. 안전한 쪽(승인을
요구하는 쪽)을 기본으로 했다.

**D1. 속성은 프로파일 최상위의 `e2eExemptPaths`다. `testing` 아래에 두지 않는다.**
`packs.schema.json`은 프로파일의 `testing`을 통째로 빌리고(`$ref … #/properties/testing`),
`testLayer`는 네 계층이 함께 쓴다. `testing.layers.e2e` 아래에 두면 팩과 다른 세 계층에도
자리가 생기고, 저장소가 E2E 계층을 선언하지 않았을 때 팩의 계층 객체가 통째로 쓰이는 규칙
(`testLayerFor`)을 타고 팩의 선언이 들어온다. 최상위에 두면 스키마 둘 가운데 하나만 고친다.
치르는 것: E2E 계층의 다른 선언(`testing.layers.e2e`)과 떨어져 있다 — 프로파일 문서가 잇는다.

**D2. 팩의 선언은 거절하고, 도구는 읽지도 않는다.** 팩 목록 스키마는 팩과 `base`에
`additionalProperties: false`를 걸고 있어 `e2eExemptPaths`를 적으면 `npm run validate`가
거절한다 — `packs.schema.json`은 고치지 않는다. 도구는 `kind`가 `repository`인 문서의 선언만
읽는다(팩 목록에서 만든 문서는 `domain`이다). 남는 틈: 검증을 통과하지 못하는 팩 목록이
`base.kind`를 덮어쓰면 도구가 읽는다. 검증이 막는 모양이고, 이 저장소의 선언은 `packs/`를 담지
않아 그런 변경은 그 실행에서 면제되지 않는다.

**D3. `schemaVersion`은 1 그대로다.** 선택 필드를 더하는 것이다(ADR-0027 「무엇이 판을
올리는가」 — 선택 필드 추가는 그대로). 선언하지 않은 프로파일은 그대로 통과한다.

**D4. `init`이 놓는 뼈대에 넣지 않는다.** 주석으로도 넣지 않는다. 뼈대에 있으면 새 저장소가
E2E가 무엇을 읽는지 확인하기 전에 채운다. `examples/consumer-repo`의 프로파일에도 넣지 않는다.

**D5. 「선언을 담을 수 있는 파일」은 `--profile`로 준 파일 전부다.** 선언이 든 파일만이 아니라
전부다 — 선언이 없던 프로파일에 선언을 더하는 변경도 프로파일을 고친 변경이다. 팩 목록
(`packs/packs.yaml`)은 선언을 담을 수 없으므로(D2) 여기 들지 않는다. 이 저장소에서는
`.agent-harness/profile.yaml` 하나다.

**D6. 프로파일은 HEAD에 있고 HEAD와 같아야 한다.** 요구사항은 「프로파일을 고친 변경은 면제하지
않는다」까지만 말한다. 「고쳤는지」를 변경 목록만으로 보면 무시되는(`.gitignore`) 프로파일은
변경에 나오지 않아 커밋되지 않은 선언이 그대로 통한다. D의 근거가 「선언을 커밋한 것이 한
번의 승인」이므로, 프로파일이 HEAD에 없으면 면제하지 않는다. 기준점은 사후 대조와 같은 HEAD다.
수단으로 git 호출 하나(`headFacts`, C3)가 더해진다.

**D7. 증거를 찾는 폴더가 저장소 최상위가 아니면 면제하지 않는다.** 사후 대조는 그 폴더 밖의
변경을 보지 않는다(패턴이 폴더 기준이라서 — ADR-0073 결정 2). 경고에는 그것으로 충분하지만
면제에는 폴더 밖의 변경이 보이지 않는 것이 구멍이다.

**D8. 대조하지 못한 것과 0개는 승인 요구다.** git이 없음 · 실패 · HEAD를 확인하지 못함 ·
변경 파일 0개(이미 커밋된 변경은 보지 못한다) 전부 면제하지 않는다.

**D9. 면제하지 않았을 때 까닭 한 줄을 더한다.** 선언이 있는 프로파일에서만이다. 지금의 승인
줄은 한 글자도 바꾸지 않고 그 아래에 한 줄을 더한다. 선언했는데 왜 승인을 묻는지 알 수 없으면
선언을 넓히는 쪽으로 고치게 된다. 「가정과 미해결」 2번.

**D10. 면제는 증거로 적지 않는다.** 안내와 기록 명령의 줄로만 둔다(ADR-0073 결정 5와 같다).
판정 역할은 판정 단계의 안내가 낸 묶음을 넘겨받아 안다. 게이트 문서에는 그 묶음을 받았을 때
보는 것을 행으로 적는다.

**D11. 질문은 둘이고, 선언은 판정을 대신하지 않는다.** 판정은 두 질문이 한다. 선언은 둘째
질문의 뒷절(「읽는 입력이 달라지는가」)에 저장소가 미리 적어 둔 답이고, 가르는 것은 승인뿐이다.
변경이 전부 선언 안이어도 질문 하나가 참이면 해당 있음이다. 수동 절차 · 사람 확인만 있는
계층도 같은 질문으로 읽는다 — 절차 문서가 따라가는 화면 · 흐름 · 값을 변경이 바꾸면 둘째
질문이 참이다(C6).

**D12. 흐름 선언은 바꾸지 않는다.** `workflows/*.yaml` 아홉을 전부 찾았다. `approval-record`를
전이 조건으로 둔 곳은 둘이다 — `change-light`의 `review`(171행)와 `rollout`의 `apply`(36행).
`rollout`은 계층 판정과 무관하다. `change-light`의 `review`는 통합 · E2E가 **둘 다** 해당
없음이어야 열리고, 통합 계층에는 면제가 없으므로 그 흐름에는 늘 통합의 승인이 필요하다. 그래서
전이 조건을 그대로 두는 것이 옳고, 면제가 그 흐름의 승인을 없애는 경우가 없다. 그 흐름의
안내는 승인 묶음을 「integration 계층」으로 좁혀 내고 면제 묶음을 따로 낸다(C5 · I83).
`change` · `bugfix` · `review` 흐름의 판정 단계는 승인을 전이 조건으로 보지 않는다 — 면제는
안내와 게이트 문서의 일이다.

**D13. 기록 명령의 알림은 표준 출력이고 `--dry-run`에서도 낸다.** 지금의 알림 셋(트리 · 흐름
밖 증거 · 선언하지 않은 kind)이 그렇다. 종료 코드는 0 그대로다.

**D14. ADR-0072 「다시 볼 조건」 셋째의 뒷절에 답했다고 적는다.** 그 조건은 「셋째 질문이나
E2E 계층의 조건이 필요한 사례가 나왔을 때」다. E2E 쪽은 사례(11건)가 있어 답했고, 셋째 질문은
열린 채 둔다.

**D15. 이 저장소의 선언은 다섯이다** (C7). 출발점 다섯을 하나씩 확인했고 뺀 것이 없다.

## 무엇이 바뀌는가

- 프로파일 스키마에 선택 속성 하나, 이 저장소 프로파일에 그 선언.
- 단계 안내: 선언이 있는 프로파일에서 E2E 해당 없음의 승인을 말하던 세 자리(넘어가는 E2E
  단계 · 판정을 적은 단계 · 판정 단계)가 면제 또는 면제하지 않은 까닭을 말한다.
- 기록 명령: 통합 · E2E의 해당 없음을 적으면 승인 알림이 붙는다.
- 역할 문서 둘 · 게이트 문서 하나의 문장, 그 소스에서 다시 나는 생성물.
- ADR-0081과 문서.

화면이 없다. 컴포넌트 · props · API 스키마 · 측정 이벤트는 없다(`measurement`가 「없음」). 이
저장소에는 `tsconfig`도 TypeScript 소스도 없어 타입 계약 파일을 두지 않는다(`docs/specs/`의
기존 규약). 고정하는 것은 함수의 입출력과 문자열이다.

## 고정하는 계약

### C1. 모듈의 경계

| 모듈 | 성격 | 이 변경에서 |
|---|---|---|
| `tooling/briefing/exemption.mjs` | **새로.** 순수 함수만. 파일도 git도 읽지 않는다. `import`는 `./cross-check.mjs`의 `matchesFilePattern` 하나 | C2 |
| `tooling/briefing/tree.mjs` | git을 부르는 쪽 | C3 `headFacts`를 더한다 |
| `tooling/briefing/step.mjs` | 안내 조립과 렌더. 순수 | C5 |
| `tooling/briefing/record.mjs` | 레코드의 모양과 알림 문구. 순수 | C4 `applicabilityRecordNotice`를 더한다 |
| `tooling/briefing/cli.mjs` · `record-cli.mjs` | 프로세스 입구. git 호출을 정하는 곳 | C8 |

`exemption.mjs`는 `step.mjs` · `record.mjs`를 불러오지 않는다. `cross-check.mjs` · `load.mjs` ·
`evidence.mjs` · `tooling/generators/` · `tooling/validators/*.mjs`(테스트 파일 제외) ·
`packs.schema.json` · `tooling/setup/init.mjs` · `workflows/*.yaml`은 고치지 않는다.

### C2. `tooling/briefing/exemption.mjs`

```js
/** @returns {string[]} */
export function exemptPathsOf(profiles)

/**
 * @param {{profiles?: object[]|null, evidence?: object[]|null}} input
 * @returns {{patterns: string[]} | null}
 */
export function exemptionTarget(input)

/**
 * @param {{patterns: string[], profileFiles?: string[], changes?: {files: string[]}|{error: string}, head?: {topLevel: boolean, committed: string[]}|{error: string}} | null | undefined} exemption
 * @returns {null | {exempt: true, count: number, patterns: string[], profileFiles: string[]} | {exempt: false, reason: string, detail?: string, files?: string[]}}
 */
export function findExemption(exemption)

/** @returns {string} */
export function exemptLine(finding)

/** @returns {string} */
export function refusalLine(finding)

/** @returns {string[]} */
export function renderExemptionNotice(finding, judge)
```

어느 함수도 던지지 않는다. 인자가 없거나 모양이 틀리면 「없음」 쪽 값을 낸다.

**`exemptPathsOf`** — `profiles` 가운데 `kind === 'repository'`인 문서의 `e2eExemptPaths`에서
비어 있지 않은 문자열만 모은다. 같은 값은 처음 것만 남기고 순서를 지킨다. 배열이 아닌 선언,
`kind`가 다른 문서는 건너뛴다. 없으면 `[]`.

**`exemptionTarget`** — 아래가 모두 참이면 `{ patterns }`, 아니면 `null`.

1. `evidence`가 배열이고, 그 안의 **마지막** `test.e2e.applicability` 레코드(배열 순서, `step` ·
   `workflow`는 보지 않는다 — `crossCheckTarget`과 같다)의 `status`가 `not-applicable`이다.
2. `exemptPathsOf(profiles)`가 하나 이상이다. 그것이 `patterns`다.

**`findExemption`** — 위에서부터 보고 **처음 걸린 것**을 낸다. `detail`이 여러 줄이면 첫 줄만 쓴다.

| 순서 | 조건 | 결과 |
|---|---|---|
| 1 | `exemption`이 없다, 또는 `changes`가 없다 (git을 부르지 않았다) | `null` |
| 2 | `changes.error`가 비어 있지 않은 문자열이다 | `{ exempt: false, reason: 'changes-error', detail }` |
| 3 | `head`가 없거나 `head.error`가 있다 | `{ exempt: false, reason: 'head-error', detail }` — `head`가 없으면 `detail`은 `확인하지 않았다` |
| 4 | `head.topLevel`이 `true`가 아니다 | `reason: 'not-top-level'` |
| 5 | `profileFiles`에 비어 있지 않은 문자열이 하나도 없다 | `reason: 'no-profile-file'` |
| 6 | `profileFiles` 가운데 저장소 밖인 것이 있다 — `..`이거나 `../`로 시작하거나 `/`로 시작하거나 `^[A-Za-z]:`에 맞는다 | `reason: 'profile-outside'`, `detail`은 그런 것 가운데 첫째 |
| 7 | `profileFiles` 가운데 `head.committed`에 없는 것이 있다 | `reason: 'profile-uncommitted'`, `detail`은 첫째 |
| 8 | `profileFiles` 가운데 `changes.files`에 있는 것이 있다 — 패턴이 그 파일을 덮어도 그렇다 | `reason: 'profile-changed'`, `detail`은 첫째 |
| 9 | `changes.files`가 비었다 | `reason: 'no-changes'` |
| 10 | `changes.files` 가운데 `patterns`의 어느 것에도 맞지 않는 것이 있다 | `reason: 'outside-files'`, `files`는 맞지 않는 것 전부(중복 없이, 문자열 순서) |
| 11 | 그 밖 | `{ exempt: true, count, patterns, profileFiles }` — `count`는 중복을 뺀 변경 파일 수 |

패턴은 `matchesFilePattern`으로 맞춘다(ADR-0073 결정 3 — `*` · `?` · `**`만 뜻이 있고 경로
전체와 맞춘다). `README.md`는 최상위의 그 파일에만 맞고 `tooling/README.md`에는 맞지 않는다.
`docs/**`는 `docs` 아래 전부에 맞고 `docsx/a.md`에는 맞지 않는다.

**문구.** 아래 글자를 그대로 낸다.

`exemptLine(finding)` — `finding.exempt === true`일 때만. 그 밖에는 빈 문자열.

```text
✓ 사람의 승인을 요구하지 않는다 — 바뀐 파일 <count>개가 전부 프로파일이 선언한 경로 안이다 (ADR-0081)
```

`refusalLine(finding)` — `finding.exempt === false`일 때만. 그 밖에는 빈 문자열.

```text
e2e 계층의 승인을 면제하지 않았다 — <까닭> (ADR-0081)
```

| `reason` | `<까닭>` |
|---|---|
| `changes-error` | `작업 트리의 변경을 구하지 못했다: <detail>` |
| `head-error` | `HEAD를 확인하지 못했다: <detail>` |
| `not-top-level` | `증거를 찾는 폴더가 저장소 최상위가 아니다 — 폴더 밖의 변경을 보지 못한다` |
| `no-profile-file` | `선언을 담은 프로파일의 경로를 알 수 없다` |
| `profile-outside` | `프로파일이 증거를 찾는 저장소 밖에 있다: <detail>` |
| `profile-uncommitted` | `프로파일이 HEAD에 없다: <detail>` |
| `profile-changed` | `프로파일이 바뀌었다: <detail>` |
| `no-changes` | `바뀐 파일이 없다 — 이미 커밋된 변경은 대조하지 못한다` |
| `outside-files` | `선언 밖의 파일이 바뀌었다: <앞에서 셋까지 ' · '로 이은 경로>` — 넷 이상이면 뒤에 ` 외 <남은 수>개` |

`renderExemptionNotice(finding, judge)` — `finding.exempt === true`일 때만 아래 줄이고 그 밖에는
`[]`다. 첫 원소의 빈 문자열은 안내의 다른 묶음과 같은 구분 빈 줄이다. 마지막 줄은 `judge`가
참일 때만 있다. 제목 줄의 `면제`와 `(` 사이는 공백 둘, `선언` 뒤는 공백 둘, `←` 앞은 공백 셋 ·
뒤는 공백 둘이다.

```text

해당 없음 승인 면제  (e2e 계층)
  ✓ 사람의 승인을 요구하지 않는다 — 바뀐 파일 <count>개가 전부 프로파일이 선언한 경로 안이다 (ADR-0081)
  선언  e2eExemptPaths: <patterns를 ' · '로 이은 것>   ←  <profileFiles를 ' · '로 이은 것>
  작업 트리와 HEAD를 견준 것이다 — 선언 밖의 파일이나 프로파일을 고치면 승인이 필요해지고, 이미 커밋된 변경은 보지 못한다
  판정 단계다 — 이 묶음을 판정 역할에게 그대로 넘긴다
```

제목은 「해당 없음 판정의 승인」을 품지 않는다 — 통합 테스트가 그 글자의 유무로 승인 묶음을
가린다.

### C3. `headFacts` — `tooling/briefing/tree.mjs`

```js
/**
 * @param {string} root
 * @param {string[]} paths root 기준 상대 경로
 * @returns {{topLevel: boolean, committed: string[]} | {error: string}}
 */
export function headFacts(root, paths)
```

- `topLevel` — `root`가 git 작업 트리의 최상위인가. 심볼릭 링크를 지난 경로여도 같은 폴더면 참이다.
- `committed` — `paths` 가운데 HEAD에 파일로 있는 것. 작업 트리에서 고쳤어도 HEAD에 있으면
  든다. 추적되지 않는 파일 · 무시되는 파일 · 없는 경로 · 저장소 밖 경로(`../x` · 절대 경로)는
  들지 않고, 그런 경로를 줘도 `error`가 아니다. 준 순서를 지킨다.
- 첫 커밋 전이면 `committed`는 `[]`다.
- git이 없거나 저장소가 아니거나 명령이 실패하면 `{ error }`이고, `error`는 비어 있지 않은 한
  줄이다(`workingTreeSha`의 `error`와 같은 규칙). 던지지 않는다.
- 실제 인덱스와 작업 트리를 바꾸지 않는다(부르기 전후의 `git status --porcelain`이 같다).

어떤 git 명령을 쓰는지는 계약이 아니다. `workingTreeSha` · `workingTreeChanges` · `compareTree` ·
`MEMORY_PATHS` · `TREE_KINDS`의 동작과 반환은 바뀌지 않는다.

### C4. `applicabilityRecordNotice` — `tooling/briefing/record.mjs`

```js
/**
 * @param {{kind?: string, status?: string, approval?: 'granted'|'missing', howTo?: string, finding?: object|null}} input
 * @returns {string[]}
 */
export function applicabilityRecordNotice(input)
```

`kind`가 `test.integration.applicability` 또는 `test.e2e.applicability`이고 `status`가
`not-applicable`일 때만 줄을 낸다. 그 밖에는 `[]`다(화면 계층 · `applicable` · 다른 kind).
`<layer>`는 `integration` 또는 `e2e`다. `finding`은 `findExemption`의 결과이고 `e2e`에서만 본다.

`finding?.exempt === true` (e2e만):

```text

알림: e2e 계층의 해당 없음에 사람의 승인을 요구하지 않는다 — 바뀐 파일 <count>개가 전부 프로파일이 선언한 경로 안이다 (ADR-0081).
  작업 트리와 HEAD를 견준 것이다 — 선언 밖의 파일이나 프로파일을 고치면 승인이 필요해진다. 판정 단계의 안내가 다시 대조한다
```

그 밖 — 승인이 필요하다. 둘째 줄은 `approval`에 따라 둘 중 하나다. `howTo`가 비어 있지 않은
문자열일 때만 「적는 법」 줄이 있다. 마지막 줄은 `e2e`이고 `finding?.exempt === false`일 때만 있다.

```text

알림: <layer> 계층의 해당 없음은 사람의 승인 기록(approval-record = granted)이 있어야 판정을 통과한다 (ADR-0066).
  ⚠ 승인 기록이 아직 없다 — 사람에게 받아 적는다. 역할이 만들지 않는다
  적는 법  <howTo>
  e2e 계층의 승인을 면제하지 않았다 — <까닭> (ADR-0081)
```

`approval === 'granted'`이면 둘째 · 셋째 줄 대신 이 한 줄이다.

```text
  ✓ 승인 기록이 있다 (approval-record = granted) — 이 판정에 대한 승인인지는 그 원본 파일로 확인한다
```

### C5. `step.mjs` — 브리핑과 렌더

**`buildStepBriefing`** 은 워크플로 단계의 브리핑에 아래가 모두 참일 때만 `exemption` 키를
싣는다. 아니면 **키 자체가 없다**(`crossCheck`와 같은 방식).

1. 이 안내가 E2E 해당 없음의 승인을 말한다 — 넘어가는 단계이고 그 계층이 `e2e`이며 까닭이
   해당 없음이다(`approval !== null`이고 `passThrough.layer === 'e2e'`), 또는 승인 묶음의
   계층에 `e2e`가 있다(`approvalNotice.layers`).
2. `exemptionTarget({ profiles, evidence })`가 `null`이 아니다.

싣는 값은 `{ patterns }`뿐이다. `buildStepBriefing`은 git을 부르지 않는다. 팩이 끼운 단계의
브리핑(`insertedStepBriefing`)은 고치지 않는다. 브리핑의 다른 필드(`approval` ·
`approvalNotice` · `approvalRecordStep` 포함)는 모양도 값도 바뀌지 않는다.

**`renderStepBriefing`** 은 `finding = findExemption(b.exemption)`으로 세 자리를 가른다.

| 자리 | `finding`이 `null` | `finding.exempt === true` | `finding.exempt === false` |
|---|---|---|---|
| 승인 묶음(`renderApprovalNotice`) | 지금 그대로 | 계층에서 `e2e`를 뺀다. 남은 계층이 없으면 묶음을 내지 않는다. 남으면 제목과 ⚠ 줄의 계층 이름이 남은 것만이다(`(integration 계층)` · `integration 계층의 해당 없음은 …`) | 지금 그대로 내고, 그 묶음의 마지막 줄 바로 아래에 `  ` + `refusalLine` 한 줄 |
| 면제 묶음 | 없다 | 승인 묶음 자리 바로 뒤, 계약 이탈 묶음(`renderDeviationNotice`) 앞에 `renderExemptionNotice(finding, b.capability === 'review')`. 승인 묶음이 없는 단계(넘어가는 E2E 단계)에도 그 자리에 낸다 — 그래서 「넘어간다」 묶음보다 앞이다 | 없다 |
| 「넘어간다」 묶음(계층이 `e2e`일 때만) | 지금 그대로 | 승인 줄(✓ 한 줄 또는 ⚠과 적는 법 두 줄) 대신 `  ` + `exemptLine` 한 줄 | 지금 그대로 내고 그 아래에 `  ` + `refusalLine` 한 줄 |

- 렌더는 프로파일이나 증거를 다시 보지 않는다. `b.exemption`과 이미 있는 필드만 본다.
- 렌더는 단계의 종류로 면제 묶음을 가리지 않는다. 넘어가는 통합 단계 · 계층에 속하지 않는
  단계에 면제 묶음도 까닭 줄도 나지 않는 것은 `buildStepBriefing`이 그 브리핑에 `exemption`을
  싣지 않기 때문이다(위 조건 1 · U18). 손으로 실으면 위 표대로 된다.
- `b.exemption`이 없거나 `changes`가 없으면 출력은 지금과 **한 글자도 다르지 않다.**
- 통합 계층의 「넘어간다」 묶음과 계약 이탈 묶음의 승인 줄은 바뀌지 않는다.
- 면제 묶음의 승인 기록 유무는 보지 않는다 — 면제면 승인 기록이 있어도 면제 묶음을 낸다.

지금 코드가 내는 줄(2026-12-11에 `npm run step`을 돌려 확인했다 — 선언이 없는 프로파일에서는
변경 뒤에도 이대로다):

```text
해당 없음 판정의 승인  (e2e 계층)
  ⚠ 사람의 승인 기록이 없다 — e2e 계층의 해당 없음은 approval-record = granted가 있어야 판정을 통과한다
    적는 법  npm run record -- change specification approval-record granted --summary "<누가 언제 승인했나>" --artifact <경로> --profile .agent-harness/profile.yaml --run <runId>
```

```text
넘어간다 — 이 단계는 하지 않는다
  e2e 계층이 이 변경에 해당 없다고 판정됐다 (ADR-0038)
  역할을 부르지 않고 증거도 남기지 않는다. 다음 단계로 간다.
  ⚠ 사람의 승인 기록이 없다 — 이 계층의 해당 없음은 approval-record = granted가 있어야 판정을 통과한다
    적는 법  npm run record -- change specification approval-record granted --summary "<누가 언제 승인했나>" --artifact <경로> --profile .agent-harness/profile.yaml --run <runId>
```

승인이 있으면 ⚠ · 적는 법 두 줄 대신 `  ✓ 사람의 승인 기록이 있다 (approval-record = granted)`
한 줄이다. 통합 · E2E가 둘 다 해당 없음이면 제목이 `해당 없음 판정의 승인  (integration · e2e 계층)`
이고 ⚠ 줄이 `integration · e2e 계층의 해당 없음은 …`이다.

면제됐을 때 「넘어간다」 묶음:

```text
넘어간다 — 이 단계는 하지 않는다
  e2e 계층이 이 변경에 해당 없다고 판정됐다 (ADR-0038)
  역할을 부르지 않고 증거도 남기지 않는다. 다음 단계로 간다.
  ✓ 사람의 승인을 요구하지 않는다 — 바뀐 파일 <count>개가 전부 프로파일이 선언한 경로 안이다 (ADR-0081)
```

면제하지 않았을 때 승인 묶음(넷째 줄이 더해진 줄이다):

```text
해당 없음 판정의 승인  (e2e 계층)
  ⚠ 사람의 승인 기록이 없다 — e2e 계층의 해당 없음은 approval-record = granted가 있어야 판정을 통과한다
    적는 법  npm run record -- change specification approval-record granted --summary "<누가 언제 승인했나>" --artifact <경로> --profile <프로파일> --run <runId>
  e2e 계층의 승인을 면제하지 않았다 — 선언 밖의 파일이 바뀌었다: src/x.js (ADR-0081)
```

### C6. 역할 문서 · 게이트 문서의 문장

문장은 글자를 고정하고 줄바꿈 위치는 고정하지 않는다(앞선 계약과 같다 — 테스트는 낱말 사이를
`\s+`로 본다). 중첩 목록의 들여쓰기는 `npm run lint:md`가 통과하는 모양으로 쓴다.

**`capabilities/specification/agents/spec.md`** — 통합 계층의 맺음 문장(「둘 다 거짓이면 해당
없음입니다. 질문마다 …」) 문단 바로 뒤, 승인 문단(「**통합 · E2E를 해당 없음으로 판정하면 …」)
바로 앞에 다음을 이 순서로 넣는다. 질문 둘은 번호가 붙은 목록이다.

```text
**E2E 계층은 아래 가운데 하나라도 참이면 해당 있음입니다** (ADR-0081).
```

```text
수용 기준의 관찰 지점이 사용자가 시작하는 자리부터 최종 결과까지 간 끝에 있고, unit · ui · integration 테스트가 그 끝을 보지 못하는가.
```

```text
프로파일이 E2E 계층에 배정한 파일(`testing.layers.e2e.filePatterns`) · 수동 절차(`testing.layers.e2e.manual.procedure`) · 사람 확인(`testing.layers.e2e.humanCheck.procedure`)이 이 변경이 바꾸는 값 · 동작을 이미 단언 · 확인하거나, 그것들이 읽는 입력이 이 변경으로 달라지는가.
```

```text
E2E 계층도 둘 다 거짓이면 해당 없음이고, 질문마다 어떻게 확인했는지를 사유에 적습니다.
```

```text
러너 없이 수동 절차나 사람 확인만 선언한 계층도 같은 질문으로 읽습니다 — 그 절차 문서가 따라가는 화면 · 흐름 · 값을 이 변경이 바꾸면 둘째 질문이 참입니다.
```

```text
판정은 두 질문이 합니다. 프로파일의 `e2eExemptPaths`는 판정을 대신하지 않습니다 — 둘째 질문의 「읽는 입력이 달라지는가」에 저장소가 미리 적어 둔 답일 뿐이고, 변경이 전부 그 경로 안이어도 질문 하나가 참이면 해당 있음입니다.
```

승인 문단은 **한 글자도 바꾸지 않고**, 그 문단 바로 뒤에 새 문단을 더한다.

```text
**E2E의 해당 없음에는 예외가 하나 있습니다** (ADR-0081). 프로파일이 `e2eExemptPaths`를 선언했고 변경 파일이 전부 그 경로 안이면 승인을 요구하지 않습니다. 면제인지는 스스로 정하지 않습니다 — 판정을 적을 때 기록 명령이, 그 뒤에는 단계 안내가 변경 파일을 대조해 부른 쪽에 알립니다. 반환에는 지금처럼 어느 계층의 승인이 필요한지 올리고, E2E에는 「면제 알림이 없으면」이라고 붙입니다. 통합 계층에는 이 예외가 없습니다.
```

조건: 통합 계층의 문단(ADR-0072)과 승인 문단의 diff는 없다. 이 파일의 다른 곳은 고치지 않는다.
이웃 capability의 id를 적지 않는다.

**`capabilities/review/agents/review.md`** — 「3. 테스트 증거를 **읽습니다**」 목록에서
`test.e2e.result` 항목 바로 뒤에 항목 하나를 더한다. 네 문장이 이 순서다.

```text
안내가 「해당 없음 승인 면제」 묶음을 넘겼으면 그대로 믿지 않고 둘을 봅니다 (ADR-0081).
```

```text
base 대비 `git diff`의 변경 파일이 전부 프로파일의 `e2eExemptPaths` 안이고 프로파일 파일이 그 변경에 없는가 — 안내는 작업 트리와 HEAD만 견주므로 이미 커밋된 변경은 여기서만 보입니다.
```

```text
선언한 경로가 E2E 계층이 읽는 것(그 계층의 테스트 파일과 그 테스트가 읽는 입력)을 담고 있지 않은가.
```

```text
하나라도 아니면 면제가 아닙니다 — 승인 기록이 없으면 **판정하지 않고 되돌립니다.**
```

조건: 다른 항목과 「4. 넘겨받은 기록에 …」 문장은 그대로다. 이웃 capability의 id를 적지 않는다.

**`workflows/gates/require-test-evidence.md`** — 「## 검사」 표가 자료 행 다섯에서 일곱이 된다.
`unit` · `ui` · `integration` · `integration의 해당 없음 사유` 행은 한 글자도 바뀌지 않는다.

넷째 행(`e2e`)을 이것으로 바꾼다.

```text
| e2e | `test.e2e.result` 또는 `test.e2e.manual-result`가 있거나, 계약 고정 단계가 `test.e2e.applicability`를 `not-applicable`로 판정했고 **`approval-record: granted`가 있거나 승인이 면제됨** (아래 「e2e의 승인 면제」 행) |
```

`integration의 해당 없음 사유` 행 뒤에 두 행을 이 순서로 더한다.

```text
| e2e의 해당 없음 사유 | 사유가 E2E 계층의 두 질문(계약 고정 역할 문서의 해당 여부 판정 · ADR-0081)에 각각 답하고, 질문마다 어떻게 확인했는지(읽은 파일 · 돌린 검색)를 적었고, **두 답이 모두 거짓**임. 하나라도 빠지거나 답이 하나라도 참이면 **차단** — 참이면 해당 있음이다. 승인이 면제된 판정에도 같다. 사람이 읽어 본다 — 도구는 보지 않는다 |
```

```text
| e2e의 승인 면제 | 판정 단계의 안내가 「해당 없음 승인 면제」 묶음을 냈고, base 대비 변경 파일이 전부 프로파일의 `e2eExemptPaths` 안이며 프로파일 파일이 그 변경에 없고, 선언한 경로가 E2E 계층이 읽는 것을 담지 않음 (ADR-0081). 셋 다 참이어야 면제다. 하나라도 아니면 **`approval-record: granted`가 있어야 한다** |
```

본문에서 「… 그 계층의 단계 안내가 승인이 있는지 없는지를 말한다 (ADR-0066 · ADR-0075).」
문단 바로 뒤에 문단 하나를 더한다.

```text
**`e2e`의 `not-applicable`에는 면제가 하나 있다** (ADR-0081). 프로파일이 `e2eExemptPaths`로 「이 경로만 바꾼 변경은 E2E 계층이 볼 것이 없다」고 선언했고 변경 파일이 전부 그 경로 안이면 승인을 요구하지 않는다. 선언을 커밋한 것이 그 종류의 변경에 대한 한 번의 승인이다. 프로파일 파일을 고친 변경, 선언 밖의 파일을 하나라도 건드린 변경, 대조하지 못한 변경은 면제가 아니다. `integration`에는 면제가 없다. 단계 안내와 기록 명령이 대조해 알리고 증거로는 적지 않는다.
```

조건: 머리말의 「소비 증거」는 고치지 않는다(새 증거 종류가 없다). 다른 절은 그대로다.

### C7. 프로파일 스키마와 이 저장소의 선언

**`packages/manifest-contracts/profile.schema.json`** — `properties`에 `testing` 바로 뒤로 더한다.
`required` · `schemaVersion` · `$defs` · `allOf`는 그대로다.

```json
"e2eExemptPaths": {
  "type": "array",
  "minItems": 1,
  "uniqueItems": true,
  "items": { "type": "string", "minLength": 1 },
  "description": "이 경로만 바꾼 변경은 이 저장소의 E2E 계층이 볼 것이 없다는 선언. 변경 파일이 전부 여기에 맞으면 test.e2e.applicability의 not-applicable에 사람의 승인을 요구하지 않는다 (ADR-0081). 저장소 뿌리 기준 상대 경로 패턴이고 뜻이 있는 글자는 * · ? · **뿐이다 (ADR-0073). 이 파일을 고친 변경은 면제되지 않는다. 팩은 선언할 수 없다."
}
```

**`.agent-harness/profile.yaml`** — `testing` 절 뒤, `permissions` 앞에 더한다. 목록의 값과
순서는 아래 그대로다. 위에 주석으로 뜻(ADR-0081)과 「생성기의 입력은 넣지 않는다」를 적는다.

```yaml
e2eExemptPaths:
  - tooling/briefing/**
  - docs/**
  - README.md
  - tooling/validators/contracts.test.mjs
  - tooling/validators/generation-failure.test.mjs
```

**경로마다 확인한 것** (2026-12-11, 이 작업 폴더). 기준은 둘이다 — E2E 계층의 파일
(`tooling/validators/mirror.e2e.test.mjs`, 프로파일의 `testing.layers.e2e.filePatterns`에 맞는
유일한 파일)이 읽는가, 생성기(`tooling/generators/`와 그것이 불러오는 것)가 읽는가.

E2E 파일이 읽는 것 전부(그 파일의 `read(` · `exists(` · `readdirSync(` 호출을 다 뽑았다):
`.claude/commands/*.md` · `.claude/agents/*.md` · `.codex/AGENTS.md` · `.codex/agents/*.{md,toml}`의
내용과 `capabilities/`의 폴더 이름(E13). 불러오는 모듈은 `node:assert` · `node:test` · `node:fs`뿐이다.

생성기가 읽는 것 전부(`generate.mjs`의 `import` · `readFileSync` · `readdirSync` · `listFiles` ·
`listDirs` 줄과 불러오는 모듈의 `import` 줄을 뽑았다): 모듈은 `tooling/generators/*.mjs`,
`tooling/validators/profile-packs.mjs` · `pack-catalog.mjs` · `profile-testing.mjs`,
`tooling/shell.mjs`. 입력은 `tooling/generators/{platforms,permissions,executors}.json`,
`capabilities/`, `packages/boundary-contracts/`, `packages/orchestrator/orchestrator.yaml`,
`packs/`, `workflows/**/*.yaml`, 그리고 지금 있는 `.codex/config.toml`. `package.json`과
`.agent-harness/`는 소비 저장소로 낼 때(`--into`)만 읽는다.

| 선언 | E2E 파일이 읽는가 | 생성기가 읽는가 | 넣는가 |
|---|---|---|---|
| `tooling/briefing/**` | 아니다 — 그 파일에 `briefing`이 없다 | 아니다 — `tooling/generators/`와 위 세 검증 모듈 · `shell.mjs`에서 `briefing`을 찾았다(0건). 의존은 반대 방향이다(`step.mjs`가 `../generators/commands.mjs`를 불러온다) | 넣는다 |
| `docs/**` | 아니다 — `docs`가 없다 | 아니다 — `generate.mjs`의 `docs/` 두 줄은 `.codex/AGENTS.md`에 찍는 글자(429행)와 `.codex/README.md`를 **쓰는** 줄(584행)이다. 팩의 지식 문서는 `packs/knowledge/`에 있고 `docs/`가 아니다 | 넣는다 |
| `README.md` | 아니다 | 아니다 — 생성기의 `README.md`는 `.codex/README.md`를 쓰는 줄뿐이다. 패턴은 최상위 파일에만 맞아 `tooling/README.md` · `capabilities/*/README.md`는 들지 않는다 | 넣는다 |
| `tooling/validators/contracts.test.mjs` | 아니다 | 아니다 — 생성기가 불러오는 검증 모듈은 위 셋이고 테스트 파일이 아니다 | 넣는다 |
| `tooling/validators/generation-failure.test.mjs` | 아니다 | 아니다 — 같다 | 넣는다 |

넣지 않은 것: `capabilities/`(생성기의 입력이고 E13이 폴더 이름을 읽는다) · `workflows/` ·
`packs/` · `packages/` · `tooling/generators/` · `tooling/validators/*.mjs`(생성기가 셋을
불러온다) · `tooling/shell.mjs` · `tooling/setup/` · `.agent-harness/`. 출발점 다섯 밖으로 넓히지
않았다.

알고 넣은 것 둘:

- `tooling/briefing/**`에는 면제를 가리는 코드(`exemption.mjs`)가 든다. 그 코드를 고친 변경도
  E2E가 볼 것이 없다는 것은 참이라 면제된다. 면제 규칙을 고친 변경을 실행마다 사람이 보지
  않는다는 뜻이다 — ADR-0081의 대가에 적는다.
- 생성물(`/record` · `/step` 명령)의 사용법 글자는 `tooling/generators/commands.mjs`에 따로 적혀
  있다. `tooling/briefing/`의 CLI 인자를 바꾸면서 그 글자를 안 고치면 생성물이 낡지만, 그것은
  E2E가 볼 것이 아니라 생성기 쪽을 고쳐야 하는 일이고, 고치면 선언 밖이라 면제되지 않는다.

### C8. 입구 — `cli.mjs` · `record-cli.mjs`

**`cli.mjs`** — `buildStepBriefing` 뒤, `renderStepBriefing` 앞에서 `briefing.exemption`이 있을
때만 한다.

- `exemption.profileFiles` — `--profile`로 준 경로마다 `evidenceBase` 기준 상대 경로(`/`로 나눔).
  `relative(evidenceBase, resolve(경로))`의 결과이고 밖이면 `../`로 시작한다.
- `exemption.changes` — `workingTreeChanges(evidenceBase)`. 사후 대조(`crossCheck`)가 같은 실행에서
  이미 구했으면 그 결과를 함께 써도 된다.
- `exemption.head` — `headFacts(evidenceBase, profileFiles)`.

`briefing.exemption`이 없으면 git 프로세스가 더 뜨지 않는다. 종료 코드를 정하는 줄(`strict` ·
`unreadable` · `problems`)은 건드리지 않는다. 증거 파일에 쓰지 않는다. 표준 오류에 내지 않는다.

**`record-cli.mjs`** — 지금의 마지막 알림(`insertedStepNotice`) 뒤에서, `kind`가 통합 · E2E의
`applicability`이고 `status`가 `not-applicable`일 때만 한다. 적은 경우와 `--dry-run` 둘 다다.
거절(`적지 않았다.`)로 끝난 호출에는 내지 않는다.

- 증거는 **이 레코드를 덧붙인 뒤의 목록**이다(`--dry-run`이면 덧붙였을 때의 목록).
- `approval` — 그 목록의 마지막 `approval-record`가 `granted`인가. 안내와 같은 규칙이다
  (`approvalNoticeOf`가 내는 값).
- `howTo` — `npm run record -- <흐름> <단계> approval-record granted --summary "<누가 언제 승인했나>" --artifact <경로><고른 인자>`.
  `<단계>`는 `applicabilityJudgeStep(…) ?? <적은 단계>`, `<고른 인자>`는
  `recordSelectors({ profilePaths, runId })`다 — 안내의 적는 법 줄과 같은 글자가 된다.
- `finding` — `e2e`이고 `exemptionTarget({ profiles, evidence })`가 있을 때만
  `findExemption`(`cli.mjs`와 같은 세 값을 채워서). 그 밖에는 `null`이고 git을 부르지 않는다.
- `applicabilityRecordNotice`의 줄을 표준 출력에 한 줄씩 낸다. 종료 코드는 0 그대로다.

지금 코드가 내는 것(2026-12-11에 임시 실행 id로 돌려 확인하고 지웠다): 종료 코드 0, 표준 출력은
아래가 전부다. 변경 뒤에는 이 뒤에 C4의 줄이 붙는다.

```text
적었다 — .harness/runs/<runId>/evidence.yaml  (1번째)
- kind: test.integration.applicability
  status: not-applicable
  step: specification
  workflow: change
  summary: probe
  artifact: .harness/runs/<runId>/x.md
  producedBy: specification
```

### 코드 규칙 (`tooling/` 코드와 테스트 파일)

- 주석은 함수당 많아야 한 줄 설명, 코드만으로 알 수 없는 함정 한 줄, 객체 모양을 알리는 타입
  줄(`@param` · `@returns`)만 쓴다.
- 이력 서술 · PR 번호 · 결정 이유 문단을 주석으로 쓰지 않는다. 이유는 ADR-0081에 있다.
- 역할 문서(`capabilities/*/agents/*.md`)에 이웃 capability의 id를 적지 않는다.
- `docs/**/*.md` · `README.md` · `tooling/**/*.mjs`에 리뷰 봇 업체 이름을 적지 않는다
  (`npm run validate`가 막는다).

## 작업 단위와 병렬화

컴포넌트 트리는 없다. 데이터 흐름:

```text
evidence.yaml ─┐
프로파일 ──────┼─ cli.mjs ─ buildStepBriefing ─ exemptionTarget ─→ briefing.exemption { patterns }
워크플로 ──────┘      │
                      ├─ (exemption이 있을 때만) workingTreeChanges · headFacts ─→ exemption.changes · head · profileFiles
                      └─ renderStepBriefing ─ findExemption ─ exemptLine · refusalLine · renderExemptionNotice ─→ 표준 출력

record-cli.mjs ─ 레코드를 적는다 ─ (통합 · E2E의 해당 없음일 때만) exemptionTarget ─ findExemption ─ applicabilityRecordNotice ─→ 표준 출력
```

| 단위 | 파일 | 계약 | 서로 기다리는가 |
|---|---|---|---|
| W1 면제 판정과 문구 | `tooling/briefing/exemption.mjs` | C2 | 독립 |
| W2 HEAD의 사실 | `tooling/briefing/tree.mjs` | C3 | 독립 |
| W3 기록 알림 문구 | `tooling/briefing/record.mjs` | C4 | 독립 |
| W4 브리핑과 렌더 | `tooling/briefing/step.mjs` | C5 | W1의 시그니처만 쓴다 — 이 계약이 고정했으므로 기다리지 않는다 |
| W5 스키마와 선언 | `packages/manifest-contracts/profile.schema.json` · `.agent-harness/profile.yaml` | C7 | 독립 |
| W6 역할 · 게이트 문서 | `capabilities/specification/agents/spec.md` · `capabilities/review/agents/review.md` · `workflows/gates/require-test-evidence.md` | C6 | 독립 |
| W7 입구 | `tooling/briefing/cli.mjs` · `tooling/briefing/record-cli.mjs` | C8 | W1 – W4 뒤 |
| W8 생성물 | `npm run generate`의 결과 | — | W6 뒤 |
| W9 문서 | 아래 documentation-impact | — | 독립 |

W1 – W6은 파일이 겹치지 않아 병렬로 할 수 있다.

### 어느 단계가 어느 파일을 고치는가

가르는 규칙은 앞선 계약과 같다. **단위 테스트가 글자 · 동작을 보는 파일은 `logic` 단계가,
프로세스로만 닿는 입구는 `integration-implementation`이, 생성물은 `e2e-implementation`이, 어느
테스트도 보지 않는 문서는 문서화 단계가 고친다.** 파일 하나를 두 단계가 나눠 고치지 않는다.

| 단계 | 고치는 파일 | 하지 않는 것 |
|---|---|---|
| `logic-scaffold` | 아래 껍데기 여덟 | `step.mjs` · 입구를 건드리지 않는다 |
| `unit-design` · `unit-red` | `tooling/validators/contracts.test.mjs` | — |
| `logic` | W1 – W6의 파일 전부: `exemption.mjs` · `tree.mjs` · `record.mjs` · `step.mjs` · `profile.schema.json` · `.agent-harness/profile.yaml` · `spec.md` · `review.md` · `require-test-evidence.md` | **`npm run generate`를 돌리지 않는다.** `cli.mjs` · `record-cli.mjs`를 고치지 않는다 |
| `integration-design` · `integration-red` | `tooling/validators/generation-failure.test.mjs` | — |
| `integration-implementation` | `tooling/briefing/cli.mjs` · `tooling/briefing/record-cli.mjs` | `npm run generate`를 돌리지 않는다 |
| `e2e-design` · `e2e-red` | `tooling/validators/mirror.e2e.test.mjs` | — |
| `e2e-implementation` | `npm run generate`를 돌린다. 달라질 것으로 보는 생성물은 `.claude/agents/spec.md` · `.claude/agents/review.md`다. 실제 목록은 생성기가 정한다 — 이 둘 밖이 달라졌으면 까닭을 확인한다 | 소스를 고치지 않는다 |
| `documentation` | 아래 documentation-impact의 문서 | 테스트 · 소스 · 생성물을 고치지 않는다 |

**`logic`과 `e2e-implementation` 사이에는 생성물 대조가 어긋난다.** `logic`이 역할 문서 둘을
고치고 생성은 E2E red 뒤에만 돌기 때문이다. 그 사이에 `npm run check`와
`node tooling/generators/generate.mjs --check`는 실패하는 것이 정상이고 돌리지 않는다. 그 사이
단계가 돌리는 것은 프로파일의 계층 명령(`test.unit` · `test.integration` · `test.e2e`)뿐이다.
`npm run validate`는 그 사이에도 통과해야 한다(스키마와 선언을 `logic`이 함께 고친다). 게이트
문서는 생성되지 않는다(`generate.mjs`가 `workflows/`에서 `.yaml`만 읽는다).

**`cli.mjs` · `record-cli.mjs`는 불러오는 순간 실행되는 스크립트라 단위 테스트가 닿지 않는다.**
C8은 통합 계층의 red가 요구하고 `integration-implementation`이 넣는다.

### `logic-scaffold`가 만들 껍데기

테스트 파일이 `import` 해석에서 죽지 않게 export만 둔다.

| 파일 | export | 껍데기가 돌려주는 값 |
|---|---|---|
| `tooling/briefing/exemption.mjs` (새 파일) | `exemptPathsOf` | `[]` |
| 같다 | `exemptionTarget` | `null` |
| 같다 | `findExemption` | `null` |
| 같다 | `exemptLine` | `''` |
| 같다 | `refusalLine` | `''` |
| 같다 | `renderExemptionNotice` | `[]` |
| `tooling/briefing/tree.mjs` (있는 파일에 더한다) | `headFacts` | `{ topLevel: false, committed: [] }` |
| `tooling/briefing/record.mjs` (있는 파일에 더한다) | `applicabilityRecordNotice` | `[]` |

껍데기의 값은 전부 「면제하지 않는다 · 알리지 않는다」 쪽이다.

## test-plan

### 작업 단위별 responsibility

- W1: 선언을 모으고, 면제를 따질 조건이 섰는지 정하고, 변경 파일 · 프로파일 · HEAD의 사실로
  면제인지 아닌지와 그 까닭을 가리고, 그 줄을 만든다.
- W2: 저장소 최상위인지와 프로파일이 HEAD에 있는지를 실제 인덱스를 건드리지 않고 낸다.
- W3: 통합 · E2E의 해당 없음을 적었을 때 승인이 필요한지 · 있는지 · 면제인지를 줄로 만든다.
- W4: E2E 해당 없음의 승인을 말하는 안내에 면제 대상을 싣고, 세 자리에서 면제 · 까닭을 낸다.
- W5: 프로파일이 선언을 담을 수 있고 팩은 담을 수 없다. 이 저장소가 다섯 경로를 선언한다.
- W6: 계약 고정 역할이 E2E를 두 질문으로 가르고, 판정 역할이 면제 묶음을 받아 둘을 보고,
  게이트 문서가 사유 검사와 면제 조건을 말한다.
- W7: 면제 대상이 있을 때만 git을 부르고 결과를 붙인다. 기록 명령이 적은 뒤 알린다.
- W8: 생성물이 소스와 같다.
- W9: 결정 기록과 운영 · 어휘 · 프로파일 문서가 이 속성과 알림을 말한다.

### pureFunctions

| 모듈 | export | 입력 | 출력 | 오류 | 부수효과 |
|---|---|---|---|---|---|
| `tooling/briefing/exemption.mjs` | `exemptPathsOf` (새로) | 프로파일 문서 목록 | `string[]` (C2) | 던지지 않는다 | 없음 |
| 같다 | `exemptionTarget` (새로) | `{ profiles, evidence }` | `{ patterns }` 또는 `null` | 던지지 않는다 | 없음 |
| 같다 | `findExemption` (새로) | `{ patterns, profileFiles, changes, head }` 또는 없음 | C2의 표 | 던지지 않는다 | 없음 |
| 같다 | `exemptLine` · `refusalLine` (새로) | `findExemption`의 결과 | `string` | 던지지 않는다 | 없음 |
| 같다 | `renderExemptionNotice` (새로) | 결과, `judge` | `string[]` | 던지지 않는다 | 없음 |
| `tooling/briefing/record.mjs` | `applicabilityRecordNotice` (새로) | `{ kind, status, approval, howTo, finding }` | `string[]` (C4) | 던지지 않는다 | 없음 |
| `tooling/briefing/step.mjs` | `buildStepBriefing` | 지금과 같다 | 조건이 서면 `exemption` 키가 더해진다 (C5) | 지금과 같다 | 없음 |
| 같다 | `renderStepBriefing` | 브리핑 객체 | C5의 세 자리 | 던지지 않는다 | 없음 |

순수하지 않은 것 하나: `tooling/briefing/tree.mjs`의 `headFacts`(C3). git 프로세스를 띄운다. 이
저장소는 같은 파일의 `workingTreeSha` · `workingTreeChanges`를 단위 계층 파일에서 임시 저장소로
시험한다 — 같은 자리에서 같은 방식으로 본다.

### unit — `tooling/validators/contracts.test.mjs`

`exemptPathsOf` · `exemptionTarget`

- U1: `repository` 문서의 선언을 모으고 같은 값은 한 번만, 순서대로 남긴다. `domain` 문서의
  선언 · 배열이 아닌 선언 · 빈 문자열 · 문자열이 아닌 값은 빠진다. 없으면 `[]`. 던지지 않는다.
- U2: 마지막 `test.e2e.applicability`가 `not-applicable`이고 선언이 있으면 `{ patterns }`.
  마지막 값이 이긴다(`step`이 달라도). `null`인 경우 — `applicable`, 레코드 없음, `evidence`가
  없음 · `null`, 선언 없음, 선언이 `domain` 문서에만 있음.

`findExemption`

- U3: 변경이 전부 패턴 안 · 프로파일이 `committed`에 있고 변경에 없음 · `topLevel`이면
  `{ exempt: true, count, patterns, profileFiles }`. `count`는 중복을 뺀 수다.
- U4: C2의 표 2 – 10행을 하나씩(표로 돌린다). 각 `reason`과 `detail` · `files`가 맞다. 여러 줄
  `error`는 첫 줄만 남는다.
- U5: 순서 — 둘 이상이 걸리면 표에서 위에 있는 것이 난다(예: `changes.error`와 `head.error`가
  함께면 `changes-error`, 프로파일이 바뀌었고 선언 밖 파일도 있으면 `profile-changed`).
- U6: `exemption`이 없거나 `changes`가 없으면 `null`. 모양이 틀린 입력에 던지지 않는다.
- U7: 패턴이 프로파일 파일을 덮어도(`**` · `.agent-harness/**`) 프로파일이 변경에 있으면
  `profile-changed`다.
- U8: 패턴의 뜻 — `docs/**`는 `docs/a/b.md`에 맞고 `docsx/a.md`에 맞지 않는다. `README.md`는
  최상위에만 맞아 `tooling/README.md`만 바뀌면 `outside-files`다. 새로 생긴 경로
  (`newdir/x.js`)는 `outside-files`다.

문구

- U9: `exemptLine` · `refusalLine`이 C2의 글자와 같다(`reason` 아홉 전부). 선언 밖 파일이
  셋이면 셋을 잇고, 다섯이면 셋 뒤에 ` 외 2개`다. 대상이 아닌 결과에는 빈 문자열이다.
- U10: `renderExemptionNotice`가 C2의 줄과 `deepEqual`이다 — `judge`가 참이면 여섯 원소(빈 줄
  포함), 거짓이면 다섯. 면제가 아닌 결과와 `null`에는 `[]`. 제목에 `해당 없음 판정의 승인`이 없다.
- U11: `applicabilityRecordNotice`가 C4의 줄과 `deepEqual`이다 — 통합 · 승인 없음(네 원소),
  통합 · 승인 있음(세 원소), E2E · 면제(세 원소), E2E · 면제 아님 · 승인 없음(다섯 원소),
  `howTo` 없음(적는 법 줄이 없다). 통합 계층에는 `finding`을 줘도 까닭 줄이 없다.
- U12: `[]`인 경우 — `test.ui.applicability` · `status`가 `applicable` · 다른 kind · 인자 없음.

`headFacts` (임시 저장소. 기존 `treeRepo` 준비를 다시 쓴다)

- U13: 저장소 최상위에서 `topLevel`이 참, 하위 폴더를 `root`로 주면 거짓.
- U14: `committed`에 HEAD의 파일만 든다 — 작업 트리에서 고친 추적 파일은 들고, 추적되지 않는
  파일 · 무시되는 파일 · 없는 경로 · `../x`는 들지 않고 `error`도 아니다.
- U15: 첫 커밋 전이면 `committed`가 `[]`. git 저장소가 아니면 던지지 않고 `{ error }`이고
  `error`는 비어 있지 않고 줄바꿈이 없다(`GIT_CEILING_DIRECTORIES`를 건다 — 기존 테스트와 같다).
- U16: 부르기 전후의 `git status --porcelain`이 같다. 기존 `workingTreeSha` ·
  `workingTreeChanges` · `compareTree` 테스트를 고치지 않고 통과한다.

`buildStepBriefing` · `renderStepBriefing`

- U17: 선언한 `repository` 프로파일 · 마지막 E2E 판정이 `not-applicable`이면 `exemption`이
  `{ patterns }`와 `deepEqual`인 단계 — 해당 여부를 자기 증거로 선언한 단계, capability가
  `review`인 단계, 넘어가는 E2E 계층 단계.
- U18: `'exemption' in briefing`이 거짓인 경우 — 선언 없는 프로파일, 프로파일 없음, 선언이
  `domain` 문서에만 있음, E2E가 `applicable`, `evidence`를 넘기지 않음, 통합만 해당 없음인
  승인 묶음, 넘어가는 통합 계층 단계, 계층에 속하지 않는 단계(`documentation`), 「처음부터
  통과」로 넘어가는 E2E 단계.
- U19: 실제 `workflows/*.yaml`의 `change` · `bugfix` · `change-light` · `review` 흐름마다, 두
  계층이 해당 없음인 증거와 선언한 프로파일로 `exemption`이 있는 단계의 집합이 「판정을 남기는
  단계(있으면) · capability가 `review`인 단계 · E2E 계층 단계」와 같다.
- U20: 면제(`changes` · `head` · `profileFiles`를 손으로 채운 브리핑)이고 E2E만 해당 없음이면,
  판정 단계의 출력에 `해당 없음 판정의 승인`이 없고 C2의 묶음이 있다. 자리는 머리 뒤, 계약
  이탈 묶음과 `넘어간다` · `계약이 있는 곳` 앞이다. `review`가 아닌 단계에는 「판정 단계다」
  줄이 없다.
- U21: 통합도 해당 없음이면 승인 묶음의 제목이 `해당 없음 판정의 승인  (integration 계층)`이고
  ⚠ 줄이 `integration 계층의 해당 없음은`으로 이어지며, 그 묶음 바로 뒤에 면제 묶음이 온다.
  승인 기록이 있어도 면제 묶음은 그대로 나온다.
- U22: 면제 아님이면 출력에서 `refusalLine` 한 줄을 뺀 것이 `exemption` 키를 지운 브리핑의
  출력과 **같은 문자열**이다. 그 한 줄은 승인 묶음의 마지막 줄(✓ 줄 또는 적는 법 줄) 바로
  아래에 공백 둘로 들여 나온다. 면제 묶음의 제목은 없다.
- U23: 넘어가는 E2E 단계 — 면제면 「넘어간다」 묶음이 C5의 네 줄과 같고 `사람의 승인 기록`이
  없다(그 앞의 면제 묶음은 U20이 본다). 면제 아님이면 지금의 줄 뒤에 까닭 한 줄이다. 넘어가는
  통합 단계에 `exemption`을 손으로 실으면 C5의 표대로다 — 면제 아님이면 출력 전체가 키를 지운
  브리핑의 출력과 같은 문자열이고(그 단계에는 승인 묶음도 E2E의 「넘어간다」 묶음도 없다),
  면제면 통합 계층의 「넘어간다」 묶음(⚠ · 적는 법 줄 포함)이 그대로다. 이 절이 단언하는 것은
  이 둘뿐이다 — 면제일 때 그 단계에 면제 묶음이 더해지는 것(C5 표의 둘째 행)은 단언하지 않는다.
  면제 묶음이 나는 것은 U20 · U21(판정 단계)이 보고, 실제
  흐름에서 넘어가는 통합 단계에 키가 실리지 않는 것은 U18이 본다.
- U24: 두 절이다. (가) `renderStepBriefing` — `exemption`이 `{ patterns }`뿐이거나 `changes`가
  없는 브리핑의 출력이, 같은 브리핑에서 `exemption` 키를 지운 것의 출력과 같은 문자열이다(판정
  역할 · 판정을 남기는 단계 · 넘어가는 E2E 단계). (나) `buildStepBriefing` — 같은 흐름 · 단계 ·
  증거(E2E만 해당 없음, 판정 역할 단계)로 두 브리핑을 만들어 견준다. 하나는 선언한
  `repository` 프로파일로, 다른 하나는 그 프로파일에서 `e2eExemptPaths`만 뺀 프로파일로 만든다.
  둘은 `deepEqual`이 **아니고**, 앞의 것에서 `exemption` 키를 지우면 뒤의 것과 `deepEqual`이다 —
  선언이 브리핑에서 바꾸는 것은 `exemption` 키 하나다.

스키마 · 선언

- U25: 프로파일 스키마가 `e2eExemptPaths: ['a/**']`를 받고, 빈 배열 · 빈 문자열 · 문자열이
  아닌 값 · 같은 값 둘을 거절한다. `testing.layers.e2e` 아래에 적은 것을 거절한다. 속성이 없는
  프로파일은 그대로 통과하고 `schemaVersion`의 `const`는 1이다.
- U26: 팩 목록 스키마가 팩 안의 `e2eExemptPaths`와 `base` 안의 `e2eExemptPaths`를 거절한다.
- U27: 이 저장소의 `.agent-harness/profile.yaml`의 선언이 C7의 다섯과 순서까지 같다.
  `capabilities`로 시작하는 것이 없다.
- U28 (선언이 낡는 것을 막는다): 이 저장소의 선언 패턴 가운데 아래 어느 경로에도 맞는 것이
  없다 — ① `tooling/generators/generate.mjs`에서 상대 `import`를 따라 닿는 모든 `.mjs` 파일
  (테스트가 `from '…'` 줄을 읽어 닫힘을 구한다), ② `tooling/generators/`의 `.json` 셋, ③ 생성기
  입력의 표본 `capabilities/x/capability.yaml` · `capabilities/x/agents/a.md` · `workflows/x.yaml` ·
  `packs/packs.yaml` · `packs/skills/x/SKILL.md` · `packages/orchestrator/orchestrator.yaml` ·
  `packages/boundary-contracts/x/SKILL.md`, ④ 프로파일의 E2E `filePatterns`에 맞는 실제 파일,
  ⑤ 그 E2E 파일의 `read(` · `exists(` 호출에 적힌 경로의 글자 부분(`${` 앞까지)과 거기에
  `x`를 붙인 것, ⑥ `.agent-harness/profile.yaml`.
- U29: `tooling/setup/init.mjs`의 `skeleton(…)` 결과에 `e2eExemptPaths`가 없다.

역할 · 게이트 문서의 소스

- U30: `capabilities/specification/agents/spec.md`가 C6의 E2E 문장 여섯을 이 순서로 담고, 질문
  둘이 `1.` · `2.`로 시작하고, 그 묶음이 통합 계층의 맺음 문장 뒤 · 승인 문단의 첫 문장 앞에
  있다. 예외 문단이 승인 문단 뒤에 있다. 기존 ADR-0072 묶음의 테스트 일곱은 **고치지 않고**
  통과한다(게이트 표 테스트 하나만 U32가 고친다).
- U31: `capabilities/review/agents/review.md`가 C6의 네 문장을 이 순서로 담고, 그 자리가
  `test.e2e.result` 항목 뒤 · 「4. 넘겨받은 기록에」 앞이다. 백틱 친 `specification`이 없다.
- U32 (**기존 테스트를 고친다**): 「게이트 표에 통합 해당 없음 사유를 질문에 대조하는 행이 하나
  더해진다」의 자료 행 수를 5에서 7로, 넷째 행의 기대 글자를 C6의 새 `e2e` 행으로 바꾸고,
  여섯째 · 일곱째 행이 C6의 글자와 같은지를 더한다. 첫 세 행과 다섯째 행의 단언은 그대로다.
  이 계약이 그 행을 바꾸므로 고치는 것이다 — 그 밖의 기존 단언은 고치지 않는다.
- U33: 게이트 문서 본문이 C6의 문단 첫 문장과 「`integration`에는 면제가 없다.」를 담는다. 기존
  「화면 계층의 해당 없음에는 승인을 요구하지 않는다 …」 테스트가 그대로 통과한다.
- U34: `workflows/change-light.yaml`의 `description`(공백을 접은 것)이 지금 글자와 같다 — 다섯
  문장 전부. `workflows/*.yaml`에서 `approval-record`를 전이 조건으로 둔 곳이 `change-light`의
  `review`와 `rollout`의 `apply` 둘뿐이다.

red 기대 (`unit-red`, 껍데기 뒤 · `logic` 앞). 실패는 전부 **단언 실패**여야 한다. 없는 export로
파일이 통째로 죽으면 red가 아니라 껍데기의 결함이다.

| 테스트 | 기대 | 까닭 |
|---|---|---|
| U1 · U2의 `{ patterns }` 쪽 · U3 · U4 · U5 · U7 · U8 | 실패 | 껍데기가 `[]` · `null`을 낸다 |
| U9 · U10 · U11 | 실패 | 껍데기가 `''` · `[]`를 낸다 |
| U13의 참 쪽 · U14의 「든다」 쪽 · U15의 `{ error }` | 실패 | 껍데기가 `{ topLevel: false, committed: [] }`를 낸다 |
| U17 · U19 · U20 · U21 · U22 · U23의 넘어가는 E2E 단계 두 절 | 실패 | `step.mjs`가 아직 싣지도 내지도 않는다 |
| U24 (나)의 「`deepEqual`이 아니다」 | 실패 | 껍데기 뒤의 `step.mjs`는 선언이 있어도 `exemption`을 싣지 않아 두 브리핑이 같다. (나)를 테스트 하나로 두면 그 테스트가 실패로 센다 |
| U25의 「받는다」 쪽 · U27 | 실패 | 스키마와 선언이 아직 없다 |
| U30 · U31 · U32 · U33 | 실패 | 문장이 아직 없다 |
| U6 · U12 · U16 · U18 · U23의 넘어가는 통합 단계 절(면제 아님의 같은 문자열 · 면제의 「넘어간다」 묶음 그대로 — 면제 묶음이 더해지는 것은 단언하지 않는다) · U24 (가) · U26 · U28 · U29 · U34와 위 테스트들의 「없음」 쪽(U24 (나)의 「지우면 같다」 포함) | 통과 | 없음 · 그대로를 보는 단언이라 껍데기로도 선다(지금의 렌더는 `exemption`을 보지 않는다). red의 근거로 세지 않는다 — 회귀를 막는 테스트다. U28은 선언이 생기기 전에는 볼 패턴이 없어 통과한다 |

### ui

해당 없음. 화면이 없고 프로파일에 `test.ui` 명령과 `testing.layers.ui`가 없다. 컴포넌트 ·
상태 · 상호작용 · test-id가 없다.

### integration — `tooling/validators/generation-failure.test.mjs`

경계: 증거 파일 · 프로파일 파일 → `cli.mjs` · `record-cli.mjs` 프로세스(인자 해석 · 증거 ·
프로파일 읽기 · 조립) → git 프로세스 → 렌더 → 표준 출력과 종료 코드. 단위 테스트는 손으로 채운
`changes` · `head` · `profileFiles`를 넣는다. **git을 부를지 · 어느 폴더에서 부르는지 · 프로파일
경로가 저장소 기준으로 옳게 풀리는지 · 결과가 출력까지 닿는지 · 종료 코드와 증거 파일이
그대로인지**는 이 경계에서만 보인다.

준비: 그 파일의 기존 준비(`evidenceRepo` · `evidenceText` · `stepAt` · `recordAt` · `git` ·
`CLI_ENV`)를 다시 쓴다. 임시 폴더(실제 경로로 푼 것)에 `.agent-harness/profile.yaml`
(`id` · `kind: repository` · `packs: []` · `e2eExemptPaths: ["docs/**", "tooling/briefing/**"]`),
`.gitignore`(`.harness/`), `docs/a.md`, `src/a.js`, `.harness/runs/r1/evidence.yaml`을 두고 git
저장소로 만들어 한 번 커밋한다. 증거의 기본은 통합 `applicable` · E2E `not-applicable`(둘 다
`step: specification`)이다. 「선언 안만 고친다」는 `docs/a.md`를 고치고 `tooling/briefing/n.mjs`를
새로 두는 것이다(변경 파일 2개). 번호는 그 파일의 마지막(I69) 뒤를 잇는다.

- I70 (기준 2): 선언 안만 고친 뒤 `change review`. 종료 코드 0. 표준 출력에
  `해당 없음 판정의 승인`이 없고, 면제 묶음 다섯 줄이 C2의 글자와 같다(`바뀐 파일 2개`,
  `선언  e2eExemptPaths: docs/** · tooling/briefing/**   ←  .agent-harness/profile.yaml`, 마지막이
  「판정 단계다」 줄). `change specification`에는 같은 묶음이 「판정 단계다」 줄 없이 네 줄이다.
- I71 (기준 2): 같은 상태에서 `change`의 `e2e-design` · `e2e-red` · `e2e-implementation` ·
  `e2e-green`마다 「넘어간다」 묶음이 C5의 네 줄이고 `사람의 승인 기록`이 없으며, 그 앞에 면제
  묶음이 「판정 단계다」 줄 없이 있다(C5 표의 둘째 행). 돌리기 전후의
  `evidence.yaml`이 바이트로 같고, `--strict`를 붙인 종료 코드가 붙이지 않은 것과 같다.
- I72 (기준 3 — 선언 밖): 선언 안에 더해 `src/a.js`를 고치고 `newdir/b.js`를 새로 둔다.
  `change review` · `change specification`의 승인 묶음이 지금의 세 줄(제목 · ⚠ · 적는 법)
  그대로이고 넷째 줄이 `  e2e 계층의 승인을 면제하지 않았다 — 선언 밖의 파일이 바뀌었다: newdir/b.js · src/a.js (ADR-0081)`
  이다. 면제 묶음의 제목이 없다. 그 넷째 줄을 뺀 표준 출력이, 같은 폴더에서 프로파일의
  `e2eExemptPaths`를 지워 커밋한 뒤 같은 변경으로 낸 출력과 **같은 문자열**이다. `e2e-design`의
  「넘어간다」 묶음도 지금의 줄 뒤에 같은 까닭 줄이 온다.
- I73 (기준 3 — 프로파일): 선언 안만 고치고 프로파일에 주석 한 줄을 더하면 까닭이
  `프로파일이 바뀌었다: .agent-harness/profile.yaml`이다. 선언이 `.agent-harness/**`를 담아도
  그렇다. `.gitignore`가 `.agent-harness/`를 무시해 프로파일이 커밋되지 않은 저장소에서는
  `프로파일이 HEAD에 없다: .agent-harness/profile.yaml`이다.
- I74 (기준 3 — 대조하지 못함): git 저장소가 아닌 폴더에서 까닭이
  `작업 트리의 변경을 구하지 못했다: `로 시작하고 뒤에 글자가 있으며 종료 코드 0이다. 깨끗한
  작업 트리에서는 `바뀐 파일이 없다 — 이미 커밋된 변경은 대조하지 못한다`다. 저장소의 하위
  폴더에 프로파일과 증거를 둔 경우(`<저장소>/pkg/.agent-harness/profile.yaml`)에는
  `증거를 찾는 폴더가 저장소 최상위가 아니다 — 폴더 밖의 변경을 보지 못한다`다. 세 경우 모두
  승인 묶음의 첫 세 줄이 지금 그대로다.
- I75 (기준 3 — 팩 · 저장소 프로파일이 아닌 선언): 프로파일의 `kind`를 `domain`으로 적고 같은
  선언을 둔 폴더에서, 선언 안만 고친 `change review`의 출력에 면제 묶음도 까닭 줄도 없고 승인
  묶음이 지금의 세 줄이다.
- I76 (기준 1 — 안내): 선언이 **없는** 프로파일로, 증거 셋(E2E만 해당 없음 · 둘 다 해당 없음 ·
  둘 다 해당 없음 + 승인)과 단계 다섯(`specification` · `e2e-design` · `review` ·
  `documentation` · `final-verification`)마다, 표준 출력과 종료 코드가 세 상태(깨끗한 저장소 ·
  아무 파일이나 고친 저장소 · git 저장소가 아닌 같은 내용의 폴더)에서 **같다.** 어느 출력에도
  `ADR-0081` · `면제`가 없다. 지금의 줄 자체는 I19 – I21 · I24가 이미 글자로 고정하고 있고
  고치지 않고 통과한다.
- I77 (기준 1 — 기록): 선언이 없는 프로파일로 `test.unit.result` · `test.ui.applicability
  not-applicable` · `test.e2e.applicability applicable` · `approval-record granted`를 적은 표준
  출력이 `적었다 — <경로>  (<n>번째)` 줄과 레코드 블록뿐이다(문자열 전체를 견준다). I55가 그대로
  통과한다.
- I78 (기준 4 — 통합): 선언 유무와 무관하게 `change specification test.integration.applicability
  not-applicable`을 적으면 종료 코드 0이고, 표준 출력이 지금의 줄 뒤에 C4의 네 줄(빈 줄 ·
  알림 · ⚠ · 적는 법)로 끝난다. 적는 법 줄은 ``  적는 법  npm run record -- change specification approval-record granted --summary "<누가 언제 승인했나>" --artifact <경로> --profile <준 경로> --run <준 id>``
  이고, 같은 실행의 `change specification` 안내가 낸 적는 법 줄과 `적는 법` 뒤의 글자가 같다.
  승인을 적은 뒤 다시 적으면 ⚠ · 적는 법 대신 ✓ 한 줄이다. `--dry-run`도 같은 알림을 내고 증거
  파일을 만들지 않는다. 거절되는 호출(원본 경로 없음)에는 알림이 없고 종료 코드 1이 그대로다.
- I79 (기준 4 — E2E, 선언 없음): `test.e2e.applicability not-applicable`을 적으면 알림 줄의
  계층이 `e2e`이고 까닭 줄이 없다.
- I80 (기준 4 — E2E, 면제): 선언한 저장소에서 선언 안만 고친 뒤 적으면 종료 코드 0이고 표준
  출력이 C4의 면제 두 줄(빈 줄 뒤)로 끝나며 `approval-record`라는 글자가 없다. 증거 파일의
  마지막 레코드의 키가 `kind · status · step · workflow · summary · artifact · producedBy`뿐이다 —
  면제가 적히지 않는다.
- I81 (기준 4 — E2E, 면제 아님): 선언 밖 파일을 고친 뒤 적으면 C4의 승인 줄 뒤에 까닭 줄이
  오고 종료 코드 0이다. git 저장소가 아닌 폴더에서도 종료 코드 0이고 까닭이
  `작업 트리의 변경을 구하지 못했다: `로 시작한다.
- I82 (기록과 안내가 같은 판정을 낸다): I80의 상태에서 곧바로 낸 `change review` 안내가 면제
  묶음을 내고, 그 뒤 `src/a.js`를 고치고 다시 낸 안내는 승인 묶음과 까닭 줄을 낸다 — 기록할
  때의 면제가 뒤의 변경으로 풀린다.
- I83 (`change-light`): 두 계층이 해당 없음(`workflow: change-light`)이고 선언 안만 고친
  `change-light review`의 출력에 `해당 없음 판정의 승인  (integration 계층)`과
  `  ⚠ 사람의 승인 기록이 없다 — integration 계층의 해당 없음은 approval-record = granted가 있어야 판정을 통과한다`
  가 있고, 그 묶음 뒤에 면제 묶음이 온다. `expect  approval-record = granted  (from: specification)`
  줄과 그 아래 `⚠ 없다`가 지금 그대로 있다.
- I84 (다른 흐름): 같은 상태에서 `bugfix e2e-red`의 「넘어간다」 묶음과 `bugfix review` ·
  `review review`의 면제 묶음이 난다. `review` 흐름에는 `specification` 단계가 없다 — 레코드의
  `step`을 그 흐름의 단계로 적거나 「대조될 수 없는 레코드」 줄이 함께 나오는 것을 받아들인다
  (I15의 선례. 종료 코드는 `--strict` 없이 0이다).
- I85 (소비 저장소로 낸 역할 문서): 임시 폴더로 생성기를 돌리면(`--into`, 팩 없음) 종료 코드
  0이고, 낸 `.claude/agents/spec.md`가 C6의 E2E 머리 문장과 `e2eExemptPaths`를,
  `.claude/agents/review.md`가 C6의 첫 문장을 담는다(I10과 같은 준비).

red 기대 (`integration-red`). 이 단계는 `logic` · `unit-green` 뒤에 온다. 그때 `step.mjs`는
`exemption`을 싣지만 `cli.mjs`가 git을 부르지 않아 `changes`가 없고, `record-cli.mjs`는 알림을
내지 않는다.

| 테스트 | 기대 | 까닭 |
|---|---|---|
| I70 · I71 · I83 · I84 | 실패 | 면제 줄이 없고 지금의 승인 줄이 나온다 |
| I72 · I73 · I74의 까닭 줄 단언 | 실패 | 까닭 줄이 없다 |
| I78 · I79 · I80 · I81 · I82 | 실패 | 기록 명령이 알리지 않는다 |
| I75 · I76 · I77 | 통과 | 없음 · 그대로를 보는 회귀 테스트다. red의 근거로 세지 않는다 |
| I71의 증거 파일 · `--strict` 단언, I74의 첫 세 줄 단언, I78의 거절 호출 단언, I80의 증거 파일 키 단언 | 통과 | 그대로를 보는 단언이다. 테스트를 따로 두면 통과로 세고, 같은 테스트에 두면 그 테스트는 위 행대로 실패한다 |
| I85 | 통과 | 소스를 `logic`이 이미 고쳤다. 회귀 테스트이고 red의 근거로 세지 않는다 |

`integration-implementation`이 C8을 넣으면 전부 통과한다. 기대값(C2 · C4 · C5의 글자)을 고쳐
통과시키지 않는다.

### e2e — `tooling/validators/mirror.e2e.test.mjs`

시작점: 이 저장소에서 계약 고정 역할 · 판정 역할로 불리는 에이전트. 둘 다 **커밋된 생성물**을
읽는다. 생성기도 명령도 돌리지 않는 것이 이 파일의 규칙이다. 번호는 E14 뒤를 잇는다.

- E15: 커밋된 `.claude/agents/spec.md`가 C6의 E2E 문장 여섯을 이 순서로 담고, 그 묶음이 통합
  계층의 맺음 문장 뒤 · 승인 문단의 첫 문장 앞에 있으며, 예외 문단의 첫 문장(「**E2E의 해당
  없음에는 예외가 하나 있습니다** (ADR-0081).」)이 승인 문단 뒤에 있다. E2가 그대로 통과한다.
- E16: 커밋된 `.claude/agents/review.md`가 C6의 네 문장을 이 순서로 담는다. E5 · E6 · E7이
  그대로 통과한다(앞머리에 쓰기 도구 · `memory` 줄이 생기지 않는다).

red 기대 (`e2e-red`): 둘 다 실패한다 — 소스는 `logic`이 고쳤지만 생성물이 아직 옛것이다.
단언 실패다. `e2e-implementation`이 `npm run generate`를 돌리면 통과한다. 그 뒤
`node tooling/generators/generate.mjs --check`가 0으로 끝난다.

### layers

| 계층 | 판정 | 사유 |
|---|---|---|
| unit | required | 면제 판정 · 문구 · HEAD의 사실 · 브리핑의 세 자리 · 스키마가 새로 생기는 동작 변경이다 |
| ui | not-applicable | 화면 없음. 프로파일에 `test.ui` 명령과 계층 선언이 없고 `packs: []`다 |
| integration | required | 아래 「통합 계층의 판정」 — 두 질문이 모두 참이다 |
| e2e | required | 아래 「E2E 계층의 판정」 — 두 질문이 모두 참이다 |

증거로 남기는 값은 `ui` not-applicable · `integration` applicable · `e2e` applicable이다. 승인이
필요한 판정이 없다. **이 실행은 자기가 만드는 면제를 쓰지 않는다** — E2E가 해당 있음이고, 이
실행은 프로파일을 고치므로 면제 규칙으로도 대상이 아니다.

#### 통합 계층의 판정 — 두 질문 (ADR-0072)

**Q1. 수용 기준의 관찰 지점이 둘 이상의 실제 모듈 또는 프로세스 경계를 지난 뒤에 있고,
unit · ui 테스트가 그 경로를 보지 못하는가 — 참.**

- 기준 1 – 4의 관찰 지점은 `npm run step` · `npm run record`의 표준 출력과 종료 코드다. 그 앞에
  입구 프로세스(인자 해석 → `load.mjs`의 증거 · 프로파일 읽기 → 조립) → git 자식 프로세스 →
  렌더가 있다.
- 단위 계층은 그 경로를 보지 못한다. `tooling/briefing/cli.mjs`(159행)와 `record-cli.mjs`
  (199행)를 끝까지 읽었다 — 둘 다 불러오면 곧바로 실행되고 `process.exit`를 부르며 export가 없다.
- 그 경로가 결과를 가른다. 프로파일 경로를 저장소 기준으로 푸는 것 · git을 부르는 조건 ·
  넘기는 폴더(C8)가 틀리면 단위 테스트는 전부 통과하면서 면제가 서지 않거나, 선언 없는
  저장소에서 git이 돈다.

**Q2. 프로파일이 통합 계층에 배정한 파일이 이 변경이 바꾸는 값 · 동작을 이미 단언하는가 — 참.**

- 배정된 파일은 `tooling/validators/generation-failure.test.mjs` 하나다
  (`.agent-harness/profile.yaml`의 `testing.layers.integration.filePatterns`). 수동 절차는 없다.
- 그 파일의 테스트 이름을 전부 뽑았다(`^test(`, I1 – I69). I19 – I21 · I24 · I25 · I48 · I49가
  승인 묶음과 「넘어간다」 묶음의 줄을 글자로 단언하고, I55가 기록 명령의 표준 출력 전체를
  단언한다. 이 변경은 바로 그 줄이 나오는 자리를 가른다. 선언 없는 프로파일에서는 그 단언들이
  고치지 않고 통과해야 한다.

#### E2E 계층의 판정 — 이 변경이 적는 두 질문으로 본다

조건은 아직 역할 문서에 없지만 이 변경이 고정하는 것이 그 조건이므로 같은 꼴로 답한다.

**Q1. 수용 기준의 관찰 지점이 사용자가 시작하는 자리부터 최종 결과까지 간 끝에 있고, unit ·
ui · integration 테스트가 그 끝을 보지 못하는가 — 참.**

- 기준 5 · 8의 관찰 지점은 이 저장소에 커밋된 생성물이다 — 계약 고정 역할 · 판정 역할로
  불리는 에이전트가 실제로 읽는 `.claude/agents/spec.md` · `.claude/agents/review.md`.
- 단위 계층은 소스(`capabilities/…/agents/*.md`)를 읽고, 통합 계층은 임시 폴더로 낸 것을
  읽는다(I85). 커밋된 생성물이 소스를 따라왔는지는 어느 쪽도 보지 않는다.

**Q2. 프로파일이 E2E 계층에 배정한 파일이 이 변경이 바꾸는 값 · 동작을 이미 단언하거나, 그것이
읽는 입력이 이 변경으로 달라지는가 — 참.**

- 배정된 파일은 `tooling/validators/mirror.e2e.test.mjs` 하나다(`tooling/validators/*.e2e.test.mjs`).
  끝까지 읽었다(235행). E2가 `.claude/agents/spec.md`의 통합 계층 문단과 승인 문단의 순서를,
  E5 · E6이 `.claude/agents/review.md`의 앞머리와 본문 문장을 단언한다.
- 그 두 파일이 이 변경으로 달라진다 — `logic`이 소스 둘을 고치고 `e2e-implementation`이 다시 낸다.

### targets

프로파일의 어느 계층도 `commands.<key>.targets`를 선언하지 않았다. 계층마다 명령이 하나다:
`test.unit` · `test.integration` · `test.e2e`.

### 수용 기준과의 대응

| 수용 기준 | 확인 |
|---|---|
| 1. 선언이 없으면 바이트로 같다 | U18 · U24 · I76 · I77과, 고치지 않고 통과하는 I19 – I21 · I24 · I55. 기록 명령은 「가정과 미해결」 1번의 범위 |
| 2. 면제 줄 · 근거 · 넘김 줄 · 증거에 적지 않음 | U3 · U10 · U17 · U20 · U21 · U23 · I70 · I71 · I80 |
| 3. 승인 요구가 그대로인 경우들 | U4 · U5 · U7 · U8 · U22 · I72 · I73 · I74 · I75. 팩의 선언은 U1 · U2 · U18 · U26 |
| 4. 기록 명령의 알림과 종료 코드 | U11 · U12 · I78 – I82 |
| 5. 역할 · 게이트 문서 · `change-light` 문장 | U30 – U34 · I85 · E15 · E16 |
| 6. 이 저장소의 선언과 근거 | U27 · U28, C7의 표 |
| 7. ADR-0081 · README · 문서 | 문서화 단계. README의 ADR 행은 `npm run validate`(ADR 색인 대조), 나머지는 판정이 읽는다 |
| 8. 생성물이 소스와 같다 | E15 · E16, `generate.mjs --check`가 0. 생성 시점은 「어느 단계가 어느 파일을 고치는가」 |
| 9. 코드 규칙 | 판정이 diff를 읽는다. 업체 이름은 `npm run validate`, 이웃 capability id는 U31과 E11 · E13 |

## documentation-impact

판정: **required**. 프로파일 계약에 속성이 생기고, 게이트의 통과 조건 · 단계 안내와 기록
명령이 내는 것 · 역할의 판정 기준이 바뀐다. 문서화 단계는 아래 표만 따른다 — 고칠 곳을 스스로
정하지 않는다. 어느 테스트도 이 문서들의 글자를 보지 않는다. 있는 문장을 지우지 않고 더한다
(다른 테스트가 글자를 보는 문장이 섞여 있다).

| 문서 | 어느 곳을 무엇에 맞추는가 |
|---|---|
| `docs/adr/0081-e2e-exempt-paths.md` | **새로 쓴다.** 내용 요구는 아래 「ADR-0081이 담을 것」 |
| `README.md` | ① 「결정 기록」 표에 0081 행을 ADR-0080 행 바로 뒤에 더한다(없으면 검증기가 막는다 — ADR 파일과 같은 단계에서 함께). ② 「테스트 계층」 표의 E2E 행 「생략 조건」 칸 끝에 「프로파일이 선언한 경로 안의 변경이면 승인을 면제합니다(ADR-0081).」를 더한다. Integration 행은 그대로다 |
| `docs/operations.md` | ① 1.1절 「`change-light`는 `change`의 축소판이지 예외가 아니다」 문단 끝에 한 문장 — E2E 해당 없음의 승인 면제는 이 흐름의 전이 조건을 바꾸지 않는다, 통합 계층의 해당 없음에 승인이 그대로 필요하다(ADR-0081). ② 1.3절 「6번 — 층을 합치지 않았나」의 「integration·e2e를 생략하려면 **사유와 승인**이 있어야 한다.」 뒤에 한 문장 — E2E는 프로파일이 선언한 경로 안의 변경이면 승인을 면제한다. ③ 1.3.1절에서 「통합 계층을 해당 없음으로 판정했는데 …(ADR-0073)」 문단 뒤에 새 문단 — 선언이 있는 프로파일에서 안내의 세 자리가 면제 또는 면제하지 않은 까닭을 말한다는 것, 면제의 조건 다섯(C2의 3 – 10행을 사람의 말로: 저장소 최상위 · 프로파일이 HEAD에 있고 그대로 · 변경이 1개 이상 · 전부 선언 안), 작업 트리와 HEAD만 견준다는 것, 판정 단계의 묶음을 판정 역할에게 넘긴다는 것, 증거로 적지 않는다는 것. ④ 1.4.2절 「`--dry-run`을 주면 …」 문단 뒤에 새 문단 — 기록 명령이 통합 · E2E의 해당 없음을 적으면 승인이 필요한지 · 있는지 · 면제인지를 같은 출력에서 알린다는 것, 종료 코드는 그대로라는 것, 기록할 때의 면제는 그때의 작업 트리 기준이고 판정 단계의 안내가 다시 대조한다는 것 |
| `docs/vocabulary.md` | 3절에서 「**계층은 전부 필수다.** …(ADR-0038).」 문단 뒤에 한 문단 — 통합 · E2E의 `not-applicable`에는 `approval-record: granted`가 함께 있어야 하고, E2E는 프로파일의 `e2eExemptPaths` 안의 변경이면 면제된다는 것, 면제는 증거로 적지 않는다는 것(새 kind도 새 status도 없다), ADR-0066 · ADR-0081. 증거 표의 행은 고치지 않는다 |
| `docs/consumer-profile.md` | ① 「무엇을 제공하는가」 표에 `testing.layers` 행 바로 뒤로 `e2eExemptPaths` 행 — 뜻, 선택 속성, 팩은 선언할 수 없다, ADR-0081. ② 「계층별 라이브러리 우선순위」 절 뒤에 새 절 「E2E가 볼 것이 없는 경로」 — 무엇을 적는가(이 경로만 바꾼 변경은 E2E 계층이 볼 것이 없다), 적으면 안 되는 것(E2E 테스트 파일, 그 테스트가 읽는 입력, 앱 소스, 생성기 · 빌드의 입력), 패턴의 글자(`*` · `?` · `**` — ADR-0073), 면제되지 않는 경우(C2의 표를 사람의 말로), 이 파일을 고친 변경은 면제되지 않는다는 것, 프로파일이 저장소 최상위의 `.agent-harness/`에 있고 커밋돼 있어야 한다는 것, 선언을 넓히는 것은 그 저장소의 리뷰가 본다는 것, `schemaVersion`은 그대로라는 것, 하네스 자신의 선언 다섯을 예로 |
| `docs/adr/0038-layer-applicability.md` | 머리말의 「- 보탬: ADR-0072 — …」 줄 바로 아래에 한 줄: `- 보탬: ADR-0081 — E2E 계층의 해당 여부를 가르는 질문 둘을 적고, 프로파일이 선언한 경로 안의 변경에는 E2E 해당 없음의 승인을 면제한다. 누가 판정하는지는 그대로다` |
| `docs/adr/0066-approval-surfaced-early.md` | 마지막 「이어지는 결정: ADR-0075가 …」 줄 아래에 빈 줄을 두고 한 줄: `이어지는 결정: ADR-0081이 E2E 계층의 해당 없음 가운데 프로파일이 선언한 경로 안의 변경에는 승인을 요구하지 않기로 하고, 기록 명령이 판정을 적는 순간 승인 요구를 알린다.` |
| `docs/adr/0072-integration-applicability-condition.md` | 「## 다시 볼 조건」의 셋째 항목 바로 아래에 그 항목에 이어지는 줄(두 칸 들여쓰기)로: `ADR-0081이 이 조건의 뒷절(E2E 계층의 조건)에 답한다. 셋째 질문은 열려 있다.` |
| `docs/adr/0073-applicability-cross-check.md` | 「## 이 결정이 다루지 않는 것」의 「E2E 계층의 대조. …」 항목 바로 아래에 이어지는 줄로: `ADR-0081이 E2E 계층의 조건을 적고, 프로파일이 선언한 경로와 변경을 같은 수단으로 대조한다.` |

ADR 넷은 **더한 줄만 있고 지운 줄이 없다**(`git diff --numstat`의 삭제 수 0). ADR-0070 ·
ADR-0075 · ADR-0078은 고치지 않는다 — 관계는 ADR-0081이 적는다.

### ADR-0081이 담을 것

머리말은 기존 ADR의 모양이다(상태: 채택 · 날짜: 2026-12-11 · 다루는 축: 프로파일 계약 ·
테스트 증거 게이트 · 단계 안내 · 기록 명령 · 관련: ADR-0027 · ADR-0038 · ADR-0066 · ADR-0070 ·
ADR-0072 · ADR-0073 · ADR-0075). 커밋되지 않는 폴더(`.harness/`)의 경로를 읽을 곳으로 가리키지
않는다 — 필요한 내용은 본문에 담는다. 이 계약 문서는 가리켜도 된다.

| 절 | 담아야 하는 것 |
|---|---|
| `## 맥락` | E2E 계층에 해당 여부의 기준이 없었다는 것(ADR-0072가 넣지 않았고 ADR-0073이 대조하지 않았다). 판정 11건이 한 물음으로 갈렸고 해당 없음 3건의 승인이 같은 근거에 같은 답이었다는 것. 승인 알림이 판정을 적는 순간에는 없었다는 것. `change`에서 승인은 규약이라는 것 |
| `## 결정` | 2026-12-11에 저장소 소유자가 B + D + F를 골랐고 **이유는 받지 않았다**는 것. 함께 정해진 딸린 결정 셋. 그 아래에 이 계약이 정한 것을 「계약이 정했다」고 밝혀 적는다: (1) 질문 둘의 글자와 선언과의 앞뒤 · 수동 절차만 있는 계층에서 읽는 법(D11 · C6). (2) 속성의 이름과 자리, 팩은 거절 · 무시, `schemaVersion` 그대로, 뼈대에 넣지 않음(D1 – D4). (3) 면제의 조건과 순서(C2의 표), 프로파일이 HEAD에 있어야 한다는 것 · 최상위가 아니면 면제하지 않는다는 것(D5 – D8). (4) 안내의 세 자리와 까닭 줄, 증거로 적지 않음(D9 · D10 · C5). (5) 기록 명령의 알림(C4 · D13). (6) 게이트 문서의 행 셋과 판정 역할이 보는 둘. (7) 흐름 선언을 바꾸지 않는 까닭(D12). (8) 이 저장소의 선언 다섯과 경로마다의 확인(C7의 표를 옮긴다) |
| `## 버린 대안` | 「결정에서 넘어온 것」의 표 — A · C 단독 · E · G, 그리고 선택지 문서가 넣지 않은 넷. 득실은 선택지를 정리한 문서의 것이고 소유자가 든 이유가 아니라고 밝힌다. 이 계약이 버린 것도 적는다: 속성을 `testing.layers.e2e` 아래에 두는 것(D1), 프로파일이 변경에 없는 것만 보는 것(D6), 폴더 밖 변경을 보지 않는 것(D7), 면제를 증거로 적는 것 |
| `## 대가` | 잃는 안전장치 넷(「결정에서 넘어온 것」). 더해서: 면제를 가리는 코드가 이 저장소의 선언 안에 있다(C7). 작업 트리와 HEAD만 견주어 이미 커밋된 변경은 판정 역할만 본다. 판정 역할이 보는 둘은 규약이지 장치가 아니다. `change`에서 면제도 승인도 막는 것은 판정 역할이다. 무시되지 않는 잡파일(추적되지 않는 것) 하나가 면제를 푼다. 프로파일 계약에 속성이 생겨 소비 저장소가 쓰기 시작하면 빼기 어렵다. 근거 사례가 저장소 하나다. 선언하지 않은 프로파일에서도 기록 명령의 출력이 늘어난다(통합 · E2E의 해당 없음을 적을 때) |
| `## 다른 결정과의 관계` | **ADR-0072** — 통합 계층에서 버린 「프로파일이 선언한다」를 E2E에서 고른 것이다. 그때 적힌 대가가 그대로 붙고, 다른 점은 해당 없음이 옳았다고 승인된 사례가 3건 있다는 것이다. 「다시 볼 조건」 셋째의 뒷절에 답했고 셋째 질문은 열려 있다(D14). **ADR-0066** — 승인 요구는 그대로이고, 프로파일이 선언한 경로 안의 E2E 해당 없음만 뺀다. 그 ADR이 버린 둘(전이 조건으로 막기 · 승인 없애기)은 여전히 버린 채다. 알림의 자리가 하나(기록하는 순간) 는다. **ADR-0070** — 화면 계층의 승인을 뗀 이유(저장소의 성격을 프로파일이 선언한다 · 같은 사실을 다시 묻는다)와 같은 모양이다. 다른 점: 화면 계층은 조건 없이 뗐고 E2E는 변경 파일이 선언 안일 때만 뗀다 — E2E는 여전히 변경마다 달라지는 판단이다. **ADR-0073** — 같은 기준점(HEAD) · 같은 수단(`workingTreeChanges` · 같은 패턴 해석)을 쓴다. 다른 점: 저것은 경고이고 걸린 것이 없으면 말하지 않지만, 이것은 승인을 가르므로 대조하지 못하면 승인 쪽으로 떨어지고 까닭을 말한다. **ADR-0027** — 선택 필드 추가라 판을 올리지 않는다 |
| `## 이 결정이 다루지 않는 것` | 승인 기록의 대상(E). 해당 없음 계층을 최종 검증에서 돌리기(G). 통합 계층의 면제. 커밋된 변경과의 대조(기준 브랜치). E2E 해당 없음 사유가 두 질문에 답했는지를 도구가 보는 것 |
| `## 다시 볼 조건` | 면제된 E2E 해당 없음이 틀렸던 사례가 나왔을 때. 판정 역할이 면제 묶음을 받고 선언이 E2E가 읽는 것을 담는다고 지적했을 때. 소비 저장소가 처음 이 속성을 선언했을 때(무엇을 넣었는지 본다). 이미 커밋된 변경 때문에 면제가 잘못 섰던 사례. 통합 계층에서 같은 근거의 해당 없음과 승인이 되풀이될 때. E · G의 근거 사례가 나왔을 때 |

README의 행:

```text
| [ADR-0081](docs/adr/0081-e2e-exempt-paths.md) | E2E 계층의 해당 여부를 두 질문으로 가르고, 프로파일이 선언한 경로 안의 변경에는 E2E 해당 없음의 승인을 면제합니다. 기록 명령이 해당 없음을 적는 순간 승인 요구를 알립니다. 선언하지 않은 저장소는 그대로입니다. |
```

### 낡지 않는 것

`approval-record` · `승인이 있어야` · `사람의 승인` · `해당 없음`을 `README.md` · `AGENT.md` ·
`docs/*.md` · `capabilities/**/*.md` · `workflows/gates/*.md` · `packages/**/*.md` ·
`tooling/README.md`에서 찾았다.

- `workflows/gates/require-red-evidence.md` — 「통합 · E2E 계층이면 사람의 승인이 필요하다(화면
  계층은 필요 없다 — `require-test-evidence`)」는 자세한 것을 테스트 증거 게이트로 넘긴다.
  단위 테스트가 그 글자를 본다. 고치지 않는다.
- `tooling/README.md` — `npm run step` · `npm run record` 행은 한 줄 요약이고 알림을 하나하나
  적지 않는다.
- `capabilities/test-execution/README.md` · `capabilities/documentation/README.md` — 「계약 고정
  단계가 판정합니다」만 적는다.
- `capabilities/specification/hooks/contract-freeze.md` · Git · 출시 쪽 문서의 `approval-record` —
  계층 판정의 승인이 아니다.
- `docs/walkthrough.md` — 승인은 Git 단계의 것만 말한다.
- `workflows/change-light.yaml` · `docs/operations.md` 1.1절의 시작 조건 문장 — 범위 밖이고
  그대로다(U34).
- `packs/` · `examples/consumer-repo/` — 선언을 넣지 않는다(D2 · D4).
- `.claude/` · `.codex/` — 생성물이다. `e2e-implementation`이 다시 낸다.

## 시각 확인

해당 없음. 화면이 바뀌지 않는다.

## 가정과 미해결

1. **수용 기준 1과 4가 기록 명령에서 부딪힌다.** 기준 1은 「선언이 없으면 `npm run record`의
   표준 출력이 변경 전과 바이트로 같다」이고, 기준 4와 F는 선언과 무관하게 통합 · E2E의 해당
   없음을 적을 때 알림을 내라고 한다(통합 계층에는 선언이 아예 없다). 이 계약은 이렇게 읽었다 —
   **선언이 없는 프로파일에서 `npm run step`은 전부 바이트로 같고, `npm run record`는 통합 ·
   E2E의 `not-applicable`을 적는 호출을 뺀 전부가 바이트로 같다. 그 호출은 지금의 출력이 그대로
   앞에 있고 뒤에 알림이 붙으며 종료 코드는 같다.** I76 · I77 · I78 · I79가 이 읽기를
   단언한다. 기준 1을 글자 그대로 지키려면 F를 선언이 있는 프로파일로 좁혀야 하는데, 그러면
   통합 계층의 알림이 없어진다. 요청자가 다르게 읽으면 C4 · C8과 I77 – I79를 고친다.
2. **면제하지 않은 까닭 한 줄(D9)은 요구사항에 없다.** 기준 3은 「지금과 같은 승인 요구
   안내」다. 지금의 줄은 한 글자도 바꾸지 않고 선언이 있는 프로파일에서만 한 줄을 더했다
   (I72가 그 줄을 뺀 출력이 선언 없는 출력과 같은 문자열임을 단언한다). 빼려면 C5의 표 셋째
   칸과 C4의 마지막 줄, U22 · U23 · I72 – I74 · I81의 까닭 줄 단언을 지운다.
3. **D6 · D7은 요구사항보다 좁다.** 프로파일이 HEAD에 없거나 증거 폴더가 저장소 최상위가
   아니면 면제하지 않는다. 요구사항은 「프로파일을 고친 변경」과 「대조하지 못하면」만 말한다.
   둘 다 승인을 요구하는 쪽으로만 움직인다. 치르는 것: git 호출 하나, 그리고 프로파일을
   무시하는 저장소 · 저장소 하위 폴더에 하네스를 붙인 저장소에서는 선언해도 면제가 서지 않는다.
4. **이 작업 폴더에서는 면제가 서지 않는다.** `workingTreeChanges`를 지금 돌리면
   `{"files":["node_modules"]}`가 나온다 — 이 작업 트리의 `node_modules`가 심볼릭 링크라
   `.gitignore`의 `node_modules/`(폴더만)에 맞지 않는다. 그런 작업 트리에서는 `node_modules`가
   선언 밖 파일로 걸려 늘 승인을 요구한다. 안전한 쪽이고 이 계약의 범위가 아니라 고치지
   않았다. 면제가 실제로 서게 하려면 `.gitignore`를 `node_modules`로 고치는 일을 따로 정한다.
5. **선언이 `domain` 문서에서 읽히는 틈(D2)을 막지 않았다.** `baseProfile`이 `kind`를 먼저 적고
   `base`를 펼치는 순서라, 검증을 통과하지 못하는 팩 목록은 `kind`를 덮어쓸 수 있다. 고치려면
   생성기가 불러오는 `tooling/validators/pack-catalog.mjs`를 건드려야 해서 범위 밖에 두었다.
6. **U28의 닫힘 계산은 테스트가 한다.** 생성기의 `import` 줄을 정규식으로 읽는 것이라 동적
   `import()`나 계산된 경로는 보지 못한다. 지금 생성기에는 그런 것이 없다(`import(`를 찾았다 —
   0건).
7. **판정 역할이 보는 둘(C6)은 규약이다.** 판정 역할이 base 대비 diff와 선언을 실제로
   대조했는지를 보는 장치는 없다. ADR-0081의 대가에 적는다.
8. **새 ADR의 번호 0081은 지금 `docs/adr/`의 마지막(0080) 다음이다.** 같은 날 다른 변경이 먼저
   쓰면 C2 · C4 · C6의 `(ADR-0081)` 글자가 함께 바뀌어야 하므로 이 계약으로 되돌린다.
9. **`logic`이 순수 함수가 아닌 파일을 고친다.** 스키마 · 프로파일 · 역할 문서 · 게이트 문서다.
   단위 테스트가 그 글자를 보기 때문이고 앞선 계약(`integration-applicability-condition.md`)의
   선례와 같다.

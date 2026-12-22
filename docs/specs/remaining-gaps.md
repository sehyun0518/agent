# 계약: 남은 구현 되돌림을 넓히고, 되돌림이 막히면 멈추고, 프로파일 lint 키를 둔다 (ADR-0086)

- 흐름: `change` · run `2026-12-22-remaining-gaps-impl`
- 요구사항: `requirements` 단계가 낸 작업 스펙이다(완결성 `passed`, 추론 없음). 그 파일과 근거가 된 결정 실행
  (`2026-12-22-remaining-gaps`)의 폴더는 커밋되지 않으므로 필요한 사실을 아래 「근거」 · 「요구사항」에 옮겨 적었다.
- 앞선 계약과의 관계: [`baseline-red.md`](baseline-red.md)(ADR-0085)가 정한 글자와 동작은 이 문서가 명시해 더하는 것
  말고는 그대로다. 특히 ADR-0085가 넣은 문장(운영 문서 · 게이트 문서 · 역할 문서 · `packs.yaml`)은 **지우거나 고치지 않고**
  그 뒤에 더한다. `docs/specs/`의 다른 문서는 고치지 않는다.
- 언어 · 타입: 바뀌는 코드는 `tooling/`의 ES 모듈(`.mjs`)과 YAML · JSON · Markdown이다. TypeScript가 없어
  `tsc --noEmit`을 돌릴 대상이 없다. 계약은 아래의 함수 시그니처(JSDoc 모양) · 글자 · 표다.

## 근거

결정 실행이 고른 것: (1) 1-A · (2) 2-A · (3) 3-A + 3-B. 고르지 않은 것: 1-0 · 1-B · 1-C · 2-0 · 2-B · 2-C · 3-0 · 3-C.
2-B는 사람 승인 · 읽기 전용 경계를 따로 판단한 뒤 다시 본다. 딸린 결정은 계약 고정이 안전한 쪽으로 정한다(요청자 위임).

그 실행이 저장소와 앞선 실행(`2026-12-22-baseline-red`)에서 확인한 사실:

- ADR-0085 결정 2의 절차는 계기를 「계약을 다시 고정했는데 구현이 남아 red가 `rejected`」로 한정한다. 통합 · E2E처럼
  스캐폴드 변형이 없는 계층과 테스트 설계로 되돌린 경우는 다루지 않는다. 라우팅의 예외 줄도 그것 하나뿐이다.
- `baseline-red` 실행에서 E2E 구현 단계가 `npm run generate`를 돌린 뒤 테스트 결함으로 막혔고 **증거를 적지 않았다.**
  테스트 설계로 되돌린 뒤 테스트 작성 역할이 「작업 트리에 생성물이 남아 돌리면 통과할 수 있다 — red가 아니다」라고
  적었지만 받을 절차가 없어 세션이 멈췄다. 사람이 생성물 7개를 HEAD로 되돌렸고, 보관한 패치는 다시 적용하지 않고
  다시 생성했다.
- 생성기 소스(역할 문서 · 흐름 YAML)는 앞 계층(logic)이 이미 바꿨다 — 지금 소스로 다시 생성하면 구현된 생성물이 다시
  나온다. 그 경우 생성물은 HEAD 내용으로 되돌려야 한다.
- 같은 실행의 logic 다시 적용에서 `git apply`가 권한에 막혀 패치를 손으로 다시 적용했다. 역할마다 대체 수단이
  달랐다(`git show HEAD:f > f`, 손 편집).
- 하네스가 내는 권한 설정에는 `git checkout` · `git restore` · `git apply`가 없다 — 막힘은 실행 환경(사람 없는 실행의
  권한 모드 · 사용자 설정)에서 왔다. `tooling/generators/permissions.json`은 스스로 「경계가 아니라 가드레일」이라고 적는다.
- 프로파일 `commands`에는 `test.unit` · `test.integration` · `test.e2e`만 있고, 주석이 「전체 검사는 `npm run check`다.
  코어가 찾는 키가 아니라 여기 적지 않는다」고 적는다. 검증기는 commandKey도 규약 키(`preflight`)도 아닌 키를 거부한다
  (`tooling/validators/command-keys.mjs` · `validate.mjs` 889–899행).
- 최종 검증 · 기준선이 다시 돌리는 목록은 `commandKey`를 가진 형제 변형뿐이다(`tooling/briefing/step.mjs` `rerunFor`).
  계약 고정 단계 안내에는 돌릴 명령이 없다. 앞선 두 실행에서 markdown lint가 판정 직전에야 걸려 역할 호출 4회를 더 돌았다.
- `npm run check`는 `validate → test:contracts → vendor:check → lint:md → generate --check`이고 `lint:md`는
  `markdownlint-cli2`뿐이다(`package.json`). `.markdownlint-cli2.jsonc`는 `gitignore: true`라 `.harness/`를 보지 않는다.

## 요구사항

범위 안(원문 요지):

1. **(1-A)** ADR-0085의 「패치로 보관 → 껍데기로 되돌림 → red → 다시 적용」을 모든 계층(unit · ui · 통합 · E2E)과
   두 계기(계약 다시 고정 · 테스트 설계로 되돌림)에 적용한다. 껍데기 단계가 없는 계층(통합 · E2E)은 구현 전 상태(HEAD 또는
   구현 전 커밋)로 되돌린다. 생성물은 소스를 되돌린 뒤 다시 생성으로 맞춘다. 라우팅 표(운영 문서 §1.4) · 게이트 문서 ·
   테스트 실행 역할 문서에 행을 하나 더한다. 되돌린 사실을 적을 자리는 계약이 정한다.
2. **(2-A)** 되돌리는 명령이 권한에 막히면 다른 표기로 같은 일을 하지 않고 무엇이 왜 막혔는지 적고 멈춘다는 문장을 절차
   문서와 해당 역할 문서에 둔다. 허용 대체 수단은 계약이 좁게 정한다(기본은 없음).
3. **(3-A + 3-B)** 프로파일 계약에 lint 명령 키를 선택 키로 둔다. 선언한 프로파일에서만 (가) 최종 검증이 다른 계층 명령과
   함께 돌리고 (나) 계약 고정 단계 끝에서 `npm run exec -- <키>`로 돌린다. 키에는 lint만 담는다. 기준선 포함 여부는 계약이
   정한다. 이 저장소 프로파일에 선언하고(markdownlint) 「일부러 넣지 않았다」 주석의 까닭을 고친다.
4. ADR-0086 신설(세 결정 · 버린 대안 8개와 까닭 · 대가 · 다시 볼 조건 · ADR-0085 · 0052 · 0062 등과의 관계), README ADR 표.

범위 밖: 되돌리기 전용 도구(2-B), 권한 설정에 허용 줄 더하기(2-C), 쓰는 단계마다 lint(3-C), 단계 안내의 남은 구현
알림(1-B), git commit · push · PR.

수용 기준 AC1–AC7은 requirements 산출의 것을 그대로 따른다. 기준마다 어디서 확인하는지는 「test-plan · 수용 기준과 계층」에 있다.

## 요구사항 밖에서 계약이 정한 것

맡겨진 것(안전한 쪽으로 정하고 사유를 적는다). 실행 폴더의 `specification-report.md`에도 같은 목록이 있다.

| # | 정한 것 | 사유 |
|---|---|---|
| D1-1 되돌림 주체 | 스캐폴드 변형이 있는 계층(unit · ui)은 ADR-0085대로 메인 에이전트가 패치를 남기고 스캐폴드 단계를 다시 부른다. 없는 계층(통합 · E2E)은 **메인 에이전트**가 패치를 남기고 직접 구현 전 상태로 되돌린다. 구현 역할은 되돌리지 않는다 | 통합 · E2E 구현 단계에는 red 게이트가 걸려 있어 red 전에 부를 수 없다. 흐름을 되감는 것은 원래 사람 또는 메인 에이전트다(§1.4.1). 읽기 전용 역할(테스트 실행 · 판정)은 되돌리지 않는다 |
| D1-2 되돌린 사실의 자리 | 스캐폴드 변형이 있는 계층: 스캐폴드 단계의 `changed-files`에 패치를 `--artifact`로 하나 더(ADR-0085 그대로). 없는 계층: **그 계층 red 단계의 새 `test.<layer>.red-proof`** 기록에 실행 출력 다음으로 패치를 `--artifact`로 준다(`confirmed` · `rejected` · `moot` 어느 것이든) | 새 kind · status를 만들지 않는다(ADR-0052의 기록 명령 · 어휘 그대로). 「이 red는 구현을 걷어 낸 트리에서 봤다」는 주장이 붙을 곳이 red-proof이고, 판정 역할이 그 기록을 읽는다. 구현 단계에 역할 호출 없이 `changed-files`를 적으면 red 게이트보다 먼저 구현 기록이 생긴다 |
| D1-3 막힌 구현 단계의 `changed-files` | **적지 않는다.** 바꾼 파일은 반환의 바꾼 파일 칸과 실행 폴더 원본에만 둔다. 패치를 만들 때 그 단계 기록이 없으면 `git status --porcelain`으로 구한다 | 끝나지 못한 단계의 `changed-files recorded`는 뒤 단계의 전이 조건을 거짓으로 채운다. 이 기록을 쓰는 알림(1-B)은 범위 밖이다 |
| D1-4 「남은 구현으로 red를 볼 수 없다」 반환 형식 | 테스트 작성 역할: 반환의 막힌 것 칸에 `남은 구현 — red를 볼 수 없다 · <계층> · <남은 구현 파일 또는 「모른다」>` 한 줄. 테스트를 다 썼으면 결과 칸은 「됐다」. 테스트 실행 역할: 지금처럼 `rejected` + `summary` 「첫 실행부터 통과 — 남은 구현」 | 부른 쪽이 글자 하나로 알아본다. 테스트 실행 쪽은 ADR-0085의 글자를 그대로 쓴다 |
| D1-5 생성물 | 생성 명령이 쓰는 파일은 손으로 쓰지 않고 패치로 되돌리거나 다시 적용하지 않는다. 되돌릴 때: 패치에 생성기 소스가 있으면 소스를 먼저 되돌리고 생성 명령을 돌린다. 패치에 생성기 소스가 없으면(앞 계층이 바꾼 소스) 생성물 경로만 `git restore --source=<기준>`으로 되돌린다. 다시 적용할 때: 소스를 다시 적용한 뒤 생성 명령을 돌린다 | 요구사항의 「소스를 되돌린 뒤 다시 생성」을 따르되, 소스가 앞 계층 것이면 다시 생성이 구현을 다시 낸다는 확인된 사실(근거 3번째 항목)을 메운다 |
| D1-6 새 파일 | 없는 계층에서 그 계층 구현이 **새로 만든 추적 안 된 파일**이 있으면 되돌리지 않고 멈춘다 | 구현 전 상태가 되려면 파일을 지워야 하는데 파일 삭제는 `destructive-approval` 정책이 사람 승인을 요구한다 |
| D1-7 앞 계층과 겹치는 파일 | 패치에 담을 파일 가운데 앞 단계의 `changed-files` 원본에도 적힌 파일이 있으면 되돌리지 않고 멈춘다 | HEAD로 되돌리면 앞 계층의 구현까지 사라진다. 커밋하지 않는 흐름이라 「그 계층 직전 상태」를 git에서 꺼낼 수 없다 |
| D1-8 `bugfix-light` | 그대로 자격 밖(ADR-0085). 「껍데기 변형이 없는 계층」은 capability에 스캐폴드 변형이 없는 계층(통합 · E2E)이고, 흐름에 스캐폴드 단계가 없는 unit 계층은 여기 들지 않는다 | ADR-0084 · 0085의 자격을 이 변경이 넓히지 않는다 |
| D2-1 허용 대체 수단 | **없다.** 절차가 행위마다 명령 하나를 정한다(패치: `git diff` · 되돌림: `git restore --source=<기준> --` · 다시 적용: `git apply` · 생성물: 생성 명령 · 껍데기: 구현 역할의 쓰기 도구). 그 명령이 막히면 같은 일을 하는 다른 명령 · 리다이렉트 · 쓰기 도구로 바꾸지 않는다 | 손으로 다시 적용하면 패치와의 차이가 기록되지 않는다. 대체 표기는 플랫폼이 묻거나 막은 일을 돌아가는 것이다 — 그 판단은 2-B와 함께 사람이 한다 |
| D2-2 막힘 반환 형식 | 막힌 것 칸에 `되돌림 막힘 — <막힌 명령> · <막은 쪽이 낸 까닭> · <작업 트리 상태>` 한 줄 | 부른 쪽 · 사람이 어디서 이을지 한 줄로 안다 |
| D3-1 lint 키 | 이름 `lint`. 뜻: **작업 트리의 중간 상태(껍데기 · 되돌린 생성물 · 소스와 생성물의 어긋남)와 무관하게 성립해야 하는 정적 형식 검사만.** 생성물 대조(`generate --check`) · 테스트 · 빌드 · 묶음 검사(`npm run check`)를 넣지 않는다. 규약 키 목록(`CONVENTION_KEYS`, `npm run init`이 권하는 목록)에는 넣지 않고 검증기가 아는 키에만 더한다 | `test.*`에 넣으면 계층 · 해당 여부 · red 어휘와 섞인다. `init`의 규약 키 안내는 「흐름 시작 전 툴체인 확인」 글자로 찍혀 lint에 맞지 않는다. 선택 키라 권하지 않는다 |
| D3-2 기준선 | **넣지 않는다.** 기준선은 계층 명령만 돌린다. lint 실패는 늘 `failed`이고 `baseline-only`가 될 수 없다 | lint 실패는 줄 번호가 바뀌어 「같은 실패」(명령 키 · 대상 · 종류 · 이름)로 맞추기 어렵다. 전부터 있던 lint 실패를 기준선이 덮지 않는다 — 키는 선택이고 선언한 저장소가 고친다 |
| D3-3 계약 고정 단계의 lint 강제 | 기록 명령이 강제하지 **않는다.** 단계 안내 · 역할 문서 · 계약 고정 훅 문서가 지시하고, 돌린 원본을 `contract-diff` 기록에 `--artifact`로 하나 더 준다 | 기록 명령은 명령을 돌리지 않으므로 원본이 붙었다는 것만으로 통과를 증명하지 못한다. 거절 규칙은 선언 안 한 저장소의 기록까지 건드릴 위험이 있다. 판정 전 최종 검증이 같은 lint를 막는 쪽으로 돌린다(D3-4) |
| D3-4 최종 검증의 lint | 키를 선언한 저장소에서 lint 원본이 빠진 `test.final.result`는 `passed`여도 판정 게이트가 차단한다. `baseline-only`의 `# 명령:` 대조에서 lint 원본은 뺀다 | 3-A의 목적(판정 전 증거가 lint를 덮는다)을 게이트 문장으로 붙든다. 기준선에 lint가 없으니 대조에서 빼야 맞는 `baseline-only`가 막히지 않는다 |
| D3-5 capability 필드 | 새 필드 `lintCommand`(`rerun` · `before-record`). `test-execution`의 `final` 변형이 `rerun`, `specification`이 `before-record` | 단계 id나 capability id를 코드에 박지 않는다. `bugfix-light`의 green 확인(최종 검증을 대신함)도 `final` 변형을 대신 읽으므로 같은 lint를 돈다 |

## 조사한 사실

- `exec-cli.mjs`는 프로파일의 어느 키든 돌린다 — `npm run exec -- lint`는 코드 변경 없이 돈다.
- `profile.schema.json`의 `commands`는 `additionalProperties`라 `lint`를 받는다. 막는 것은 검증기의
  `findUnusedCommandKeys`(알려진 키 = commandKey + `CONVENTION_KEYS`)다.
- `rerunFor`는 `standInFor`가 고른 형제 변형(`final`)으로도 불린다 — `bugfix-light`의 `unit-green` 안내가 그것이다.
- `packs.yaml` `routing`의 `owner`는 실행자 이름(capability 또는 `capability#변형`)이어야 한다(`profile-roster.mjs`).
  라우팅은 생성물에 들지 않는다.
- 역할 문서의 본문은 `.claude/agents/<id>.md`에만 사본으로 생성된다. `.codex/agents/<id>.md` · `<id>.toml`은 원본
  (`capabilities/<capability>/agents/<id>.md`)의 경로를 가리키는 래퍼라 본문을 담지 않는다(`generate.mjs` `renderCodexAgent`).
  본문만 바꾸면 래퍼는 바뀌지 않고, Codex 쪽 역할은 원본에서 새 문장을 읽는다. 게이트 · 운영 문서 · 훅 문서는 생성되지 않는다.
- 이 저장소의 최종 검증 안내(지금 트리, 이 실행으로 돌려 봄)는 `unit` · `ui`(명령 없음) · `integration` · `e2e` 네 줄과
  「어느 트리에서 돌렸는지는 npm run record가 적는다 (ADR-0064).」로 끝나고, 적는 법에 `--artifact` 셋이 찍힌다.
- 프로파일: `commands`는 `test.unit` · `test.integration` · `test.e2e`(`test.ui` 없음), `packs: []`.

## 무엇이 바뀌는가

| 영역 | 파일 |
|---|---|
| 코드 | `tooling/validators/command-keys.mjs` · `tooling/briefing/step.mjs` |
| 스키마 · 선언 | `packages/manifest-contracts/capability.schema.json` · `packages/manifest-contracts/profile.schema.json`(설명만) · `capabilities/test-execution/capability.yaml` · `capabilities/specification/capability.yaml` · `.agent-harness/profile.yaml` |
| 절차 · 게이트 · 라우팅 | `docs/operations.md` · `workflows/gates/require-red-evidence.md` · `workflows/gates/require-test-evidence.md` · `packs/packs.yaml` · `capabilities/specification/hooks/contract-freeze.md` |
| 역할 문서 | `capabilities/test-execution/agents/test-runner.md` · `capabilities/test-design/agents/tester.md` · `capabilities/implementation/agents/implementation.md` · `capabilities/specification/agents/spec.md` |
| 생성물 | `.claude/agents/`의 역할 문서 넷 (`npm run generate`, C6). `.codex/`는 바뀌지 않는다 |
| 문서 | 「documentation-impact」 절 |

## 고정하는 계약

### C1. 남은 구현 되돌림 — 운영 문서 `docs/operations.md`

**C1.1 §1.4 표** — 「다시 고정 뒤 red rejected — 남은 구현으로 첫 실행부터 통과」 줄 바로 뒤에 한 줄. 글자 그대로:

```text
| 남은 구현으로 red를 볼 수 없음 — 테스트 설계로 되돌린 뒤 · 통합 · E2E 포함 | `implementation` (스캐폴드 단계가 있으면 그 단계로, 없으면 부른 쪽이 구현 전 상태로 — 1.4.1) |
```

**C1.2 §1.4.1** — 「스캐폴드 단계가 없는 흐름(`bugfix-light`)은 자격 밖이다 …」 문단 바로 뒤(§1.4.2 앞)에 아래를 글자 그대로 둔다.

```markdown
**남은 구현 — 계층과 계기를 가리지 않는다.** red를 다시 볼 때 같은 계층의 구현이 작업 트리에 남아 있으면 계층(unit · ui · 통합 · E2E)과 계기(계약 다시 고정 · 테스트 설계로 되돌림)를 가리지 않고 위 1–4를 따른다. 테스트 작성 역할이 「남은 구현 — red를 볼 수 없다」를 반환하거나 red가 「첫 실행부터 통과 — 남은 구현」으로 `rejected`면 부른 쪽이 이 절차부터 한다. 위와 다른 것은 아래뿐이다 (ADR-0086).

- **패치에 담을 파일.** 그 계층 구현 단계의 `changed-files` 원본에 적힌 파일이다. 그 단계가 막혀 기록을 남기지 않았으면 그 단계의 반환에 적힌 바꾼 파일이다. 앞 단계와 겹치는지(아래 「멈추는 경우」)는 이 목록을 줄이기 전에 본다. `git status --porcelain`에는 있는데 이 목록 · 앞 단계들의 `changed-files` 원본 · 테스트 파일 · 계약 문서 어디에도 없는 파일은 이 흐름이 바꾼 것인지 모른다 — 패치에 담지도 되돌리지도 않는다. 막혀 끝나지 못한 구현 단계에는 `changed-files`를 적지 않는다 — 뒤 단계의 조건이 거짓으로 성립한다. 패치 이름이 이미 있으면 덮어쓰지 않고 `-2`부터 번호를 붙인다.
- **스캐폴드 단계가 없는 계층(통합 · E2E).** 부른 쪽이 패치에 담은 파일을 `git restore --source=HEAD -- <파일>`로 되돌린다. 구현이 이미 커밋됐으면 `HEAD` 대신 구현 전 커밋이다. 되돌린 상태를 그대로 껍데기로 본다. 새 `red-proof` 기록에 실행 출력 다음으로 패치를 `--artifact`로 하나 더 준다.
- **생성물.** 생성 명령(이 저장소는 `npm run generate`)이 쓰는 파일은 손으로 쓰지 않고 패치로 되돌리거나 다시 적용하지 않는다. 되돌릴 때는 생성기 소스를 먼저 되돌리고 생성 명령을 돌린다. 패치에 생성기 소스가 없으면(앞 계층이 바꾼 소스) 생성물 경로만 `git restore --source=HEAD -- <경로>`로 되돌린다 — 지금 소스로 다시 생성하면 구현이 다시 나온다. 다시 적용할 때는 소스를 다시 적용한 뒤 생성 명령을 돌린다.
- **다시 적용.** 새 red를 본 뒤 그 계층 구현 단계가 패치를 `git apply`로 다시 적용하고 계약 · 테스트와 견준다.
- **멈추는 경우.** 그 계층 구현이 새로 만든 추적 안 된 파일이 있으면 지워야 구현 전 상태가 된다 — 파일 삭제는 사람의 승인이 필요하므로 멈춘다. 패치에 담을 파일 가운데 앞 단계의 `changed-files` 원본에도 적힌 파일이 있으면 되돌리면 앞 계층의 구현까지 사라진다 — 멈춘다. 막힌 구현 단계의 반환에 바꾼 파일이 없거나, 그 파일이 흐름을 시작하기 전부터 바뀌어 있었으면 누구의 변경인지 가를 수 없다 — 멈춘다. `bugfix-light`는 계기가 어느 것이든 위 문단대로 자격 밖이다.

**되돌리는 명령이 막히면 멈춘다.** 패치를 남기는 `git diff`, 되돌리는 `git restore`, 다시 적용하는 `git apply`, 생성 명령, 껍데기를 쓰는 쓰기 도구 가운데 하나라도 실행 환경의 권한에 막히면 다른 표기로 같은 일을 하지 않는다 — `git show HEAD:<파일> > <파일>` 같은 리다이렉트, `git checkout -- <파일>` 같은 다른 명령, 쓰기 도구로 HEAD 내용이나 패치 내용을 손으로 옮겨 쓰는 것이 다 그렇다. 허용하는 대체 수단은 없다. 막힌 명령 · 막은 쪽이 낸 까닭 · 그때 작업 트리의 상태를 `되돌림 막힘 — <막힌 명령> · <막은 쪽이 낸 까닭> · <작업 트리 상태>` 한 줄로 적고 멈춘다. 사람 없는 실행이면 거기서 끝내고 사람에게 넘긴다 (ADR-0086).
```

**C1.3 §1.2** — 「**기준선.** 계층 단계가 있는 네 흐름은 …」 문단 바로 뒤에 한 문장 문단, 글자 그대로:

```markdown
프로파일의 `lint` 키는 기준선이 돌리지 않는다 — 최종 검증과 계약 고정 단계 끝만 돌린다 (ADR-0086).
```

이 절 이하의 ` ```markdown ` 블록은 본문에 넣을 글자 그대로다(블록 울타리는 넣지 않는다).

### C2. 게이트 문서

**C2.1 `workflows/gates/require-red-evidence.md` 「차단 시」** — ADR-0085의 「예외가 하나 있다. …」 문단 바로 뒤에 한 문단, 글자 그대로:

```markdown
이 예외는 계층과 계기를 가리지 않는다. 테스트 설계로 되돌린 뒤의 red도, 스캐폴드 단계가 없는 통합 · E2E 계층도 같다. 스캐폴드 단계가 없는 계층은 부른 쪽이 그 계층 구현 단계가 바꾼 파일을 구현 전 상태로 되돌리고, 새 `red-proof` 기록에 패치를 `--artifact`로 하나 더 준다. 첫 실행부터 통과한 원인이 같은 계층 구현 단계의 남은 구현이면 `moot`의 「이름을 댈 수 있는 선행 단계」가 아니다 — `moot`가 아니라 `rejected`다. 되돌리는 명령이 권한에 막히면 다른 표기로 대신하지 않고 멈춘다. 절차는 `docs/operations.md` 1.4.1에 있다 (ADR-0086).
```

**C2.2 `workflows/gates/require-test-evidence.md` 「최종 검증」** — ADR-0085의 「`baseline-only`는 기록 명령이 …」 문단 바로 뒤에 한 문단, 글자 그대로:

```markdown
프로파일이 `lint` 키를 선언했으면 최종 검증이 계층 명령과 함께 그 명령을 돌리고 원본을 `test.final.result`에 함께 담는다. 기준선은 lint를 돌리지 않는다 — lint가 실패하면 `failed`이고 `baseline-only`가 될 수 없으며, 위 `# 명령:` 대조에서 lint 원본은 뺀다. 키를 선언한 저장소에서 lint 원본이 빠진 `test.final.result`는 `passed`여도 **차단**이다 (ADR-0086).
```

### C3. 라우팅 — `packs/packs.yaml` `base.routing`

ADR-0085 줄(「다시 고정 뒤 red 판정 rejected — 남은 구현으로 첫 실행부터 통과」) 바로 뒤. 파싱 결과가 아래와 같아야 한다.

```yaml
    - symptom: 남은 구현으로 red를 볼 수 없음 — 테스트 설계로 되돌린 뒤 · 통합 · E2E 포함
      owner: implementation
      exception: 테스트를 고치지 않는다. 구현을 패치로 남기고 구현 전 상태로 되돌린 뒤 red를 다시 본다. 스캐폴드 변형이 있는 계층은 그 변형이, 없는 계층은 부른 쪽이 되돌린다. 생성물은 생성 명령으로 맞춘다. 되돌리는 명령이 막히면 멈춘다.
```

### C4. 역할 문서 (이웃 capability id · 단계 id를 쓰지 않는다)

글자 그대로 넣는다. ADR-0085 문장은 그대로 둔다.

**C4.1 `capabilities/test-execution/agents/test-runner.md`**

- 2절, ADR-0085의 「예외가 하나 있습니다. 계약을 다시 고정한 뒤 …」 문단 바로 뒤에 문단:

  ```markdown
  테스트 설계로 되돌린 뒤에도 같습니다. 통합 · E2E에서 첫 실행부터 통과했는데 그 원인이 같은 계층의 구현 단계가 남긴 구현이면 `moot`가 아닙니다 — `rejected`로 적고 `summary`에 「첫 실행부터 통과 — 남은 구현」이라고 적습니다. 껍데기 변형이 없는 계층이면 구현 전 상태로 되돌린다고 반환에 적습니다. 부른 쪽이 남은 구현을 되돌린 패치 경로를 넘겼으면 `red-proof` 기록에 실행 출력 다음으로 그 패치를 `--artifact`로 하나 더 줍니다 (ADR-0086).
  ```

- 3.1절, 「돌릴 명령은 단계 안내의 「다시 돌릴 명령」에 …」 항목 바로 뒤에 항목:

  ```markdown
  - 「다시 돌릴 명령」에 `lint` 줄이 있으면 프로파일이 lint 키를 선언한 것입니다. 계층 명령과 함께 돌리고 원본을 `--artifact`로 줍니다. lint가 실패하면 결과는 `failed`입니다 — 기준선은 lint를 돌리지 않으므로 lint 실패는 `baseline-only`가 될 수 없습니다. 되돌릴 곳은 실패한 파일을 쓴 단계라고 반환에 적습니다 (ADR-0086).
  ```

**C4.2 `capabilities/test-design/agents/tester.md`** — 1절(경계) 목록 끝 항목(「돌려 본 결과가 계약에 적힌 …」) 바로 뒤에 항목:

```markdown
- 돌려 보니 같은 계층의 구현이 작업 트리에 남아 있어 구현 없이 실패하는 모습(red)을 볼 수 없으면, 테스트를 약하게 고치거나 구현을 되돌리지 않습니다. 반환의 막힌 것 칸에 `남은 구현 — red를 볼 수 없다 · <계층> · <남은 구현 파일 또는 「모른다」>`를 한 줄로 적습니다. 테스트를 다 썼으면 결과 칸은 「됐다」입니다 (ADR-0086).
```

**C4.3 `capabilities/implementation/agents/implementation.md`** — 5번 목록 뒤 ADR-0085 문단(「계약을 다시 고정한 뒤 껍데기 변형으로 …」) 바로 뒤, 「UI 구현에서는:」 앞에 문단. 앞 세 칸 들여쓰기는 ADR-0085 문단과 같다(블록 안 글자에는 들여쓰기를 뺐다):

```markdown
테스트 설계로 되돌린 뒤에도 같습니다. 되돌리거나 다시 적용하는 명령(`git restore` · `git apply` · 생성 명령 · 껍데기를 쓰는 쓰기 도구)이 실행 환경의 권한에 막히면 다른 표기로 같은 일을 하지 않습니다 — 리다이렉트로 HEAD 내용을 쓰거나, 다른 git 명령으로 바꾸거나, 패치를 손으로 옮겨 적지 않습니다. 반환의 막힌 것 칸에 `되돌림 막힘 — <막힌 명령> · <막은 쪽이 낸 까닭> · <작업 트리 상태>`를 적고 멈춥니다. 생성 명령이 쓰는 파일은 패치로 다시 적용하지 않고 생성 명령으로 맞춥니다 (ADR-0086).
```

**C4.4 `capabilities/specification/agents/spec.md`** — 「## 다시 고정할 때」 제목 바로 앞에 문단:

```markdown
**계약 문서를 다 쓴 뒤 lint를 돌립니다** (ADR-0086). 단계 안내에 「기록 전에 돌릴 lint」 묶음이 있으면 `contract-diff`를 적기 전에 그 「돌리는 법」 줄을 돌립니다. 이 단계가 쓴 파일의 실패는 고치고 다시 돌립니다. 쓰지 않은 파일의 실패는 고치지 않고 반환의 막힌 것 칸에 적습니다. 돌린 원본은 통과했든 실패했든 `contract-diff` 기록에 `--artifact`로 하나 더 줍니다. 그 줄이 권한에 막히면 lint 도구를 직접 부르는 다른 표기로 대신하지 않고 막혔다고 적습니다. 묶음이 없으면 프로파일이 lint 키를 선언하지 않은 것이고 할 일이 없습니다.
```

**C4.5 `capabilities/specification/hooks/contract-freeze.md`** — 「## 검사」 목록 끝(4번 뒤)에 항목:

```markdown
5. 프로파일이 `lint` 키를 선언했으면 `contract-diff` 기록에 그 lint를 돌린 원본이 있는가 — 단계 안내의 「기록 전에 돌릴 lint」가 그 명령을 보인다. 기록 명령은 이것을 강제하지 않는다 (ADR-0086)
```

### C5. lint 키 — 코드

**C5.1 `tooling/validators/command-keys.mjs`**

```js
/** 선택 키. 정적 형식 검사만 담는다. 최종 검증과 계약 고정 단계 끝이 돌린다. */
export const LINT_KEY = 'lint'

// CONVENTION_KEYS는 ['preflight'] 그대로다 (npm run init이 권하는 목록).

/** 선언했는데 아무도 부르지 않는 명령 키. 기본 세 번째 인자가 LINT_KEY를 포함한다. */
export function findUnusedCommandKeys(commands, commandKeys, conventions = [...CONVENTION_KEYS, LINT_KEY])
```

**C5.2 `tooling/briefing/step.mjs`**

```js
/**
 * 프로파일이 선언한 lint 명령. 명령도 대상도 없으면 null.
 * 찾는 순서 · 반환 모양은 commandFor({ commandKey: LINT_KEY }, profiles)와 같다.
 * @param {Array<object>} profiles
 * @returns {null | {key: 'lint', command: string|null, cwd?: string, from: string, targets?: Array<{name: string, command: string|null, cwd?: string, description?: string}>}}
 */
export function lintCommandFor(profiles)
```

- `rerunFor(capability, variant, profiles, evidence)`: 지금 목록을 만든 뒤, `variant?.lintCommand === 'rerun'`이고
  `lintCommandFor(profiles)`가 null이 아니면 끝에 `{ layer: 'lint', notApplicable: false, ...lintCommandFor(profiles) }`를
  더한다. 그 밖에는 지금과 같다. 기준선 변형에는 필드가 없으므로 lint가 들지 않는다.
- `buildStepBriefing`이 키 `lintBeforeRecord`를 더한다: `(variant?.lintCommand ?? capability?.lintCommand) === 'before-record'`이면
  `lintCommandFor(profiles)`, 아니면 `null`. `insertedStepBriefing`은 바꾸지 않는다.
- `renderStepBriefing`: `b.lintBeforeRecord`가 있으면 「남겨야 하는 증거」 묶음의 빈 줄 바로 앞에 아래를 찍는다(들여쓰기 두 칸은
  기존 `bullet`). 없으면 아무것도 찍지 않는다 — **키를 선언하지 않은 프로파일의 출력은 한 글자도 달라지지 않는다.**

```text

기록 전에 돌릴 lint
  <command>[   (cwd: <cwd>)]   ←  <from>
  <대상 이름>: <대상 명령 | — 명령이 채워지지 않았다>
  돌리는 법  <execInvocations(lint, b, 'lint')의 줄마다>
  · contract-diff를 적기 전에 돌린다 — 계약 문서를 다 쓴 뒤다 (ADR-0086)
  · 이 단계가 쓴 파일의 실패는 고치고 다시 돌린다. 쓰지 않은 파일의 실패는 고치지 않고 반환의 막힌 것에 적는다
  · 원본을 contract-diff 기록에 --artifact로 하나 더 준다 — 통과했든 실패했든
```

  `[…]`는 `cwd`가 있을 때만이다. 둘째 줄은 대상마다 한 줄이고 대상이 없으면 없다. `command`가 null이면 첫 줄을 찍지 않는다. 이 저장소에서 `change specification`의 돌리는 법 줄은
  `  돌리는 법  npm run exec -- lint --name specification-lint --profile .agent-harness/profile.yaml --run <runId>`다.

- 최종 검증의 「다시 돌릴 명령」에서 lint 항목은 기존 계층 줄과 같은 모양이다. 이 저장소에서:

```text
  lint         npm run lint:md   ←  agent-harness
               돌리는 법  npm run exec -- lint --name final-verification-lint --profile .agent-harness/profile.yaml --run <runId>
```

  그 줄은 `e2e` 줄 뒤, 「어느 트리에서 돌렸는지는 …」 줄 앞이다. 적는 법의 `--artifact`에
  `.harness/runs/<runId>/final-verification-lint.txt`가 넷째로 붙는다(`rerunArtifacts`가 그대로 센다).

**C5.3 스키마 — `packages/manifest-contracts/capability.schema.json`**: 변형 `properties`에 아래 정의를 더한다. 루트 `properties`에는 enum이 `["before-record"]`뿐인 정의를 더한다 — 루트의 `rerun`은 기준선 변형까지 돌리므로 받지 않는다.

```json
"lintCommand": {
  "type": "string",
  "enum": ["rerun", "before-record"],
  "description": "프로파일의 lint 키 명령을 언제 돌리는가. rerun은 다시 돌리는 명령 목록 끝에, before-record는 증거를 적기 전에. 프로파일이 키를 선언하지 않으면 아무것도 하지 않는다 (ADR-0086)."
}
```

`profile.schema.json`의 `commands.description` 끝에 공백 하나와 아래 글자를 더한다:

```text
`preflight` · `lint`는 어느 변형도 가리키지 않는 규약 키다. `lint`에는 정적 형식 검사만 담는다 — 생성물 대조 · 테스트를 넣지 않는다 (ADR-0086).
```

**C5.4 capability 선언**

`capabilities/test-execution/capability.yaml`의 `final` 변형, `rerunsLayerCommands: true` 바로 뒤:

```yaml
    # 프로파일이 lint 키를 선언했으면 계층 명령 뒤에 그 명령도 다시 돌린다. 기준선은 돌리지 않는다 (ADR-0086).
    lintCommand: rerun
```

`capabilities/specification/capability.yaml`, `completion` 블록 바로 뒤(`entrypoints` 앞):

```yaml
# 프로파일이 lint 키를 선언했으면 contract-diff를 적기 전에 그 명령을 돌린다 — 단계 안내가 보인다 (ADR-0086).
lintCommand: before-record
```

**C5.5 이 저장소 프로파일 — `.agent-harness/profile.yaml`**: `commands`의 `test.e2e` 뒤 두 줄 주석을 아래로 바꾼다(글자 그대로).

```yaml
  lint:
    command: npm run lint:md
    description: 문서 형식 검사(markdownlint)만 한다. 계약 고정 단계 끝과 최종 검증이 돌린다.
  # `test.ui`는 없다 — 화면이 없어 그 계층은 계약 고정 단계가 해당 없음으로 판정한다.
  # 전체 검사 `npm run check`는 여기 적지 않는다 — 생성물 대조(`generate --check`)가 섞여
  # 되돌린 중간 상태와 계약 고정 시점에 늘 실패한다. `lint`에는 lint만 담는다 (ADR-0086).
```

### C6. 생성물

`npm run generate`만 돌린다. 손으로 고치지 않는다. 바뀌는 것: `.claude/agents/`의 역할 문서 사본 넷
(`test-runner.md` · `tester.md` · `implementation.md` · `spec.md`). `.codex/agents/`의 래퍼는 원본 경로만 가리키므로
다시 생성해도 바뀌지 않는다. 다른 생성물이 바뀌면 그 까닭을 반환에 적는다.

### 코드 · 문서 규칙 (AC7)

- `tooling/` 코드와 테스트에 이력 서술 · PR 번호 · 결정 이유 문단을 주석으로 쓰지 않는다. JSDoc은 무엇을 받고 무엇을 돌려주는지만.
  출력 글자 안의 `(ADR-0086)`은 기존 안내 글자의 관행이라 주석이 아니다.
- 역할 문서에는 이웃 capability의 id와 단계 id를 적지 않는다 — C4의 새 문장에 `test-design` · `implementation` ·
  `test-execution` · `specification` · `baseline` · `logic-scaffold` · `*-red` · `*-green` · `*-design` · `*-scaffold` 글자가 없다.
  자기 capability의 변형 id(`unit` · `ui` · `integration` · `e2e`)와 일반 낱말(「구현 단계」 · 「스캐폴드」)은 된다.
  `baseline`은 낱말 하나로 선 단계 id만 막는다 — 증거 상태 `baseline-only`(통제 어휘, C4.1이 쓴다)는 된다.
- 문서(`docs/**/*.md` · `README.md`)와 `tooling/**/*.mjs`에 리뷰 봇 업체 이름을 적지 않는다.
- YAML · JSON 주석과 설명은 C3 · C5 글자 그대로만 더한다.

## 작업 단위와 병렬화

계약이 고정됐으므로 아래 묶음은 서로 기다리지 않는다(같은 파일을 둘이 고치지 않는다).

| 묶음 | 파일 | 기대는 것 |
|---|---|---|
| P1 lint 키 코드 | `command-keys.mjs` · `step.mjs` | C5.1 · C5.2 |
| P2 스키마 · 선언 · 프로파일 | C5.3 · C5.4 · C5.5 | 없음 |
| P3 절차 · 게이트 · 라우팅 | C1 · C2 · C3 · C4.5 | 없음 |
| P4 역할 문서 | C4.1–C4.4 | 없음 |
| P5 ADR · README 등 | documentation-impact 목록 | 없음 |

### 어느 단계가 어느 파일을 고치는가

| 단계 | 파일 |
|---|---|
| `logic-scaffold` | `command-keys.mjs`에 `export const LINT_KEY = 'lint'`만, `step.mjs`에 `export function lintCommandFor() { return undefined }`만. 나머지는 그대로 |
| `logic` | P1 · P2 · P3 · P4 전부 |
| `integration-implementation` | 예상으로는 고칠 것이 없다(CLI는 `step.mjs` · `validate.mjs`를 그대로 부른다). 통합 red의 판정은 테스트 실행 쪽이 한다 |
| `e2e-implementation` | `npm run generate`(생성물) — 이 단계 전에는 돌리지 않는다 |
| `documentation` | P5 |

## test-plan

### 작업 단위별 responsibility

| 단위 | responsibility |
|---|---|
| `command-keys.mjs` | 검증기가 `lint`를 아는 키로 받는다. `init`의 규약 키 목록은 그대로다 |
| `step.mjs` `lintCommandFor` | 프로파일의 lint 명령을 찾는다 |
| `step.mjs` `rerunFor` · `buildStepBriefing` · `renderStepBriefing` | 최종 검증 목록 끝의 lint 항목, 계약 고정 단계의 「기록 전에 돌릴 lint」 묶음. 선언 없으면 출력 불변 |
| 스키마 · capability · 프로파일 | `lintCommand` 필드와 이 저장소의 `lint` 선언 |
| 절차 · 게이트 · 라우팅 · 역할 문서 | 1-A 넓힌 절차, 2-A 멈춤 문장, 3-A · 3-B 지시 |

### layers

| 층 | 판정 | 사유 |
|---|---|---|
| unit | required | 동작 변경이다. lint 키 판정 · 목록 · 안내 글자는 순수 함수다 |
| ui | not-applicable | 화면이 없다. 프로파일에 `test.ui`가 없고 `packs: []` |
| integration | required (`applicable`) | 아래 「통합 계층 판정」 |
| e2e | required (`applicable`) | 아래 「E2E 계층 판정」 |

targets: 프로파일이 대상별 명령을 선언하지 않았다 — 계층마다 그 명령 하나다.

### pureFunctions

| 모듈 · export | 입력 | 출력 | 오류 | 부수효과 |
|---|---|---|---|---|
| `command-keys.mjs` `LINT_KEY` | — | `'lint'` | — | 없음 |
| `command-keys.mjs` `findUnusedCommandKeys` | commands · commandKeys · (기본) 알려진 키 | 모르는 키 목록(정렬) | 던지지 않는다 | 없음 |
| `step.mjs` `lintCommandFor` | profiles | lint 명령 또는 null | 던지지 않는다(배열 아님 · 빈 값 → null) | 없음 |
| `step.mjs` `buildStepBriefing` | 기존 + 프로파일 | `rerun` 끝 lint 항목 · `lintBeforeRecord` | 기존과 같다 | 없음 |
| `step.mjs` `renderStepBriefing` | 안내 | C5.2 글자 | 기존과 같다 | 없음 |

### unit — `tooling/validators/contracts.test.mjs`

테스트 이름 앞머리 `rg U<n>:`. 단언 대상만 적는다.

| id | 단언 |
|---|---|
| rg U1 | `LINT_KEY === 'lint'` · `CONVENTION_KEYS`가 `['preflight']` 그대로 · `findUnusedCommandKeys({ lint: {command:'x'} }, ['test.unit'])` → `[]` · `{ 'lint.docs': … }` → `['lint.docs']` · 세 번째 인자를 주면 그것만 쓴다 |
| rg U2 | `lintCommandFor`: 저장소 프로파일 명령 · 도메인보다 저장소 먼저 · 대상만 있음(`targets`) · 키 없음 → null · 명령 · 대상 둘 다 없음 → null · 배열 아님 → null · 반환이 `commandFor({commandKey:'lint'}, profiles)`와 같다 |
| rg U3 | 스키마 · 선언: capability 스키마 변형의 `lintCommand` enum은 `['rerun','before-record']`, 루트는 `['before-record']` · `test-execution`의 `final`만 `rerun`(`baseline` · 계층 변형에는 없음) · `specification` 루트가 `before-record` · 실제 capability가 스키마를 통과한다 |
| rg U4 | `buildStepBriefing` 최종 검증(`change` `final-verification`): lint를 선언한 프로파일 P+L의 `rerun` = P의 `rerun` + 끝 항목 `{layer:'lint', notApplicable:false, key:'lint', command, from}` · P만이면 lint 항목이 없다 · `baseline` 단계는 P+L에서도 lint 항목이 없다 · `bugfix-light` `unit-green`(대신 서는 목록)에는 있다 · `unit-red`의 `rerun`은 null |
| rg U5 | `lintBeforeRecord`: 네 흐름(`change` · `change-light` · `bugfix` · `bugfix-light`)의 `specification`에서 P+L이면 lint 명령, P면 null · `documentation` · `final-verification` 단계는 P+L에서도 null |
| rg U6 | 렌더: `specification` P+L 안내에 C5.2 묶음이 글자 그대로 「남겨야 하는 증거」 바로 앞에 있다(대상 있는 경우 · `command` null인 경우 포함) · P 안내의 렌더 = P+L 안내에서 그 묶음 줄을 뺀 렌더 · 최종 검증 P+L의 lint 두 줄과 적는 법의 넷째 `--artifact` · P의 최종 검증 · 기준선 렌더에 `lint` 줄이 없다 |
| rg U7 | 이 저장소 프로파일: `commands.lint` = `{ command: 'npm run lint:md', description: <C5.5 글자> }` · 명령에 `&&` · `;` · `|` · `generate` · `check`가 없다 · `package.json` `scripts['lint:md']`가 `markdownlint-cli2`로 시작하고 `&&` · `generate`가 없다 · 옛 주석 「코어가 찾는 키가 아니라 여기 적지 않는다」가 없고 C5.5 주석 세 줄이 있다 |
| rg U8 | 문서 글자: C1.1 · C1.2(문단 전부) · C1.3 · C2.1 · C2.2 · C4.1–C4.5 문장이 각 파일에 있다(공백을 접어 비교) · C1.2가 「스캐폴드 단계가 없는 흐름(`bugfix-light`)은 자격 밖이다」 뒤, `### 1.4.2` 앞 · C1.1 줄이 ADR-0085 줄 바로 다음 줄 · C4.3이 ADR-0085 문단 뒤 「UI 구현에서는:」 앞 · C4.4가 「## 다시 고정할 때」 앞 |
| rg U9 | `packs.yaml` `base.routing`에서 ADR-0085 줄 바로 다음 원소가 C3과 deepEqual · `owner`가 실행자로 풀린다 |
| rg U10 | C4의 새 문장(역할 문서 넷)에 이웃 capability · 단계 id가 없다 — `/logic-scaffold|test-design|test-execution|bugfix-light|(?<![-\w])baseline(?![-\w])|\b(unit|ui|integration|e2e)-(red|green|design|scaffold|reproduction|implementation)\b/`와 `` `implementation` `` · `` `specification` ``이 맞지 않는다. `baseline` 앞뒤가 `-` · 영숫자가 아닐 때만 맞으므로 C4.1의 `baseline-only`는 맞지 않는다 |
| rg U11 | 코드 · 문서 규칙: `findVendorNames`가 바뀐 문서 · `tooling/` 파일에서 `[]` · `lintCommandFor` · `LINT_KEY`의 JSDoc 블록에 `ADR-` · `#<숫자>`가 없다 |

기존 단언의 기대값 갱신: 이 변경 때문에만 깨지는 기존 단언(실제 `.agent-harness/profile.yaml`로 최종 검증 · 계약 고정 ·
`bugfix-light` `unit-green` 안내를 그려 줄을 통째로 비교하는 것)은 `unit-design`이 기대값을 갱신하고, 무엇을 왜 바꿨는지
그 단계 원본에 목록으로 적는다. ADR-0085의 기존 단언(br U16 · br E2 등)은 고치지 않는다 — 이 계약은 그 문장을 지우지 않는다.
그 밖에 깨지는 기존 단언은 계약 불일치로 보고한다.

### ui

해당 없음 — 화면이 없다.

### integration — `tooling/validators/generation-failure.test.mjs`

`rg I<n>:`. 임시 저장소에서 실제 `npm run step` · `node tooling/validators/validate.mjs --profile` 자식 프로세스를 돌리고
stdout · stderr · 종료 코드를 본다. 이 스위트는 오래 걸리므로 넷으로 묶는다.

| id | 경계 | 단언 |
|---|---|---|
| rg I1 (AC3) | 프로파일 파일 → `cli.mjs` → stdout | `lint`를 선언한 임시 프로파일로 `change specification`: 종료 0 · C5.2 묶음(돌리는 법 줄의 `--profile <그 경로> --run r1` 포함) · `change final-verification`: lint 두 줄 · 적는 법에 `final-verification-lint.txt` |
| rg I2 (AC3 음성) | 같은 경계 | `lint`를 선언하지 않은 프로파일로 `change specification` · `change final-verification` · `change baseline`: 종료 0 · 「기록 전에 돌릴 lint」 줄과 `  lint ` 줄이 없다. `lint`를 선언한 프로파일의 `change baseline`에도 `  lint ` 줄이 없다(D3-2) |
| rg I3 (D3-5) | 같은 경계 | `lint`를 선언한 프로파일로 `bugfix-light unit-green` 안내의 「다시 돌릴 명령」에 lint 줄과 `--name unit-green-lint`가 있다 |
| rg I4 (AC4) | 프로파일 파일 → `validate.mjs` | `--profile`로 `lint`를 선언한 임시 저장소 프로파일을 주면 `commands "lint"` 지적이 없다. `lint.docs`를 선언하면 `commands "lint.docs": 어느 변형의 commandKey도 아니고 규약 키도 아니다.`가 나온다 |

예상(고정 내용 아님): CLI는 `step.mjs` · `validate.mjs`를 그대로 부르므로 `logic` 뒤에 통합 테스트가 처음부터 통과할 수 있다.
그때의 판정(`moot` 여부)은 테스트 실행 쪽이 한다. 예상과 다르다는 것만으로는 계약 고정으로 되돌릴 까닭이 아니다.

### e2e — `tooling/validators/mirror.e2e.test.mjs`

`rg E<n>:`. E1은 커밋된 `.claude/agents/`를 읽고, E2는 생성기를 `--check`(파일을 쓰지 않고 어긋남만 본다)로 자식 프로세스에서 돌린다.

| id | 단언 |
|---|---|
| rg E1 (AC1 · AC2 · AC6) | `.claude/agents/`의 `test-runner.md`에 C4.1 두 문장, `tester.md`에 C4.2, `implementation.md`에 C4.3, `spec.md`에 C4.4가 있다. `test-runner.md`의 기존 ADR-0085 문장 순서(br E2)는 그대로다 |
| rg E2 (AC6) | 새 테스트다. `node tooling/generators/generate.mjs --check`가 종료 0이다 — `.claude/` · `.codex/`의 생성물이 지금 소스로 다시 생성한 결과와 같다 |

`.codex/agents/`에는 새 문장을 단언하지 않는다(래퍼에 본문이 없다). 래퍼가 원본을 가리킨다는 것은 이미 있는 E9 · E17 · E20 등이,
래퍼가 생성 결과와 같다는 것은 rg E2가 본다.

### 수용 기준과 계층

| AC | unit | integration | e2e |
|---|---|---|---|
| 1 남은 구현 행 · 넓힌 절차 · 패치 자리 | U8 · U9 | — | E1 |
| 2 막히면 멈춘다 · 대체 수단 없음 | U8 | — | E1 |
| 3 lint 키 · 선언한 프로파일에서만 | U1–U6 | I1–I3 | — |
| 4 이 저장소 프로파일 · exec · 검증 | U7 | I4 | — (최종 검증이 `npm run exec -- lint`를 이 저장소에서 돌린다) |
| 5 ADR · README | (documentation) | — | — |
| 6 생성물 반영 | — | — | E1 · E2 |
| 7 코드 · 문서 규칙 | U10 · U11 | — | — |

껍데기에서 어느 테스트가 red일지는 예상일 뿐이고 계약의 고정 내용이 아니다. 예상과 달라도 계약 고정으로 되돌릴 까닭이 아니다.

## 계층 해당 여부 판정

### 화면 계층 — 해당 없음

프로파일 `commands`에 `test.ui`가 없고 `packs: []`다(`.agent-harness/profile.yaml`을 읽음). 바뀌는 것은 CLI 출력 · YAML · JSON · 문서다.

### 통합 계층 판정 — 해당 있음

1. 참. AC3 · AC4의 관찰 지점은 프로파일 **파일**을 `loadProfiles`가 읽어 `cli.mjs`(프로세스)가 찍는 stdout과,
   `validate.mjs --profile`(프로세스)의 지적 · 종료 코드다. unit은 메모리의 프로파일 객체로 순수 함수만 부르고, 파일 로드 ·
   CLI 경계 · 검증기 진입을 보지 못한다(`tooling/briefing/exec-cli.mjs` · `validate.mjs` 150–175 · 889–899행을 읽음).
2. 참. `generation-failure.test.mjs`(프로파일의 통합 계층 파일)가 이미 최종 검증 안내의 적는 법 `--artifact` 목록(1676 ·
   1714행)과 계약 고정 단계 안내 줄(683행 부근)을 단언한다(검색 `final-verification-integration.txt` · `change specification`).
   이 변경이 그 두 안내의 출력(lint를 선언한 프로파일일 때)을 바꾼다.

### E2E 계층 판정 — 해당 있음

1. 거짓에 가깝다 — 사용자의 끝은 생성된 역할 문서인데 unit이 원본 역할 문서를 본다. 둘째 질문으로 판정한다.
2. 참. `mirror.e2e.test.mjs`(프로파일의 E2E 계층 파일)가 커밋된 `.claude/agents/test-runner.md` · `implementation.md`의
   문장을 단언한다(br E2, 549–567행을 읽음). 이 변경이 그 입력(역할 문서)을 바꾼다. 변경 파일 가운데 `capabilities/**` ·
   `workflows/**` · `packs/**` · `packages/**` · `.agent-harness/profile.yaml`이 `e2eExemptPaths` 밖이다.

## documentation-impact

`required`. 워크플로 절차(되돌림) · 라우팅 · 프로파일 계약(새 선택 키) · capability 스키마(새 필드) · 이 저장소 프로파일이 바뀐다.

| 문서 | 낡는 것 |
|---|---|
| `docs/adr/0086-remaining-impl-revert-and-lint-key.md` (새) | 아래 「ADR-0086이 담을 것」 |
| `README.md` | ADR 표에 ADR-0086 줄(ADR-0085 줄 바로 뒤) |
| `docs/consumer-profile.md` | 「무엇을 제공하는가」 표 `commands` 줄에 `lint`(규약 키 · lint만), 「`preflight`로 선언한다」 뒤에 「`lint`로 선언한다」 소절(무엇을 담고 무엇을 담지 않는지 · 어디서 돌는지 · 기준선 제외 · 선언 안 하면 출력 불변) |
| `docs/vocabulary.md` | `test.baseline.completed` · `test.baseline.result` 줄의 「최종 검증과 같은 명령」에 lint 제외를 더하고, `test.final.result` 줄에 lint 키를 선언했으면 lint 원본을 담는다는 것 |
| `docs/walkthrough.md` | 3절의 `baseline` 문단(142–144행)이 기준선을 「최종 검증과 같은 명령」이라고만 적는다. `docs/vocabulary.md`와 같은 괄호 「(프로파일의 `lint` 키는 빼고)」를 더하고 끝의 ADR 표기에 ADR-0086을 더한다 |
| `capabilities/test-execution/README.md` | 최종 검증이 lint 키를 돈다 · 남은 구현 절차가 모든 계층과 테스트 설계 되돌림으로 넓어졌다(71–74행 문단) |
| `capabilities/specification/README.md` | 「완료와 실패」에 lint 키를 선언한 저장소는 `contract-diff` 전에 lint를 돈다 |

`docs/operations.md` · 게이트 문서 · 역할 문서 · 훅 문서 · 프로파일은 테스트가 문장을 단언하므로 `logic` 단계가 C1–C5대로 고친다.
ADR-0085의 README 줄과 ADR 본문은 결정 당시 기록이라 고치지 않는다.

### ADR-0086이 담을 것

- 맥락: 「근거」의 사실(ADR-0085의 계기 한정 · `baseline-red`의 E2E 생성물 멈춤과 사람 개입 · `git apply` 손 적용 · 권한 제약의
  출처는 실행 환경 · 프로파일 주석과 검증기 · 판정 직전 lint 루프).
- 결정 1(1-A): 계층 · 계기를 가리지 않는다 · 없는 계층은 메인 에이전트가 `git restore`로 구현 전 상태로 · 되돌린 사실은
  red-proof의 둘째 `--artifact` · 생성물 규칙 · 멈추는 경우(새 파일 · 앞 계층과 겹침) · 라우팅 한 줄 · `bugfix-light`는 그대로.
- 결정 2(2-A): 막히면 다른 표기로 대신하지 않고 한 줄로 적고 멈춘다 · 허용 대체 수단 없음.
- 결정 3(3-A + 3-B): 선택 키 `lint`(lint만) · 최종 검증 목록 끝 · 계약 고정 단계 끝 안내 · 기준선 제외 · 기록 명령은 강제하지
  않음 · 게이트가 최종 검증의 lint 원본을 본다 · 새 capability 필드 `lintCommand` · 이 저장소 프로파일 선언.
- 딸린 결정 표: 위 「요구사항 밖에서 계약이 정한 것」의 D1-1 … D3-5를 한 줄씩(이 계약을 링크).
- 버린 대안과 까닭(여덟):
  - 1-0 지금대로 — 걸릴 때마다 세션이 멈추고 사람이 즉석에서 처리해 사람마다 다르게 한다.
  - 1-B 단계 안내 알림 — 막힌 구현 단계가 증거를 적지 않으면 알림이 뜨지 않는다(D1-3을 적지 않기로 했다). 코드 · 테스트 비용.
  - 1-C 자격 밖으로만 선언 — 사람 개입과 새 세션이 그대로 남는다.
  - 2-0 지금대로 — 손 적용과 패치의 차이가 기록되지 않고 환경마다 결과가 다르다.
  - 2-B 되돌리기 전용 도구 — 플랫폼이 묻거나 거부한 쓰기를 하네스 스크립트가 대신하는 길을 공식으로 연다. 사람 승인 · 읽기
    전용 경계를 따로 판단한 뒤 다시 본다.
  - 2-C 권한 투영에 허용 줄 — 제약의 출처가 하네스 설정이 아니어서 효과가 불확실하고, `git restore`는 작업 트리의 변경을
    버리는 쪽으로 면을 넓힌다(ADR-0015는 묻기 · 막기만 투영한다).
  - 3-0 지금대로 — 판정 직전 lint 루프(역할 호출 4회)가 되풀이되고 소비 저장소에서는 lint가 아예 안 돈다.
  - 3-C 쓰는 단계마다 lint — 구현 중간에 lint가 붉은 상태가 정상일 수 있고 쓰기 단계마다 비용이 는다.
- 대가: 사람 없는 실행은 되돌림이 막히면 여전히 멈춘다(멈춤을 없애지 않고 모양만 정한다) · 새 파일 · 앞 계층과 겹치는 파일도
  멈춘다 · 계약 고정마다 · 최종 검증마다 lint 한 번(수 초) · 전부터 있던 lint 실패는 기준선이 덮지 않아 키를 선언한 저장소가
  먼저 고쳐야 한다 · capability 스키마에 필드 하나.
- 다시 볼 조건: 되돌림 막힘으로 멈춘 실행이 되풀이되면 2-B(사람 승인 · 읽기 전용 경계 판단 뒤) · 계약 고정 뒤 쓴 문서의 lint
  실패가 판정에서 계속 걸리면 3-C · 남은 구현을 아무도 알아채지 못해 red가 잘못 `moot`/`confirmed`가 되면 1-B와 D1-3 ·
  새 파일 멈춤이 잦으면 파일 삭제의 승인 경로.
- 관계: ADR-0085(결정 2를 계층 · 계기로 넓힌다 — 그 글자는 그대로, `bugfix-light` 자격 그대로, 기준선은 lint를 돌리지 않는다) ·
  ADR-0052(기록 명령 · 어휘를 바꾸지 않는다 — 새 kind · status · 거절 없음, 계약 고정 lint를 강제하지 않는다) ·
  ADR-0062(하네스 자신의 프로파일이 `lint`를 선언한다 — 「일부러 넣지 않았다」에서 `npm run check`만 계속 넣지 않는다로 바뀐다) ·
  ADR-0026(`preflight` 규약 키와 같은 자리지만 `init`이 권하는 목록에는 넣지 않는다) · ADR-0064(다시 돌리는 목록) ·
  ADR-0077(`npm run exec`로 돈다) · ADR-0015(권한 투영을 바꾸지 않는다).

### 낡지 않는 것으로 확인한 문서

`docs/specs/*`의 다른 계약(정본, 고치지 않음) · `AGENT.md` · `DESIGN.md`(프로젝트 상수 무관) · `tooling/README.md`(`npm run exec`
줄은 키를 가리지 않는다고 이미 적는다 — 새 CLI 없음) · `capabilities/review/agents/review.md`(lint 원본이 빠진
`test.final.result`를 막는 규칙은 판정 단계에 걸린 `require-test-evidence` 게이트가 갖는다(C2.2). 판정 역할 문서에 한 줄 더 두는 것은
요구사항 범위에 없어 넓히지 않는다).

## contract-diff

첫 고정에는 앞선 고정본이 없었다. 새로 고정: 운영 문서 소절 2 · 표 줄 1 · 문장 1, 게이트 문단 2, 라우팅 줄 1, 역할
문서 문장 5, 훅 항목 1, 코드 export 2(`LINT_KEY` · `lintCommandFor`) · 기본 인자 1 · 안내 키 1(`lintBeforeRecord`) · 렌더 묶음 1,
스키마 필드 1, capability 선언 2, 프로파일 키 1. 바꾸는 것: ADR-0085 계약(`baseline-red.md`)의 글자는 없다 — 그 뒤에 더한다.

다시 고정한 것(C1–C5의 글자 · 시그니처와 계층 판정은 첫 고정 그대로다):

1. rg U10의 정규식과 AC7 규칙 — `baseline-only`가 단계 id `baseline`으로 걸리지 않게 했다.
2. Codex 역할 문서의 사실 — `.codex/agents/`는 본문 없는 래퍼라 바뀌지 않는다(조사한 사실 · 무엇이 바뀌는가 · C6 · rg E1).
   rg E2는 기존 테스트가 아니라 `generate.mjs --check`를 돌리는 새 테스트다. 문서 영향에 `docs/walkthrough.md`를 더했다.

## 시각 확인

해당 없음 — 화면이 없다.

## 가정과 미해결

- 가정: 「구현 전 상태」는 커밋하지 않는 흐름에서 HEAD다(구현이 커밋됐으면 구현 전 커밋). 그래서 앞 계층과 겹치는 파일은 되돌릴
  수 없다고 보고 멈춘다(D1-7).
- 가정: 요구사항의 「생성물은 소스를 되돌린 뒤 다시 생성」은 소스가 그 계층 것일 때의 규칙이고, 소스가 앞 계층 것이면 생성물
  경로를 `git restore`로 되돌리는 것이 같은 뜻(구현 전 생성물)이다(D1-5).
- 가정: 라우팅 「행」은 테스트 실행 역할 문서에서는 표가 아니라 문장(C4.1)이다 — 그 문서에 라우팅 표가 없다.
- 가정: AC6의 「생성물(`.claude/` · `.codex/`)의 글자에 같은 내용이 반영」은 소스를 다시 생성한 결과와 커밋이 같다는 뜻이다.
  `.codex/agents/`는 원본을 복제하지 않는 구조라 가리키는 것이 반영이다. 생성기를 바꿔 본문을 복제하게 하지 않는다.
- 미해결 없음.

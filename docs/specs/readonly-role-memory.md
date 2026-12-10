# 계약: 읽기 전용 역할은 메모리를 선언하지 않고, 단계 안내는 쓰기 도구를 사실대로 말한다

- 흐름: `change` · run `2026-12-10-readonly-role-memory`
- 요구사항: `requirements` 단계가 낸 작업 스펙이다(완결성 `passed`, 추론 없음). 그 파일은
  커밋되지 않으므로 수용 기준 일곱을 아래 「요구사항」에 옮겨 적었다.
- 근거: 같은 날의 조사(run `2026-12-10-readonly-role-write-tools`)가 확인한 것 — 역할에
  `memory`를 선언하면 실행 환경이 Read · Write · Edit를 더하고, 그 도구는 메모리 폴더 밖에서도
  동작한다. `memory`를 선언하고 쓰기 도구를 선언하지 않은 역할은 넷이고, 그 가운데 둘
  (test-runner · review)이 `readonly: true`다. 새 결정은 ADR-0076에 적는다.
- 앞선 계약과의 관계: [`step-briefing-gaps.md`](step-briefing-gaps.md)의 C6(쓰는 도구 줄)이 정한
  두 줄의 글자는 그대로다. 이 계약은 그 줄을 **내는 조건**을 좁히고 줄 하나를 더한다.
  `docs/specs/`의 다른 문서는 고치지 않는다.

## 요구사항

1. `capabilities/test-execution/capability.yaml`과 `capabilities/review/capability.yaml`에 `memory`
   키가 없고 `readonly: true`는 남아 있다. 재생성 뒤 `.claude/agents/`의 test-runner · review
   정의 앞머리에 `memory:` 줄이 없다.
2. `readonly: true`와 `memory`를 함께 선언한 역할을 가진 입력에서 `npm run validate`는 0이 아닌
   종료 코드로 끝나고, 출력에 그 역할 이름과 이유(메모리를 켜면 실행 환경이 쓰기 도구를 더한다)를
   한 줄로 담는다. 현재 저장소(두 역할의 memory 제거 뒤)에서는 이 검사가 통과한다.
3. `npm run step`의 표준 출력에서, 증거 원본 파일이 필수인 단계의 역할이 (a) Write · Edit ·
   NotebookEdit와 `memory`를 모두 선언하지 않았으면 기존 「Write · Edit 도구가 없다 — …」 줄이
   나오고, (b) `memory`를 선언했고 쓰기 도구를 선언하지 않았으면 그 줄이 나오지 않고 「메모리
   설정 때문에 실행 환경이 쓰기 도구를 준다」는 뜻의 한 줄이 나오며, (c) 선언 `tools`가 빈
   목록이면 기존 「도구가 없다 — 글로 반환한다」 줄이 그대로 나온다. git-operator ·
   rollout-operator 단계는 (b)로 나온다.
4. `docs/adr/`에 0076 문서가 있고 결정 · 버린 길 3가지 · 대가 3가지 · 다시 볼 조건을 담는다.
   README ADR 표에 0076 행이 있고, ADR-0069 · ADR-0075에는 0076을 가리키는 줄만 더해졌다.
5. `npm run generate` 뒤 `npm run validate`가 통과하고, 프로파일 명령 `test.unit` ·
   `test.integration` · `test.e2e` 세 개가 모두 통과한다. 생성물이 커밋 상태와 재생성 결과에서
   일치한다.
6. `tooling/**/*.mjs`의 새 주석은 규칙을 지킨다(아래 「제약」). 문서와 `tooling/**/*.mjs`에 리뷰
   봇 업체 이름이 없다. 역할 문서에 이웃 capability 이름이 새로 생기지 않았다.
7. 구현 뒤 확인(메인이 수행): 새 정의로 test-runner · review를 불러 도구 이름 목록을 받아
   Write · Edit 유무를 보고에 그대로 적는다. 테스트 계층의 대상이 아니다.

하지 않는 것: git-operator · rollout-operator의 선언 변경, 생성기가 금지 도구 목록 · 권한 모드 ·
훅을 내게 하는 것, Codex 생성물의 동작 변경(선언이 바뀌어 생성물이 따라 바뀌는 것은 허용),
트리 대조(`tooling/briefing/tree.mjs`)의 변경.

## 제약

구현 · 테스트 · 문서화 단계가 모두 지킨다.

- `tooling/` 코드와 테스트에 이력 서술 · PR 번호 · 결정 이유 문단을 주석으로 쓰지 않는다. 함수당
  많아야 한 줄 설명, 코드만으로 알 수 없는 함정 한 줄, 객체 모양을 알리는 타입 줄만 쓴다.
- 문서(`docs/**/*.md` · `README.md`)와 `tooling/**/*.mjs`에 리뷰 봇 업체 이름을 적지 않는다.
- 역할 문서는 이웃 capability의 이름을 적지 않는다.
- `.claude/` · `.codex/`는 손으로 고치지 않는다. 소스를 고치고 `npm run generate`로 갱신한다.
- **`npm run generate`는 E2E red를 확인한 뒤, `e2e-implementation` 단계에서만 돌린다**
  (「단계별 분할」).

## 무엇이 바뀌는가

| 곳 | 지금 | 바뀐 뒤 |
|---|---|---|
| 선언 2개 | test-runner · review가 `readonly: true`와 `memory: project`를 함께 선언한다 | `memory` 키가 없다. `readonly: true`는 그대로다 (C1) |
| 판정 역할 문서 | 수행 순서 4번이 메모리를 전제로 말한다 | 메모리를 전제하지 않는다 (C2) |
| 검증 | `readonly`인 역할이 쓰기 도구를 **선언**했는지만 본다 | `readonly`와 `memory`의 동시 선언도 실패다 (C3 · C4) |
| 단계 안내의 쓰는 도구 줄 | 쓰기 도구를 선언하지 않은 역할 모두에 「Write · Edit 도구가 없다 — …」 | `memory`를 선언한 역할에는 그 줄 대신 다른 한 줄 (C5 · C6) |
| 생성물 | `.claude/agents/{test-runner,review}.md` 앞머리에 `memory: project` | 그 줄이 없다. review 본문은 C2를 따라 바뀐다 (C7) |

증거 어휘 · CLI 인자 · 스키마(`memory`는 여전히 선택 문자열) · 흐름의 단계 · 생성기 코드 · 트리
대조는 바뀌지 않는다.

화면이 없다. 컴포넌트 · props · API 스키마 · 측정 이벤트는 이 변경에 없다(요구사항의
`measurement`가 「없음」). 이 저장소에는 `tsconfig`도 TypeScript 소스도 없어 타입 계약 파일을
두지 않는다(기존 `docs/specs/`의 규약과 같다). 고정하는 것은 아래의 함수 입출력과 문자열이다.

## 고정하는 계약

### C0. 「memory를 선언했다」의 뜻

검증(C3)과 단계 안내(C5)가 같은 규칙을 쓴다 — **`agent.memory`가 truthy다.** 생성기가 앞머리에
`memory:` 줄을 내는 조건(`tooling/generators/generate.mjs`의 `if (agent.memory)`)과 같다. 실행
환경이 도구를 더하는 것은 그 줄이 있을 때이기 때문이다. 스키마가 `memory`를 문자열로 받으므로
스키마를 통과한 문서에서는 「키가 있고 빈 문자열이 아니다」와 같다. 값(`project` · `user` ·
`local`)은 가르지 않는다.

두 모듈은 이 규칙을 각자 적는다. `step.mjs`와 `agent-readonly.mjs`는 지금도 `WRITE_TOOLS`를 각자
두고 서로 불러오지 않는다.

### C1. 선언 — `capabilities/{test-execution,review}/capability.yaml`

- `entrypoints.agents[]`의 `test-runner` · `review` 항목에서 `memory: project` 줄을 지운다.
- 같은 항목의 `readonly: true` · `tools` · 그 밖의 키는 건드리지 않는다.
- `capabilities/git-operations/capability.yaml` · `capabilities/rollout/capability.yaml`은 고치지
  않는다. 두 역할은 `memory: project`를 그대로 둔다.

### C2. 역할 문서 — `capabilities/review/agents/review.md`

「호출되면」 순서의 4번 「메모리에서 이전에 지적했던 반복 이슈를 확인하고 같은 기준을
적용합니다.」를 아래로 바꾼다. 번호는 그대로 둔다.

```text
4. 넘겨받은 기록에 이전 판정의 지적이 있으면 반복 이슈를 확인하고 같은 기준을 적용합니다.
```

같은 문서의 「읽기 전용입니다 …」(제약)와 「읽기 전용이라 파일을 쓰지 못합니다 …」(반환)는
고치지 않는다. 메모리를 전제하지 않고, 선언에서 `memory`가 빠지면 Write · Edit에 대해 사실이
된다. 뒤 문장은 기존 단위 테스트가 글자로 단언한다.

`capabilities/test-execution/agents/test-runner.md`는 고치지 않는다. 「읽기 전용이다」(제약)와
「읽기 전용이라 실행 출력은 러너가 남긴 파일이 원본입니다」(반환)를 확인했고 둘 다 메모리를
전제하지 않는다. 문서에 「메모리」 · `memory`라는 낱말이 없다(검색 0건).

### C3. `findReadonlyMemory` — `tooling/validators/agent-readonly.mjs`

```js
/**
 * @param {Array<{id: string, readonly?: boolean, memory?: string}>|null|undefined} agents
 * @returns {Array<{agent: string, memory: string}>}
 */
export function findReadonlyMemory(agents)
```

- `agent.readonly === true`이고 C0대로 `memory`를 선언한 역할마다 `{ agent: agent.id, memory:
  agent.memory }` 하나를 낸다. 순서는 입력 순서다.
- `readonly`가 `true`가 아니면(없음 · `false`) 대상이 아니다. **명시한 값만 본다** — 생성기가
  권한에서 계산한 읽기 전용(`permissions.filesystem !== 'write'`)은 보지 않는다.
  `findReadonlyWriteTools`와 같은 기준이다.
- `agents`가 `undefined` · `null` · 빈 배열이면 `[]`다. `tools`는 보지 않는다. 던지지 않는다.
- 부수효과가 없다. 입력을 바꾸지 않는다.
- `findReadonlyWriteTools`의 시그니처 · 반환 · 동작은 바뀌지 않는다. 두 함수는 서로를 부르지
  않고, 같은 역할이 양쪽에 다 걸릴 수 있다.

### C4. 검증 호출부와 메시지 — `tooling/validators/validate.mjs`

`checkReadonlyAgents(file, agents, label)`이 기존 검사 뒤에 `findReadonlyMemory(agents)`의 결과마다
`fail`을 한 번 부른다. 호출 자리 셋(`capability` · `variant:<이름>` · `profile`)은 그대로다 — 그
함수 하나를 고치면 셋 모두에 걸린다.

메시지는 한 줄이고 글자를 고정한다.

```text
${label} 에이전트 "${agent}": readonly인데 memory를 선언했다 — 메모리를 켜면 실행 환경이 쓰기 도구(Write · Edit)를 더한다. (ADR-0076)
```

기존 메시지(「readonly인데 쓰기 도구 "…"을 들고 있다. (ADR-0007)」)는 바뀌지 않는다. 종료 코드는
기존 규칙 그대로다 — 문제가 하나라도 있으면 1.

### C5. 단계 안내의 역할 판정 — `tooling/briefing/step.mjs` `buildStepBriefing`

반환의 `agents[]` 항목은 아래 셋 가운데 **많아야 하나**의 플래그를 갖는다. 위에서부터 먼저 맞는
것 하나다. 새 export는 두지 않는다 — 판정은 이미 순수한 `buildStepBriefing`의 반환으로 관찰한다.

| 순서 | 조건 (선언만 본다) | 플래그 |
|---|---|---|
| 1 | `tools`가 배열이고 비어 있다 | `toolless: true` (지금과 같다. `memory`는 보지 않는다) |
| 2 | `tools`가 비어 있지 않은 배열이고 `Write` · `Edit` · `NotebookEdit`가 하나도 없고, C0대로 `memory`를 선언했다 | `memoryWrites: true` (새 플래그) |
| 3 | `tools`가 비어 있지 않은 배열이고 그 셋이 하나도 없고, `memory`를 선언하지 않았다 | `readOnly: true` |
| — | 그 밖(쓰기 도구를 선언했다 · `tools`가 배열이 아니다) | 플래그 없음 |

- 맞지 않는 플래그는 키 자체를 두지 않는다(지금의 `toolless` · `readOnly`와 같은 방식).
- 역할의 `readonly` 필드는 여기서 보지 않는다. 지금도 보지 않는다.
- `id` · `background` · `isolation`은 바뀌지 않는다.

### C6. 단계 안내의 줄 — `tooling/briefing/step.mjs` `renderStepBriefing`

줄을 내는 조건(그 단계의 증거에 `artifactRequired`가 하나라도 있다)과 자리(그 역할의 `agent:` 줄
바로 아래, 들여쓰기 공백 13칸)는 바뀌지 않는다.

| 플래그 | 줄 |
|---|---|
| `toolless` | 지금의 두 줄 그대로 |
| `readOnly` | 지금의 한 줄 그대로 — `Write · Edit 도구가 없다 — 역할이 증거 원본 파일을 남기지 않았으면 부른 쪽이 반환을 그대로 옮겨 적는다` |
| `memoryWrites` | 새 한 줄 (아래) |

```text
Write · Edit를 선언하지 않았지만 메모리 설정 때문에 Claude Code 실행 환경이 쓰기 도구를 준다 — 역할이 증거 원본 파일을 남기지 않았으면 부른 쪽이 반환을 그대로 옮겨 적는다
```

- 새 줄에는 「Write · Edit 도구가 없다」 · 「파일을 쓰는 도구」 · 「남기지 못하면」이라는 글자가
  없다. 기존 테스트가 그 글자가 없음을 정규식으로 본다.
- `memoryWrites`인 역할에는 `readOnly` 줄이 나오지 않는다. 한 역할 아래에 이 세 종류의 줄이 둘
  이상 나오지 않는다.

지금의 선언으로 나오는 결과: test-runner · review는 `readOnly` 줄(C1 뒤), git-operator ·
rollout-operator는 `memoryWrites` 줄, 요구사항 논의 역할은 `toolless` 두 줄.

### C7. 생성물

생성기 코드는 고치지 않는다. C1 · C2 뒤 `npm run generate`가 내는 차이는 아래뿐이어야 한다.

- `.claude/agents/test-runner.md` — 앞머리에서 `memory: project` 줄이 빠진다.
- `.claude/agents/review.md` — 앞머리에서 `memory: project` 줄이 빠지고 본문 4번이 C2대로 바뀐다.

`.codex/agents/{test-runner,review}.toml`의 `sandbox_mode = "read-only"`는 그대로다.
`.claude/agents/{git-operator,rollout-operator}.md`의 `memory: project`도 그대로다. 위 두 파일
말고 다른 생성물이 바뀌면(역할 문서를 가리키는 색인 파일은 예외) 멈추고 알린다.

### 다루지 않는 것

- `tools: []`이면서 `memory`를 선언한 역할. 요구사항 3-(c)대로 `toolless` 줄을 그대로 낸다. 그런
  선언은 지금 없다.
- 셸(`Bash`)로 쓰는 길. 검증은 지금도 잡지 못하고 이 변경도 잡지 않는다.
- 실행 환경이 실제로 도구를 주는지를 도구가 아는 것. 안내는 선언만 본다.

## 단계별 분할

생성기의 입력(`capabilities/`)을 고치는 변경이라 계층마다 누가 무엇을 고치는지 고정한다.

확인한 사실: 커밋된 생성물을 읽는 테스트는 `test.e2e`(`mirror.e2e.test.mjs`)에만 있다.
`test.unit`(`contracts.test.mjs`)이 읽는 생성물은 이 변경과 무관한 파일의 존재 여부와
`.codex/agents/accessibility-audit.toml`뿐이다. `test.integration`(`generation-failure.test.mjs`)은
생성기를 임시 폴더로 돌리고 커밋된 생성물을 읽지 않는다. 생성물과 소스의 대조
(`generate.mjs --check`)는 세 계층 명령 어디에도 없고 `npm run check`와 CI에만 있다. 그러므로
선언을 먼저 고쳐도 unit · integration의 green은 재생성 없이 성립한다.

| 단계 | 고치는 것 | 고치지 않는 것 |
|---|---|---|
| `logic-scaffold` | `agent-readonly.mjs`에 `findReadonlyMemory` 자리(빈 배열을 내는 export) | 그 밖 전부 |
| `unit-design` | `contracts.test.mjs`에 U1 – U14 | 제품 코드 |
| `logic` | C3(`agent-readonly.mjs`) · C5 · C6(`step.mjs`) · **C1(capability.yaml 2개)** · **C2(`review.md`)** | `validate.mjs` · 생성물 · 문서 |
| `integration-design` | `generation-failure.test.mjs`에 I27 – I30 | 제품 코드 |
| `integration-implementation` | C4(`validate.mjs`의 `checkReadonlyAgents`와 import) | 생성물 · 문서 |
| `e2e-design` | `mirror.e2e.test.mjs`에 E5 – E7 | 제품 코드 · 생성물 |
| `e2e-implementation` | **`npm run generate`만 돌린다.** 그 뒤 `npm run validate`와 `node tooling/generators/generate.mjs --check`로 확인한다 | 소스 · 생성물을 손으로 고치지 않는다 |
| `documentation` | 「documentation-impact」의 문서 | 생성기 입력(`capabilities/` · `workflows/` · `packs/`) |

C1 · C2를 `logic`에 두는 까닭: 기존 단위 테스트 둘이 **실제 선언**으로 판정 역할이 `readOnly`
줄을 받는다고 단언한다(「실제 판정 역할이 읽기 전용으로 나오고 …」 · 「실제 판정 역할은 읽기
전용 줄을 …」). C5만 고치고 선언에 `memory`가 남으면 그 둘이 빨개진다. 통합 테스트 I22도 같은
것을 CLI로 본다. 선언과 C5는 한 단계에서 함께 바뀌어야 한다. C2는 생성기의 입력이라 재생성
앞에 있어야 하고, 재생성을 한 번만 하려면 C1과 같은 단계가 맞다.

`logic` 뒤부터 `e2e-implementation` 앞까지 `generate.mjs --check`는 어긋남을 보고한다. 예정된
상태이고 그 사이에 `npm run check`를 green의 근거로 쓰지 않는다.

`documentation` 단계가 고치는 문서는 생성기가 읽지 않는다(`tooling/generators/`에서 `docs/` ·
ADR을 읽는 코드가 없다). 그 단계 뒤에 다시 생성할 일이 없다.

## 작업 단위와 병렬화

| 단위 | 책임 | 파일 | 단계 | 독립성 |
|---|---|---|---|---|
| W1 | 읽기 전용과 메모리의 동시 선언을 찾는다 | `tooling/validators/agent-readonly.mjs` | `logic` | 독립 |
| W2 | 역할의 쓰기 도구 줄을 선언에서 판정해 낸다 | `tooling/briefing/step.mjs` | `logic` | 독립 |
| W3 | 두 역할의 선언과 판정 역할 문서에서 메모리를 뺀다 | `capabilities/{test-execution,review}/capability.yaml` · `capabilities/review/agents/review.md` | `logic` | 독립 |
| W4 | 검증이 W1의 결과를 실패로 낸다 | `tooling/validators/validate.mjs` | `integration-implementation` | W1 뒤 |
| W5 | 생성물을 선언에 맞춘다 | `npm run generate` | `e2e-implementation` | W3 뒤 |
| W6 | 문서 | 「documentation-impact」 | `documentation` | W1 – W5 뒤 |

W1 · W2 · W3은 파일이 겹치지 않아 병렬로 할 수 있다. 다만 unit green은 셋이 다 끝나야 선다.
테스트 파일은 계층마다 하나라 계층 안의 테스트 작성은 한 사람이 한다.

## test-plan

### layers

| 계층 | 판정 | 사유 |
|---|---|---|
| `unit` | required | 판정 함수 둘(C3 · C5)과 문자열 하나(C6)가 바뀐다. 동작 변경이라 생략할 수 없다 |
| `ui` | not-applicable | 프로파일에 `test.ui` 명령이 없고 `packs: []`다. 화면이 없다 |
| `integration` | required | 아래 「통합 계층 판정」 |
| `e2e` | required | 아래 「E2E 계층 판정」 |

`targets`: 프로파일이 계층 명령을 대상별로 선언하지 않았다(`commands.<key>.targets` 없음). 적을
것이 없다.

### pureFunctions

| 모듈 | export | 입력 | 출력 | 오류 | 부수효과 |
|---|---|---|---|---|---|
| `tooling/validators/agent-readonly.mjs` | `findReadonlyMemory` | 역할 선언 배열 또는 없음 | `{agent, memory}[]` (C3) | 던지지 않는다 | 없음 |
| `tooling/briefing/step.mjs` | `buildStepBriefing` (기존) | 기존과 같다 | `agents[]`의 플래그가 C5를 따른다 | 기존과 같다 | 없음 |
| `tooling/briefing/step.mjs` | `renderStepBriefing` (기존) | 안내 객체 | 문자열. 역할 줄이 C6을 따른다 | 기존과 같다 | 없음 |

### unit — `tooling/validators/contracts.test.mjs`

기존 테스트는 고치지 않는다. `findReadonlyWriteTools`의 테스트 여섯과 쓰는 도구 줄의 기존
테스트가 그대로 통과해야 한다.

| id | 단언 | red인 까닭 |
|---|---|---|
| U1 | `findReadonlyMemory([{id:'review', readonly:true, memory:'project', tools:['Read']}])`가 `[{agent:'review', memory:'project'}]`다 | 자리만 있다 |
| U2 | `readonly:true`이고 `memory`가 없으면 `[]`다 | (자리로도 통과 — 보호 단언) |
| U3 | `readonly`가 없거나 `false`이고 `memory:'project'`면 `[]`다 | (보호 단언) |
| U4 | `memory`가 `user` · `local`이어도 찾는다. 입력 순서대로 낸다 | 자리만 있다 |
| U5 | `undefined` · `null` · `[]` · `memory:''`에서 `[]`이고 던지지 않는다 | (보호 단언) |
| U6 | `readonly:true` · `memory` · `Write`를 다 든 역할에서 `findReadonlyMemory`와 `findReadonlyWriteTools`가 각자 하나씩 낸다 | 자리만 있다 |
| U7 | 실제 선언: test-execution의 `test-runner`와 review의 `review` 항목에 `memory` 키가 없고 `readonly === true`다. git-operations · rollout의 역할은 `memory === 'project'`다. 모든 `capabilities/*/capability.yaml`의 `entrypoints.agents`와 변형의 `entrypoints.agents`에서 `findReadonlyMemory`가 `[]`다 | 선언에 `memory`가 있다 |
| U8 | (a) `tools:['Read','Grep','Bash']` · `memory` 없음 → `readOnly === true`, `memoryWrites` 키 없음, 기존 줄이 글자 그대로 한 번 | (보호 단언) |
| U9 | (b) 같은 `tools` · `memory:'project'` → `memoryWrites === true`, `readOnly` 키 없음, C6의 새 줄이 공백 13칸 뒤에 글자 그대로 한 번, 「Write · Edit 도구가 없다」 없음 | 판정이 없다 |
| U10 | (b)의 새 줄이 그 역할의 `agent:` 줄 바로 다음 줄이다 | 판정이 없다 |
| U11 | (c) `tools:[]` → `toolless` 두 줄 그대로. `tools:[]` · `memory:'project'`도 같은 두 줄이고 새 줄이 없다 | (보호 단언) |
| U12 | `tools:['Read','Write']` · `memory:'project'`와 `tools` 없음 · `memory:'project'`에서 세 종류의 줄이 하나도 없고 플래그도 없다 | (보호 단언) |
| U13 | `artifactRequired`인 증거가 없는 단계에서는 (b)에도 줄이 없다. 플래그는 있다 | 판정이 없다(플래그) |
| U14 | 실제 선언과 실제 흐름: `change`의 `commit`(git-operator)과 `rollout`의 `apply`(rollout-operator)가 새 줄을 받고 기존 줄을 받지 않는다. `change`의 `final-verification`(test-runner)과 `review`가 기존 줄을 받고 새 줄을 받지 않는다 | 판정이 없다 |

### ui

없다. 화면 컴포넌트 · props · test-id가 이 변경에 없다.

### integration — `tooling/validators/generation-failure.test.mjs`

함께 도는 것: 검증 CLI(`validate.mjs`: 스키마 → `checkReadonlyAgents` → `fail` → 종료 코드),
단계 안내 CLI(`cli.mjs`: 실제 `capabilities/` 읽기 → `buildStepBriefing` → 표준 출력), 생성기
(실제 선언 → 임시 폴더의 `.claude/agents/`).

| id | 시작점 · 행동 | 단언 | 도착 때 |
|---|---|---|---|
| I27 | 임시 폴더에 `agents`에 `readonly: true` · `memory: project`인 역할 하나를 가진 프로파일을 쓰고 `node tooling/validators/validate.mjs --profile <그 파일>` | 종료 코드 1. 표준 오류에 C4의 메시지가 `profile 에이전트 "<id>": …`로 글자 그대로 한 줄 있다 | **red** — 호출부가 없다 |
| I28 | I27과 같은 프로파일에서 `memory`만 뺀 것 | 출력에 「memory를 선언했다」가 없다. 종료 코드 0(하네스의 실제 선언이 이 검사를 통과한다는 것도 함께 본다) | green — I27의 대조군 |
| I29 | 단계 안내 CLI를 실제 선언으로: `change commit` · `rollout apply` · `change final-verification` | 앞의 둘은 C6의 새 줄이 있고 기존 `READ_ONLY_LINE`이 없다. 셋째는 `READ_ONLY_LINE`이 있고 새 줄이 없다. 종료 코드 0 | green — CLI 경로의 보호 단언 |
| I30 | `generate.mjs --into <임시 폴더>` | 낸 `.claude/agents/test-runner.md` · `review.md`의 앞머리에 `memory:` 줄이 없다. `git-operator.md` · `rollout-operator.md`의 앞머리에는 `memory: project`가 있다 | green — 생성 경로의 보호 단언 |

기존 I22(실제 선언으로 review가 읽기 전용 줄을 받는다)는 고치지 않고 그대로 통과해야 한다.

이 계층에서 red로 증명되는 것은 I27 하나다. I28 – I30은 `logic` 단계가 이미 성립시킨 것을
프로세스 경계 너머에서 다시 보는 단언이라 도착 때 green이다 — red 단계가 놀라지 않도록 여기
적는다.

I27의 프로파일은 그 밖의 검사를 모두 통과해야 한다(그래야 I28이 0으로 끝난다). 프로파일의
`agents` 항목이 요구하는 필드와 파일 참조는 테스트 설계가 `packages/manifest-contracts/
profile.schema.json`과 `examples/consumer-repo`에서 확인해 맞춘다. 통과하는 최소 프로파일을 만들
수 없으면 I28의 종료 코드 단언을 빼지 말고 멈춰 알린다.

### e2e — `tooling/validators/mirror.e2e.test.mjs`

시작점: 이 저장소에서 역할을 부르는 사람의 실행 환경이 읽는 파일 — 커밋된 생성물. 생성기를
돌리지 않는다.

| id | 읽는 것 | 단언 | 도착 때 |
|---|---|---|---|
| E5 | `.claude/agents/test-runner.md` · `.claude/agents/review.md`의 앞머리(첫 `---` 묶음) | `memory:`로 시작하는 줄이 없다. `tools:` 줄에 `Write` · `Edit` · `NotebookEdit`가 없다 | **red** — `memory: project`가 있다 |
| E6 | `.claude/agents/review.md` 본문 | 「메모리에서 이전에 지적했던」이 없고 C2의 새 문장이 있다 | **red** |
| E7 | `.codex/agents/test-runner.toml` · `review.toml`, `.claude/agents/git-operator.md` · `rollout-operator.md` | 앞의 둘에 `sandbox_mode = "read-only"`가 있다. 뒤의 둘 앞머리에 `memory: project`가 있다 | green — 범위 밖이 그대로라는 보호 단언 |

E5 · E6은 `e2e-implementation`이 `npm run generate`를 돌린 뒤에만 green이 된다. 그 전에 생성물을
손으로 고쳐 green을 만들지 않는다.

### 수용 기준과 계층

| 수용 기준 | 보는 곳 |
|---|---|
| 1 | U7(선언) · I30(생성 경로) · E5 · E7(커밋된 생성물) |
| 2 | U1 – U6(판정) · I27 · I28(종료 코드와 메시지) |
| 3 | U8 – U14 · I29 · 기존 I22 |
| 4 | 문서화 단계 — `documentation-impact` |
| 5 | `e2e-implementation`의 확인(`validate` · `--check`)과 `final-verification` |
| 6 | 판정 단계가 diff로 본다 |
| 7 | 메인이 구현 뒤 수행한다. 테스트 계층 밖이다 |

## 계층 해당 여부 판정

### 화면 계층 — 해당 없음

`.agent-harness/profile.yaml`에 `commands.test.ui`가 없고 `testing.layers`에 `ui`가 없으며
`packs: []`다. 바뀌는 것은 CLI의 표준 출력 · 종료 코드와 선언 · 생성물 파일이다.

### 통합 계층 판정 — 해당 있음

두 질문 모두 참이다.

1. **관찰 지점이 둘 이상의 실제 모듈 또는 프로세스 경계 뒤에 있고 unit이 그 경로를 보지
   못하는가 — 참.** 수용 기준 2의 관찰 지점은 `npm run validate`의 종료 코드와 출력이다.
   `validate.mjs`는 불러오면 곧바로 저장소 전체를 검사하고 `process.exit`를 부르는 스크립트라
   단위 테스트가 불러올 수 없다(`contracts.test.mjs`는 `agent-readonly.mjs`만 불러온다). 판정
   함수 → 호출부의 `fail` → 종료 코드의 경로는 프로세스를 띄워야 보인다. `validate.mjs:74` ·
   `:280-284` · `:329-337` · `:951` · `:1307-1311`을 읽어 확인했다.
2. **통합 계층에 배정한 파일이 이 변경이 바꾸는 값 · 동작을 이미 단언하는가 — 참.**
   `generation-failure.test.mjs`의 I22가 실제 선언으로 단계 안내 CLI를 돌려 review 단계에
   `READ_ONLY_LINE`이 나온다고 단언한다(`:545` · `:735-747`). 이 변경은 그 줄을 내는 조건과 그
   역할의 선언을 함께 바꾼다. `READ_ONLY_LINE` · `validate.mjs` · `memory`를 그 파일에서 검색해
   확인했다.

### E2E 계층 판정 — 해당 있음

수용 기준 1 · 5의 관찰 지점이 커밋된 생성물이다 — 실행 환경이 역할을 띄울 때 읽는
`.claude/agents/*.md`의 앞머리. 프로파일은 E2E 계층을 「커밋된 생성물을 읽는다」로 배정했고
(`mirror.e2e.test.mjs`), 그 파일은 이미 `.claude/agents/spec.md`를 읽는 단언(E2)을 갖고 있다.
unit · integration은 커밋된 생성물을 읽지 않으므로(「단계별 분할」의 확인) 선언만 고치고
재생성을 빠뜨린 상태를 잡는 것은 이 계층과 `--check`뿐이다.

## documentation-impact

판정: **required.** 검증이 막는 것 하나가 늘고, 단계 안내의 줄 하나가 늘고, 두 역할의 구성이
바뀐다.

| 문서 | 무엇을 | 단계 |
|---|---|---|
| `docs/adr/0076-readonly-role-memory.md` (새 파일) | 결정(읽기 전용으로 선언한 역할은 메모리를 선언하지 않는다 · 검증이 그 조합을 막는다 · 안내는 메모리를 선언한 역할에 다른 줄을 낸다), 버린 길 셋(금지 도구 목록을 생성물에 낸다 · 메모리 범위를 옮긴다 · 선언에 쓰기 도구를 더한다), 대가 셋(두 역할은 지속 메모리를 잃는다 · 셸을 가진 역할은 여전히 셸로 쓸 수 있다 · 메모리를 끄면 쓰기 도구가 빠진다는 것은 문서와 관찰에 기댄 것이다), 다시 볼 조건. 머리말 형식은 ADR-0075를 따른다 | `documentation` |
| `README.md` | ADR 표의 0075 행 아래에 0076 행 | `documentation` |
| `docs/adr/0069-unattended-run-gaps.md` | 결정 3의 「이 줄의 글자는 ADR-0075가 다시 고쳤다 …」 아래에 0076을 가리키는 한 줄. 다른 본문은 고치지 않는다 | `documentation` |
| `docs/adr/0075-step-briefing-gaps.md` | 결정 2 끝에 0076을 가리키는 한 줄(줄을 내는 조건이 0076에서 좁아졌다). 다른 본문은 고치지 않는다 | `documentation` |
| `docs/operations.md` | (1) 「`Write` · `Edit`을 선언하지 않은 역할(판정 역할 등)은 …」 문단 — `memory`를 선언한 역할에는 다른 줄이 나온다는 것과 그 까닭. (2) 「역할의 메모리 폴더 … 판정 역할이 메모리에 적는 것은 제품 변경이 아니다」 — 판정 역할은 이제 메모리가 없으므로 주어를 맞춘다. 트리에 넣지 않는다는 규칙은 그대로다. (3) §2.4 「막아준다」의 「`readonly` 역할이 쓰기 도구를 드는 것」 줄에 메모리 동시 선언을 더한다 | `documentation` |
| `capabilities/review/agents/review.md` | C2. **생성기의 입력이라 `logic` 단계가 이미 고친다.** 문서화 단계는 고쳐졌는지만 확인한다 | `logic` |

낡지 않는 것으로 확인한 문서: `capabilities/test-execution/agents/test-runner.md`(C2의 확인),
`docs/adr/0007-accessibility-readonly.md` · `docs/adr/0064-tool-records-tree.md`(결정 기록이고
요구사항이 0069 · 0075만 가리키게 했다), `capabilities/review/README.md`(「읽기 전용 권한」 —
메모리를 말하지 않는다), `docs/walkthrough.md` · `packs/README.md`(실행자 등급의 쓰기 도구를
말하고 이 두 역할 · 메모리를 말하지 않는다), `docs/vocabulary.md`(어휘가 늘지 않는다).

## 시각 확인

해당하지 않는다. 화면이 바뀌지 않는다.

## 가정과 미해결

- **가정 — 「memory를 선언했다」는 값이 truthy라는 뜻이다(C0).** 요구사항은 「키가 있으면
  선언」으로 읽었다. 스키마를 통과한 값에서 둘이 갈리는 것은 빈 문자열뿐이고, 그때 생성기는
  `memory:` 줄을 내지 않는다.
- **가정 — 새 줄의 뒷부분은 기존 줄과 같다(C6).** 요구사항은 「메모리 설정 때문에 실행 환경이
  쓰기 도구를 준다」는 뜻까지만 정했다. 부른 쪽이 할 일(원본이 없으면 옮겨 적는다)은 쓰기
  도구가 있어도 같으므로 같은 꼬리를 붙였다.
- **가정 — 새 줄은 `readonly` 필드와 무관하다.** `readonly: true`와 `memory`를 함께 선언한
  입력도 안내는 (b)로 낸다. 그 조합을 막는 것은 검증이다.
- **가정 — 판정 역할 문서 4번의 새 문장(C2).** 요구사항은 「같은 뜻으로 맞춘다」까지만 정했다.
- 미해결 — I27의 최소 프로파일이 그 밖의 검사를 통과하는지는 테스트 설계가 확인한다(통합
  계층 절).
- 미해결 — 수용 기준 7(실제로 불러 도구 목록을 받는 확인)은 실행 중인 세션이 옛 정의를 쥐고
  있으면 보이지 않을 수 있다. 메인이 그렇다고 적는다.

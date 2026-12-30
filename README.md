# Agent Harness

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/assets/hero-dark.svg">
  <img alt="요구사항 → 계약과 테스트 계획 → 계층별 red → green → 문서 갱신 → 최종 검토로 이어지는 흐름. Unit·UI·Integration·E2E 네 계층은 각각 red 증거(red-proof)를 받아 구현을 시작하고 green으로 끝나며, 앞 계층이 green이어야 다음 계층을 시작합니다. Unit과 UI에는 red 앞에 계약 스캐폴드 단계가 있습니다 — 동작을 담지 않으므로 red 증거를 요구하지 않습니다." src="docs/assets/hero-light.svg">
</picture>

Agent Harness는 에이전트 작업을 **Capability 단위의 레이어**로 나누고, 각 레이어를
증거로 연결하는 선언형 하네스입니다. 각 레이어는 자신의 계약과 역할을 소유하고,
워크플로는 레이어의 실행 순서와 이관 조건을 정의합니다.

> 현재 저장소는 선언, 정적 검증, 플랫폼별 설정 생성을 제공합니다. 워크플로 실행 엔진과
> 증거 저장소는 아직 제공하지 않습니다. 실제 단계 호출과 증거 기록은 사람 또는 메인
> 에이전트가 수행합니다.
>
> 예외가 하나 있습니다. **승인이 필요한 작업과 금지된 명령은 플랫폼이 실제로 막습니다** —
> 선언을 `.claude/settings.json`으로 내보내 플랫폼의 permission 런타임에 맡깁니다
> ([ADR-0015](docs/adr/0015-permission-projection.md)). 하네스가 런타임을 만들지 않고
> 강제를 얻는 유일한 자리입니다.

## 빠르게 이해하기

하나의 변경 작업은 다음 순서로 진행합니다.

```text
요구사항
  → 계약과 테스트 계획
  → 로직 스캐폴드 → Unit Red → 순수 로직 → Unit Green
  → UI 스캐폴드   → UI Red   → 컴포넌트   → UI Green
  → Integration Red → 연결 구현 → Integration Green
  → E2E Red → 사용자 여정 연결 → E2E Green
  → 문서 갱신
  → 최종 검토
```

각 화살표는 상태 플래그가 아니라 **증거**를 전달합니다. 테스트가 실패했다는 사실만으로는
구현을 시작하지 않습니다. 테스트가 예상한 단언 때문에 실패했다는 `red-proof`가 있어야
같은 계층의 구현을 시작합니다.

**스캐폴드는 red보다 앞에 옵니다.** 계약이 신규 모듈을 들이면 그 파일이 없는 동안
테스트가 import를 해석하지 못하고, 모듈 해석 실패는 red가 아닙니다. red 없이는 파일을
못 만들고 파일 없이는 red를 못 만드는 순환을 스캐폴드가 끊습니다. 동작을 담지 않으므로
red 증거를 요구하지 않습니다 ([ADR-0011](docs/adr/0011-logic-scaffold.md)).

`integration`·`e2e`에는 비울 스캐폴드가 없습니다. 그래서 선행 계층이 이미 만든 협력을
보느라 red가 관찰되지 않을 수 있고, 그 경우를 `moot`으로 기록합니다
([ADR-0012](docs/adr/0012-red-proof-moot.md)).

Git 작업은 위 흐름에 자동으로 연결하지 않습니다. 상태 확인, 커밋, 푸시, PR 생성은
사용자가 각각 명시적으로 요청할 때만 수행합니다.

## 레이어 바로가기

이 저장소에서는 Capability와 레이어를 같은 의미로 사용합니다. 각 링크에서 해당 레이어의
입력, 출력, 실행 단위, 완료 조건을 확인할 수 있습니다.

| 순서 | 레이어 | 담당하는 일 | 담당하지 않는 일 |
|---:|---|---|---|
| 1 | [Requirements](capabilities/requirements/README.md) | 사용자 발화를 실행 가능한 요구사항으로 정리합니다. | 저장소나 외부 자료를 조사하지 않습니다. |
| 2 | [Specification](capabilities/specification/README.md) | 계약과 계층별 테스트 계획을 고정합니다. | 제품 코드나 테스트를 구현하지 않습니다. |
| 3 | [Test Design](capabilities/test-design/README.md) | 계층별 테스트를 작성합니다. | 테스트를 실행하거나 제품 코드를 수정하지 않습니다. |
| 4 | [Test Execution](capabilities/test-execution/README.md) | 테스트를 실행하고 red 또는 green 증거를 남기며, 첫 구현 전에 기준선의 실패 목록을 남깁니다. | 테스트나 제품 코드를 수정하지 않습니다. |
| 5 | [Implementation](capabilities/implementation/README.md) | 확인된 red를 같은 계층의 구현으로 green으로 만듭니다. 계약 스캐폴드는 예외로 red 앞에 옵니다. | 인수 기준 테스트를 새로 작성하지 않습니다. |
| 6 | [Documentation](capabilities/documentation/README.md) | 변경 때문에 낡은 문서를 갱신하고 근거를 남깁니다. | 문서 영향 범위를 스스로 판정하거나 제품 코드를 수정하지 않습니다. |
| 7 | [Review](capabilities/review/README.md) | 계약과 테스트·문서 증거를 읽고 최종 판정을 내립니다. | 테스트를 다시 실행하거나 코드를 수정하지 않습니다. |
| 수동 | [Git Operations](capabilities/git-operations/README.md) | Git과 GitHub 작업을 한 번에 하나씩 수행합니다. | 다음 Git 작업을 자동으로 이어서 수행하지 않습니다. |
| 별도 흐름 | [Investigation](capabilities/investigation/README.md) | 코드를 바꾸지 않고 결론을 냅니다. 결론마다 다시 돌려 볼 수 있는 근거를 붙입니다. | 제품 코드를 고치거나 근거 없는 결론을 확인된 것으로 적지 않습니다. |
| 별도 흐름 | [Decision](capabilities/decision/README.md) | 선택지를 정리하고 사용자가 고른 것을 기록합니다. | 대신 고르지 않습니다. |
| 별도 흐름 | [Incident](capabilities/incident/README.md) | 출시된 것의 문제를 영향 범위 · 완화 · 원인 · 재발 방지 순서로 다룹니다. | 코드를 고치거나 실제 환경을 직접 바꾸지 않습니다. |
| 별도 흐름 | [Performance](capabilities/performance/README.md) | 신호가 있을 때 기준선 · 가설 · 재측정 · 채택 또는 폐기로 진행합니다. | 재지 않은 값을 적거나 제품 코드를 고치지 않습니다. |
| 별도 흐름 | [Rollout](capabilities/rollout/README.md) | 실제 환경을 바꾸는 일을 확인 · 계획 · 승인된 적용 · 실측 · 기록으로 수행합니다. | 승인 없이 적용하거나 계획에 없는 명령을 실행하지 않습니다. |

레이어 공통 규칙과 새 레이어 추가 방법은
[Capability 안내서](capabilities/README.md)에서 확인할 수 있습니다.

## 전체 구조

```text
capabilities/                 작업 레이어의 단일 출처입니다.
  <id>/capability.yaml        입력, 출력, 권한, 증거, 완료 조건을 정의합니다.
  <id>/README.md              사람이 읽는 레이어 안내서입니다.
  <id>/agents/                역할의 실행 지침을 보관합니다.
  <id>/hooks/ tests/ evals/   산출 검사와 평가 자료를 보관합니다.

workflows/                    change, change-light, bugfix, bugfix-light, review, rollout, investigate, decide, incident, performance 순서를 정의합니다.
  gates/                      레이어 사이의 이관 조건을 검사합니다.

.agent-harness/profile.yaml   하네스가 자기 흐름을 돌릴 때 쓰는 프로파일입니다.
packs/                        저장소가 골라 쓰는 규칙과 도구를 제공합니다.
  packs.yaml                  팩 목록과, 고르지 않아도 놓이는 것(base)을 선언합니다.
  skills/ knowledge/          팩이 가리키는 스킬과 지식 문서를 보관합니다.

packages/                     스키마, 어휘, 정책 계약, 조정자를 제공합니다.
policies/                     권한과 데이터 처리 정책을 정의합니다.
tooling/                      선언 검증기와 플랫폼 생성기를 제공합니다.
  validators/                 선언끼리 앞뒤가 맞는지 검사합니다.
  generators/                 플랫폼 미러와 permission 설정을 냅니다.
  vendoring/                  벤더링한 파일이 기록과 같은지 대조합니다.
docs/                         운영 문서, 결정 기록, 이관 문서를 보관합니다.

.claude/ .codex/              소스에서 생성한 플랫폼별 산출물입니다.
  .claude/commands/           수동 실행 대상의 슬래시 커맨드입니다.
  .claude/settings.json       승인·금지 명령을 플랫폼 permission으로 냅니다.
```

## 설계 원칙

### 레이어가 작업 경계를 소유합니다

각 Capability는 agent, skill, hook, test, eval을 하나의 수직 슬라이스로 소유합니다.
예를 들어 테스트 설계를 변경할 때는 `capabilities/test-design/`에서 관련 계약과 역할을
함께 확인합니다.

### 하네스는 연결만 담당합니다

레이어는 단독으로 실행할 수 있어야 합니다. 하네스는 레이어를 바인딩하고, 이관 조건을
검증하고, 다음 단계에 증거를 전달합니다. 레이어의 실제 작업을 하네스에 구현하지 않습니다.
자세한 결정은 [ADR-0003](docs/adr/0003-layer-harness-boundary.md)에서 확인할 수 있습니다.

### 워크플로만 순서를 정의합니다

Capability는 자신의 입력과 출력만 압니다. 다음에 어떤 레이어가 실행되는지는
`workflows/`가 정의합니다. 팩은 필요한 단계를 추가할 수 있지만 별도의 실행
순서를 만들지 않습니다.

### 팩이 저장소마다 다른 것을 주입합니다

Capability는 프레임워크나 테스트 라이브러리를 직접 선택하지 않습니다.
`packs/packs.yaml`의 팩이 React 계열 규칙, 테스트 도구, 끼워 넣는 단계를
담고, 저장소가 고른 팩만 주입됩니다. 소비 저장소는 `.agent-harness/profile.yaml`에서 실행 명령과 파일 패턴을
대체할 수 있습니다.

## 테스트 계층

| 계층 | 검증 대상 | 프론트엔드 기본 도구 | 생략 조건 |
|---|---|---|---|
| Unit | DOM에 의존하지 않는 순수 함수의 입출력을 검증합니다. | Vitest를 사용합니다. | 입력과 출력이 있는 동작이 바뀌면 생략하지 않습니다. 그런 동작이 하나도 바뀌지 않으면 사유와 승인이 있고 다른 계층이 확인해야 합니다(ADR-0087). |
| UI | 실제 컴포넌트의 렌더링과 상호작용을 검증합니다. | Vitest, React Testing Library, user-event를 사용합니다. | UI가 없다는 구체적인 테스트 계획이 있어야 합니다. |
| Integration | 여러 모듈과 네트워크 경계의 연결을 검증합니다. | Vitest, React Testing Library, MSW를 사용합니다. | 구체적인 사유와 승인이 있어야 합니다. |
| E2E | 브라우저에서 사용자의 핵심 여정을 검증합니다. | Playwright를 사용합니다. | 구체적인 사유와 승인이 있어야 합니다. 프로파일이 선언한 경로 안의 변경이면 승인을 면제합니다(ADR-0081). |

새 UI는 Unit Green 이후에 import 가능한 무동작 scaffold를 먼저 만듭니다. UI 테스트는
scaffold를 정상적으로 불러온 뒤 렌더링이나 상호작용 단언으로 실패해야 합니다. import,
컴파일, 러너 설정 오류는 올바른 red로 인정하지 않습니다.

계층별 결정의 배경은 [ADR-0004](docs/adr/0004-layered-red-green.md)에서 확인할 수 있습니다.

## 증거와 완료 판정

Capability는 `requires`로 입력을 선언하고 `produces`로 출력을 선언합니다. 실행 결과는
증거의 `kind`, `status`, `summary`, `artifact`, `producedBy`로 기록합니다. 원본이 둘
이상이면 `artifact`는 첫째 경로로 두고 전부를 담은 `artifacts` 목록이 더해집니다
([ADR-0079](docs/adr/0079-record-multiple-artifacts.md)).

```yaml
kind: test.unit.result
status: failed
summary: "3 failed, 12 passed"
artifact: .harness/runs/{runId}/unit.json
producedBy: test-execution#unit
```

다음 규칙을 공통으로 적용합니다.

- 완료 여부는 선언된 증거로 판정합니다.
- `test.<layer>.completed`는 실행 사실만 나타냅니다.
- 통과와 실패는 `test.<layer>.result`의 상태로 판정합니다.
- 구현 착수 여부는 `test.<layer>.red-proof`로 판정합니다.
- 테스트 생략 여부는 사유와 필요한 승인 기록으로 판정합니다.

통제 어휘는 [docs/vocabulary.md](docs/vocabulary.md)에서 확인할 수 있습니다.

## 저장소를 사용하는 방법

### 하네스를 유지보수할 때

소스 파일을 수정한 뒤 다음 명령을 실행합니다.

```sh
npm run validate
npm run generate
npm run check
```

작업 진입점은 `.claude/commands/`에 슬래시 커맨드로 나옵니다. 하네스 구조를 몰라도
`/change`나 `/git-commit`처럼 바로 부를 수 있습니다.

| 커맨드 | 무엇 | 어디서 유도하나 |
|---|---|---|
| `/work` | 흐름 고르기. 어느 흐름인지 정해지지 않았을 때 먼저 부릅니다 | `workflows/*.yaml`의 `when` (ADR-0074) |
| `/change` `/change-light` `/bugfix` `/bugfix-light` `/review` `/rollout` `/investigate` `/decide` `/incident` `/performance` | 흐름 전체 | `workflows/*.yaml` |
| `/git-*` | Git 작업 하나씩 | `chaining.autoTriggerable: false`인 변형 |
| `/project-design-*` `/design` | 프로젝트 상수 · 디자인 표준 | 사람이 부를 때만 도는 스킬(`run.manual`). 커맨드가 아니라 스킬 자체가 진입점입니다 |

목록은 계약에서 유도하므로 따로 관리하지 않습니다. 새 변형이나 역할을 넣고 재생성하면
커맨드도 함께 늘어납니다.

흐름 커맨드는 순서를 복제하지 않고 첫 단계를 알려 준 뒤 단계마다 단계 안내(`npm run step`)를
열어 진행하게 합니다. 순서는 워크플로 파일에만 있습니다. 실행 엔진과 증거
저장소가 없으므로(ADR-0002) 단계 호출과 증거 기록은 사람 또는 메인 에이전트가 합니다.

`npm run validate`는 manifest와 워크플로 계약을 검사합니다. `npm run generate`는 플랫폼별
산출물을 다시 만듭니다. `npm run check`는 계약 테스트와 생성물 드리프트까지 검사합니다.

흐름을 돌릴 때 쓰는 명령은 셋입니다. `npm run step`은 단계 하나에 필요한 것을 모아 보여 주고,
`npm run record`는 증거 레코드를 모양을 확인한 뒤 적고, `npm run exec`는 프로파일이 선언한
명령을 돌려 출력 원본과 종료 코드를 남깁니다(ADR-0077). 자세한 것은
[운영 안내서](docs/operations.md)와 [도구 안내서](tooling/README.md)에 있습니다.

`.claude/`, `.codex/`는 직접 수정하지 않습니다. 이 디렉터리는
Capability와 프로파일 소스에서 생성합니다.

### 소비 저장소에 연결할 때

소비 저장소는 `.agent-harness/profile.yaml`에 테스트 명령, 파일 패턴, 컨벤션, 권한을
선언합니다. 전체 설정 방법은 [소비 저장소 프로파일 안내서](docs/consumer-profile.md)와
[예제 프로파일](examples/consumer-repo/.agent-harness/profile.yaml)에서 확인할 수 있습니다.

## 관련 문서

| 문서 | 사용하는 시점 |
|---|---|
| [작업 흐름 안내서](docs/walkthrough.md) | 요구사항부터 리뷰까지 전체 실행 예시가 필요할 때 사용합니다. |
| [운영 안내서](docs/operations.md) | 게이트 조건과 실패 시 되돌릴 위치를 확인할 때 사용합니다. |
| [통제 어휘](docs/vocabulary.md) | 신호, 아티팩트, 증거 이름을 확인할 때 사용합니다. |
| [팩 안내서](packs/README.md) | 팩 목록을 변경하거나 팩을 더할 때 사용합니다. |
| [정책 안내서](policies/README.md) | 권한과 데이터 처리 정책을 확인할 때 사용합니다. |
| [도구 안내서](tooling/README.md) | 검증기와 생성기의 검사 범위를 확인할 때 사용합니다. |

## 결정 기록

이 표는 `docs/adr/`의 모든 결정을 담아야 한다. `npm run validate`가 대조한다 —
목록을 두 곳에 적으면 한 곳은 낡는다.

| ADR | 결정 내용 |
|---|---|
| [ADR-0001](docs/adr/0001-capability-structure.md) | Capability 중심 구조와 단계적 런타임화를 결정합니다. |
| [ADR-0002](docs/adr/0002-runtime-promotion.md) | 실행 코드로 승격할 조건을 결정합니다. |
| [ADR-0003](docs/adr/0003-layer-harness-boundary.md) | 레이어와 하네스의 책임 경계를 결정합니다. |
| [ADR-0004](docs/adr/0004-layered-red-green.md) | 계층별 red-green 순서와 생략 규칙을 결정합니다. |
| [ADR-0005](docs/adr/0005-documentation-capability.md) | 문서화를 독립 Capability로 분리하고 강제 수단을 결정합니다. |
| [ADR-0006](docs/adr/0006-drop-cursor-mirror.md) | cursor 미러를 생성 대상에서 제외합니다. |
| [ADR-0007](docs/adr/0007-accessibility-readonly.md) | 마지막 green 뒤의 역할이 코드를 고치지 않도록 결정합니다. |
| [ADR-0008](docs/adr/0008-vendoring-third-party-skills.md) | 3자 스킬을 원본과 바이트 일치로 벤더링하도록 결정합니다. |
| [ADR-0009](docs/adr/0009-skill-pack-selection.md) | 규칙 팩 선택을 실행 에이전트에 맡기도록 결정합니다. |
| [ADR-0010](docs/adr/0010-project-design-roles.md) | 프로젝트 상수를 수동 실행 역할 셋이 정하도록 결정합니다. |
| [ADR-0011](docs/adr/0011-logic-scaffold.md) | unit 계층에 계약 스캐폴드를 두어 red 교착을 끊습니다. |
| [ADR-0012](docs/adr/0012-red-proof-moot.md) | red가 애초에 없는 계층을 `moot`으로 기록합니다. |
| [ADR-0013](docs/adr/0013-manual-verification.md) | 러너 없이 문서화된 절차로 검증한 계층을 기록합니다. |
| [ADR-0014](docs/adr/0014-return-path.md) | 되돌림은 그래프 간선이 아니며 재개 규칙을 정합니다. |
| [ADR-0015](docs/adr/0015-permission-projection.md) | 승인 선언을 플랫폼 permission 런타임으로 투영합니다. |
| [ADR-0016](docs/adr/0016-vendoring-drift-check.md) | 벤더링 드리프트를 기록된 해시로 대조합니다. |
| [ADR-0017](docs/adr/0017-insert-contract.md) | 팩이 끼운 단계도 증거로 완료를 판정합니다. |
| [ADR-0018](docs/adr/0018-evidence-location.md) | 증거를 격리 밖에 남기고 지금은 승격하지 않습니다. |
| [ADR-0019](docs/adr/0019-observability-placement.md) | 관측성 작업의 자리를 정하고 감사 역할은 미룹니다. |
| [ADR-0020](docs/adr/0020-consumer-repo-placement.md) | 소비 저장소를 하네스 안에 두지 않고 격리의 뜻을 정합니다. |
| [ADR-0021](docs/adr/0021-measurement-slot.md) | 출시 후 무엇을 알고 싶은지를 요구사항에서 묻습니다. |
| [ADR-0022](docs/adr/0022-session-boundary.md) | 세션을 어휘에 넣지 않고 `runId`가 흐름을 식별합니다. |
| [ADR-0023](docs/adr/0023-cost-retry-and-promotion-order.md) | 비용·재시도 축을 넣고 `test-kit` 순서를 앞으로 당깁니다. |
| [ADR-0024](docs/adr/0024-permission-scope-axes.md) | 경로·수량 축 대신 있는 네트워크 범위를 강제합니다. |
| [ADR-0026](docs/adr/0026-toolchain-precondition.md) | 툴체인 선행조건을 `preflight` 규약으로 받습니다. |
| [ADR-0027](docs/adr/0027-version-axis.md) | 버전 축은 릴리스 하나와 `schemaVersion` 하나입니다. 선언마다 두지 않습니다. |
| [ADR-0028](docs/adr/0028-concurrency-axis.md) | 한 체크아웃에서 활성 흐름은 하나입니다. 흐름 안의 병렬만 허용합니다. |
| [ADR-0029](docs/adr/0029-escalation-bound.md) | 재시도는 스키마가 묶습니다. 안 묶인 것은 에스컬레이션이고 순환을 검사합니다. |
| [ADR-0030](docs/adr/0030-reliability-inputs.md) | 신뢰성 집계에 필요한 입력을 계약에 고정합니다. |
| [ADR-0031](docs/adr/0031-aggregation-placement.md) | 집계는 하네스 밖 관측 시스템이 만듭니다. 하네스는 차원까지 책임집니다. |
| [ADR-0032](docs/adr/0032-step-briefing.md) | 단계 하나에 필요한 것을 한 화면으로 모읍니다. 읽어서 인쇄할 뿐 실행하지 않습니다. |
| [ADR-0033](docs/adr/0033-evidence-record-file.md) | 증거는 흐름마다 `evidence.yaml` 하나에 쌓고 `step`으로 단계를 가립니다. |
| [ADR-0034](docs/adr/0034-review-arrival.md) | 머지 전에 답하지 않은 리뷰를 셉니다. CI로 막지 않습니다. |
| [ADR-0035](docs/adr/0035-consumer-profile-reach.md) | 도구가 `--profile`로 소비 저장소 프로파일을 읽습니다. |
| [ADR-0036](docs/adr/0036-hook-execution-points.md) | 훅 여섯 중 넷은 대응점이 있고 둘은 런타임이 만듭니다 (C4). |
| [ADR-0037](docs/adr/0037-layer-advice.md) | 계층 규약이 없으면 도메인 것을 제안합니다. 막지 않습니다. |
| [ADR-0038](docs/adr/0038-layer-applicability.md) | 계층은 전부 필수이고, 해당 없음은 계약 고정 단계가 판정합니다. |
| [ADR-0039](docs/adr/0039-setup-command.md) | 설정 커맨드는 뼈대를 놓고 채울 것을 알려줍니다. 탐지하지 않습니다. |
| [ADR-0040](docs/adr/0040-consumer-mirror.md) | 생성물을 소비 저장소로 냅니다. 매니페스트에 적은 것만 지웁니다. |
| [ADR-0041](docs/adr/0041-human-check-residual.md) | 러너가 있는 계층에서 사람이 확인하는 잔여분을 따로 둡니다. 전이를 막지 않습니다. |
| [ADR-0042](docs/adr/0042-command-targets.md) | 명령 키 하나가 대상별 명령을 가질 수 있습니다. 대상은 계약 고정 단계가 고릅니다. |
| [ADR-0043](docs/adr/0043-final-verification-and-verdict.md) | 판정 직전 트리에서 다시 검증하고, 판정을 상태로 남깁니다. 실패 판정인 채 PR이 나가지 않습니다. |
| [ADR-0046](docs/adr/0046-tracked-specification-directory.md) | 계약과 테스트 계획은 커밋되는 자리에 둡니다. 실행 기록 폴더에 쓰지 않습니다. |
| [ADR-0047](docs/adr/0047-short-returns-one-session.md) | 역할의 반환은 판정 · 경로 · 증거 · 정할 것만 담습니다. 흐름 하나에 세션 하나입니다. |
| [ADR-0048](docs/adr/0048-inference-confirmation.md) | 묻지 않고 채운 요구사항은 사용자가 확인해야 넘어갑니다. 비고에 적는 것은 확인이 아닙니다. |
| [ADR-0058](docs/adr/0058-profile-content-to-packs.md) | 프로파일의 내용을 팩으로 내립니다. 고르지 않으면 코어만 놓입니다. |
| [ADR-0059](docs/adr/0059-drop-domain-profile-file.md) | 도메인 프로파일 파일을 없앱니다. 하네스 쪽 선언은 팩 목록 하나입니다. |
| [ADR-0060](docs/adr/0060-enter-layer-after-not-applicable-layer.md) | 앞 계층이 해당 없어도 다음 계층에 들어갑니다. |
| [ADR-0061](docs/adr/0061-layers-distinct-by-tool-or-files.md) | 계층은 도구나 파일로 갈립니다. |
| [ADR-0062](docs/adr/0062-harness-own-profile.md) | 하네스가 자기 프로파일을 갖습니다. |
| [ADR-0063](docs/adr/0063-roles-share-working-tree.md) | 코어 역할은 격리 없이 한 작업 폴더에서 차례로 돕니다. |
| [ADR-0064](docs/adr/0064-tool-records-tree.md) | 트리는 기록 명령이 적고 단계 안내가 견줍니다. |
| [ADR-0065](docs/adr/0065-briefing-says-pass-through.md) | 단계 안내가 넘어가는 단계를 넘어간다고 말합니다. |
| [ADR-0066](docs/adr/0066-approval-surfaced-early.md) | 해당 없음 판정의 승인 요구를 판정 전에 알립니다. |
| [ADR-0067](docs/adr/0067-judgement-blocks-flow-early.md) | 판정이 흐름과 어긋나면 난 자리에서 알립니다. |
| [ADR-0070](docs/adr/0070-ui-approval-and-thrown-red.md) | 화면 해당 없음에는 승인을 묻지 않고, 단언 전에 던진 예외는 red로 인정하지 않습니다. |
| [ADR-0071](docs/adr/0071-investigate-run-gaps.md) | 계층 문단은 계층을 보는 흐름에만 붙이고, 레코드에 흐름을 적고, 조사의 `concluded` 조건은 게이트가 정합니다. |
| [ADR-0072](docs/adr/0072-integration-applicability-condition.md) | 통합 계층의 해당 여부를 두 질문으로 가르고, 가벼운 흐름의 시작 조건을 시작 전에 읽게 적습니다. |
| [ADR-0073](docs/adr/0073-applicability-cross-check.md) | 판정 단계의 안내가 통합 계층 해당 없음 판정과 작업 트리의 변경을 대조해 경고합니다. 막지 않습니다. |
| [ADR-0074](docs/adr/0074-flow-entry-command.md) | 흐름마다 「언제 고르나」를 선언하고, 그 선언에서 만든 고르기 표를 진입 명령 `/work`와 Codex 진입 문서에 냅니다. |
| [ADR-0075](docs/adr/0075-step-briefing-gaps.md) | 승인 요구를 판정을 남기는 단계와 판정 단계의 안내에도 알리고, 쓰는 도구 줄과 증거 폴더 줄을 사실대로 고치고, 승인을 적는 단계를 글자로 고정하지 않습니다. |
| [ADR-0076](docs/adr/0076-readonly-role-memory.md) | 읽기 전용으로 선언한 역할은 메모리를 선언하지 않고 검증이 그 조합을 막습니다. 단계 안내의 쓰는 도구 줄은 메모리 선언을 가릅니다. |
| [ADR-0077](docs/adr/0077-test-run-tool.md) | 프로파일이 선언한 명령은 도구(`npm run exec`)로 돌리고, 도구가 출력 원본과 종료 코드를 남깁니다. 도구는 판정하지 않습니다. |
| [ADR-0078](docs/adr/0078-contract-deviation-surfaced.md) | 계약 이탈 기록이 적힌 단계와 그 뒤 단계의 안내가 기록 · 규칙 · 승인 유무를 묶음으로 말하고, 기록 명령은 kind · status로 거절할 때 그 단계가 남기는 증거를 보입니다. 막지 않습니다. 계약 이탈 뒤에 계약을 다시 고정하면, 그 이탈은 묶음 대신 풀린 건수 한 줄로 알립니다. |
| [ADR-0079](docs/adr/0079-record-multiple-artifacts.md) | 증거 한 건이 원본 여럿을 가리킵니다. 기록 명령이 `--artifact`를 여러 번 받아 첫째는 `artifact`에, 전부는 `artifacts` 목록에 적고, 최종 검증의 안내가 계층마다 `--artifact`를 찍습니다. 색인 파일을 만들지 않습니다. |
| [ADR-0080](docs/adr/0080-stale-after-redo.md) | 앞 단계가 자기 증거를 다시 적은 뒤로 새로 적히지 않은 뒤 단계의 증거로 조건이 성립하면, 단계 안내가 그 조건 아래에 무효일 수 있다는 줄을 내고 다시 돌려야 할 수 있는 단계를 묶음으로 보입니다. 의존하는지는 가리지 않습니다. 막지 않습니다. |
| [ADR-0081](docs/adr/0081-e2e-exempt-paths.md) | E2E 계층의 해당 여부를 두 질문으로 가르고, 프로파일이 선언한 경로 안의 변경에는 E2E 해당 없음의 승인을 면제합니다. 기록 명령이 통합 · E2E의 해당 없음을 적는 순간 승인 요구를 알립니다 — 선언하지 않은 저장소에서도 그 호출에는 알림이 붙고, 단계 안내와 다른 기록은 그대로입니다. |
| [ADR-0082](docs/adr/0082-role-return-transcription.md) | 쓰기 도구가 없는 역할의 반환은 부른 쪽이 정해진 모양(첫 줄 · 본문 그대로 · 끝의 「덧붙인 것」 절 · `return-<단계 id>.md`)으로 옮겨 적고, 테스트 실행 역할의 원본은 `npm run exec`의 실행 출력으로 충분합니다. 모양은 검사하지 않습니다. |
| [ADR-0083](docs/adr/0083-lean-briefing-record-returns.md) | 넘어가는 단계의 안내가 뒤이어 넘어가는 단계를 묶어 보이고 승인이 없는 단계에서 멈춥니다. 기록 명령이 같은 단계의 여러 건을 `--and`로 한 번에 받고 하나라도 맞지 않으면 아무것도 적지 않습니다. 쓰기 도구를 선언한 역할의 반환은 1,200바이트 안이고 넘칠 내용은 원본 파일에 둡니다. |
| [ADR-0084](docs/adr/0084-bugfix-light-workflow.md) | 작은 버그 수정용 6단계 흐름 `bugfix-light`를 둡니다. 자격 넷(unit 한 계층 재현 · 새 모듈 없음 · 문서 영향 해당 없음 · ui · 통합 · E2E 해당 없음)을 판정 단계의 전이 조건으로 보고, `unit-green`이 최종 검증 증거를 함께 남깁니다. 자격 밖이면 `bugfix`를 처음부터 다시 시작합니다. |
| [ADR-0085](docs/adr/0085-baseline-failures-and-red-after-refreeze.md) | 계층 단계가 있는 네 흐름이 계약 고정 바로 뒤 `baseline` 단계에서 최종 검증과 같은 명령을 한 번 돌려 실패 목록을 남깁니다. 뒤의 실패가 전부 그 목록과 같으면(명령 키 · 대상 · 실패 종류 · 테스트 이름) `baseline-only`로 적고 판정이 열립니다. 계약을 다시 고정한 뒤 남은 구현 때문에 red가 `rejected`면 구현을 패치로 남기고 스캐폴드 단계로 되돌립니다. 스캐폴드가 없는 `bugfix-light`는 자격 밖입니다. |
| [ADR-0086](docs/adr/0086-remaining-impl-revert-and-lint-key.md) | 남은 구현 때문에 red를 볼 수 없으면 계층(통합 · E2E 포함)과 계기(테스트 설계로 되돌림 포함)를 가리지 않고 구현을 패치로 남겨 구현 전 상태로 되돌립니다. 스캐폴드가 없는 계층은 메인 에이전트가 `git restore`로 되돌리고 패치를 새 `red-proof`에 붙입니다. 되돌리는 명령이 권한에 막히면 다른 표기로 대신하지 않고 멈춥니다. 프로파일에 선택 키 `lint`(정적 형식 검사만)를 두면 최종 검증과 계약 고정 단계 끝이 돌리고, 기준선은 돌리지 않습니다. |
| [ADR-0087](docs/adr/0087-unit-not-applicable.md) | 입력과 출력이 있는 동작이 하나도 바뀌지 않는 변경은 unit 계층을 해당 없음으로 넘어갈 수 있습니다. 사람의 승인이 전이 조건이고 면제는 없습니다. ui · 통합 · E2E 가운데 하나 이상이 해당 있음이고 실패를 먼저 확인한 뒤 통과해야 하며, 모자라면 기록 명령이 `review-verdict passed`를 거절합니다. `bugfix-light`는 자격 밖입니다. |
| [ADR-0088](docs/adr/0088-test-count-drop.md) | 기준선과 최종 검증이 명령(대상)마다 돈 테스트 수를 `--count`로 남깁니다. 기준선보다 줄었거나 0개면 기록 명령과 판정 단계의 안내가 알리고, 판정 역할은 까닭이 계약이나 diff로 설명되지 않으면 통과로 판정하지 않습니다. 수를 모르면 견주지 못했다고 말합니다. 기록을 거절하거나 승인을 요구하지 않습니다. |
| [ADR-0089](docs/adr/0089-rerun-skipped-integration.md) | 통합 계층이 해당 없음이어도 프로파일에 명령이 있으면 기준선과 최종 검증이 돌립니다. 새 테스트는 쓰지 않고 있던 테스트가 깨지지 않았는지만 봅니다. 기준선부터 환경이 없어 돌지 못했으면 막지 않습니다. |
| [ADR-0090](docs/adr/0090-caller-does-not-pre-read.md) | 메인 에이전트는 역할을 부르기 전에 제품 코드 · 테스트 · 하네스 구현을 미리 읽지 않습니다. 요구사항 역할에는 요청 원문과 사용자의 답, 프로파일의 사실만 넘깁니다. |
| [ADR-0091](docs/adr/0091-existing-test-weakening.md) | 있던 테스트를 지우거나 단언 · 허용 오차를 느슨하게 하려면 그 테스트를 가리킨 사람의 승인이 따로 있어야 합니다. 추론을 한꺼번에 확인받은 것은 승인이 아닙니다. 판정 역할이 diff와 견주고, 없으면 통과로 판정하지 않습니다. |
| [ADR-0092](docs/adr/0092-narrow-weakening-exception.md) | 깨질 테스트의 입력 · 설정이나 부르는 경로를 바꿔 통과시키는 것도 약화로 봅니다. 승인 없이 되는 것은 입력과 경로를 둔 채 기대값만 같은 엄격함으로 새로 맞추는 것과, 요청 원문이 지정한 이름 · 인자 변경을 옮기는 것뿐입니다. |
| [ADR-0093](docs/adr/0093-caller-keeps-role-model.md) | 메인 에이전트는 역할을 부를 때 모델을 바꾸지 않습니다. 역할 파일이 정한 모델로 돌고, 사용자가 정해 준 때만 예외입니다. |
| [ADR-0094](docs/adr/0094-caller-does-not-approve.md) | 역할이 사람의 승인이 필요하다며 멈추면 메인 에이전트는 사용자에게 묻거나 거기서 멈춥니다. 받아들인 요구사항을 근거로 대신 정하지 않고, 계약 고정 역할도 답의 원문 없이 그 절을 고치지 않습니다. |
| [ADR-0095](docs/adr/0095-comparison-target-weakening.md) | 다른 경로나 다른 구현의 답과 견주던 테스트에서 그 견주는 상대를 새로 쓴 계산이나 고정값으로 바꾸는 것도 약화로 봅니다. 적혀 있던 고정값을 새 값으로 고치는 것은 전처럼 승인 없이 됩니다. |
| [ADR-0069](docs/adr/0069-unattended-run-gaps.md) | 사람 없는 실행이 헛도는 안내 넷을 고칩니다. 프로파일이 선언한 사실은 추론이 아닙니다. |
| [ADR-0068](docs/adr/0068-briefing-counts-without-git.md) | 단계 안내의 번호는 Git 단계를 빼고 팩이 끼운 단계를 넣어 셉니다. |
| [ADR-0057](docs/adr/0057-manual-roles-to-run-skills.md) | 프로파일의 수동 역할 넷을 사람이 부를 때만 도는 스킬로 옮깁니다. |
| [ADR-0044](docs/adr/0044-evidence-record-lint.md) | 대조될 수 없는 증거 레코드를 브리핑이 짚습니다. 판정하지 않습니다. |
| [ADR-0052](docs/adr/0052-evidence-record-command.md) | 증거 레코드를 명령으로 적습니다. 모양이 맞지 않으면 적지 않습니다. |
| [ADR-0053](docs/adr/0053-data-layer-as-knowledge.md) | 데이터 레이어는 끼워 넣는 단계가 아니라 구현이 읽는 지식입니다. |
| [ADR-0054](docs/adr/0054-design-step-to-visual-check.md) | 디자인은 끼워 넣는 단계가 아닙니다. 확인은 계약 고정이 하고, 새로 정할 때만 사람이 부릅니다. |
| [ADR-0055](docs/adr/0055-step-without-role.md) | 단계를 역할 없이 돌립니다. 스킬이 따로 돌고, 실행자는 등급에서 생성됩니다. |
| [ADR-0056](docs/adr/0056-moot-skips-noop-steps.md) | 첫 실행부터 통과한 계층은 빈 구현과 재실행을 넘어갑니다. |
| [ADR-0051](docs/adr/0051-pack-catalog.md) | 실행 환경별 규칙 팩 · 도구 · 테스트 계층을 프로파일에서 빼 팩 목록에 둡니다. 저장소가 고른 팩만 주입되고 초기 설정이 의존성을 보고 제안합니다. |
| [ADR-0045](docs/adr/0045-light-change-workflow.md) | 작은 변경용 흐름을 둡니다. unit · ui만 돌고, 쓸 수 있는지는 계약 고정이 판정합니다. |
| [ADR-0049](docs/adr/0049-rollout-workflow.md) | 실제 환경을 바꾸는 일의 흐름을 둡니다. 승인된 계획만 적용하고 적용 뒤 읽은 값으로 끝냅니다. |
| [ADR-0050](docs/adr/0050-remaining-loops.md) | 조사 · 결정 · 장애 대응 · 성능 흐름을 둡니다. 흐름마다 묻는 것이 다르고 게이트는 하나씩입니다. |

구조 이관 내역은 [docs/migration/inventory.md](docs/migration/inventory.md)에서 확인할 수 있습니다.

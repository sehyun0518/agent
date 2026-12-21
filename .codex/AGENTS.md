# Codex Agent Harness

**이 파일은 생성물이다. 직접 편집하지 않는다.** 소스를 고치고 `npm run generate`를 돌린다.

## 흐름 고르기

**일을 받으면 먼저 흐름을 고른다.** 받은 일을 아래 표에 대어 흐름 하나를 고른다.

| 흐름 | 언제 고르나 |
|---|---|
| `bugfix-light` | unit 한 계층에서 재현되고 새 모듈 · 문서 영향이 없는 작은 버그 수정 |
| `bugfix` | 버그 수정 |
| `change-light` | 통합 경계와 사용자 여정을 건드리지 않는 작은 변경 |
| `change` | 새 기능·변경 |
| `decide` | 사용자가 정해야 하는 것 (구조 · 디자인 안 · 정책 값) |
| `incident` | 출시된 것에서 난 문제 |
| `investigate` | 코드를 바꾸지 않고 결론만 (원인 분석 · 진단 · 실험 판독) |
| `performance` | 수치가 예산에 가까워졌거나 느려졌다는 신호 |
| `review` | 이미 만든 것을 판정만 |
| `rollout` | 실제 환경에 적용 (릴리스 빌드 · 마이그레이션 · 원격 설정 · 콘텐츠) |

- 고른 흐름과 이유를 한 줄로 말하고 그 흐름의 명령(`/change` 등)으로 넘어간다. 매번 확인을 구하지 않는다.
- 둘 이상에 걸치거나 어느 것에도 맞지 않으면 고르지 않고 사용자에게 묻는다. 후보와 갈리는 점을 함께 말한다.
- 코드를 바꾸기 전에 사용자가 정해야 하는 것이 있으면 `decide`가 먼저다. 원인을 모르면 `investigate`가 먼저다 — 다만 출시된 것에서 지금 나고 있는 문제는 `incident`가 먼저다.
- `change-light`는 그 흐름의 설명에 적힌 시작 조건에 답한 뒤에만 고른다. 망설여지면 `change`다.
- `bugfix-light`는 그 흐름의 설명에 적힌 자격 네 질문에 답한 뒤에만 고른다. 망설여지면 `bugfix`다.
- 고른 뒤의 순서는 여기 옮겨 적지 않는다. 그 흐름의 명령과 워크플로 파일이 단일 출처다.

Codex에는 슬래시 명령이 없다. 「그 흐름의 명령」 자리에서는 그 흐름의 첫 단계부터 `npm run step -- <흐름 id> <단계 id>`로 단계 안내를 열어 진행한다. 순서의 단일 출처는 `workflows/<흐름 id>.yaml`이지만 전이 조건은 안내가 모아 보이므로 그 파일은 따로 읽지 않는다. 게이트 문서는 안내에 `gate` 줄이 있는 단계에서 그 게이트의 것만 연다. 증거를 적을 때 `--next`를 붙이면 다음 단계 안내가 이어서 나온다.

첫 단계 — `bugfix-light` specification · `bugfix` requirements · `change-light` specification · `change` requirements · `decide` options · `incident` impact · `investigate` question · `performance` baseline · `review` unit · `rollout` inspect

## 단일 출처

| 영역 | 위치 |
|---|---|
| 작업 계약 | `capabilities/<id>/capability.yaml` |
| 역할 본문 | `capabilities/<id>/agents/` |
| 팩 목록 · 스킬 | `packs/packs.yaml` · `packs/skills/` |
| 조정자 | `packages/orchestrator/` |
| 워크플로 | `workflows/` |
| 정책 | `policies/` |
| 어휘 | `docs/vocabulary.md` |

`.codex/agents/*.toml`은 네이티브 서브 에이전트 설정이고, `*.md`는 역할 안내다.
MCP가 필요한 작업은 해당 이름의 서브 에이전트로 호출한다. 설정 변경 후에는 새 세션에서 호출한다.

## Capability

- `decision` — 결정
- `documentation` — 문서화
- `git-operations` — Git 작업
- `implementation` — 실제 구현
- `incident` — 장애 대응
- `investigation` — 조사
- `performance` — 성능
- `requirements` — 요구사항 논의
- `review` — 통합 검토
- `rollout` — 실환경 적용
- `specification` — 계약 고정
- `test-design` — 테스트 설계
- `test-execution` — 테스트 실행

## 워크플로

- `bugfix-light` — 가벼운 버그 수정
- `bugfix` — 계층별 TDD 버그 수정
- `change-light` — 작은 변경
- `change` — 계층별 TDD 변경 작업
- `decide` — 결정
- `incident` — 장애 대응
- `investigate` — 조사
- `performance` — 성능
- `review` — 검토 전용
- `rollout` — 실환경 적용

## 프로파일

- `frontend` — 팩 목록

## 운용 원칙

1. 요구사항이 모호하면 `requirements`부터 시작해 스펙을 완결한다.
2. 스펙이 충분하면 `packages/orchestrator/orchestrator.md`를 기준으로 분해한다.
3. 역할 실행은 `.codex/agents/<id>.md`를 열고 그 `source` 원본을 함께 따른다.
4. **증거 없이 다음 단계로 가지 않는다.** 상태 플래그가 아니라 증거가 전이 근거다.
5. 동작 구현은 같은 계층의 `test.<layer>.red-confirmed` 없이 시작하지 않는다.
6. Git 작업은 서로 연쇄하지 않는다. 커밋·푸시·PR을 각각 명시적으로 호출한다.
7. 커밋·PR에 자동화 도구 출처 문구를 자동으로 넣지 않는다.

## 드리프트 방지

`.codex/agents/*`는 원본을 복제하지 않는다. 역할을 바꾸려면 소스를 고치고 재생성한다.
CI가 재생성 결과와 커밋 상태를 대조한다.

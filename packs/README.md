# packs/

저장소마다 다른 것을 두는 곳. 코어(Capability · 워크플로 · 게이트)는 프레임워크나 테스트
라이브러리를 모른다. 그것은 여기 **팩**에 있고, 소비 저장소가 고른 팩만 주입된다.

```text
packs/
├─ packs.yaml       namespace · base · packs
├─ skills/          팩이 가리키는 규칙 팩과 스킬
└─ knowledge/       느리게 변하는 상수 문서 (참조만, 인라인 금지)
```

전에는 `profiles/frontend/`에 도메인 프로파일 파일이 따로 있었다. 내용이 전부 팩으로
내려가(ADR-0058) 코어 줄만 남았고, 그것을 목록의 `base`로 옮겨 파일을 없앴다 (ADR-0059).
소비 저장소의 `.agent-harness/profile.yaml`은 그대로다 — 명령 · 규약 · 권한 축소와 고른
팩을 적는다 ([안내](../docs/consumer-profile.md)).

## base — 고르지 않아도 놓이는 것

```yaml
namespace: frontend       # 스킬 · 확장 토큰의 접두사
base:
  roster:  [...]          # 코어 Capability의 작업 단위 → 실행자
  routing: [...]          # 지적 category → 소유자
  knowledge: {...}
  git: {...}
```

`base`에는 **어느 저장소에나 붙는 것만** 둔다. 넷 말고는 적을 수 없다 — 스킬 · 바인딩 ·
끼워 넣는 단계는 팩에 적는다.

## 바인딩

Capability는 `profileExtensible`로 무엇을 주입받을지 선언하고, 팩은 그 축만 채운다.
허용되지 않은 축을 건드리면 검증기가 거부한다.

```yaml
bindings:
  - capability: implementation
    tools: [mcp__supabase]          # permissions 상한을 넘으면 거부
```

`skills`는 항상 함께 주입되고, `skillsOneOf`는 실행 시 타깃을 판별해 하나만 고른다.

## 팩 목록

규칙 팩, 도구, 테스트 러너, 끼워 넣는 단계, 스킬 (ADR-0051 · ADR-0058). **고르지 않으면
주입되지 않는다.** 소비 저장소가 자기 프로파일의 `packs`에 적은 것과, 그 팩이 `requires`로
기대는 것만 주입된다.

팩은 저장소 프로파일과 같은 모양으로 담는다 — `skills` · `bindings` · `roster` ·
`routing` · `workflowExtensions` · `knowledge`.

```yaml
# packs/packs.yaml
packs:
  web:
    title: 웹
    detect:                         # 초기 설정이 이 팩을 제안하는 근거
      dependencies: [react-dom, next]
    skills:                         # 이 팩을 고른 저장소에만 놓인다
      - id: react-best-practice
        path: skills/react-best-practice
    bindings:
      - capability: implementation
        skills: [frontend:react-best-practice]
        tools: [mcp__playwright]
    agents:                         # 다른 팩의 따로 도는 스킬에 이 팩이 더하는 도구
      - id: design
        tools: [mcp__playwright]
    testing:
      layers:
        e2e: { libraries: ["@playwright/test"] }
```

새 실행 환경은 목록에 팩을 더한다. `base`는 건드리지 않는다. 스킬 디렉터리는
`packs/skills/`에 둔다 — 팩은 그것을 가리킬 뿐이다.

하네스 자신의 생성물은 목록 전체를 담는다. 소비 저장소로 낼 때(`--into`)만 고른 것으로
줄어든다.

**팩은 자기가 아는 것만 적는다.** 계층을 비워 두면 저장소가 정한다. `base`에
한 실행 환경의 도구를 기본값으로 두지 않는다 (ADR-0051).

## 따로 도는 스킬

스킬에 `run`을 달면 **부른 쪽의 대화를 보지 않고** 스킬 본문만 받아 실행된다. 역할을
선언하지 않는다 (ADR-0055).

```yaml
skills:
  - id: accessibility-audit
    path: skills/accessibility-audit
    description: 병합된 통합 빌드를 점검하고 지적을 낸다
    run:
      tier: reader              # reader는 쓰기 도구를 들지 않는다. writer는 든다
      tools: [mcp__playwright]  # 등급의 기본 도구에 더할 것
```

- `run`을 단 스킬의 id는 `roster` · `routing` · `workflowExtensions`의 실행자 이름으로
  쓸 수 있다.
- 실행자 파일은 생성기가 낸다. 등급과 추가 도구가 같은 스킬은 실행자를 함께 쓴다.
- 스킬은 대화를 보지 못하므로 **입력을 본문에 적는다** — 어느 기록을 읽는지.
- 등급은 `tooling/generators/executors.json`에 있다.
- `manual: true`를 달면 **사람이 부를 때만** 돈다. 모델이 스스로 고르지 않고,
  `workflowExtensions`에 끼우면 검증이 실패한다 (ADR-0057).
- `reader`는 쓰기 도구(`Write` · `Edit`)를 들지 않을 뿐이다. 셸은 들고 있으므로 쓰기가
  막힌 것은 아니고, 실행자 본문의 지시가 그것을 금한다 (ADR-0007).
- 등급의 도구와 스킬이 더한 도구는 저장소 프로파일의 `permissions` 한도를 받는다.

## 권한은 좁힐 수만 있다

```text
filesystem:  none < read < write
network:     none < allowlist < any
destructive: false < true
```

저장소 프로파일의 값이 Capability 값보다 크면 검증기가 거부한다. 불변 정책(`level: immutable`)은
어떤 프로파일도 완화할 수 없다. 자세한 건 `packages/policy-contracts/README.md`.

## 확장 토큰

팩 목록과 저장소 프로파일은 `namespace`를 선언하고 그 아래 토큰을 중앙 등록 없이 만든다.

```yaml
namespace: frontend
# → frontend:a11y.audited, frontend:a11y.axe-result ...
```

코어 어휘(`docs/vocabulary.md`)를 건드리지 않고 증거를 늘릴 수 있는 이유다.

## 지금 있는 팩

| 팩 | 담는 것 |
|---|---|
| `ui` | 컴포넌트 설계 규칙 · 데이터 레이어 · 시각 확인 · 디자인 · 접근성 점검 단계 |
| `project-design` | 프로젝트 상수를 조사 · 결정 · 골격으로 만드는 수동 스킬 셋 |
| `supabase` · `posthog` | 구현이 그 서비스를 조회하는 도구 |
| `web` · `react-native` · `lynx` | 실행 환경의 규칙 팩 · 시각 확인 도구 · 테스트 러너. `ui`에 기댄다 |

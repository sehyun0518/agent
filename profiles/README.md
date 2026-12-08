# profiles/

도메인 무관 Capability에 **도메인 지식을 바인딩**하는 곳. 프로파일을 교체하면 같은
Capability가 다른 도메인에서 돈다.

## 두 종류

| kind | 사는 곳 | 소유 |
|---|---|---|
| `domain` | 이 저장소의 `profiles/<id>/` | 공용 하네스 |
| `repository` | 소비 저장소의 `.agent-harness/` | 소비 저장소 |

둘 다 `packages/manifest-contracts/profile.schema.json`을 쓴다. 차이는 역할이다.
도메인 프로파일이 **로스터·DAG·라우팅**을 소유하고, 저장소 프로파일은 **명령·컨벤션·
권한 축소**를 제공한다.

## 무엇을 담는가

```text
profiles/<id>/
├─ profile.yaml     namespace · skills · bindings · roster · dag · routing
├─ agents/          이 도메인에만 존재하는 역할 (프론트엔드 프로파일에는 없다 — ADR-0057)
├─ skills/          도메인 규칙 팩과 패턴 스킬
└─ knowledge/       느리게 변하는 도메인 상수 문서 (참조만, 인라인 금지)
```

## 바인딩

Capability는 `profileExtensible`로 무엇을 주입받을지 선언하고, 프로파일은 그 축만
채운다. 허용되지 않은 축을 건드리면 검증기가 거부한다.

```yaml
bindings:
  - capability: implementation
    tools: [mcp__supabase]          # permissions 상한을 넘으면 거부
```

`skills`는 항상 함께 주입되고, `skillsOneOf`는 실행 시 타깃을 판별해 하나만 고른다.

## 팩 목록

저장소마다 다른 것은 프로파일에 두지 않는다 — 규칙 팩, 도구, 테스트 러너, 끼워 넣는
단계, 스킬 (ADR-0051 · ADR-0058). 프로파일 옆 `packs.yaml`에 둔다. **프로파일은 이것을
주입하지 않는다.** 소비 저장소가 자기 프로파일의 `packs`에 적은 것과, 그 팩이 `requires`로
기대는 것만 주입된다.

팩은 프로파일이 담던 것을 같은 모양으로 담는다 — `skills` · `bindings` · `roster` ·
`routing` · `workflowExtensions` · `knowledge`.

```yaml
# profiles/frontend/packs.yaml
packs:
  web:
    title: 웹
    detect:                         # 초기 설정이 이 팩을 제안하는 근거
      dependencies: [react-dom, next]
    skills:                         # 이 팩을 고른 저장소에만 놓인다
      - id: react-best-practice
        path: skills/react-best-practice
    bindings:                       # 프로파일의 bindings와 같은 모양
      - capability: implementation
        skills: [frontend:react-best-practice]
        tools: [mcp__playwright]
    agents:                         # 프로파일 역할 · 따로 도는 스킬에 이 팩이 더하는 도구
      - id: design
        tools: [mcp__playwright]
    testing:
      layers:
        e2e: { libraries: ["@playwright/test"] }
```

새 실행 환경은 목록에 팩을 더한다. 프로파일은 건드리지 않는다. 스킬 디렉터리는
프로파일의 `skills/`에 그대로 둔다 — 팩은 그것을 가리킬 뿐이다.

하네스 자신의 생성물은 목록 전체를 담는다. 소비 저장소로 낼 때(`--into`)만 고른 것으로
줄어든다.

**팩은 자기가 아는 것만 적는다.** 계층을 비워 두면 저장소가 정한다. 프로파일에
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
- 등급의 도구와 스킬이 더한 도구는 프로파일의 `permissions` 한도를 받는다.

## 권한은 좁힐 수만 있다

```text
filesystem:  none < read < write
network:     none < allowlist < any
destructive: false < true
```

프로파일 값이 Capability 값보다 크면 검증기가 거부한다. 불변 정책(`level: immutable`)은
어떤 프로파일도 완화할 수 없다. 자세한 건 `packages/policy-contracts/README.md`.

## 확장 토큰

프로파일은 `namespace`를 선언하고 그 아래 토큰을 중앙 등록 없이 만든다.

```yaml
namespace: frontend
# → frontend:a11y.audited, frontend:a11y.axe-result ...
```

코어 어휘(`docs/vocabulary.md`)를 건드리지 않고 도메인 증거를 늘릴 수 있는 이유다.

## 현재 프로파일

| id | 담는 것 |
|---|---|
| `frontend` | 코어 Capability의 배정표 · 지적 연결표, Git 정책, 관측성 문서. 저장소가 고르는 것은 전부 팩 목록에 있다 — `ui` · `project-design` · `supabase` · `posthog` · `web` · `react-native` · `lynx` |

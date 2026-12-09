# ADR-0059 — 도메인 프로파일 파일을 없앤다. 하네스 쪽 선언은 팩 목록 하나다

- 상태: 제안
- 날짜: 2026-12-09
- 다루는 축: 하네스 쪽 선언의 자리
- 관련: ADR-0051(팩 목록) · ADR-0058(프로파일의 내용을 팩으로) · ADR-0001(Capability 구조) · ADR-0035(소비 저장소 프로파일)
- 일부 개정: ADR-0051 · ADR-0058 — 팩 목록의 자리가 「도메인 프로파일 옆」에서 `packs/packs.yaml`로

## 맥락

ADR-0058 뒤로 `profiles/frontend/profile.yaml`에는 코어 줄만 남았다 — 코어 Capability의
배정표와 지적 연결표, 관측성 문서 경로, Git 정책. 스킬 · 바인딩 · 끼워 넣는 단계는 하나도
없었다. 그런데도 선언이 둘로 나뉘어 있었다.

| 남아 있던 것 | 문제 |
|---|---|
| `profiles/frontend/profile.yaml` | 저장소가 고르는 것이 없는데 「프론트엔드 프로파일」이라는 이름을 달고 있다 |
| `profiles/frontend/packs.yaml` | 프로젝트 설계 · Supabase 팩도 `frontend` 폴더 아래에 있다 |
| `kind: domain` | 도메인이 하나뿐이고, 둘째가 생길 자리는 팩이 이미 맡았다 |
| `profiles/<id>/`를 걷는 코드 | 생성기 · 검증기 · 안내 명령 · 초기 설정 · 벤더링 검사가 저마다 걸었다 |

## 결정 1 — 팩 목록이 하네스 쪽의 유일한 선언이다

`packs/packs.yaml` 하나에 셋을 둔다.

```yaml
namespace: frontend   # 스킬 · 확장 토큰의 접두사
base: { roster, routing, knowledge, git }   # 고르지 않아도 놓이는 것
packs: { ... }                              # 저장소가 고르는 것
```

스킬과 지식 문서도 옆으로 온다 — `packs/skills/` · `packs/knowledge/`. `profiles/`는 없다.

## 결정 2 — `base`에는 넷만 적는다

`roster` · `routing` · `knowledge` · `git`. 스킬 · 바인딩 · 끼워 넣는 단계 · 테스트 계층은
계약이 받지 않는다. 그것들은 어느 저장소에나 붙는 것이 아니고, `base`에 적을 수 있으면
ADR-0058이 내린 것이 다시 올라온다.

## 결정 3 — 소비 저장소 프로파일은 그대로다

`.agent-harness/profile.yaml`의 모양 · 자리 · `packs` 선택은 바뀌지 않는다. 계약의 `kind`는
`repository` 하나만 받는다.

## 결정 4 — 읽는 길은 하나다

`pack-catalog.mjs`의 `readPackCatalog(root)`와 `baseProfile(catalog)`를 생성기 · 검증기 ·
안내 명령 · 초기 설정이 함께 쓴다. `baseProfile`은 `base`를 전에 도메인 프로파일이 지나던
길에 그대로 태울 수 있는 문서 모양으로 돌려준다. 그 문서의 `kind: 'domain'`은 파일에 적는
값이 아니라 「팩이 더해지는 쪽」을 가리키는 내부 표지다.

## 버린 대안

- **`base`를 코어 Capability 선언으로 흩는다** (배정표 줄을 각 `capability.yaml`에).
  배정표와 연결표는 팩이 줄을 더하는 표다. 흩으면 팩의 줄과 합치는 자리가 Capability마다
  생긴다. 코어 여덟 역할을 따로 도는 스킬로 옮길 때 함께 볼 일이다.
- **네임스페이스를 `frontend`에서 바꾼다.** 스킬 참조(`frontend:data-layer`)와 증거 토큰
  (`frontend:a11y.audited`)이 소비 저장소의 기록에 남아 있다. 이름이 내용보다 좁지만 바꾸면
  기록이 끊긴다. 따로 정한다.
- **팩 목록을 여러 개 둔다** (도메인마다). 쓰는 곳이 없다. 팩과 `requires`로 같은 일을 한다.

## 대가

- 내부 표지 `kind: 'domain'`이 코드에 남는다 (`applyPacks` · 계층 제안 · 안내 명령).
  파일에서는 사라졌지만 이름은 옛 개념을 가리킨다.
- 네임스페이스 `frontend`가 프로젝트 설계 · 서비스 팩에도 붙는다.
- 생성물의 원본 경로가 전부 바뀐다 (`profiles/frontend/skills/…` → `packs/skills/…`).
  소비 저장소는 다시 생성해야 한다. 벤더링 기록의 경로도 함께 바뀌었다 — 해시는 그대로다.
- 하네스를 옛 경로로 가리키던 바깥 문서는 끊긴다. 이 저장소의 ADR과 이관 기록은 그때의
  경로를 그대로 둔다.

## 검증

- `profiles/`가 없고 `base`의 키가 넷인지 계약 테스트가 본다.
- 팩 목록 계약이 `base`에 다른 키를 받지 않는다.
- 하네스 자신의 생성물은 원본 경로와 출처 문구만 바뀐다.

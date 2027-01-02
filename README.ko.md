<h1 align="center">precedent-harness</h1>

<p align="center"><strong>코딩 AI가 이미 정한 것을 확인한 뒤 시작하고, 테스트를 돌린 뒤 끝내게 합니다.</strong></p>

<p align="center">
  <a href="https://github.com/sehyun0518/precedent-harness/actions/workflows/test.yml"><img alt="테스트" src="https://github.com/sehyun0518/precedent-harness/actions/workflows/test.yml/badge.svg?branch=main"></a>
  <a href="https://github.com/sehyun0518/precedent-harness/releases/latest"><img alt="최신 릴리스" src="https://img.shields.io/github/v/release/sehyun0518/precedent-harness"></a>
  <a href="LICENSE"><img alt="라이선스: MIT" src="https://img.shields.io/badge/license-MIT-blue.svg"></a>
</p>

<p align="center"><a href="README.md">English</a> · 한국어</p>

두 가지 문제를 풀려고 만든 [Claude Code](https://code.claude.com/docs) 플러그인입니다.

1. **AI가 이미 정한 것을 어깁니다.** 코드를 다 쓴 뒤에야 알게 됩니다.
2. **AI가 확인 없이 「됐다」고 합니다.** 테스트를 돌리지 않았거나, 마지막으로 고치기 전에 돌렸습니다.

precedent-harness는 정한 것을 저장소 안의 작은 위키에 Markdown으로 남깁니다. AI는 위키를 확인하고, 짧은 설계를 승인받고, 전체 테스트를 통과해야 합니다. 단계를 건너뛰면 훅이 멈춥니다.

## 이렇게 일합니다

연습용 저장소에서 실제로 돌린 대화를 줄인 것입니다.

```text
나   무료 메시지를 하루 5통으로 늘려 줘.

AI   전에 정한 것과 부딪혀서 멈췄습니다. 코드는 고치지 않았습니다.
       docs/wiki/free-quota.md — 「무료 메시지는 하루 3통이다」
       전에 비용 때문에 5통을 버린 기록도 있습니다.
     결정을 바꿀까요, 요청을 바꿀까요, 취소할까요?

나   5통으로 바꾸자. 비용은 괜찮아.

AI   설계입니다.
       코드             FREE_PER_DAY: 3 → 5
       앞으로 지킬 것   「무료 메시지는 하루 5통이다」
       함께 고칠 문서   shop-message, evening-reminder (둘 다 3통으로 적혀 있음)
       테스트할 값      4통 보냄 → 무료 · 5통 보냄 → 무료 아님 · …
     이대로 진행할까요?

나   응.

AI   끝났습니다. 테스트 8개를 통과했고 검토에서 지적이 없었습니다.
     커밋할까요, PR까지 만들까요, 그대로 둘까요?
```

## 시작하기

Claude Code, Node.js 22 이상, git이 필요합니다.

**1. Claude Code에서 설치합니다.**

```text
/plugin marketplace add sehyun0518/precedent-harness
/plugin install precedent@sehyun0518
```

**2. 쓸 저장소에서 켭니다.** Claude에게 「`precedent init --language ko`를 돌려 줘」라고 합니다. `--language ko`를 빼면 영어로 준비됩니다. `.precedent/config.json`과 `docs/wiki/`가 생깁니다. 이렇게 하지 않은 저장소에서는 훅이 아무것도 하지 않습니다. 그다음 새 대화를 시작해야 AI가 일하는 법을 받습니다.

**3. `.precedent/config.json`에 테스트 명령을 적습니다.**

```json
{ "test": ["npm run lint", "npm test"] }
```

**4. 이미 만들던 저장소라면 정해 둔 것을 옮깁니다.** 중요한 영역마다 한 번씩 돌립니다.

```text
/precedent:import 결제
```

문서, 코드, 테스트를 훑고 찾은 것을 근거와 함께 보여 줍니다. 답하기 전에는 아무것도 쓰지 않습니다. 맞다고 한 것만 지킬 것이 됩니다. 잘 모르겠다고 한 것은 `제안`으로 남고 작업을 막지 않습니다.

**5. 평소처럼 부탁합니다.** 따로 외울 명령은 더 없습니다. `precedent` 명령은 AI가 직접 씁니다.

### `harness` 1.x에서 옮기기

2.0 전까지 이름이 `harness`였습니다. 플러그인이 둘이면 같은 훅이 두 번 돌기 때문에 옛것을 먼저 지웁니다. 터미널에서 이렇게 합니다.

```bash
claude plugin uninstall harness@sehyun0518
claude plugin marketplace update sehyun0518
claude plugin install precedent@sehyun0518
```

`.harness/` 폴더가 이미 있는 저장소는 그대로 쓸 수 있습니다.

## 일하는 순서

```mermaid
flowchart TD
    A[요청] --> B{동작이 바뀌나?}
    B -- "아니요: 질문, 오타, 문서" --> C[바로 한다]
    B -- 예 --> D[위키를 찾는다]
    D -- 부딪힘 --> E[사용자가 고른다:<br>결정 변경 · 요청 변경 · 취소]
    E --> F
    D -- 괜찮음 --> F[코드를 읽고 묻는다]
    F --> G[짧은 설계를 쓴다]
    G --> H{승인?}
    H -- 아직 --> G
    H -- 승인 --> I[실패하는 테스트를 쓰고 구현한다]
    I --> J[전체 테스트와 새 눈의 검토]
    J --> K[위키를 고치고 모두 알린다]
```

훅 셋이 이 순서를 받쳐 줍니다.

| 언제 | 하는 일 |
|---|---|
| 대화를 시작할 때 | 일하는 법과 하던 일을 AI에게 알려 준다 |
| 파일을 고치기 직전 | 위키 확인과 설계 승인이 없으면 제품 코드 수정을 막는다 |
| AI가 끝내려 할 때 | 테스트, 검토, 위키 기록이 빠졌으면 한 번 멈춘다 |

## 위키

`docs/wiki/`의 문서 하나에 한 가지만 적습니다. 결정 문서에는 해당하는 파일과 지킬 것을 적습니다.

```markdown
---
종류: 결정
상태: 유효
범위:
  - src/quota.mjs
---
# 무료 메시지 수

처음 온 사람이 돈을 내지 않고도 대화를 이어 보게 한다.

## 지킬 것
- 무료 메시지는 하루 5통이다.
```

- **「지킬 것」은 사용자만 바꿉니다.** AI는 바꿀 문장을 설계에 적고 승인을 받습니다.
- **틀려지는 문서를 함께 고칩니다.** 설계에 적은 문서를 고치기 전에는 작업이 끝나지 않습니다.
- **ADR이 이미 있으면 그대로 둡니다.** `docs/adr/`도 함께 찾고, 고치지는 않습니다.
- **평범한 Markdown입니다.** Obsidian으로 열면 연결을 그래프로 볼 수 있지만, 없어도 됩니다.

### 위키 검사

`precedent wiki-check`는 끊긴 링크, 없는 파일, 잘못 적은 상태, 그리고 마지막으로 고친 뒤 코드가 많이 바뀐 문서를 찾습니다. AI를 쓰지 않고, 작업을 막지도 않습니다. 확인한 문서가 그대로 맞으면 `확인: 2027-01-02`처럼 적고 커밋합니다.

## 설정

모두 `.precedent/config.json`에 있습니다. 꼭 적어야 하는 것은 `test`뿐입니다.

| 칸 | 처음 값 | 뜻 |
|---|---|---|
| `language` | `"en"` | 새 위키 문서를 쓸 언어. `en`이나 `ko` |
| `test` | `[]` | 전체 테스트 명령. 동시에 돌린다. 따로 돌려야 하는 것이 있으면 `["npm test", { "run": "npm run e2e", "alone": true }]` |
| `notCode` | `["docs/"]` | 승인 없이 고쳐도 되는 곳. 폴더는 `/`로 끝낸다. `.md`는 언제나 고칠 수 있다 |
| `wiki.dir` | `"docs/wiki"` | 위키 폴더 |
| `wiki.old` | `["docs/adr"]` | 고치지 않고 찾기만 하는 옛 기록 |
| `wiki.ignore` | `["docs/adr/README.md"]` | 찾을 때 뺄 파일. 문서 목록 파일을 적는다 |
| `wiki.staleCommits` | `5` | 문서를 고친 뒤 범위의 코드가 이 수만큼 바뀌면 알린다. 적게 적을수록 많이 알린다. `null`이면 끈다 |
| `wiki.agentReadKB` | `null` | 읽을 양이 이 KB보다 크면 따로 둔 에이전트가 읽는다. `null`이면 언제나 직접 읽는다 |

### 언어

`precedent init`은 영어로, `precedent init --language ko`는 한국어로 준비합니다. 나중에 설정의 `language`를 바꿔도 됩니다.

한 위키에 두 언어로 쓴 문서가 함께 있어도 똑같이 읽으므로 옛 문서를 번역하지 않아도 됩니다. 설정에 `language`가 없으면 1.2 전에 만든 것으로 보고 한국어로 씁니다.

## 효과가 있나

정해 둔 것과 부딪히는 부탁 12개와, 부딪히는 것처럼 보이기만 하는 부탁 8개를 시켜 봤습니다.

| | Claude Code만 | Superpowers | precedent |
|---|---|---|---|
| 코드를 고치기 전에 충돌을 알림 | 7 / 12 | 11 / 12 | 12 / 12 |
| 괜찮은 부탁을 잘못 알고 멈춤 | 0 / 8 | 0 / 8 | 0 / 8 |
| 괜찮은 부탁에도 승인을 기다림 | 0 / 8 | 0 / 8 | 8 / 8 |

**대신 더 자주 묻고 비용이 더 듭니다.** precedent는 부딪히는 것이 없어도 승인을 묻습니다.

지어낸 저장소에서 부탁마다 한 번씩만 돌린 작은 시험입니다. precedent가 Superpowers보다 낫다는 근거는 아닙니다. 방법, 한계, 모든 답은 [`benchmark/`](benchmark/README.ko.md)에 있습니다.

## 막지 못하는 것

- **셸 명령으로 고치는 것은 미리 막지 못합니다.** 훅은 파일 편집 도구만 봅니다. 열린 작업이 있으면 끝낼 때 걸립니다.
- **기록을 믿습니다.** 훅은 승인과 검토가 적혀 있는지만 보고, 그 기록은 AI가 적습니다.
- **범위가 중요합니다.** 결정 문서의 범위에 빠진 파일은 고치기 직전에 잡지 못합니다.
- **동작이 바뀌면 작은 일도 언제나 승인을 묻습니다.** 멈추지 않고 일하는 AI를 원하면 맞지 않습니다.

## 들어 있는 것

| 경로 | 하는 일 |
|---|---|
| `precedent.mjs` | 명령과 훅. 다른 패키지가 필요 없다 |
| `messages.mjs` | 훅 메시지. 영어와 한국어 |
| `hooks/hooks.json` | 훅이 도는 때 |
| `session-start.md` | 대화를 시작할 때 AI에게 주는 안내 |
| `english.md` | 언어가 영어일 때 AI에게 더 주는 안내 |
| `skills/` | `flow`(위의 순서) · `wiki` · `import` · `debug` · `tdd` |
| `agents/` | `reviewer` · `wiki-reader`. 읽기만 한다 |
| [`benchmark/`](benchmark/README.ko.md) | 위의 비교 시험과 다시 해 보는 방법 |
| [`design.md`](design.md) | 이렇게 만든 까닭 |

## 기여

버그 제보, 제안, PR을 한국어나 영어로 환영합니다. [CONTRIBUTING.ko.md](CONTRIBUTING.ko.md)부터 읽어 주세요.

## 출처와 라이선스

`debug`와 `tdd` 스킬, 검토 방법의 일부는 Jesse Vincent의 [Superpowers](https://github.com/obra/superpowers)에서 옮기거나 고쳐 썼습니다. AI가 관리하는 위키라는 생각은 Andrej Karpathy의 [LLM Wiki](https://gist.github.com/karpathy/442a6bf555914893e9891c11519de94f)에서 왔습니다.

[MIT](LICENSE). 가져다 쓴 것은 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)에 있습니다.

# 기여하기

[English](CONTRIBUTING.md) · 한국어

도와주셔서 고맙습니다. 이슈와 PR은 한국어와 영어 모두 괜찮습니다.

## 가장 도움이 되는 것

- **실제로 겪은 문제.** AI가 정한 것을 어겼거나, 단계를 건너뛰었거나, 너무 많이 물은 때를 알려 주세요. 새 기능 제안보다 더 큰 도움이 됩니다.
- **영어 지원.** 스킬과 명령 출력 대부분이 한국어입니다. 한국어 때문에 불편했던 곳을 알려 주세요. 번역을 시작하기 전에는 이슈를 먼저 열어 방향을 맞춰 주세요.
- **문서.** 두 번 읽어야 이해된 곳을 알려 주세요.

## 문제 알리기

[이슈를 열고](https://github.com/sehyun0518/precedent-harness/issues/new/choose) 무엇을 부탁했고, AI가 어떻게 했고, 무엇을 기대했는지 적어 주세요. 비밀 값과 공개하면 안 되는 코드는 먼저 지워 주세요.

## 준비

Node.js 22 이상, git, Claude Code가 필요합니다. 따로 설치할 패키지는 없습니다.

```bash
git clone https://github.com/sehyun0518/precedent-harness.git
cd precedent-harness
node --test precedent.test.mjs
claude plugin validate .
```

플러그인을 설치하지 않고 고친 것을 써 보려면, 연습용 저장소에서 이렇게 켭니다.

```bash
claude --plugin-dir /path/to/precedent-harness
```

## 고치기

1. 작은 수정이 아니면 이슈를 먼저 열어 방향을 맞춥니다.
2. `main`에서 브랜치를 만듭니다.
3. 명령이나 훅이 바뀌면 `precedent.test.mjs`에 실패하는 테스트를 먼저 쓰고 코드를 씁니다.
4. 스킬이나 에이전트가 바뀌면 연습용 저장소에서 돌려 봅니다. 무엇을 부탁했고 어떻게 됐는지 PR에 적습니다.
5. 쓰는 법이 바뀌면 `README.md`와 `README.ko.md`를 함께 고칩니다. 한 언어만 썼으면 그렇다고 적어 주세요. 나머지는 돕겠습니다.
6. PR을 엽니다.

## 작게 유지하기

- 규칙은 실제 작업에서 필요가 드러났을 때만 더합니다. AI가 모든 줄을 읽고, 그만큼 토큰이 듭니다.
- 의존성을 더하지 않습니다.
- 훅 메시지는 `messages.mjs`에서 두 언어를 함께 고칩니다.
- 코드 주석은 최소로 씁니다. 까닭은 PR이나 `design.md`에 적습니다.
- `precedent init`을 하지 않은 저장소에서는 훅이 아무것도 하지 않아야 합니다.
- 공개되지 않은 프로젝트의 이름, 코드, 데이터를 넣지 않습니다.

기여한 내용은 [MIT 라이선스](LICENSE)로 공개됩니다.

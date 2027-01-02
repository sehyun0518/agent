# 새 하네스

작업 전에 전에 정한 것과 부딪히는지 알아내고, 언제나 테스트를 거쳐 끝낸다. 설계와 정한 까닭은 [design.md](design.md)에 있다.

## 설치

Node.js 22 이상과 git이 필요하다. Claude Code에서 돌린다.

```text
/plugin marketplace add sehyun0518/agent
/plugin install harness@sehyun0518
```

그다음 쓸 저장소에서 Claude에게 「`harness init`을 돌려 줘」라고 한다. `.harness/config.json`과 `docs/wiki/`를 만들고 `.gitignore`에 작업 기록 폴더를 더한다. 이미 있는 설정은 그대로 둔다. `init`을 하지 않은 저장소에서는 훅이 아무것도 하지 않는다.

`.harness/config.json`에 전체 테스트 명령을 적는다.

```json
{
  "wiki": { "dir": "docs/wiki", "old": ["docs/adr"], "agentReadKB": null, "staleCommits": 5, "ignore": ["docs/adr/README.md"] },
  "test": ["npm run lint", "npm test", { "run": "npm run e2e", "alone": true }],
  "notCode": ["docs/"]
}
```

| 칸 | 뜻 |
|---|---|
| `wiki.old` | 고치지 않고 찾기만 하는 옛 기록 폴더 |
| `wiki.agentReadKB` | `null`(처음 값)은 언제나 대화하던 AI가 직접 읽는다. 수를 적으면 읽을 양이 그 KB보다 클 때 `wiki-reader`가 읽고, `0`은 언제나 `wiki-reader` |
| `wiki.staleCommits` | 문서를 고친 뒤 범위의 코드가 이 수만큼 바뀌면 낡았을 수 있다고 알린다. 적게 적을수록 많이 알린다. `null`이면 끈다 |
| `wiki.ignore` | 찾을 때 뺄 파일. 문서 목록 파일을 적는다 |
| `test` | 전체 테스트 명령. 동시에 돌린다. `alone`은 따로 돌린다 |
| `notCode` | 승인 없이 고쳐도 되는 곳. 폴더는 `/`로 끝낸다. `.md`는 언제나 고칠 수 있다 |

## 들어 있는 것

| 파일 | 하는 일 |
|---|---|
| `.claude-plugin/` | 플러그인 이름과 버전, 설치 목록 |
| `hooks/hooks.json` | 훅 셋이 도는 때 |
| `bin/harness` | Claude가 쓰는 `harness` 명령 |
| `session-start.md` | 새 대화 · 비우기 · 요약 뒤에 훅이 넣는 안내 |
| `skills/` | `flow`(동작이 바뀌는 일의 여섯 단계) · `wiki` · `debug` · `tdd` |
| `agents/` | `wiki-reader` · `reviewer`. 읽기만 한다 |
| `harness.mjs` | 훅 셋과 명령이 하는 일 |

## 위키 검사

`harness wiki-check`는 AI 없이 문서를 본다. 알리기만 하고 작업을 막지 않는다.

- **고쳐야 함** — 없는 문서로 이어진 링크, 범위에 맞는 파일이 없음, 잘못 적은 상태
- **확인 필요** — 문서를 마지막으로 고친 뒤 범위의 코드가 `wiki.staleCommits`번 이상 바뀜. 테스트 파일은 세지 않는다. 문서를 고치거나 `확인: 2027-01-02`처럼 적고 커밋하면 사라진다

상태 말고는 「유효」 문서만 본다. 문서끼리 뜻이 어긋나는 것은 찾지 못한다.

## 막지 못하는 것

- 훅은 파일 편집 도구만 본다. 셸 명령으로 고친 파일은 고치기 전에 막지 못한다. 열린 작업이 있으면 끝낼 때 걸린다.
- 승인과 검토는 기록이 있는지만 본다. 기록은 AI가 적는다.
- 범위에 파일이 빠진 문서는 고치기 직전에 잡지 못한다.
- 끝낼 때는 지금 작업 위치와 처음 켠 폴더의 저장소만 본다. 그 밖의 저장소에서 바꾼 것은 보지 못한다.
- 끝낼 때 한 번 막고, 그래도 끝내면 다시 막지 않는다.

## 테스트

```bash
node --test
claude plugin validate .
```

고친 것을 설치하지 않고 써 보려면 `claude --plugin-dir <이 폴더>`로 켠다. 내보낼 때는 `.claude-plugin/plugin.json`의 `version`을 올린다. 올리지 않으면 쓰는 쪽이 새것을 받지 못한다.

`debug`와 `tdd` 스킬과 검토 방법은 [Superpowers](https://github.com/obra/superpowers)(MIT, Jesse Vincent)의 내용을 일부 옮기거나 고쳐 썼다. 저작권과 라이선스는 `THIRD_PARTY_NOTICES.md`에 있다.

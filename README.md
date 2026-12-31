# 새 하네스

작업 전에 전에 정한 것과 부딪히는지 알아내고, 언제나 테스트를 거쳐 끝낸다. 설계와 정한 까닭은 [design.md](design.md)에 있다.

## 설치

Node.js 22 이상과 git이 필요하다. 이 폴더에서 돌린다.

```bash
node harness.mjs install <저장소>
```

같은 이름의 파일이 이미 있으면 덮어쓰지 않고 멈춘다. 다시 돌리면 고치지 않은 파일만 새것으로 바꾼다. 설치한 뒤 `.harness/config.json`을 고친다.

```json
{
  "wiki": { "dir": "docs/wiki", "old": ["docs/adr"], "agentReadKB": null, "ignore": ["docs/adr/README.md"] },
  "test": ["npm run lint", "npm test", { "run": "npm run e2e", "alone": true }],
  "notCode": ["docs/"]
}
```

| 칸 | 뜻 |
|---|---|
| `wiki.old` | 고치지 않고 찾기만 하는 옛 기록 폴더 |
| `wiki.agentReadKB` | `null`(처음 값)은 언제나 대화하던 AI가 직접 읽는다. 수를 적으면 읽을 양이 그 KB보다 클 때 `wiki-reader`가 읽고, `0`은 언제나 `wiki-reader` |
| `wiki.ignore` | 찾을 때 뺄 파일. 문서 목록 파일을 적는다 |
| `test` | 전체 테스트 명령. 동시에 돌린다. `alone`은 따로 돌린다 |
| `notCode` | 승인 없이 고쳐도 되는 곳. 폴더는 `/`로 끝낸다. `.md`는 언제나 고칠 수 있다 |

## 들어 있는 것

| 파일 | 하는 일 |
|---|---|
| `session-start.md` | 새 대화 · 비우기 · 요약 뒤에 훅이 넣는 안내 |
| `flow.md` | 동작이 바뀌는 일의 여섯 단계 |
| `skills/` | `wiki` · `debug` · `tdd` |
| `agents/` | `wiki-reader` · `reviewer`. 읽기만 한다 |
| `harness.mjs` | 훅 셋과 기록 명령 |

## 막지 못하는 것

- 훅은 파일 편집 도구만 본다. 셸 명령으로 고친 파일은 고치기 전에 막지 못한다. 열린 작업이 있으면 끝낼 때 걸린다.
- 승인과 검토는 기록이 있는지만 본다. 기록은 AI가 적는다.
- 범위에 파일이 빠진 문서는 고치기 직전에 잡지 못한다.
- 끝낼 때 한 번 막고, 그래도 끝내면 다시 막지 않는다.

## 테스트

```bash
node --test
```

`debug`와 `tdd` 스킬과 검토 방법은 [Superpowers](https://github.com/obra/superpowers)(MIT, Jesse Vincent)를 참고했다.

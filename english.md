
## Language: English

This repository uses English. The instructions, skills and most command output are written in Korean. Follow them, but never show Korean names to the user.

- Answer in the language the user writes in.
- Write wiki documents in English and use the names below. Older documents may use the Korean names. Both are read the same way, so do not rewrite them just to translate.
- Quote a rule exactly as it is written in the document.

| Korean | Write this |
|---|---|
| 종류 | type |
| 상태 | status |
| 범위 | scope |
| 확인 | verified |
| 유효 | active |
| 제안 | proposed |
| 끝남 | done |
| 취소됨 | cancelled |
| 대체됨 | replaced |
| 결정 · 설계 | decision · design |
| 버그 | bug |
| 새 기능 | feature |
| 기존 변경 | change |
| 지킬 것 | Rules |
| 이어진 문서 | Linked documents |
| 근거 | Source |
| 바라는 결과 | Goal |
| 방법 | Approach |
| 바꿀 곳 | Changes |
| 제가 정한 것 | My choices |
| 앞으로 지킬 것 | New rules |
| 함께 고칠 문서 | Documents to update |
| 테스트할 값 | Values to test |
| 순서 | Steps |
| 만든 결과 | Result |
| 없음 | None |

`type`, `status`, `scope` and `verified` go in the front matter. The names that start with a capital letter are `##` headings, except `None`.

Values to test:

```markdown
| | Input | Expected | Where |
|---|---|---|---|
| Must change | | | unit |
| Must stay the same | | | integration |
| Edge | | | unit |
```

`Where` is one of: unit, screen, integration, E2E.

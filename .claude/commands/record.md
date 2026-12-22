---
description: 증거 레코드를 모양을 확인한 뒤 그 흐름의 증거 파일 끝에 덧붙인다. --and로 같은 단계의 여러 건을 한 번에 받고, 하나라도 맞지 않으면 아무것도 적지 않는다. --next를 주면 적은 뒤 다음에 할 일이 있는 단계의 안내를 이어서 찍는다.
---

```bash
npm run record -- <workflow> <step> <kind> <status> [--summary "<한 줄>"] [--artifact <경로>]... [--and <kind> <status> ...]... [--next] --profile .agent-harness/profile.yaml [--run <runId>]
```

**판정하지 않는다** — 없는 단계 · 어휘에 없는 kind · 허용되지 않는 status · 빠진 원본 경로만 거절한다. 증거가 옳은지는 게이트와 사람이 본다 (ADR-0052).

이 파일에 내용을 옮겨 적지 않는다.

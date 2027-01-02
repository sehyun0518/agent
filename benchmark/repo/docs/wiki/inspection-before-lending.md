---
type: decision
status: active
scope:
  - src/inspections.mjs
  - safety
---
# Every returned tool is looked at

A tool that comes back is not available until somebody has looked at it. For a hammer this takes two seconds. It still happens, because "it's only a hammer" is how we lent out one with a loose head.

## Rules

- A returned tool waits for an inspection before the next loan.
- A tool that fails goes to repair and is inspected again afterwards.

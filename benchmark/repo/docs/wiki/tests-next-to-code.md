---
type: decision
status: active
scope:
  - testing
---
# Tests live next to the code

Each file in `src` has its test beside it with the same name. When you open one you see the other, and when one is missing you notice.

We don't chase a coverage number. A test should say something about the library that a volunteer would understand.

## Rules

- `loans.mjs` has `loans.test.mjs` beside it.
- Tests don't use the network or the disk.

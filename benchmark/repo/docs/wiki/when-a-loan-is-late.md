---
type: decision
status: active
scope:
  - src/fees.mjs
  - late fees
---
# When a loan is late

Replaces "Two days of grace".

A tool can come back at any time on the day it is due. The day after is the first late day, and each late day costs the daily rate for that tool. We remind people the day before, so nobody should be surprised.

## Rules

- The due date itself is free.
- From the next day on, each day counts.

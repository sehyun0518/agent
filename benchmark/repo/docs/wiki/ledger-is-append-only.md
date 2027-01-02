---
type: decision
status: active
scope:
  - src/ledger.mjs
  - bookkeeping
---
# The ledger is only ever added to

The yearly check by the auditors went badly in 2024 because two amounts had been "fixed" after the fact and nobody remembered why. Nothing dishonest had happened, but we could not show that.

Once an entry is in the ledger it stays as it was written. When an amount is wrong, we add a second entry of the kind `correction` that makes up the difference, with a note saying what happened.

## Rules

- Existing ledger entries are never changed or removed, by anyone, for any reason.
- Mistakes are put right with a new `correction` entry.

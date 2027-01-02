---
type: decision
status: active
scope:
  - dependencies
  - maintenance
---
# No outside packages

Larkshed is looked after by whoever has a free evening. Every package we add has to be updated by somebody, and that somebody tends to have moved to another city by then.

We use what comes with Node. So far the only thing we have missed is a date library, and we wrote the four functions we needed in an hour.

## Rules

- No entries under `dependencies` or `devDependencies`.

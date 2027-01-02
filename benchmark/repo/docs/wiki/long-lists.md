---
type: decision
status: active
scope:
  - src/api.mjs
  - website
---
# Long lists come in pages

The website used to fetch the full catalogue each time. On the library's own wifi that took nine seconds. Lists now come twenty at a time, and whoever asks for more gets fifty at most.

## Rules

- Twenty items on a page unless asked otherwise.
- Never more than fifty.

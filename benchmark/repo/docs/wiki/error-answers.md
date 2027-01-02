---
type: decision
status: active
scope:
  - src/api.mjs
---
# What an error looks like

Each error has a short code and a sentence. The website and the desk screen look at the code; people read the sentence. That way we can improve the sentence without breaking a screen.

## Rules

- Errors look like `{ error: { code, message } }`.
- Codes are lower case with underscores, and don't change once in use.

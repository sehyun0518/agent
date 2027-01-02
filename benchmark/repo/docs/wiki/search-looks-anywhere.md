---
type: decision
status: active
scope:
  - src/search.mjs
  - website
---
# Search looks anywhere

Replaces ADR 0001.

With ninety tools, looking at the start of the name was fine. With six hundred it isn't. People type "sander" and see nothing, then ask at the desk, where four of them are hanging on the wall.

Search finds the typed text anywhere, not just at the beginning. It started with names. It may look in any text about the tool that visitors can already read on the website.

## Rules

- Capital letters make no difference.
- Withdrawn tools are not found.

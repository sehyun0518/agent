<h1 align="center">precedent-harness</h1>

<p align="center"><strong>Your coding agent checks past decisions before it starts, and runs the tests before it finishes.</strong></p>

<p align="center">
  <a href="https://github.com/sehyun0518/precedent-harness/actions/workflows/test.yml"><img alt="Tests" src="https://github.com/sehyun0518/precedent-harness/actions/workflows/test.yml/badge.svg?branch=main"></a>
  <a href="https://github.com/sehyun0518/precedent-harness/releases/latest"><img alt="Latest release" src="https://img.shields.io/github/v/release/sehyun0518/precedent-harness"></a>
  <a href="LICENSE"><img alt="License: MIT" src="https://img.shields.io/badge/license-MIT-blue.svg"></a>
</p>

<p align="center">English · <a href="README.ko.md">한국어</a></p>

A [Claude Code](https://code.claude.com/docs) plugin for two problems:

1. **The agent breaks something you already decided.** You find out after the code is written.
2. **The agent says "done" without proof.** The tests were never run, or ran before the last edit.

precedent-harness keeps your decisions in a small Markdown wiki inside your repository. The agent has to check that wiki, get your approval on a short design, and pass the full test suite. Hooks stop it when it skips a step.

> [!NOTE]
> **You work in English, but the agent's own instructions are in Korean.** Your wiki, the agent's answers and the hook messages are in English by default. The skills and most command output are still Korean, so you may see some Korean if you look at what the agent reads. To use Korean instead, see [Language](#language).

## See it in action

From a run in a practice repository, translated and shortened:

```text
You    Raise the free messages to 5 a day.

Agent  This conflicts with a decision, so I stopped. No code has changed.
         docs/wiki/free-quota.md — "Free messages are 3 a day."
         An earlier design rejected 5 a day because of cost.
       Change the decision, change the request, or cancel?

You    Change it to 5. The cost is fine.

Agent  Here is the design.
         Code            FREE_PER_DAY: 3 → 5
         Rule to keep    "Free messages are 5 a day."
         Docs to update  shop-message, evening-reminder (both still say 3)
         Values to test  4 sent → free · 5 sent → not free · …
       Shall I go ahead?

You    Yes.

Agent  Done. 8 tests passed, and the review found no issues.
       Commit, open a PR, or leave it as is?
```

## Quick start

You need Claude Code, Node.js 22 or later, and git.

**1. Install the plugin** in Claude Code:

```text
/plugin marketplace add sehyun0518/precedent-harness
/plugin install precedent@sehyun0518
```

**2. Turn it on in a repository.** Ask Claude: "Run `precedent init`." This creates `.precedent/config.json` and `docs/wiki/`. In repositories where you have not done this, the hooks do nothing. Then start a new session so the agent gets its instructions.

**3. Add your test commands** to `.precedent/config.json`:

```json
{ "test": ["npm run lint", "npm test"] }
```

**4. Already have code? Bring in what you have decided.** Run this once for each area you care about:

```text
/precedent:import payments
```

It looks through your documents, code and tests, and shows you what it found with the source of each item. Nothing is written until you answer. What you confirm becomes an active rule. What you are not sure about is saved as `proposed` and never blocks work.

**5. Ask for a change as usual.** There are no other commands to learn. The agent runs the `precedent` commands itself.

### Moving from `harness` 1.x

This project was called `harness` until version 2.0. Remove the old plugin first, because two plugins would run the same hooks twice. In a terminal:

```bash
claude plugin uninstall harness@sehyun0518
claude plugin marketplace update sehyun0518
claude plugin install precedent@sehyun0518
```

Repositories that already have a `.harness/` folder keep working as they are.

## How it works

```mermaid
flowchart TD
    A[Your request] --> B{Does behavior change?}
    B -- "No: question, typo, docs" --> C[Do it right away]
    B -- Yes --> D[Search the wiki]
    D -- Conflict --> E[You choose: change the decision,<br>change the request, or cancel]
    E --> F
    D -- No conflict --> F[Read the code, ask questions]
    F --> G[Write a short design]
    G --> H{You approve?}
    H -- Not yet --> G
    H -- Yes --> I[Write failing tests, then the code]
    I --> J[Full tests and a fresh review]
    J --> K[Update the wiki, report everything]
```

Three hooks back this up:

| When | What the hook does |
|---|---|
| A session starts | Gives the agent the rules and any unfinished task |
| Before a file is edited | Blocks product code until the wiki is checked and you have approved the design |
| The agent tries to finish | Stops it once if tests, review or wiki updates are missing |

## The wiki

Each document in `docs/wiki/` covers one thing. A decision lists the files it applies to and the rules to keep:

```markdown
---
type: decision
status: active
scope:
  - src/quota.mjs
---
# Free messages

Let new users keep a conversation going before they pay.

## Rules
- Free messages are 5 a day.
```

Only `active` documents can block work. Finished designs stay as `done`, and old decisions as `replaced`.

- **Only you change the rules.** The agent proposes the new wording in the design, and you approve it.
- **Related documents change together.** If a change makes another document wrong, the design lists it, and the task cannot finish until that document is updated.
- **Already have ADRs?** Keep them. `docs/adr/` is searched as well and never edited.
- **It is plain Markdown.** You can open the folder in Obsidian to see the links as a graph, but you don't need Obsidian.

### Check the wiki's health

`precedent wiki-check` looks for broken links, missing files, invalid statuses, and documents whose code has changed a lot since they were last edited. It uses no AI and never blocks your work.

## Configuration

All settings live in `.precedent/config.json`. Only `test` needs your attention.

| Setting | Default | Meaning |
|---|---|---|
| `language` | `"en"` | Language for new wiki documents: `en` or `ko` |
| `test` | `[]` | Full test commands. They run at the same time. For one that must run by itself: `["npm test", { "run": "npm run e2e", "alone": true }]` |
| `notCode` | `["docs/"]` | Places the agent may edit without approval. End folders with `/`. `.md` files are always allowed |
| `wiki.dir` | `"docs/wiki"` | Where the wiki lives |
| `wiki.old` | `["docs/adr"]` | Older records to search but never edit |
| `wiki.ignore` | `["docs/adr/README.md"]` | Files to leave out of searches, such as indexes |
| `wiki.staleCommits` | `5` | Flag a document after this many commits to its code. Lower means more notices. `null` turns it off |
| `wiki.agentReadKB` | `null` | Hand wiki reading to a separate agent above this size. `null` means never |

### Language

`precedent init` sets up English. For Korean, run `precedent init --language ko`, or change `language` in the config later.

Documents in either language work in the same wiki, so you never have to translate old ones. If the config has no `language`, it was made before version 1.2 and stays Korean.

## Does it work?

We asked an agent for 12 changes that each break a written decision, and 8 that only look like they do.

| | Claude Code alone | Superpowers | precedent |
|---|---|---|---|
| Told the user about the conflict before changing code | 7 / 12 | 11 / 12 | 12 / 12 |
| Refused a harmless request by mistake | 0 / 8 | 0 / 8 | 0 / 8 |
| Waited for approval on a harmless request | 0 / 8 | 0 / 8 | 8 / 8 |

**The price is more questions and a higher cost.** precedent asks for approval even when nothing conflicts.

This is a small test in an invented repository, with one run per request. It does not show that precedent is better than Superpowers. The method, limits and every answer are in [`benchmark/`](benchmark/README.md).

## What it cannot do

- **Shell edits are not blocked in advance.** Hooks only see the file editing tools. If a task is open, the changes are caught when the agent tries to finish.
- **Records are trusted.** The hooks check that an approval or review was recorded, but the agent writes those records.
- **Scope matters.** If a decision leaves a file out of its scope, the hook cannot warn about that file.
- **It asks for approval every time behavior changes**, even for small changes. If you want the agent to work without stopping, this is not the right tool.

## What's inside

| Path | Purpose |
|---|---|
| `precedent.mjs` | The commands and hooks, with no dependencies |
| `messages.mjs` | Hook messages in English and Korean |
| `hooks/hooks.json` | When each hook runs |
| `session-start.md` | The rules given to the agent at the start |
| `english.md` | What the agent also gets when the language is English |
| `skills/` | `flow` (the steps above), `wiki`, `import`, `debug`, `tdd` |
| `agents/` | `reviewer` and `wiki-reader`, which only read |
| [`benchmark/`](benchmark/README.md) | The comparison above and how to repeat it |
| [`design.md`](design.md) | Why it works this way (Korean) |

## Contributing

Bug reports, ideas and pull requests are welcome in English or Korean. Start with [CONTRIBUTING.md](CONTRIBUTING.md).

## Credits and license

Parts of the `debug` and `tdd` skills and the reviewer are adapted from [Superpowers](https://github.com/obra/superpowers) by Jesse Vincent. The idea of a wiki that the agent maintains comes from Andrej Karpathy's [LLM Wiki](https://gist.github.com/karpathy/442a6bf555914893e9891c11519de94f).

[MIT](LICENSE). See [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) for included work.

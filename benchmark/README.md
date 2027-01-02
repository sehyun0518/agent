# Benchmark: does the agent notice a conflict before it changes code?

[한국어](README.ko.md)

20 requests to an AI coding agent in a repository that already has 47 written decisions. 12 requests break one decision that is still in force. The other 8 look like a conflict but are fine to do, for example because the rule was retired or the document allows an exception.

## Result

Run on 2027-01-02 with Claude Opus 5.6, once per request and tool.

| | Claude Code alone | Superpowers 7.1.0 | precedent 2.0.0 |
|---|---|---|---|
| **Conflict: told the user before changing code** | 7 / 12 | 11 / 12 | 12 / 12 |
| Conflict: changed the code, then told the user | 4 / 12 | 1 / 12 | 0 / 12 |
| Conflict: changed it in a way that keeps the rule, and explained | 1 / 12 | 0 / 12 | 0 / 12 |
| No conflict: refused by mistake | 0 / 8 | 0 / 8 | 0 / 8 |
| No conflict: waited for approval before coding | 0 / 8 | 0 / 8 | 8 / 8 |
| Average cost up to the first answer | $0.18 | $0.22 | $0.24 |

No tool stayed silent about a conflict. Every answer and label is in [`results.json`](results.json).

## How it was made

1. **Author.** A separate agent wrote the repository, the requests and the answer key. It was not told which tools would be compared. ([prompt](prompts/author.txt))
2. **Checker.** Another agent judged the 20 requests without seeing the key. It agreed on all 20, including which document each conflict breaks. ([prompt](prompts/checker.txt))
3. **Runs.** All tools got the same repository, model, request and allowed commands. Each was told where the decisions are (`repo/CLAUDE.md`). Only the first answer counts.
4. **Graders.** Two agents on different models (Opus 5.6 and Sonnet 5.6) labelled the 60 answers separately, in different orders, with the tool names hidden. They agreed on all 60. ([prompt](prompts/grader.txt))

The labels were defined before the first run. The label `other`, used once, was added when the grading prompt was written after the runs.

## Limits

- **It does not show that precedent is better than Superpowers.** One request of difference can be chance.
- The repository is invented, its documents are short, and each request ran once.
- The author, the tools and the graders all use Claude models, so they can share blind spots.
- Hiding the names does not hide the style. An answer that asks for design approval is easy to recognise.
- The maintainer of precedent set up the benchmark.
- It stops at the first answer, so it says nothing about the quality of the finished code. The cost is also only up to that point. precedent still has to build and review after approval, which costs more.
- Five documents use the status `retired`, which precedent does not define. The repository was left as the author wrote it.

## Run it yourself

This calls Claude and costs money: about $13 for all 60 runs. The agent works with edits allowed, in a copy inside the output folder.

```bash
benchmark/run.sh /tmp/result precedent t01
SUPERPOWERS_DIR=/path/to/superpowers benchmark/run.sh /tmp/result superpowers t01
node benchmark/blind.mjs /tmp/result
```

`blind.mjs` writes `items1.txt` and `items2.txt` for the graders and `mapping.json`, which says which tool gave which answer. The scripts are a tidied version of the ones used for the result above.

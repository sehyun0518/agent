# Contributing

English · [한국어](CONTRIBUTING.ko.md)

Thank you for helping. Issues and pull requests are welcome in English or Korean.

## Where help is most useful

- **Real problems.** Tell us where the agent broke a decision, skipped a step, or asked too much. These reports shape the project more than feature ideas do.
- **English support.** The skills and most command output are Korean. Tell us where Korean text got in your way. Please open an issue before you translate anything, so we can agree on the approach.
- **Docs.** Point out anything you had to read twice.

## Report a problem

[Open an issue](https://github.com/sehyun0518/precedent-harness/issues/new/choose) with what you asked, what the agent did, and what you expected. Remove secrets and private code first.

## Set up

You need Node.js 22 or later, git, and Claude Code. There is nothing to install.

```bash
git clone https://github.com/sehyun0518/precedent-harness.git
cd precedent-harness
node --test precedent.test.mjs
claude plugin validate .
```

To try your changes without installing the plugin, start Claude Code in a practice repository:

```bash
claude --plugin-dir /path/to/precedent-harness
```

## Make a change

1. For anything larger than a small fix, open an issue first so we can agree on the direction.
2. Create a branch from `main`.
3. If a command or hook changes, write a failing test first in `precedent.test.mjs`, then the code.
4. If a skill or agent changes, try it in a practice repository. Say in the pull request what you asked and what happened.
5. Update both `README.md` and `README.ko.md` if usage changes. If you only write one language, say so and we will help with the other.
6. Open a pull request.

## Keep it small

- Add a rule only when a real task showed the need for it. Every line is read by the agent and costs tokens.
- Add no dependencies.
- Change hook messages in both languages in `messages.mjs`.
- Keep code comments to a minimum. Put the reasons in the pull request or `design.md`.
- Hooks must do nothing in repositories that have not run `precedent init`.
- Do not include names, code or data from private projects.

By contributing, you agree that your work is released under the [MIT License](LICENSE).

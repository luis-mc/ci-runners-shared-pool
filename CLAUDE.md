@AGENTS.md

## Pull requests (owner decision, 2026-11-14)

- Agents may open pull requests, mark them ready, and edit their title and description on repositories the owner owns (`luis-mc/*`).
- This is an exception to "never send posts in the owner's name" for pull requests only.
- Issues, comments, reviews, emails and messages stay drafts written as files.
- In this repository the orchestrator merges a pull request once every CI run on its head is green (owner decision, 2026-11-14). Never auto-merge; a red pull request waits for the owner.
- The orchestrator also tags the release on the full merge sha, without asking, once the merge is done (owner decision, 2027-01-02: "merge and tag all on green"). Green means every CI run on the head; a red pull request waits for the owner. If the auto-mode classifier denies a merge or tag, do not work around it: stop and say what is left.

## Agents run in the cloud (owner decision, 2027-01-02)

- Run every agent in the cloud that can run there: a routine with a brief and a pushed branch. A local agent is the exception, and its prompt says `PC-bound:` and why.
- What a cloud agent needs must be on GitHub: push a prototype or a patch as a `<task>-work-notes` branch (briefs, reports, screenshots, a patch of uncommitted prototype work) so a cloud agent can read it. "The prototype is only on this PC" is not a PC-bound reason.
- Truly PC-bound: the work needs this PC's signed-in console or browser session, its hardware (a Windows VM or GPU), a local port, or a secret that must stay here. Read-only investigation of a machine through the signed-in console is PC-bound.

## Context-efficiency behavior

After a `/compact` or any context reset, trust the compact summary — don't
re-read files, configs, or SKILL.md content just to confirm understanding
before answering a question. Re-read a specific file only right before
*acting* on it (editing it, quoting exact current content, or checking
whether a specific claim is stale). Verifying the whole state eagerly after
a reset burns tens of thousands of tokens for no functional gain.

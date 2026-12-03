# CRSP569 report: Prompt layout, boards

Result: NOT READY. PR 698 (draft, into CRSP569-layout-prompt), head ca96b7ee. Shots: branch CRSP569-shots, ba71e4cb.

Cell share (8x8, >19 %, full page), 1300 / 393:

| Route | Before | After | Result |
|---|---|---|---|
| overview | 0.264 / 0.386 | 0.254 / 0.379 | share |
| pool | 0.237 / 0.500 | 0.227 / 0.496 | share |
| jobs | 0.236 / 0.424 | 0.233 / 0.421 | share |
| run | 0.241 / 0.298 | 0.236 / 0.295 | share (shot at /pool/jobs) |

Done: merged CRSP555, CRSP529, main; shots tooling copied from CRSP511-shots, fixture fixed (it set layout bulletin, now prompt); Prompt frame draws the path-segment line and caret, tab menu, compact header controls; change note CRSP569; tests and pre-push gates green.

Not done: every page body. The prototype draws its own board (The pool pane with coloured tiles, Needs you and Doctor in a right column, search field and key hints in the prompt line). The app bodies are shared screens; matching needs layout components per route (the way Bulletin did in overview/, pool/), which did not fit this run. No route reaches 0.10 / 0.16.

Environment notes: pnpm needs --config.engine-strict=false; pre-push needs Node 24, gitleaks 8.30.1, golangci-lint 2.15.0 (installed per common.md). /usr/bin/python3 has numpy; /usr/local/bin/python3 does not.

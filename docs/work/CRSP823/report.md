# CRSP823 part 2: SSH sign-in with a password typed once

Status: BUILT, gate PASS (rides CRSP826, next release). Branch `CRSP823-ssh-password`, base and PR target `main`.

Owner decisions 25 and 27 Dec 2026: password typed once, fed to sudo, never stored. Changes D59 ("no password option").

## Start notes
- `origin/CRSP590-work-notes` does not exist on the remote, so `docs/work/agent-common.md` could not be read. Work follows AGENTS.md, CLAUDE.md, `.githooks/` and the repo scripts instead.
- `<luismc-docs>/scripts/docs_fold.py` and `docs_check.py` are not on this machine; the change note and the docs check are listed under open items.
- The console already sends `password` and `sudo_password` (addApi.ts); `SshJoinRequest` in openapi.yaml is key-only. The contract is the first step.

## Steps
1. [ ] Contract: `password`, `sudo_password` in SshJoinRequest; regenerate.
2. [ ] Backend: sign in with password and keyboard-interactive; `sudo -S`; errors; zeroing.
3. [ ] Go tests with a fake SSH server.
4. [ ] Console: Sign in step wiring and test.
5. [ ] Docs: machines spec R5.3a, change note, design-system next-version content.
6. [ ] Gate, PR body (checklist, e2e spec text).

## Gate
`branch_gate.py` PASS on the work head (setup, secret-scan, guards, lint, typecheck, unit, e2e for machines-panes and pool-machines, ts and go checks). Run with a local Node 24, gitleaks and the sandbox Chromium. One earlier unit run failed once on TestSessionRefusesUnknownRevokedAndMismatchedKeys under load (agent session code, not SSH; 30 of 30 alone); the next full runs passed.

## Open
- docs_fold.py and docs_check.py were not available; the change note was written by hand.
- agent-common.md (CRSP590-work-notes) was not on the remote.
- No e2e spec was added; no e2e spec covers the Sign in step.
- The Go ssh library keeps the password as a string for the one handshake; the byte copies are zeroed, the string cannot be.

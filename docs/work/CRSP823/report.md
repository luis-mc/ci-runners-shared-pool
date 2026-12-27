# CRSP823 part 2: SSH sign-in with a password typed once

Status: STARTED (rides CRSP826, next release). Branch `CRSP823-ssh-password`, base and PR target `main`.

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

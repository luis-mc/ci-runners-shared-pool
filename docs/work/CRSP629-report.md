# CRSP629 report

Task: a layer being built shows "Getting ready" with progress and time, never red "needs a fix" with Scan again.

## Plan
1. Server: new need status `getting_ready` for a layer need whose layer is adding/checking or whose image is building; the repository status only says `needs_fix` when a row truly needs the user. Layer gets build progress (step, steps_total, typical_seconds).
2. Console: neutral Getting ready word, words in content.md, progress and expected time, no Scan again. Failed build: reason and Retry.
3. Same on the turn-on Review.
4. Docs: feature spec, change notes, content.md and CHANGES.

## Status
- [ ] started (branch created off origin/main, f72f9bc)

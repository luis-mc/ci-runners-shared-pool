# LOOK230 brief: shared wizard part, failed label and stopped state (D386)

Branch `LOOK230-wizard-part` from `origin/LOOK145-review-1207`, task LOOK230. Review prototype only: no PR, no CI (owner, 07 Dec); READY = local checks pass and branch pushed.

## Owner (08 Dec, D386): "Fix both in the prototype"
LOOK229 found in the shared `Wizard` part (`packages/ui/src/components/Wizard.tsx`):
1. The failed state's primary always says "Try again"; no prop renames it. Add an optional label prop (default stays "Try again"); the Remove wizards (`removewizards229.tsx`) pass "Retry".
2. In `stopped`, the part treats the wizard as ended: the working step is ticked and Done is current although the work did not finish. Fix: a stopped wizard stays on its working step, marked Stopped (shared Status word), Done not reached; the action offers what the part offers for stopped (e.g. Start again / Back). Same for every wizard using the part (wizards213 repository wizards, ready6, removewizards229).
A rule or component change goes into design-system `next-version` first with a CHANGES entry.

## Checks before READY
Typecheck, eslint on touched files, `vitest run scripts/design` and the part's unit tests; headless 360/393/1300 px on every wizard using the part in failed and stopped (and done after reload): no console errors, no sideways scroll, no overlap. Screenshots in docs/work/LOOK230/.

## Rules
Read `git show origin/CRSP590-work-notes:docs/work/agent-common.md` (setup). Push branch + report within 10 min, then after every step. Shared parts only, no page CSS, no `style=` with layout or colour, new words in words.ts and next-version content.md. Never --no-verify, never bypass hooks, never touch .gitleaksignore/.gitleaks.toml, no AI attribution. Final message first line READY or NOT READY.

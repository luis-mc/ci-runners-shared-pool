# LOOK231 brief: prototype page remounts ~0.5 s after a full load (D387)

Branch `LOOK231-remount-fix` from `origin/LOOK145-review-1207`, task LOOK231. Review prototype only: no PR, no CI; READY = local checks pass and branch pushed.

## Bug (seen by LOOK229)
In `apps/ci-run-prototype`, after a full page load the routed page remounts once about 0.5 s later; a press in that first half second is lost and the Add repository wizard (wizards213) resets. Find the cause (likely the prototype frame in main.tsx: a key, a provider or layout swap after a first effect, a lazy load, theme/layout switch, or data store hydration) and fix it at the cause, so the routed page mounts once.

## Work
1. Reproduce headless: count mounts of a routed page (temporary console.log or React Profiler) on full load of `/pool/machines/gameroompc`, `/setup/repositories` (Add repository wizard) and `/doctor`.
2. Fix the cause; no timers, no delays.
3. Add a guard test (vitest or headless script under scripts/design) that fails if a routed page mounts twice on load.

## Checks before READY
Typecheck, eslint on touched files, `vitest run scripts/design`, headless 360/393/1300 px on the three pages: one mount, no console errors. Remove temporary logs.

## Rules
Read `git show origin/CRSP590-work-notes:docs/work/agent-common.md` (setup). Push branch + report within 10 min, then after every step. Never --no-verify, never bypass hooks, never touch .gitleaksignore/.gitleaks.toml, no AI attribution. Final message first line READY or NOT READY. Do not edit `packages/ui/src/components/Wizard.tsx` (LOOK230 owns it).

# LOOK229 brief: Remove runner and Remove machine wizards (D379)

Branch `LOOK229-remove-wizards`, task LOOK229.

## Owner (07 Dec)
LOOK228 (D378) gave the runner page (`/pool/runners/:machine/:runner`, `runner12.tsx`) and the machine page (`/pool/machines/:id`, `MachineSetupScreen` in `setup6.tsx`) one shared action bar, `ObjectActions` in `apps/ci-run-prototype/src/objectactions.tsx`: Restart, Remove, Pause/Resume. Remove now asks inline in the bar. Owner D379: "Wizard for both": Remove runner and Remove machine each open a wizard.

## Work
1. Remove in `ObjectActions` opens a wizard (its own address, e.g. `/pool/runners/:machine/:runner/remove` and `/pool/machines/:id/remove`, so it survives reload); the inline question goes away.
2. Build both on the ONE shared wizard part (`packages/ui/src/components/Wizard.tsx`; see how `wizards213.tsx` and `ready6.tsx` use it). The page passes data only; step, lock, Stop and busy state come from the part.
3. Remove runner steps: Choose (its running job: wait for it to finish, or stop it now; shows the job if one runs) -> Review (what happens: deregistered from GitHub, container/VM removed, slot freed; Add runners brings it back) -> Removing (live log lines, Stop while it can stop) -> Done (result, link back to Runners) or Failed (reason + Retry).
4. Remove machine steps: Choose (running jobs: wait or stop now; uninstall crsp from the machine or only forget it; keep or delete its images and caches, with sizes) -> Review (N runners deregistered, slots, what stays) -> Removing (per-runner progress + log, Stop) -> Done / Failed + Retry. Mock timings with the store helpers (`flip`, `runFix`, `setRunnerPhase`, `after`); the machine ends `gone-<id>`, a runner ends `removed`.
5. Render each wizard in first run, running, paused (if the part has it), stopped, failed, done and done after reload; later steps cannot be pressed; each start button disabled with its reason while it runs.

## Not yours
Other prototype pages. Do not edit the Wizard part's behaviour; if it lacks something, say so in the report.

## Step zero (~8 min)
`git fetch origin CRSP590-work-notes LOOK145-review-1207 && git show origin/CRSP590-work-notes:docs/work/agent-common.md`; do its Setup line (Node 24, hooksPath, pnpm install, gitleaks into ~/bin, ~/bin first on PATH). `git checkout -b LOOK229-remove-wizards origin/LOOK145-review-1207` (the owner's review build, LOOK228 included). Push the branch at once with `docs/work/LOOK229/report.md` as a start note; push after every step.

## Owner (07 Dec): prototype changes need NO CI
Do NOT open a pull request and do not wait for or start any workflow. READY = local checks below pass and the branch is pushed. The orchestrator merges your branch into the review build.

## Rules
Review prototype only (`apps/ci-run-prototype` + shared parts named here). Shared parts only, one component per concept, no hand-made button/table/tab row/bar, no `style=` with layout or colour, no page CSS. New words in words.ts and next-version content.md. Never --no-verify, never bypass hooks, never touch .gitleaksignore/.gitleaks.toml, no AI attribution, never name third-party runner services.

## Checks before READY
Prototype typecheck and eslint on touched files; scripts/design tests; headless at 360, 393 and 1300 px on both wizards in every state: no console errors, no sideways scroll, no overlap. Screenshots into docs/work/LOOK229/. Final message first line READY or NOT READY, then head sha and the addresses to review.

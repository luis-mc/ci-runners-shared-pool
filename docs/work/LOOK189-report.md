READY

# LOOK189 (port plan P36): Repositories, add and repository page

Base origin/CRSP682-integration (4bfd15e9). Draft PR base CRSP682-integration.

## Built
- `AddRepository.tsx`: `AddRepositoryPage` (route element, not wired: the setup switch task P38 wires `/setup/repositories/add`). Panes "1. Repository" (on-pool and archived rows off with reason, install-the-App button) and "2. runs-on", ActionBar "Add repository". The press opens the shared wizard (Q-S1). Then PR mode shows `ProgressList` (4 steps from the `phases`), "Review it on GitHub", no Merge button (Q-S3); self mode shows the runs-on diff.
- `RepoCloud.tsx`: fallback mode pane of the repository page (console words, Q-S2), used by `RepositoryDetail`.
- `Repositories.tsx`: `repositories` template branch and `RepositoriesHost` removed. `Repositories.bulletin.test.tsx` and `Repositories.radar.test.tsx` deleted with it (they tested only that template).
- Docs: github-integration spec section, change note, `next-version` content words and CHANGES; generated files rebuilt.

## Tests
- `pnpm --filter controller-console`: tsc clean, eslint clean, vitest 166 files / 1394 tests green (before the two deleted files were removed from the count: 218 in the repositories folder).
- `docs_check.py --strict`: 0 errors 0 warnings.
- e2e: not run (cloud). Patch `docs/work/LOOK189-e2e.patch` adds the Add a repository screen to `repositories-panes.spec.ts`. Existing specs `flows-repos`, `repo-check-fix`, `pool-change-progress` keep their addresses and need no change until the switch task moves them.
- Parity pairs / Radar presets / 16-layout smoke: not run (needs the prototype server and browser harness; the page is not routed yet).

## Open questions
- Q-S3: owner answered "Offer both: Review on GitHub and Merge from crsp", but the brief says no Merge button and there is no merge endpoint. Built Review only; a merge needs a new endpoint (P11 backend) and audit row.
- Not built: runs-on PR "stored PR number across reload", "Repair" single button, "Checked live" pane, "Where its jobs go" two-column page, stuck-run / turn-off words. Only the Add page, PR progress and fallback pane are in this task.
- `registry.ts` still has the `repositories` template key (outside my files); remove it with the layout owners.
- Parity difference list: not produced (page not routed).

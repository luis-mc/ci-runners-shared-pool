READY

# LOOK190 (port P37): Cloud overflow

- Base: origin/CRSP682-integration (4bfd15e9). Branch LOOK190-cloud-overflow. Draft PR into CRSP682-integration.
- Q-S2 (owner answered: console engine plus wait threshold): wait is the first pane ("When", Send a waiting job away: Off, never / 5 / 10 / 30 / 60 / saved odd value minutes), then targets and caps, AWS EC2 kept. Backend `overflow_after_minutes` exists (P11).
- New `screens/setup/CloudOverflow.tsx` (`CloudOverflowPage`, address `/setup/shared/cloud` per setup-tabs.md), own action bar (Nothing changed yet. / Unsaved change / Saving / Saved; Cancel, Save).
- `screens/settings/Overflow.tsx`: `OverflowForm` exported, takes the wait, optional `bar`; Settings row form still works.
- `screens/settings/routes.tsx`: `/settings/cloud` Navigates to `/setup/shared/cloud`; `CloudOverflowPage` exported and mounted at `setup/shared/cloud` (P38 may move it into its tab frame).
- Crumbs and the tab row do not exist yet: the page has a "← Back to Shared services" link (to be swapped for `Crumbs` at P38/LOOK156).
- E2E: `docs/work/LOOK190-e2e.patch` (new `setup-cloud.spec.ts`, new test in `settings-save-bar.spec.ts`); not run, nothing under `e2e/` committed.
- Tests: vitest settings + setup 268 pass; tsc, eslint clean; docs_check --strict 0/0.
- Not done: parity pairs at 1300/393, Radar presets, 16-layout smoke (no browser/prototype run in this session); per-repository exception (follow/never/allow) needs backend `fallback_mode`, not in P37 files.

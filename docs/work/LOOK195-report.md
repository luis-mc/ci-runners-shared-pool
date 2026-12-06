READY

# LOOK195 (port plan P41): retire per-layout templates

Base `CRSP694-join2` (9c0a1261). Q-X8 followed (recommendation; owner had not answered): `jobs`, `pool`, `run`, `runner` retired with the six named. `overview` kept (not in the brief; a layout still arranges its Overview).

## Built
- `registry.ts`: `ScreenTemplates` has only `overview`; the template type imports and re-exports, and the six per-layout key lists are gone (one `OVERVIEW_ONLY`). `layouts/screens/*.ts` deleted except `template.ts`.
- Six layouts (bulletin, gates, pixel, prompt, radar, sheet) register `{ overview }` only. Deleted: their machines, machine, addMachine, repositories, suggestions, look, jobs, pool, run, runner templates, the setup/screens folders, their CSS (and `ui.css` imports), words files and tests. Terminal's dead `current/screens.tsx` and `current/screens/` deleted.
- Kept: every Frame, `visual.tsx`, Overview, `bulletin/pool/{BulletinPoolMap,mapModel,mapWords,pool.css}` (the Bulletin visual draws the map), `current/screens.css` (Terminal page bodies).
- Console: `Settings.tsx` (Look) and `DoNext.tsx` (Suggestions) no longer read a layout template; `Repositories.tsx` drops the `RepositoriesSlots` type name; `DoNext.test.tsx` loses the Radar template tests; `bundle-size.test.ts` chunk list (`PoolTree` gone, `visual` is a chunk).
- Console imports of removed names: none left (`pnpm typecheck` clean in ui and controller-console).
- Docs: web-console spec updated, change note LOOK195, `docs_check --strict` 0/0.

## Tests
- `packages/ui`: typecheck, eslint, vitest 116 files / 1218 tests pass.
- `apps/controller-console`: typecheck, eslint, vitest pass after the fixes above.
- `scripts/design` vitest: 247 pass, 1 fail: `action-bar.test.ts` lists `images/ImagesPage.tsx` and `runners/MachineRunners.tsx`. Files I did not touch; fails on the base too. Not mine.
- No `*.known.json` or `ux-fixme.ts` entry names a removed file; `FIXME` is already empty. Nothing to remove, nothing added.

## E2E
No spec change needed: `ux-look.spec.ts`, `ux-look66.spec.ts`, `terminal-palettes.spec.ts`, `terminal-scroll.spec.ts` and `ux-fixme.ts` hold no assertion on a removed template (no template class names in `e2e/`). No patch committed.

## Overlap with wave D branches (merge notes)
- LOOK191 deletes `screens/insights/DoNext.tsx` and `DoNext.test.tsx`: I edit both (remove the template branch). Delete wins; take LOOK191's. LOOK191 also edits `bundle-size.test.ts`: keep its list and drop `PoolTree` if still present.
- LOOK193 edits `settings/Settings.tsx` (16 lines): mine removes the `useLayout` template branch near line 298 and the `useLayout` import; textual merge only.
- LOOK192 edits `repositories/Repositories.tsx` (14 lines), `docs/features/web-console/spec.md`, and layout files (`radar/Frame.tsx`, `radar/MachineCards.tsx`, `radar/orbitData*`, `mission/*`, `*/overview/*Overview.tsx`, `ui` tests). None of those are deleted by me; `spec.md` and `Repositories.tsx` may need a manual merge; generated docs need a rebuild at the join.
- LOOK194: no overlap.

## Left to the join
- Parity pairs (1300, 393 px), Radar every preset, Terminal and Bulletin default, 16-layout smoke: cannot run here (no prototype serve, no e2e gate).
- `bulletin/pool/pool.css` still holds rules for the deleted Bulletin pool page (`bulletin-page`, `bulletin-grid`, `bulletin-counts` ...). Not pruned: the map shares the file and some map class names are built at run time.

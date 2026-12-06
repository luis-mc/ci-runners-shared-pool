# LOOK175 report

Removed six console layouts: Frames (`classic`), Tree, Pulse, Ledger, Greenhouse, Pool Map. Ten stay; Bulletin is still the default.

## Removed
- 75 files (8,378 lines) in six folders under `packages/ui/src/layouts/` plus `classicScreens.test.tsx` (76 files, ~8,400 lines deleted in all).
- Registry: slugs, `CLASSIC_LAYOUT`, `TREE_LAYOUT`, lazy entries (`registry.ts`); visual entries (`visuals.ts`); the Look words (`LookSettings.tsx`); CSS imports (`ui.css`); the dead `listsJobs` and `listToolbarOutside` seams and the add-machine `tabs` slot (only Frames used them).
- `prompt/themeData.ts` imported `ThemeKeys`, `ThemeSet` and `themeDeclarations` from the Frames folder; they now live there.
- Console: `theme-init.js` slug list, Overview, PoolMachineDetail, Machines, AddMachine, JobsHome (`JobColumnsClassic.tsx` renamed `JobColumnsByJob.tsx`; Terminal still uses it).
- `scripts/design/parity/presets.ts` slug list and visual paths.
- Tests: registry, layouts, visuals, prompt, gates, LookSettings, Settings (console) now use kept layouts; registry test checks the six are gone. e2e `choice-align.spec.ts` text only (Classic -> Prompt, same file).
- Docs: web-console spec (layout table, counts, R5.191), design-system next-version tokens, content, components, README, CHANGES entry; change note `docs/features/web-console/changes/LOOK175.md`. There is no `features/console-look` doc (the look is in `features/web-console`), so the note went there.

## Fallback
- Client (`resolveLook`, `layoutOf`, `theme-init.js`): unknown layout -> Bulletin, unknown theme -> the layout's default.
- Server (`auth/preferences.go`): `LayoutSlugs` is the 10; `ThemeIDs` follows. `Preferences()` maps a stored layout not in the list to `bulletin` and a stored theme not in `ThemeIDs` (such as `classic-default`) to `default`. A valid theme such as `nord` is kept. Other fields are unchanged. The record is rewritten at the next save. A PUT with a removed slug gets 400.

## Tests
- `go test ./internal/auth ./internal/api` (new `TestPreferencesOfARemovedLayoutFallBackToBulletin`, slug and theme refusal checks): pass.
- `pnpm --filter @crsp/ui test`: 133 files, 1325 tests pass. `pnpm --filter controller-console test`: 155 files, 1308 tests pass.
- `pnpm -r typecheck`, eslint on `src` of both: clean.
- docs_index build, `design_system.py visuals next-version --apply`, `docs_check.py --strict`: 0 errors, 0 warnings.

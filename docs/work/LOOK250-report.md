# LOOK250 report (G7: OPT-9, OPT-28 of LOOK243)

Status: NOT READY for web OPT-9. ui OPT-9 and OPT-28 are done.

## Measured (same machine, Node 24, `pnpm exec vitest run` in the package, wall time)
| Package | Before | After | Tests before / after |
|---|---|---|---|
| ui (`packages/ui`) | 46 s | 7 s (7, 8, 7) | 1348 / 1348 |
| web (`apps/controller-console`), as shipped (isolate on, OPT-28 only) | 132 s | ~127 s (127, 125, 121) | 1913 / 1913 |
| web with `isolate: false` (not shipped) | 132 s | ~30 to 34 s | 1913 / 1913, but flaky (see below) |

## Done
- ui: `isolate: false` and a new `packages/ui/src/testing/setup.ts`. After each test it runs cleanup, real timers, restore mocks, unstub globals and env, then puts back what a test redefined (window props by descriptor and value, `Storage.prototype`, Element/HTMLElement/Node prototypes, navigator and location prototypes), clears storage, body, head, root attributes and the URL. Before each test it sets the React act flag (Testing Library registers that once per module load, so a shared module graph loses it). After each file it waits for lazy imports (`vi.dynamicImportSettled`). Targets are resolved once at load, because a test may swap `window.location` for a plain object.
- ui runs: 3 plain runs green (1348 each, plus 6 more), shuffled tests (seeds 1 to 4 and random) green, shuffled files (`--sequence.shuffle.files`, seeds 1 to 4) green.
- OPT-28: GetReady.test.tsx lost the dead `findByRole(...).catch(() => undefined)`; MachinePolicy.test.tsx fakes only `setInterval` and `clearInterval` for the 2 s cap poll and advances it with `advanceTimersByTimeAsync(2000)`, no 5 s real wait. No assertion changed.
- Named leakers (themeInit, TimeOfDayPicker, TimePicker, FilterBarFold, PoolTree, Lifecycle, RadarOverview in ui) are fixed by the shared cleanup, not skipped. Root causes found: a test that assigns `window.matchMedia` and never removes it (FilterBar.test), vitest's jsdom global accessors keep the same descriptor when a window property is assigned, and the Testing Library act flag.

## Blocker (web OPT-9)
With `isolate: false` and an equivalent shared cleanup, web is 1913/1913 green in about 1 of 3 plain runs, and three more shuffled seeds in four are green. The rest fail with races that only show when modules are already warm. They are not state leaks, so cleanup cannot fix them:
- `repositories/ImageProfile.test.tsx` ("shows the layers ..."): the repository page remounts its parts about 60 ms after first paint (the `parts.form` render function is rebuilt each render), and the test keeps a stale `Use this profile` button. Cold modules hide it; warm modules fail it every time. Waiting for lazy imports between tests makes it fail on every run.
- also seen once or twice: `repositories/needsStep.test.tsx`, `repositories/PublicRepositories.test.tsx`, `analytics/Overview.test.tsx`.
None of these files is in G7's file list, and a fix is a test change (re-query the button inside `waitFor`) or a separate isolated vitest project for them (a project nested in the package config is not found when CI runs vitest from the root, so it needs a change to the root `vitest.config.ts`). I did not do either without the owner's word on scope.
Not shipped: web `isolate: false`. Web `vitest.config.ts` and `setup.ts` are unchanged from main.

## Also found (not mine to change)
`analytics/range.test.tsx` "still works when storage is blocked" deletes `Storage.prototype.setItem` and never puts it back. Under `--sequence.shuffle` on main (isolate on) the two tests after it fail (seed 1). The ui shared cleanup restores such a deletion; web has no such cleanup.

## Next
Owner chooses for web: (a) allow edits to ImageProfile, needsStep, PublicRepositories, Overview and range tests, then enable `isolate: false` with the same setup (copy of `packages/ui/src/testing/setup.ts` plus the 5 s `asyncUtilTimeout`), expected 132 s to about 32 s; or (b) a root `vitest.config.ts` change with an isolated project for those files.

# LOOK231 report: prototype page remounts ~0.5 s after a full load (D387)

Status: fix done, checks below.

## Cause
The default layout (Radar) is a lazy layout (`lazyLayout` in packages/ui). Until its chunk arrives the Frame draws Terminal's
frame around the page (Suspense fallback); when the chunk lands React swaps to Radar's Frame, a different component type,
so the whole `.ds-frame` and the routed page inside it unmount and mount again (~0.6 s after load on the dev server).

## Reproduce (headless, MutationObserver on removed h1 subtrees, before the fix)
`/pool/machines/gameroompc`, `/setup/repositories`, `/pool/repositories/add`, `/doctor` at 360 and 1300 px: each removed
`DIV.ds-frame` once at 620-1370 ms. After the fix: no removal, all eight runs.

## Fix
`apps/ci-run-prototype/src/look.ts` `loadedLayout()` awaits the layout's own chunk (`load` kept on the lazy entry) and
returns the layout with its real Frame and screens; `main.tsx` awaits it before `createRoot(...).render`. No timers.
Also removed the unused `MachineScreen` import that eslint flagged in main.tsx.

## Guard
`scripts/design/prototype-mount-once.test.ts`: static check (render after `await loadedLayout`) and a headless run of the
three pages at 360/393/1300 px: no h1 subtree removed after load, no console error (the dev server's favicon 404 is ignored).
It fails without the fix (checked by stashing the app change).

## Checks
- `pnpm --filter ci-run-prototype typecheck`: ok
- eslint on touched files: ok; prettier: ok
- `vitest run scripts/design`: 13 files, 250 tests pass (before adding the new file)
- headless 360/393/1300 on the three pages: one mount, no console errors

Docs: none, review prototype only (no feature spec).

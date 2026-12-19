# LOOK481 report: red e2e on PR 1100 (RELEASE-177)

Head pushed to LOOK465-integration: 48474ee6 (was a5b8d26d6). Gate PASS (`branch_gate.py --no-publish`, full e2e, Linux).

## Failures (run 50423737461, only these three, shards 3/4 and 4/4)
1. `settings-no-dead-bar.spec.ts:27` expected `/pool/configuration/cloud$`; console goes to `/aws` (LOOK473).
2. `ux-routes.spec.ts:143` `/pool/machines/:id (data)`: [primary] no primary button although the screen has actions.
3. same for `/pool/runners/:id (data)`.

## Cause and evidence for 2 and 3
- Machine page (LOOK430): only action is the title-row `Actions` menu (RowMenu); every change saves at once, no bar (D770, D771). Prototype MachinePage has no primary either.
- Runner page (LOOK466): Overview has the `Runner actions` section (Pause, Drain, Remove); the one primary Save lives on the Settings tab, as in the prototype (D623, D816).
- So the console is not missing a button; the guard's list of non-primary controls had not learned the two places. Rule (b).

## Fix
- `ux-guards.ts` primary measure: two selectors added to the not-the-screen's-actions list: `.ds-page-header .ds-usermenu` and `section.ds-pane[aria-label="Runner actions"]`; doc comment names LOOK481 and D623, D770, D771, D816. Nothing else relaxed; no known/quarantine entry, no skip; other pages still judged.
- Design system: next-version `ux-rules.md` UX-4 sentence + `CHANGES.md` C-LOOK481-1; review-visuals rebuilt.
- `settings-no-dead-bar.spec.ts:51`: `/cloud$` -> `/aws$`.

## Tests changed (D693)
| test | decision | old -> new |
|---|---|---|
| settings-no-dead-bar: Cloud overflow row opens Setup... | LOOK473 owner 18 Dec | URL `/pool/configuration/cloud` -> `/pool/configuration/aws` |
| ux-routes primary guard (machine, runner pages) | D623, D770, D771, D816 | guard expected a primary on both pages -> title-row menu and Runner actions section are not counted as screen actions |

## Checks
- Playwright: ux-routes machines/runners (all states) + ux-guards-selftest primary + settings-no-dead-bar: pass.
- `reach_plan.py --base origin/main`: e2e=all (shared FirstRunGuide).
- docs_check --strict: 0 errors, 0 warnings. Generated docs not committed: the pinned tool (2.38.0) only changed their version stamp.
- Gate: PASS on head 48474ee6, full e2e. Warn only: test-cost note for firstrun.test.tsx (not from this change).
- Push with hooks on; no PR touched, nothing merged.

Status: READY (head 48474ee6, gate PASS)

NOT READY

# LOOK184 report (port plan P30: Tests and Guardrails)

Base `origin/CRSP682-integration` (4bfd15e9). Branch `LOOK184-tests-guardrails`. Draft PR base `CRSP682-integration`.

## Built
- `screens/analytics/TestsPane.tsx`: folded pane Tests (count, summary line "N slowest, N flaky, N duplicated, N that check nothing."), four closed Disclosures with the shared Table, the formats line with a History link. Reads `listTestInsights` four times with the one Analytics `days`.
- `screens/analytics/GuardrailsPane.tsx`: folded pane Guardrails, one TrendRow per guardrail G1 to G7 (status word, 8-week trend bars), breaks summed over projects (`breaks`, `breaks_by_week`, falls back to `count`).
- `screens/insights/{Tests,Guardrails}.tsx`: the More-row pages, the same panes opened. Routes unchanged (P31 owns routes).
- Docs: web-console R5.197, change note, next-version content.md and CHANGES.

## Owner questions followed
- Q-A6: recommendation (console's longer, true format list; one list of guardrail names). No answer file seen beyond the list `Q-A6 formats list: Console's true list`.

## Open points for the session / P31
- `insights/words.ts` has no guardrail names; they are in `GuardrailsPane.tsx` (`GUARDRAIL_NAMES`). Move to words at the switch.
- `bundle-size.test.ts` expects a new shared chunk `range` (Analytics and Insights chunks both read the range). Gone when P31 puts the panes in one chunk.
- Not edited (not owned): `RepositoryPanes`, `JobInsights`, `InsightsLayout`, `OverviewLine`. They did not need a change. `InsightsLayout` still shows the project chips and the Do next/Tests/Guardrails segments until P31 removes them.
- Four reads for the Tests pane on load: the summary line needs all four counts.
- Generated docs files were not regenerated (the docs scripts at the pinned commit write older headers); `docs_check.py --strict`: 0 errors, 0 warnings.

## Tests
- vitest `apps/controller-console`: new `TestsGuardrailsPanes.test.tsx`, updated `Views.test.tsx`, `bundle-size.test.ts`; tsc clean.

## E2E
`docs/work/LOOK184-e2e.patch` adds `e2e/tests/web-console/analytics-tests.spec.ts` (Tests folds and formats line, Guardrails G1 to G7 words and 8-week bars; no sideways scroll at 360, 393, 1300 px). Not run: the cloud has no built binary and browser gate. `ux-meter-lists.spec.ts` needs no change: its lists are label/bar/value rows (`.ds-level`, `.ds-bars__row`) and neither new pane has them. The session applies the patch with `git apply` and runs it on the PC at the join.

## Why NOT READY
Parity pairs (1300 and 393 px, Radar presets, Terminal and Bulletin, 16-layout smoke) and the e2e spec were not run: the cloud has no prototype server run, parity harness or built binary. Code, unit tests and docs are done. The session runs parity and applies the e2e patch at the join.

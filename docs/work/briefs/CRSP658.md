# CRSP658: Settings list in three columns, Look page cleaned up (owner, 05 Dec)

STEP ZERO: `git fetch origin CRSP590-work-notes && git show origin/CRSP590-work-notes:docs/work/agent-common.md` and follow its setup. Then push a branch `CRSP658-settings-columns-look` off origin/main and open a DRAFT PR into main before any work. Keep `docs/work/CRSP658-report.md` on the branch current (remove it in the last commit).

Rides RELEASE-110. Change no file under e2e/ (the cloud cannot pass the e2e gate); instead list every e2e assertion that must change, file:line, old -> new, in the report.

## 1. Settings list: Pool, You, System side by side
`apps/controller-console/src/screens/settings/SettingsList.tsx` stacks every group full width. The approved prototype shows Pool, You and System side by side (one column when narrow) and Advanced full width below. Wrap Pool/You/System in the shared `PaneColumns` (packages/ui, used by `screens/help/Help.tsx`). No app CSS.

## 2. Settings > Look page (`/settings/look`, built from `packages/ui/src/components/LookSettings.tsx` via `screens/settings/Settings.tsx` and the SettingHost page)
Owner asks, with screenshots:
a. **Smaller layout cards.** The layout picker (`LayoutPicker`) shows 3 big cards per row at 1300 px. Owner wants the smaller cards of the old Settings > Look tab: about 5 per row at 1300 px (min card width ~ 15-16em), 2 per row at 393 px, 1 at 360.
b. **Same card size in every one of the 16 layouts.** Today the card width and preview size change with the layout skin. Fix it in the shared part (tokens only), so every layout draws the same card size; check at 1300 px in Radar, Terminal, Bulletin, Pixel and Ledger.
c. **One frame per section, no duplicate frame.** Today the page's "Change it" frame wraps one inner "Look" frame that holds everything. Drop the inner "Look" frame; give each section its own frame instead: Layout, Theme, Graphs, Text size, Mode (each with its help line). No frame inside a frame.
d. **Now shows the real value.** The list row says e.g. "Gates, dark" but the page's Now says "Current, dark", and the Terminal card shows "Current" while another layout is in use. Now must say the real layout and mode (same words as the list row); only the layout in use gets the Current mark.
e. **Save at once, no Save bar.** Each Look choice is saved at once (the panel says so), so this page shows no Cancel/Save action bar and no "Nothing changed yet." (same as the owner's T-18 answer, D227). After a change say it in one status line.

Update the web-console spec (+ change note via docs_fold.py note --task CRSP658), next-version CHANGES entry for any shared-part change, unit tests for a-e. Run vitest (ui + console), tsc, eslint, docs_check --strict 0/0.

Final message: READY or NOT READY, head sha, PR number, what changed, tests, e2e change list, screenshots described at 1300/393 px.

# LOOK350 report (retry)

Status: step A in progress.

## Step A: rule changes and guards
- UX-4 (D583): view pages need no primary; guard `primary` skips `.ds-view-frame__button` (Full screen); filters, switch, Failed toggle were already skipped.
- UX-69 (D584): unsorted head may wrap to 2 lines at 360/393 px; `tableHead` guard changed; LOOK338 wrap block (components.css LOOK344 block) and TableWrap338.test.tsx taken from LOOK344.
- Selftest cases added in ux-guards-selftest.spec.ts.

## Steps B and C
- Routes wired, old screens removed, tests rewritten, guard fixes (C-LOOK350-3..8). Last fix: top bar live mark starts its own line on a phone (page-start spec).
- Open decisions: none that needed a guard exemption beyond D583, D587, D588, D589.

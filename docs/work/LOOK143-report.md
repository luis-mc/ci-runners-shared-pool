# LOOK143 report: Update window keeps the one-choice list and adds the time picker

Branch `LOOK135-dates-settings` (PR #780, draft). Owner answer 05 Dec: "add picker to this page".

## What changed
- Settings > Update window keeps the three choices (D200). Under Nights, only while Nights is chosen, the From and Until pickers show (labels `From`, `Until`; 24 h; 30 min steps; 02:00 and 05:00 by default). The Nights title reads `Nights, {from} to {until}` live.
- The choice is a draft on the page; the setting page's one Save (UX-71, `useSettingPart`) sends it. Idle and manual send `{choice}`; Nights sends `{policy:'automatic_when_idle', window:{start,end}}`. Save is blocked, with `Choose a From that differs from Until.`, while both times are equal.
- Server: `SetPolicy` refuses a window whose start equals its end; a window that crosses midnight is kept; the status says `choice: night` for any window (`custom` is no longer produced). Go tests added.
- Now line of the list shows the stored times. The After Save line stays the static sentence (it is drawn by the page outside the form, not from the draft); after Save the page says "The list now says: Nights, {from} to {until}".
- Words: `lifecycleWords.ts` and next-version `content.md` + `CHANGES.md` C55; feature spec `web-console` and change note LOOK143.

## e2e assertions that must change (no file under e2e/ was touched)
Mock note: `page.route('**/api/v1/update/**')`. A window in the status reads as the Nights choice; `window: null` reads as Whenever the pool is idle. Nothing posts until Save is pressed (`getByRole('button', { name: 'Save' })`).

### e2e/tests/web-console/update-window-time.spec.ts
- Line 47 `the From and Until lines share their edge and height at 360, 393 and 1300 px` (detail: two `.ds-timepicker__line` with equal left edge and height). Status window 01:00 to 05:00 is Nights, so the two lines show: the assertions hold unchanged. Only if the sandbox status has no window, first click radio `/Nights, 02:00 to 05:00/`.
- Line 85 `the Any time lines and the time lines also share their edge` (detail: two `.ds-timepicker__box` align, status window null). With `null` the choice is idle and no picker shows, so `toHaveCount(2)` fails. Change: after `page.goto`, click `page.getByRole('radio', { name: /Nights, 02:00 to 05:00/ })`, then `toHaveCount(2)`; rename to `the From and Until boxes of a new Nights choice also share their edge`.
- Line 104 `a time is set by the keyboard ... and it is saved` (detail: the POST body after keyboard input). The POST now happens at Save, and the Nights title follows. After the key presses add: `await expect(page.getByRole('radio', { name: /Nights, 02:00 to 22:30/ })).toBeVisible();` then `await page.getByRole('button', { name: 'Save' }).click();` before the poll; the expected body stays `{ policy: 'automatic_when_idle', window: { start: '02:00', end: '22:30' } }`. Add before Save: `expect(calls.filter(c => c.path.endsWith('/policy'))).toHaveLength(0)` (nothing saved by typing).

### e2e/tests/web-console/updates-lifecycle.spec.ts
- Line 101 `Updates: policy, window and Look for updates` (detail: choosing a policy posts at once). Replace `radio /Ask first/` by `radio /Only when I press Update/`; after `toBeChecked()` assert zero `/api/v1/update/policy` calls, click `Save`, then poll for one call with body `{ choice: 'manual' }` (was `{ policy: 'ask_first', window: null }`).
- Line 131 `Updates: a time window needs both times` (detail: one time without the other is refused). The buttons `Choose the From time` / `Choose the Until time` and the text `Choose an Until time too, or clear both.` no longer exist: Nights always has both times. Rewrite as `Updates: Nights needs a From that differs from Until`: with the default status (window null) click radio `/Nights, 02:00 to 05:00/`; focus `Hours` nth(0) and press ArrowUp 3 times (From 05:00); expect radio `/Nights, 05:00 to 05:00/`, expect `Save` disabled and zero policy calls; focus `Hours` nth(1), press ArrowUp once (Until 06:00); click `Save`; poll for body `{ policy: 'automatic_when_idle', window: { start: '05:00', end: '06:00' } }`.
- Line 235 `layout at 360, 393, 1300 and 1800 px: the update window as Any time, set and one end missing` (detail: DOM layout at every width of three states). Replace the three states by: (1) Whenever the pool is idle, no pickers: `layoutAtAllWidths(page, 'update window idle')`; (2) click radio `/Nights, 02:00 to 05:00/`, `expect(page.getByRole('group', { name: 'From' })).toBeVisible()`, `layoutAtAllWidths(page, 'update window nights')`; (3) a second test with `lifecycleApi(page, { window: { start: '22:00', end: '05:30' } })` and `layoutAtAllWidths(page, 'update window across midnight')`. Remove `Choose the From time`, `Choose an Until time too`, `Clear Until`.

## Tests run
- `go test ./internal/update/ ./internal/api/` (Policy, Lifecycle tests): ok.
- vitest `apps/controller-console` settings and api: 27 files, 222 tests, ok; `packages/ui` Lifecycle.test.tsx: 51 ok.
- Not run here: e2e (sandbox cannot run its gate).

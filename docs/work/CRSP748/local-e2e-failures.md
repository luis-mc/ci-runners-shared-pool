###   1) e2e\tests\web-console\pool-setup-row-links.spec.ts:5:1 › a Pool setup row opens its repository page; an unmet need links to #needs 
    Error: locator.focus: Test timeout of 30000ms exceeded.
    > 21 |   await row.focus();
###   2) e2e\tests\web-console\repository-job-database.spec.ts:10:1 › The rule A database for each job saves and the page says Saved. 
    Error: expect(locator).not.toBeChecked() failed
    Locator: getByRole('checkbox', { name: /^A database for each job/ })
    Expected: not checked
    Error: element(s) not found
    > 20 |   await expect(rule).not.toBeChecked();
###   3) e2e\tests\web-console\runners-images-doctor.spec.ts:95:5 › runners with rows at 360 px: h1, pane, one primary, layout, axe 
    Error: expect(locator).toBeVisible() failed
    Locator: getByRole('heading', { name: 'Setup', level: 1 })
    Expected: visible
    Error: element(s) not found
    > 109 |       await expect(page.getByRole('heading', { level: 1, name: s.h1 })).toBeVisible();
###   4) e2e\tests\web-console\runners-table-layout.spec.ts:10:3 › runners table at 360 px: no overlap, no page overflow, reason under the state word 
    Error: expect(locator).toBeVisible() failed
    Locator: getByRole('table', { name: 'Runners on GameRoomPC' })
    Expected: visible
    Error: element(s) not found
    > 21 |     await expect(table).toBeVisible();
###   5) e2e\tests\web-console\runners-images-doctor.spec.ts:95:5 › runners empty at 360 px: h1, pane, one primary, layout, axe 
    Error: expect(locator).toBeVisible() failed
    Locator: getByRole('heading', { name: 'Setup', level: 1 })
    Expected: visible
    Error: element(s) not found
    > 109 |       await expect(page.getByRole('heading', { level: 1, name: s.h1 })).toBeVisible();
###   6) e2e\tests\web-console\runners-table-layout.spec.ts:10:3 › runners table at 393 px: no overlap, no page overflow, reason under the state word 
    Error: expect(locator).toBeVisible() failed
    Locator: getByRole('table', { name: 'Runners on GameRoomPC' })
    Expected: visible
    Error: element(s) not found
    > 21 |     await expect(table).toBeVisible();
###   7) e2e\tests\web-console\runners-images-doctor.spec.ts:95:5 › runners failed at 360 px: h1, pane, one primary, layout, axe 
    Error: expect(locator).toBeVisible() failed
    Locator: getByRole('heading', { name: 'Setup', level: 1 })
    Expected: visible
    Error: element(s) not found
    > 109 |       await expect(page.getByRole('heading', { level: 1, name: s.h1 })).toBeVisible();
###   8) e2e\tests\web-console\runners-table-layout.spec.ts:10:3 › runners table at 1300 px: no overlap, no page overflow, reason under the state word 
    Error: expect(locator).toBeVisible() failed
    Locator: getByRole('table', { name: 'Runners on GameRoomPC' })
    Expected: visible
    Error: element(s) not found
    > 21 |     await expect(table).toBeVisible();
###   9) e2e\tests\web-console\runners-table-layout.spec.ts:10:3 › runners table at 1850 px: no overlap, no page overflow, reason under the state word 
    Error: expect(locator).toBeVisible() failed
    Locator: getByRole('table', { name: 'Runners on GameRoomPC' })
    Expected: visible
    Error: element(s) not found
    > 21 |     await expect(table).toBeVisible();
###   10) e2e\tests\web-console\runners-images-doctor.spec.ts:95:5 › runners with rows at 393 px: h1, pane, one primary, layout, axe 
    Error: expect(locator).toBeVisible() failed
    Locator: getByRole('heading', { name: 'Setup', level: 1 })
    Expected: visible
    Error: element(s) not found
    > 109 |       await expect(page.getByRole('heading', { level: 1, name: s.h1 })).toBeVisible();
###   11) e2e\tests\web-console\repository-job-database.spec.ts:33:1 › A failed save says so, and Cancel puts the rule back 
    Error: locator.check: Test timeout of 30000ms exceeded.
    > 40 |   await rule.check();
###   12) e2e\tests\web-console\runners-images-doctor.spec.ts:95:5 › runners empty at 393 px: h1, pane, one primary, layout, axe 
    Error: expect(locator).toBeVisible() failed
    Locator: getByRole('heading', { name: 'Setup', level: 1 })
    Expected: visible
    Error: element(s) not found
    > 109 |       await expect(page.getByRole('heading', { level: 1, name: s.h1 })).toBeVisible();
###   13) e2e\tests\web-console\runners-images-doctor.spec.ts:95:5 › runners failed at 393 px: h1, pane, one primary, layout, axe 
    Error: expect(locator).toBeVisible() failed
    Locator: getByRole('heading', { name: 'Setup', level: 1 })
    Expected: visible
    Error: element(s) not found
    > 109 |       await expect(page.getByRole('heading', { level: 1, name: s.h1 })).toBeVisible();
###   14) e2e\tests\web-console\runners-images-doctor.spec.ts:95:5 › runners with rows at 1300 px: h1, pane, one primary, layout, axe 
    Error: expect(locator).toBeVisible() failed
    Locator: getByRole('heading', { name: 'Setup', level: 1 })
    Expected: visible
    Error: element(s) not found
    > 109 |       await expect(page.getByRole('heading', { level: 1, name: s.h1 })).toBeVisible();
###   15) e2e\tests\web-console\runners-images-doctor.spec.ts:95:5 › runners empty at 1300 px: h1, pane, one primary, layout, axe 
    Error: expect(locator).toBeVisible() failed
    Locator: getByRole('heading', { name: 'Setup', level: 1 })
    Expected: visible
    Error: element(s) not found
    > 109 |       await expect(page.getByRole('heading', { level: 1, name: s.h1 })).toBeVisible();
###   16) e2e\tests\web-console\runners-images-doctor.spec.ts:95:5 › runners failed at 1300 px: h1, pane, one primary, layout, axe 
    Error: expect(locator).toBeVisible() failed
    Locator: getByRole('heading', { name: 'Setup', level: 1 })
    Expected: visible
    Error: element(s) not found
    > 109 |       await expect(page.getByRole('heading', { level: 1, name: s.h1 })).toBeVisible();
###   17) e2e\tests\web-console\ux-caret.spec.ts:57:1 › Machines search: the block caret follows the text and goes on blur 
    Error: locator.blur: Test timeout of 30000ms exceeded.
    > 33 |   await box.blur();
###   18) e2e\tests\web-console\runners-images-doctor.spec.ts:136:1 › runners: Select all N and Clear sit in the toolbar inside the pane (UX-12) 
    Error: expect(locator).toBeVisible() failed
    Locator: getByRole('region', { name: 'Runners' }).getByRole('button', { name: /^Select all \d+$/ })
    Expected: visible
    Error: element(s) not found
    > 143 |   await expect(pane.getByRole('button', { name: /^Select all \d+$/ })).toBeVisible();
###   19) e2e\tests\web-console\ux-caret.spec.ts:74:1 › the block is steady under reduced motion and blinks otherwise 
    Error: locator.focus: Test timeout of 30000ms exceeded.
    > 78 |   await page.getByRole('textbox', { name: 'Search machines' }).focus();
###   20) e2e\tests\web-console\ux-queue-rows.spec.ts:15:3 › queue rows at 1300 px ─────────────────────
    Error: expect(locator).toBeVisible() failed
    Locator: getByRole('table', { name: 'Queue, in start order' })
    Expected: visible
    Error: element(s) not found
    > 21 |     await expect(table).toBeVisible();
###   21) e2e\tests\web-console\ux-queue-rows.spec.ts:15:3 › queue rows at 393 px ──────────────────────
    Error: expect(locator).toBeVisible() failed
    Locator: getByRole('table', { name: 'Queue, in start order' })
    Expected: visible
    Error: element(s) not found
    > 21 |     await expect(table).toBeVisible();
###   22) e2e\tests\web-console\ux-queue-rows.spec.ts:15:3 › queue rows at 360 px ──────────────────────
    Error: expect(locator).toBeVisible() failed
    Locator: getByRole('table', { name: 'Queue, in start order' })
    Expected: visible
    Error: element(s) not found
    > 21 |     await expect(table).toBeVisible();
###   23) e2e\tests\web-console\ux-keyboard.spec.ts:73:3 › keyboard walk: /pool/shared/registry/:id ────
    Error: ArrowDown reaches every control in order
    - Expected  - 1
    + Received  + 1
    > 85 |     expect(down, 'ArrowDown reaches every control in order').toEqual(all);
###   24) e2e\tests\web-console\ux-term-help.spec.ts:72:5 › term help on the machine pages at 360 px › the term opens its answer by press and by keyboard, and Escape closes it 
    Error: locator.click: Test timeout of 30000ms exceeded.
    > 77 |       await term.click();
###   25) e2e\tests\web-console\ux-term-help.spec.ts:72:5 › term help on the machine pages at 393 px › the term opens its answer by press and by keyboard, and Escape closes it 
    Error: locator.click: Test timeout of 30000ms exceeded.
    > 77 |       await term.click();
###   26) e2e\tests\web-console\ux-term-help.spec.ts:72:5 › term help on the machine pages at 1300 px › the term opens its answer by press and by keyboard, and Escape closes it 
    Error: locator.click: Test timeout of 30000ms exceeded.
    > 77 |       await term.click();
        > 77 |       await term.click();

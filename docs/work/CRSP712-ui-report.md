# CRSP712 web-console report: pause and remove from the lists

Branch CRSP712-pause-remove, draft PR #882. Owner request of 07 Dec 2026. Console files only; the Go, CLI, Doctor and contract work is in `CRSP712-go-report.md`.

## What was built
- **Runners list** (`screens/runners/Runners.tsx`): state words `paused` (runner state `paused`), `finishing jobs` (draining) and `removing`; the summary line counts paused apart from not ready; a row press Pause (idle or busy managed persistent runner only) or Resume (paused runner); the failed row press is now Remove; the action bar always shows Pause, Resume and Remove (disabled until a row is ticked, with the bar line "Tick runners to pause, resume or remove them."), counting only the ticked rows each action fits; Remove asks in the page with the shared `Ask` and says a busy runner finishes its job first. `failedWords` now names the visible press ("Press Remove on a row").
- **Machines list** (`screens/machines/Machines.tsx`): a tick per row (`Table` `selected`, `onToggle`, `toggleLabel`), the same three buttons in the action bar beside the one primary "Add a machine", Pause = `drainMachine`, Resume = `resumeMachine`, Remove = `removeMachine` with `confirm=true` behind `Ask`. The controller machine (`is_controller`) is never acted on; ticking it shows a note and, alone, leaves the buttons disabled. The State filter chip and column say Paused for state `drained`.
- **Machine page** (`MachineActions.tsx`): Pause replaces Stop new jobs; the controller machine page shows no Pause and no Remove from the pool, only a line.
- **Runner page and By machine** (`MachineRunners.tsx`, `RunnersByMachine.tsx`): paused is the state `paused` (not `stopped`); Pause only for a managed persistent runner; By machine counts "n paused".
- **State words everywhere**: `machineStatus` (`poolShared.tsx`: drained is `paused`), `machineWord` (`machineProblems.ts`: paused, removing), `takingState` reason `stopped` is now Paused (`MachinePolicy.tsx`).

## Design-system changes (next-version, C6)
`content.md`: Pause replaces Stop new jobs (and Resume covers both), Remove replaces Delete for a failed runner, Row action words Remove, Pause, Resume, the Paused machine state word, the machine page words, and a new section "Pause and remove words (CRSP712)". `components.md`: row action list. `CHANGES.md`: C6. Visuals rebuilt with `design_system.py visuals next-version --apply`.

## Tests (apps/controller-console, vitest)
- Whole package: 1423 tests, all pass after the fixes (last run: 1421 passed and the 2 `truth.test.ts` failures fixed and re-run green).
- New: Runners.test.tsx (words, canPause/canResume/canRemove, bar buttons before any tick, row Pause and Resume, no Pause for a non-persistent runner, bulk Pause and Resume, Remove asked in the page), Machines.test.tsx (bar before tick, Paused word, bulk Pause and Resume, controller skipped, Remove asked with the busy-machine line, controller alone disabled, controller page without Pause and Remove), MachineActionsLimits.test.tsx (paused vs stopped runner on the runner page).
- Updated for the new words: firstrun, truth, MachinePolicy, bulletinScreens, radarScreens, machineProblems, poolView, sharedCounts.
- `pnpm -r typecheck` clean, eslint on `apps/controller-console/src/screens` clean, `scripts/design` guards (action-bar, no-app-css, raw-controls, follow citation test) 250 pass.
- docs_check --strict: 0 errors, 0 warnings.

## Design system checklist
- [x] Core UX Principles checked: CORE-1 (one next action: the bar names the three actions), CORE-2, CORE-3 (the disabled buttons say why, the Ask says what waits), CORE-4 (same words for the same action in every list), CORE-5 (the row says finishing jobs, then removing), CORE-6, CORE-7.
- [x] Design-system version followed: v5; sections used: `ux-rules` (UX-9, UX-62, UX-71, UX-72, UX-58, UX-38), `components` (ActionBar 44, Table 15 row action 57, Button, Status, Message), `tokens` (none new), `content` (Row action words, Machine policy words, new Pause and remove words).
- [ ] Wizard: not applicable, no wizard was touched.
- [ ] Shared wizard part: not applicable.
- [x] Shared parts used: `Table` (with `selected`, `onToggle`, `toggleLabel`, row action press), `ActionBar`, `Button` (`reason`, `reasonQuiet`, `busy`), `Ask` (screens/common), `Message`, `Status`, `SummaryLine`.
- [x] No hand-made button, bar, table, tab row, empty box or scroll box; no stylesheet, no `style=`, no new class.
- [x] Enforcement kit green for what I touched (no-app-CSS scan, raw controls, action bar scan). DOM layout at 360, 393 and 1300 px and wizard behaviour need a browser: run by branch CI (`gh workflow run`), not run locally. No entry added to a known list.
- [x] Every new word is in next-version `content.md`.
- [x] The change went into `next-version` first, with CHANGES C6.

Human check: the bar now holds four buttons (three secondary and one primary); look at it at 360 px.

## E2E specs to change (not committed: the pre-push gate blocks e2e paths)
Why: the failed-runner row button is Remove (was Delete), the bulk button is `Remove 1 runner` and the question is `Remove these runners?`, the machine button is Pause (was Stop new jobs), and the action bar of Runners now holds Pause, Resume and Remove from the start (so a bare `Remove` or `Delete` lookup on the list page must be scoped to the table). Please apply these, they are the full changed text.

### e2e/tests/web-console/ux-runners-table.spec.ts (lines 1, 31 to 50 change)
```ts
// UX-72 (OPS46), CRSP639, CRSP712: the Remove button (was Delete) of a failed runner sits in the table's row action column and never wraps, and a
// status word and the reason after it in one cell are separated by a space, at 1300, 393 px and between.
...
for (const width of [1300, 1000, 393]) {
  test(`runners at ${width} px: Remove does not wrap and the state has a space`, async ({
    page,
  }) => {
    await open(page, width);
    // CRSP712: the failed-runner row button is named Remove; the action bar holds a disabled Remove too, so look in the table.
    const remove = page
      .getByRole('table', { name: /^Runners on/ })
      .getByRole('button', { name: 'Remove', exact: true });
    await expect(remove).toHaveCount(1);
    ...
    // The word is whole on one line: Remove is not cut into pieces.
    expect(await remove.evaluate((b) => b.textContent)).toBe('Remove');
```
(the rest of the file is unchanged)

### e2e/tests/web-console/flows-machines.spec.ts (test at line 132)
```ts
test('Remove runners names each runner and its job, then removes with the yes', async ({
  page,
}) => {
  const mock = signedIn()
    .on('GET', '/api/v1/runners', {
      items: [
        runner({
          state: 'busy',
          current_job: {
            id: 9,
            repository: 'octo/app',
            run_id: 1,
            run_attempt: 1,
            github_job_id: 1,
            job_name: 'e2e',
            labels: [],
            state: 'running',
          },
        }),
      ],
    })
    .on('DELETE', '/api/v1/runners/:id', runner());
  await mock.install(page);
  await page.goto('/setup/pool/runners');
  await page.getByRole('checkbox', { name: 'Select crsp-linux-1' }).check();
  await page.getByRole('button', { name: 'Remove 1 runner' }).click();
  const dialog = page.getByRole('dialog', { name: 'Remove these runners?' });
  await expect(dialog).toContainText('Runner crsp-linux-1');
  await expect(dialog).toContainText('octo/app e2e');
  await expect(dialog).toContainText('finishes the job first');
  await dialog.getByRole('button', { name: 'Remove' }).click();
  await expect.poll(() => mock.count('DELETE', '/api/v1/runners/r1')).toBe(1);
});
```

### e2e/tests/web-console/flows-repos.spec.ts (test at line 60)
```ts
test('Pause asks first, names the running jobs, and pauses the machine on yes', async ({
  page,
}) => {
  const mock = signedIn().on('POST', '/api/v1/machines/:id/drain', {
    id: 'c1',
    machine_id: 'm1',
    kind: 'drain',
    state: 'waiting',
    started_at: 'x',
    waiting_for: [],
  });
  await mock.install(page);
  await page.goto('/setup/pool/machines/m1');
  await openFolds(page);
  await page.getByRole('button', { name: 'Pause', exact: true }).click();
  // LOOK185: the question is in the row of Machine actions, never in a dialog (prototype MachineActionsPane).
  const actions = page.getByRole('region', { name: 'Machine actions' });
  await expect(actions.getByText('Pause build-1?')).toBeVisible();
  await expect(actions).toContainText('octo/app e2e');
  expect(mock.count('POST', '/api/v1/machines/m1/drain')).toBe(0);
  await actions.getByRole('button', { name: 'Pause', exact: true }).click();
  await expect.poll(() => mock.count('POST', '/api/v1/machines/m1/drain')).toBe(1);
});
```

### e2e/tests/design-layout.spec.ts (comment at line 401 and line 423)
```ts
// LOOK185 (prototype MachineActionsPane): Pause and Resume are one row of the Machine actions pane; the
...
    const before = await measure('Pause');
```
(the rest is unchanged)

Not changed, checked: `notifications.spec.ts` and `registry.spec.ts` (Delete there is another feature). Specs that count the buttons of the action bar on `/setup/pool/runners` or `/setup/pool/machines` (the bar now holds Pause, Resume, Remove before the primary) were not found by grep; branch CI will say.

## Not done
- No browser run of the DOM layout checks at 360, 393 and 1300 px (CI does that).
- Machine Pause from the list asks no question (it changes nothing that is lost, Resume undoes it); the machine page still asks. Say if the list should ask too.
- Machines and runners feature specs are left to the Go agent.

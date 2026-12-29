// CRSP163 (CRSP152/154): Runners, Images and caches and Doctor keep their h1, show one primary, hold lists and
// results inside a pane (CORE-3, UX-4, UX-10, UX-12, UX-17, UX-61), at 360, 393 and 1300 px, with the DOM layout
// and axe checks. The default states are covered by design-layout.spec.ts and a11y.spec.ts; this file drives the
// empty and failed states and the pane facts.
import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { expectDomLayout } from '../../../scripts/design/dom-layout';
import { failure, signedIn } from './fixtures';
import { jobsAndDoctor } from './jobs-doctor-fixtures';

const WIDTHS = [360, 393, 1300] as const;

const STATES: {
  name: string;
  path: string;
  h1: string;
  pane?: string;
  empty?: [string, unknown];
  failed?: string;
  primaries: number;
}[] = [
  {
    name: 'runners with rows',
    path: '/pool/runners',
    h1: 'Runners',
    pane: 'All runners',
    primaries: 1, // LOOK-RUNNERS: the Pause and Resume bar of the ticked runners; no Add runners
  },
  {
    name: 'runners empty',
    path: '/pool/runners',
    h1: 'Runners',
    pane: 'All runners',
    empty: ['/api/v1/runners', { items: [] }],
    primaries: 0, // LOOK-RUNNERS: no Add runners primary; runners are made on a machine
  },
  {
    name: 'runners failed',
    path: '/pool/runners',
    h1: 'Runners',
    failed: '/api/v1/runners',
    primaries: 0, // LOOK-RUNNERS: no Add runners primary; runners are made on a machine
  },
  {
    // CRSP768 (D346): one Images page at /pool/configuration/images, h1 'Pool'; the machine images are on Builds.
    name: 'images empty',
    path: '/pool/configuration/images?tab=builds',
    h1: 'Pool',
    pane: 'Image of each machine',
    empty: ['/api/v1/images', { items: [] }],
    primaries: 1,
  },
  {
    // CRSP768: Caches is the fourth tab of the Images page.
    name: 'caches empty',
    path: '/pool/configuration/images?tab=caches',
    h1: 'Pool',
    pane: 'Caches of each machine',
    empty: ['/api/v1/caches', { items: [] }],
    primaries: 1,
  },
  {
    name: 'image detail',
    path: '/pool/configuration/images/img_m1_linux',
    h1: 'build-1',
    pane: 'Layers',
    primaries: 1,
  },
  {
    name: 'images failed',
    path: '/pool/configuration/images?tab=builds',
    h1: 'Pool',
    failed: '/api/v1/images',
    primaries: 1,
  },
  {
    name: 'doctor empty',
    path: '/doctor',
    h1: 'Doctor',
    empty: ['/api/v1/doctor/findings', { items: [], last_run_at: null }],
    primaries: 1,
  },
  {
    name: 'doctor failed',
    path: '/doctor',
    h1: 'Doctor',
    failed: '/api/v1/doctor/findings',
    primaries: 1,
  },
];

for (const width of WIDTHS) {
  for (const s of STATES) {
    test(`${s.name} at ${width} px: h1, pane, one primary, layout, axe`, async ({
      page,
    }) => {
      const mock = jobsAndDoctor(signedIn());
      if (s.empty) mock.on('GET', s.empty[0], s.empty[1]);
      if (s.failed)
        mock.on(
          'GET',
          s.failed,
          failure(500, 'internal', 'The controller could not answer.'),
        );
      await mock.install(page);
      await page.setViewportSize({ width, height: 900 });
      await page.goto(s.path);
      await expect(page.getByRole('heading', { level: 1, name: s.h1 })).toBeVisible();
      if (s.pane)
        await expect(
          page.getByRole('region', { name: s.pane, exact: true }),
        ).toBeVisible();
      if (s.failed) await expect(page.getByRole('alert')).toBeVisible();
      await page.waitForLoadState('networkidle');
      // One primary per screen (UX-4); the header's, never a second one in an empty or failed state.
      // The action bar sits right after main (its own region), so it counts too.
      expect(
        await page
          .locator(
            'main .ds-button[data-kind="primary"], .ds-frame > .ds-bar-slot .ds-button[data-kind="primary"]',
          )
          .count(),
      ).toBe(s.primaries);
      await expectDomLayout(page, `${s.name} ${width}`, { spaceVar: '--ds-space-' });
      const axe = await new AxeBuilder({ page }).analyze();
      expect(
        axe.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical'),
      ).toEqual([]);
    });
  }
}

// LOOK-RUNNERS (prototype Setup > Runners): the list has a row tick, Select all and the Pause and Resume bar; the filter row
// holds the State select and the Machine select, and the table carries the Kind column (D754: it was Type).
test('runners: row ticks, Select all, State select and the Kind column (LOOK-RUNNERS, LOOK410 D754)', async ({
  page,
}) => {
  const mock = jobsAndDoctor(signedIn());
  await mock.install(page);
  await page.goto('/pool/runners');
  await expect(page.getByRole('columnheader', { name: /Kind$/ }).first()).toBeVisible();
  await expect(page.getByRole('button', { name: /^Select all/ })).toHaveCount(1);
  await expect(page.getByRole('checkbox').first()).toBeVisible();
  await expect(page.getByRole('combobox', { name: 'State' })).toBeVisible();
});

// LOOK509 (CRSP837): one list of every runner record. The pool slots and the GitHub registrations sit in one table; Kind,
// Machine, Repo and State filter it; the one fix is Remove registration, asked before it runs.
test('runners: one list of slots and registrations, Remove registration asks first (LOOK509)', async ({
  page,
}) => {
  const mock = jobsAndDoctor(signedIn());
  await mock.install(page);
  await page.goto('/pool/runners');
  const table = page.getByRole('table', { name: 'Every runner record of the pool' });
  await expect(table).toBeVisible();
  for (const h of [
    'State',
    'Name',
    'Kind',
    'Machine',
    'Repo',
    'System',
    'Labels',
    'Last job',
    'Why',
  ])
    await expect(table.getByRole('columnheader', { name: h })).toBeVisible();
  await expect(
    page.getByText(/^\d+ runners?: \d+ pool slots?, \d+ registrations?$/),
  ).toBeVisible();
  for (const f of ['Kind', 'Machine', 'Repo', 'State'])
    await expect(page.getByRole('combobox', { name: f })).toBeVisible();
  // Only a registration whose pool slot is gone has the button; it asks before anything is removed.
  await page
    .getByRole('button', { name: /^Remove registration/ })
    .first()
    .click();
  const dialog = page.getByRole('dialog', { name: /^Remove the registration / });
  await expect(dialog).toBeVisible();
  await dialog.getByRole('button', { name: 'Cancel' }).click();
  await expect(dialog).toBeHidden();
});

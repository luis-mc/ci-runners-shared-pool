// CRSP162 (CORE-1..7, UX-4, UX-17): the repository screens at 360, 393 and 1300 px. Every titled part is a pane,
// one primary button per screen, one h1 also when the page failed to load, no sideways page scroll, and no
// serious or critical axe violation. Layout rules of the shared parts are in design-layout.spec.ts.
import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { failure, signedIn } from './fixtures';
import { jobsAndDoctor } from './jobs-doctor-fixtures';

const WIDTHS = [360, 393, 1300];

const SCREENS: {
  name: string;
  path: string;
  panes: string[];
  steps?: string[];
  primaries: string[];
}[] = [
  {
    name: 'list',
    path: '/pool/repositories',
    // LOOK357 (D608, D625): the old groups Using the pool and Not using the pool went with the list; the one pane is Repositories.
    panes: ['Repositories'],
    // LOOK370 (UX-4): rows that do not use the pool have a tick; the action bar's Turn on N is the page's one primary
    // (disabled, reading plain "Turn on", while nothing is ticked).
    primaries: ['Turn on'],
  },
  // LOOK397 (D726), LOOK429, LOOK456 (D816): the detail page is one tab per topic; the Overview (Now and the setup steps) is the default tab. D737, D763, D776 to D781: no Policy,
  // Hosted fallback, Extra packages, Job sizes or Cost table pane on it any more (they sit on the other tabs).
  {
    name: 'detail',
    path: '/pool/repositories/octo/app',
    panes: ['Now', '1\\. Turn on the pool'],
    // UX-4: the Overview's next step is its one primary button (owner decision, 18 Dec 2026).
    primaries: ['Turn on the pool'],
  },
  {
    name: 'turn on the pool',
    path: '/pool/repositories/turn-on',
    panes: ['Repositories to turn on'],
    primaries: ['Next'],
  },
  // Add a repository is a wizard (steps Repository, Add, Done) with the one primary "Add repository".
  {
    name: 'add a repository',
    path: '/pool/repositories/add',
    panes: [],
    steps: ['Repository', 'Add', 'Done'],
    primaries: ['Add repository'],
  },
];

for (const width of WIDTHS) {
  for (const screen of SCREENS) {
    test(`${screen.name}: panes, one primary, no overflow at ${width} px`, async ({
      page,
    }) => {
      await jobsAndDoctor(signedIn()).install(page);
      await page.setViewportSize({ width, height: 900 });
      await page.goto(screen.path);
      await expect(page.locator('h1')).toHaveCount(1);
      await page.waitForLoadState('networkidle');
      // Panes in the page's More fold are judged open.
      await page.evaluate(() =>
        document.querySelectorAll('details').forEach((d) => (d.open = true)),
      );
      for (const step of screen.steps ?? [])
        await expect(
          page.getByRole('list', { name: 'Steps' }).getByRole('button', { name: step }),
        ).toBeVisible();
      for (const title of screen.panes)
        await expect(
          page
            .locator('.ds-pane')
            .getByRole('heading', { level: 2, name: new RegExp(`^${title}`) }),
        ).toBeVisible();
      const primaries = await page
        .locator('[data-kind="primary"]')
        .evaluateAll((els) => els.map((e) => (e.textContent ?? '').trim()));
      expect(primaries).toEqual(screen.primaries);
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(overflow).toBeLessThanOrEqual(0);
      const result = await new AxeBuilder({ page }).analyze();
      expect(
        result.violations.filter(
          (v) => v.impact === 'serious' || v.impact === 'critical',
        ),
      ).toEqual([]);
    });
  }

  test(`detail keeps its h1 when it cannot load at ${width} px`, async ({ page }) => {
    await jobsAndDoctor(
      signedIn().on(
        'GET',
        '/api/v1/repositories/:id',
        failure(500, 'internal', 'The controller could not answer.'),
      ),
    ).install(page);
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/pool/repositories/octo/app');
    await expect(page.getByRole('heading', { level: 1, name: 'app' })).toBeVisible();
    await expect(page.getByText('Could not load the repository.')).toBeVisible();
  });
}

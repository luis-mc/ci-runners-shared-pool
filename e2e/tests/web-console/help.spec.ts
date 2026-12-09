// CRSP740: Help as a documentation site (port of the approved prototype help214.tsx): a tree of topics in four groups
// with a search box, one address per topic (/help/<topic>), Previous and Next, buttons that open console pages, no
// On this page column; a term beside a number opens a short answer that links to its topic.
// Layout at 360, 393 and 1300 px is checked for every route by ux-routes.spec.ts; this file checks the behaviour
// and the layout of Help at 360, 393, 1278 and 1300 px.
import { expect, test } from '@playwright/test';
import { machine, openFolds, signedIn } from './fixtures';

const real = machine({
  settings: {
    budget_memory_pct: 70,
    budget_cpu_pct: 55,
    job_slots: 3,
    light_slots: 1,
    heavy_slots: 2,
    allowed_backends: ['docker'],
    drain_timeout_minutes: 30,
    windows_symlink_right: false,
  },
});

test('Help is the sixth item of the menu and opens the first topic', async ({ page }) => {
  await signedIn().install(page);
  await page.goto('/');
  const nav = page.getByRole('navigation', { name: 'Areas' });
  // CRSP695: the Overview is gone (port plan P16), so the menu is CRSP, Pool, Setup, Doctor, Analytics, Settings and Help.
  await expect(nav.getByRole('link')).toHaveCount(7);
  await nav.getByRole('link', { name: 'Help' }).click();
  await expect(page).toHaveURL(/\/help\/what$/);
  await expect(
    page.getByRole('heading', { level: 1, name: 'What crsp is' }),
  ).toBeVisible();
  const tree = page.getByRole('navigation', { name: 'Help topics' });
  for (const group of ['Getting started', 'Concepts', 'Guides', 'Reference'])
    await expect(tree.getByRole('region', { name: group })).toBeVisible();
  await expect(page.getByText('On this page')).toHaveCount(0);
});

test('a topic opens from the tree and Next and Previous walk the order', async ({
  page,
}) => {
  await signedIn().install(page);
  await page.goto('/help/what');
  await page
    .getByRole('navigation', { name: 'Help topics' })
    .getByRole('link', { name: 'Add a machine' })
    .click();
  await expect(page).toHaveURL(/\/help\/add-machine$/);
  const pager = page.getByRole('navigation', { name: 'Previous / Next' });
  await pager.getByRole('link', { name: /Add a repository/ }).click();
  await expect(page).toHaveURL(/\/help\/add-repository$/);
  await page
    .getByRole('navigation', { name: 'Previous / Next' })
    .getByRole('link', { name: /Add a machine/ })
    .click();
  await expect(page).toHaveURL(/\/help\/add-machine$/);
});

test('the search filters the tree and says so when nothing matches', async ({ page }) => {
  await signedIn().install(page);
  await page.goto('/help/what');
  const tree = page.getByRole('navigation', { name: 'Help topics' });
  await page.getByLabel('Search topics').fill('docker not running');
  await expect(tree.getByRole('link')).toHaveCount(1);
  await page.getByLabel('Search topics').fill('zzzzqq');
  await expect(
    page.getByText('Nothing matches. Clear the search to see every topic.'),
  ).toBeVisible();
});

test('an address that is not a topic says so', async ({ page }) => {
  await signedIn().install(page);
  await page.goto('/help/where');
  await expect(
    page.getByRole('heading', { level: 1, name: 'No such topic' }),
  ).toBeVisible();
});

test('a button of a topic goes to its console screen', async ({ page }) => {
  await signedIn().install(page);
  await page.goto('/help/remove-repository');
  await page.getByRole('button', { name: 'Open Repositories' }).click();
  await expect(page).toHaveURL(/\/pool\/repositories$/);
});

test('the term Slots in use opens a short answer that links to its place in Help', async ({
  page,
}) => {
  await signedIn().on('GET', '/api/v1/machines/:id', real).install(page);
  await page.goto('/pool/machines/m1?tab=settings');
  // The machine's facts sit in folds.
  await openFolds(page);
  await page.getByRole('button', { name: 'Slots in use', exact: true }).click();
  const panel = page.getByRole('group', { name: 'Slots' });
  await expect(panel).toBeVisible();
  await panel.getByRole('link', { name: 'More about this in Help' }).click();
  await expect(page).toHaveURL(/\/help\/limits#slots$/);
  await expect(page.getByRole('heading', { name: 'Slots', exact: true })).toBeVisible();
});

test('Escape closes the term answer', async ({ page }) => {
  // LOOK61: the Overview no longer carries the Queue term; the machine page's Slots term shows the same.
  await signedIn().on('GET', '/api/v1/machines/:id', real).install(page);
  await page.goto('/pool/machines/m1?tab=settings');
  // The machine's facts sit in folds.
  await openFolds(page);
  await page.getByRole('button', { name: 'Slots in use', exact: true }).click();
  await expect(page.getByRole('group', { name: 'Slots' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('group', { name: 'Slots' })).toHaveCount(0);
});

const TOPICS = ['what', 'how-crsp-picks', 'limits', 'fix-docker', 'words', 'settings'];
for (const width of [360, 393, 1278, 1300]) {
  test(`Help topics are inside the frame and do not scroll sideways at ${width} px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    await signedIn().install(page);
    for (const topic of TOPICS) {
      await page.goto(`/help/${topic}`);
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      // CRSP781: the Settings topic lists its settings from a chunk that loads on demand; judge the topic after that
      // list is drawn, not while its loading part stands in (CI measured 4 px extra on /help/settings in that state).
      await expect(page.getByText('Loading the settings')).toHaveCount(0);
      await expect(page.getByText('Loading Help')).toHaveCount(0);
      if (topic === 'settings')
        await expect(page.getByRole('link', { name: 'Network ports' })).toBeVisible();
      // CRSP779: judge the laid-out topic, as the screen checks do: after its fonts and two frames (CI measured a
      // first topic 4 px wide while it was still being laid out; it never overflows once drawn).
      await page.evaluate(async () => {
        await document.fonts.ready;
        await new Promise<void>((done) =>
          requestAnimationFrame(() => requestAnimationFrame(() => done())),
        );
      });
      const over = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(over, `/help/${topic}`).toBeLessThanOrEqual(0);
    }
  });
}

// At 1278 px the five boxes of the flow in How crsp picks a machine stay inside the frame (the topic takes the full
// width: there is no On this page column).
test('the flow fits the frame at 1278 px', async ({ page }) => {
  await page.setViewportSize({ width: 1278, height: 1248 });
  await signedIn().install(page);
  await page.goto('/help/how-crsp-picks');
  const flow = page.getByRole('list', { name: 'Diagram' });
  await expect(flow).toBeVisible();
  const frame = await page
    .locator('main')
    .evaluate((m) => m.getBoundingClientRect().right);
  const boxes = await flow
    .locator('.ds-helpflow__box')
    .evaluateAll((els) => els.map((e) => Math.round(e.getBoundingClientRect().right)));
  expect(boxes).toHaveLength(5);
  for (const right of boxes) expect(right).toBeLessThanOrEqual(frame);
  const over = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(over).toBeLessThanOrEqual(0);
});

// LOOK44, LOOK47, LOOK63, LOOK132, CRSP636: the Help page as the approved prototype (help6.tsx) has it: four tabs (What crsp
// is, How crsp decides, How do I..., Words); nothing is locked; a ? beside a term opens a short answer that links to its
// place in the tab How crsp decides.
// Layout at 360, 393 and 1300 px is checked for every route by ux-routes.spec.ts; this file checks the behaviour
// and the layout of Help at 360, 393, 1278 and 1300 px.
import { expect, test } from '@playwright/test';
import { machine, signedIn } from './fixtures';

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

const TAB_NAMES = ['What crsp is', 'How crsp decides', 'How do I…', 'Words'];

test('Help is the seventh item of the menu and shows the four tabs of the prototype', async ({
  page,
}) => {
  await signedIn().install(page);
  await page.goto('/');
  const nav = page.getByRole('navigation', { name: 'Areas' });
  await expect(nav.getByRole('link')).toHaveCount(7);
  await nav.getByRole('link', { name: 'Help' }).click();
  await expect(page).toHaveURL(/\/help$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Help' })).toBeVisible();
  await expect(page.getByRole('list', { name: 'Steps' })).toHaveCount(0);
  // Prototype detail: the sections are the four tabs named "Help sections", not a side menu of 13 links.
  const tabs = page.getByRole('tablist', { name: 'Help sections' });
  await expect(tabs.getByRole('tab')).toHaveCount(4);
  for (const name of TAB_NAMES)
    await expect(tabs.getByRole('tab', { name })).toBeVisible();
  // Prototype detail: the first tab holds the flow of a job as a list of boxes and the two Steps lists.
  await expect(page.getByRole('list', { name: 'What crsp is' })).toBeVisible();
  await expect(page.getByRole('list', { name: 'Setting up' })).toBeVisible();
  await expect(page.getByRole('list', { name: 'For every job' })).toBeVisible();
});

test('every tab of Help opens from the tab row', async ({ page }) => {
  await signedIn().install(page);
  await page.goto('/help');
  const tabs = page.getByRole('tablist', { name: 'Help sections' });
  // Prototype detail: the tab is kept in the address (`?tab=`), the first tab has none.
  const shown: [string, RegExp, string][] = [
    ['How crsp decides', /\/help\?tab=decides$/, 'Where a job goes'],
    ['How do I…', /\/help\?tab=how$/, 'How do I…'],
    ['Words', /\/help\?tab=words$/, 'Words'],
    ['What crsp is', /\/help$/, 'What you do'],
  ];
  for (const [name, url, pane] of shown) {
    await tabs.getByRole('tab', { name }).click();
    await expect(page).toHaveURL(url);
    await expect(page.getByText(pane, { exact: true }).first()).toBeVisible();
  }
});

test('a link of a How do I answer goes to its console screen', async ({ page }) => {
  await signedIn().install(page);
  await page.goto('/help?tab=how');
  // Prototype detail: each answer ends with "Also:" and one link; the first answer is open.
  await page.getByRole('link', { name: 'Open Repositories' }).click();
  await expect(page).toHaveURL(/\/setup\/repos$/);
});

test('the term Slots in use opens a short answer that links to its place in Help', async ({
  page,
}) => {
  await signedIn().on('GET', '/api/v1/machines/:id', real).install(page);
  await page.goto('/setup/pool/machines/m1');
  await page.getByRole('button', { name: 'Slots in use', exact: true }).click();
  const panel = page.getByRole('group', { name: 'Slots' });
  await expect(panel).toBeVisible();
  await panel.getByRole('link', { name: 'More about this in Help' }).click();
  // Prototype detail: the answer points to the Limits pane of the tab How crsp decides.
  await expect(page).toHaveURL(/\/help\?tab=decides#limits$/);
  await expect(page.getByRole('heading', { name: 'Limits', exact: true })).toBeVisible();
});

test('Escape closes the term answer', async ({ page }) => {
  // LOOK61: the Overview no longer carries the Queue term; the machine page's Slots term shows the same.
  await signedIn().on('GET', '/api/v1/machines/:id', real).install(page);
  await page.goto('/setup/pool/machines/m1');
  await page.getByRole('button', { name: 'Slots in use', exact: true }).click();
  await expect(page.getByRole('group', { name: 'Slots' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('group', { name: 'Slots' })).toHaveCount(0);
});

test('the first-run Overview shows the picture and Open Help', async ({ page }) => {
  await signedIn()
    .on('GET', '/api/v1/machines', { items: [] })
    .on('GET', '/api/v1/runners', { items: [] })
    .install(page);
  await page.goto('/');
  const picture = page.getByRole('region', { name: 'How a job gets run' });
  await expect(picture).toBeVisible();
  await picture.getByRole('button', { name: 'Open Help' }).click();
  await expect(page).toHaveURL(/\/help$/);
});

// Prototype detail: the old /help/<section> addresses are gone; the four tabs are `?tab=` of /help.
const TABS = ['', '?tab=decides', '?tab=how', '?tab=words'];
for (const width of [360, 393, 1278, 1300]) {
  test(`every Help tab is inside the frame at ${width} px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await signedIn().install(page);
    for (const tab of TABS) {
      await page.goto(`/help${tab}`);
      await expect(page.getByRole('heading', { level: 1, name: 'Help' })).toBeVisible();
      await expect(page.getByRole('tablist', { name: 'Help sections' })).toBeVisible();
      const over = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(over, `/help${tab}`).toBeLessThanOrEqual(0);
    }
  });
}

for (const width of [360, 393, 1278, 1300]) {
  test(`Help does not scroll sideways at ${width} px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await signedIn().install(page);
    await page.goto('/help');
    await expect(page.getByRole('heading', { level: 1, name: 'Help' })).toBeVisible();
    const over = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(over).toBeLessThanOrEqual(0);
  });
}

// LOOK63, CRSP636: at 1278 px the five boxes of the flow in How crsp decides stay inside the frame and the page does not
// scroll sideways, with a long machine name in the live line (prototype detail: the flow is the list "Where a job goes").
test('the flow fits the frame at 1278 px with long real names', async ({ page }) => {
  await page.setViewportSize({ width: 1278, height: 1248 });
  const long = machine({ name: 'crsp-linux-build-machine-number-1' });
  await signedIn()
    .on('GET', '/api/v1/machines', { items: [long] })
    .install(page);
  await page.goto('/help?tab=decides');
  const flow = page.getByRole('list', { name: 'Where a job goes' });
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

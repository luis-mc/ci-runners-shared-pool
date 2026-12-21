// LOOK401 (owner D727, D728, D729): Settings home is five tabs of topic groups. The tab is in the address, every row opens
// from its tab, browser Back returns to the tab, and no tab overflows at 360, 393 and 1300 px.
import { expect, test } from '@playwright/test';
import { signedIn } from './fixtures';

interface Row {
  name: RegExp;
  to: RegExp;
}
const TABS: { id: string; label: string; query: string; rows: Row[] }[] = [
  {
    id: 'you',
    label: 'You 2',
    query: '',
    rows: [
      { name: /^Look/, to: /\/settings\/look$/ },
      { name: /^Stay signed in/, to: /\/settings\/sign-in$/ },
    ],
  },
  {
    id: 'access',
    label: 'Access 6',
    query: '?tab=access',
    rows: [
      { name: /^Users/, to: /\/settings\/users$/ },
      { name: /^Sign-in address/, to: /\/settings\/signin-address$/ },
      { name: /^CLI tokens/, to: /\/settings\/cli-tokens$/ },
      { name: /^Tray links/, to: /\/settings\/tray-links$/ },
      { name: /^GitHub App key/, to: /\/settings\/app-key$/ },
      { name: /^Webhooks/, to: /\/settings\/webhooks$/ },
    ],
  },
  {
    id: 'updates',
    label: 'Updates and notices 3',
    query: '?tab=updates',
    rows: [
      { name: /^Update window/, to: /\/settings\/updates$/ },
      { name: /^Agent installers/, to: /\/settings\/agent-installers$/ },
      { name: /^Notices/, to: /\/settings\/notices$/ },
    ],
  },
  {
    id: 'data',
    label: 'Data 5',
    query: '?tab=data',
    rows: [
      { name: /^Keep job history/, to: /\/settings\/history$/ },
      { name: /^Log retention/, to: /\/settings\/logs$/ },
      { name: /^Backups/, to: /\/settings\/backups$/ },
      { name: /^Config export/, to: /\/settings\/export$/ },
      { name: /^Audit log/, to: /\/settings\/audit$/ },
    ],
  },
  {
    id: 'network',
    label: 'Network and jobs 5',
    query: '?tab=network',
    rows: [
      { name: /^Network ports/, to: /\/settings\/port$/ },
      { name: /^Scan the local network/, to: /\/settings\/scan-network$/ },
      { name: /^Metrics/, to: /\/settings\/metrics$/ },
      { name: /^Defaults for new machines/, to: /\/settings\/budgets$/ },
      { name: /^Cloud overflow/, to: /\/pool\/configuration\/aws$/ },
    ],
  },
];

test.describe('LOOK401: Settings home tabs', () => {
  test.use({ viewport: { width: 1300, height: 900 } });

  test('the tab labels show the row counts, and the tab is in the address', async ({
    page,
  }) => {
    await signedIn().install(page);
    await page.goto('/settings');
    await expect(page.getByRole('tab')).toHaveText(TABS.map((t) => t.label));
    for (const t of TABS) {
      await page.getByRole('tab', { name: t.label, exact: true }).click();
      if (t.id === 'you') await expect(page).toHaveURL(/\/settings$/);
      else await expect(page).toHaveURL(new RegExp(`/settings\\?tab=${t.id}$`));
      await expect(page.getByRole('tab', { selected: true })).toHaveText(t.label);
    }
  });

  test('the last change line stays under every tab', async ({ page }) => {
    await signedIn().install(page);
    for (const t of TABS) {
      await page.goto(`/settings${t.query}`);
      await expect(page.getByText(/^Last change:/)).toBeVisible();
      await expect(page.getByRole('link', { name: 'Open the audit log' })).toBeVisible();
    }
  });

  for (const t of TABS)
    test(`${t.id}: every row opens from its tab, and Back returns to the tab`, async ({
      page,
    }) => {
      await signedIn().install(page);
      const home = new RegExp(`/settings${t.query.replace('?', '\\?')}$`);
      for (const r of t.rows) {
        await page.goto(`/settings${t.query}`);
        await page.getByRole('button', { name: r.name }).click();
        await expect(page, `${r.name.source} opens`).toHaveURL(r.to);
        await page.goBack();
        await expect(page, `${r.name.source} Back`).toHaveURL(home);
        await expect(page.getByRole('tab', { selected: true })).toHaveText(t.label);
      }
    });

  test('the old Cloud overflow address goes to Pool, AWS', async ({ page }) => {
    await signedIn().install(page);
    await page.goto('/settings/cloud');
    await expect(page).toHaveURL(/\/pool\/configuration\/aws$/);
  });
});

for (const width of [360, 393, 1300])
  test(`LOOK401: no tab scrolls sideways at ${width} px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await signedIn().install(page);
    for (const t of TABS) {
      await page.goto(`/settings${t.query}`);
      await expect(page.getByRole('tab', { selected: true })).toHaveText(t.label);
      await expect(page.getByRole('heading', { level: 2 }).first()).toBeVisible();
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
        `${t.id} at ${width} px`,
      ).toBe(true);
    }
  });

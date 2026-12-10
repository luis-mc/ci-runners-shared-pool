// CRSP772 (prototype `setup6.RepoSetupScreen` and `pages217.GithubAppScreen`): the repository page and the GitHub App page
// have the prototype's tabs, each at its own `?tab=` address (none for the first tab), against the mocked API. One
// frame at 360, 393 and 1300 px: no scroll sideways in any tab.
import { expect, test, type Page } from '@playwright/test';
import { failure, repository, signedIn } from './fixtures';

const WIDTHS = [360, 393, 1300];

const notBuilt = () => failure(501, 'not_implemented', 'this operation is not built yet');

function world() {
  const r = repository({ pool_on: true });
  return signedIn()
    .on('GET', '/api/v1/repositories/:id', r)
    .on('GET', '/api/v1/repositories/:repositoryId/workflow-checks', notBuilt)
    .on('GET', '/api/v1/insights/guardrails', notBuilt)
    .on('GET', '/api/v1/insights/findings', notBuilt)
    .on('GET', '/api/v1/github/installations', {
      items: [
        {
          id: 1,
          account_login: 'octo',
          account_type: 'User',
          suspended: false,
          repository_selection: 'all',
          missing_permissions: [],
        },
      ],
      stale: { stale: false },
    })
    .on('GET', '/api/v1/github/app-health', { gone: false })
    .on('GET', '/api/v1/auth/cli/tokens', { items: [] });
}

async function noSideScroll(page: Page) {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
}

// LOOK233: Overview's runs pane is "Its last jobs" with a count, and the Advice tab carries its count ("Advice 0").
const REPO_TABS: {
  query: string;
  tab: string;
  name: string | RegExp;
  region: string | RegExp;
}[] = [
  { query: '', tab: 'Overview', name: 'Overview', region: /^Its last jobs/ },
  { query: '?tab=runs-on', tab: 'runs-on', name: 'runs-on', region: 'Job sizes' },
  { query: '?tab=rules', tab: 'Rules', name: 'Rules', region: 'Policy' },
  { query: '?tab=runners', tab: 'Runners', name: 'Runners', region: 'Extra packages' },
  { query: '?tab=advice', tab: 'Advice', name: /^Advice( \d+)?$/, region: 'Job slots' },
];

for (const width of WIDTHS) {
  for (const t of REPO_TABS) {
    test(`repository page, tab ${t.tab} by address at ${width} px`, async ({ page }) => {
      await world().install(page);
      await page.setViewportSize({ width, height: 900 });
      await page.goto(`/pool/repositories/octo/app${t.query}`);
      const tabs = page.getByRole('tablist', { name: 'app sections' });
      await expect(tabs).toBeVisible();
      await expect(tabs.getByRole('tab', { name: t.name, exact: true })).toHaveAttribute(
        'aria-selected',
        'true',
      );
      await expect(
        page.getByRole('region', { name: t.region, exact: true }),
      ).toBeVisible();
      await expect(page.getByRole('main').getByText('More', { exact: true })).toHaveCount(
        0,
      );
      await noSideScroll(page);
    });
  }
}

test('repository page: pressing a tab changes the address and Overview has no query', async ({
  page,
}) => {
  await world().install(page);
  await page.goto('/pool/repositories/octo/app');
  const tabs = page.getByRole('tablist', { name: 'app sections' });
  await tabs.getByRole('tab', { name: 'Rules', exact: true }).click();
  await expect(page).toHaveURL(/\/pool\/repositories\/octo\/app\?tab=rules$/);
  await expect(page.getByRole('region', { name: 'Policy', exact: true })).toBeVisible();
  await tabs.getByRole('tab', { name: 'Overview', exact: true }).click();
  await expect(page).toHaveURL(/\/pool\/repositories\/octo\/app$/);
});

const GITHUB_TABS: {
  query: string;
  tab: string;
  text: string | RegExp;
}[] = [
  { query: '', tab: 'Repositories', text: 'Repositories the App sees' },
  { query: '?tab=webhooks', tab: 'Webhooks', text: 'Last delivery of each repository' },
  { query: '?tab=permissions', tab: 'Permissions', text: 'Permissions by installation' },
  { query: '?tab=people', tab: 'People', text: /CLI tokens/ },
  { query: '?tab=settings', tab: 'Settings', text: 'GitHub App key' },
];

for (const width of WIDTHS) {
  for (const t of GITHUB_TABS) {
    test(`GitHub App page, tab ${t.tab} by address at ${width} px`, async ({ page }) => {
      await world().install(page);
      await page.setViewportSize({ width, height: 900 });
      await page.goto(`/pool/shared/github${t.query}`);
      const tabs = page.getByRole('tablist', { name: 'GitHub App sections' });
      await expect(tabs).toBeVisible();
      await expect(tabs.getByRole('tab', { name: t.tab, exact: true })).toHaveAttribute(
        'aria-selected',
        'true',
      );
      if (typeof t.text === 'string' && t.tab !== 'Settings')
        await expect(page.getByRole('table', { name: t.text })).toBeVisible();
      else
        await expect(page.getByRole('heading', { name: t.text }).first()).toBeVisible();
      await noSideScroll(page);
    });
  }
}

test('GitHub App page: pressing a tab changes the address and Repositories has no query', async ({
  page,
}) => {
  await world().install(page);
  await page.goto('/pool/shared/github');
  const tabs = page.getByRole('tablist', { name: 'GitHub App sections' });
  await tabs.getByRole('tab', { name: 'Webhooks', exact: true }).click();
  await expect(page).toHaveURL(/\/pool\/shared\/github\?tab=webhooks$/);
  await tabs.getByRole('tab', { name: 'Repositories', exact: true }).click();
  await expect(page).toHaveURL(/\/pool\/shared\/github$/);
});

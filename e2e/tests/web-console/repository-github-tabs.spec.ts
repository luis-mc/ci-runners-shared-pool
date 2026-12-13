// CRSP772, LOOK336 (prototype `setup6.RepoSetupScreen` and `pages217.GithubAppScreen`): the repository page is one page
// with no tabs; the GitHub App page has the prototype's tabs, each at its own `?tab=` address, against the mocked API.
// One frame at 360, 393 and 1300 px: no scroll sideways.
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

// LOOK336: the repository page is one page, everything open, no tabs. An old `?tab=` address opens the same page.
const REPO_REGIONS: (string | RegExp)[] = [
  /^Where its jobs go/,
  'Its runs',
  'Job sizes',
  'Policy',
  'Extra packages',
  'Guardrails',
  'Job slots',
];

for (const width of WIDTHS) {
  for (const query of ['', '?tab=rules']) {
    test(`repository page, one page with every part open at ${width} px${query ? ' by an old address' : ''}`, async ({
      page,
    }) => {
      await world().install(page);
      await page.setViewportSize({ width, height: 900 });
      await page.goto(`/pool/repositories/octo/app${query}`);
      await expect(page.getByRole('heading', { level: 1, name: 'app' })).toBeVisible();
      await expect(page.getByRole('tablist', { name: 'app sections' })).toHaveCount(0);
      for (const name of REPO_REGIONS)
        await expect(
          page.getByRole('region', { name, exact: typeof name === 'string' }),
        ).toBeVisible();
      await expect(page.getByRole('main').getByText('More', { exact: true })).toHaveCount(
        0,
      );
      await noSideScroll(page);
    });
  }
}

test('repository page: an address with a part scrolls to that part', async ({ page }) => {
  await world().install(page);
  await page.goto('/pool/repositories/octo/app#hosted-fallback');
  await expect(
    page.getByRole('region', { name: 'Hosted fallback', exact: true }),
  ).toBeInViewport();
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

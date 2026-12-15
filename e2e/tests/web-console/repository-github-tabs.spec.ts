// CRSP772, LOOK336 (prototype `setup6.RepoSetupScreen`): the repository page is one page with no tabs, against the
// mocked API. One frame at 360, 393 and 1300 px: no scroll sideways. LOOK357 (owner D597): the GitHub App is a tab of
// Pool configuration with its parts open and no tab row of its own, so the tests of its old tab row and `?tab=`
// addresses are gone; its address is checked by ux-routes.spec.ts.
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
  test(`repository page, one page with every part open, also by an old ?tab= address, at ${width} px`, async ({
    page,
  }) => {
    await world().install(page);
    await page.setViewportSize({ width, height: 900 });
    for (const query of ['', '?tab=rules']) {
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
    }
  });
}

test('repository page: an address with a part scrolls to that part', async ({ page }) => {
  await world().install(page);
  await page.goto('/pool/repositories/octo/app#hosted-fallback');
  await expect(
    page.getByRole('region', { name: 'Hosted fallback', exact: true }),
  ).toBeInViewport();
});

// CRSP772, LOOK336 (prototype `setup6.RepoSetupScreen`): the repository page is one page per topic, against the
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

// LOOK429, LOOK456, LOOK457 (D726, D758 to D766, D776 to D781, D816, D817): the repository page is one tab per topic, as machines
// are: Overview (the default), Jobs, Settings, About and Issues last, no Activity. An unknown `?tab=` address opens the Overview; an
// address with a part (`#needs`, `#hosted-fallback`) opens the tab that holds it.
const TABS = ['Overview', 'Jobs', 'Settings', 'About', 'Issues 0'];
const PARTS: Record<string, (string | RegExp)[]> = {
  Overview: ['Now'],
  Jobs: ['What the jobs need', 'Job sizes'],
  Settings: [
    'Which jobs and how many',
    'How the jobs run',
    'When no crsp machine can take these jobs',
    'What the image holds',
  ],
  About: ['Facts'],
};

for (const width of WIDTHS) {
  test(`repository page, one tab per topic, also by an old ?tab= address, at ${width} px`, async ({
    page,
  }) => {
    await world().install(page);
    await page.setViewportSize({ width, height: 900 });
    for (const query of ['', '?tab=rules']) {
      await page.goto(`/pool/repositories/octo/app${query}`);
      await expect(page.getByRole('heading', { level: 1, name: 'app' })).toBeVisible();
      for (const name of TABS)
        await expect(page.getByRole('tab', { name, exact: true })).toBeVisible();
      for (const name of PARTS['Overview'] ?? [])
        await expect(page.getByRole('region', { name, exact: true })).toBeVisible();
      await expect(page.getByRole('tab', { name: /Activity/ })).toHaveCount(0);
      await noSideScroll(page);
    }
    for (const tab of ['Jobs', 'Settings', 'About']) {
      await page.getByRole('tab', { name: tab, exact: true }).click();
      for (const name of PARTS[tab] ?? [])
        await expect(page.getByRole('region', { name, exact: true })).toBeVisible();
      await noSideScroll(page);
    }
  });
}

test('repository page: an address with a part opens its tab and scrolls to that part', async ({
  page,
}) => {
  await world().install(page);
  await page.goto('/pool/repositories/octo/app#hosted-fallback');
  await expect(
    page.getByRole('region', {
      name: 'When no crsp machine can take these jobs',
      exact: true,
    }),
  ).toBeInViewport();
});

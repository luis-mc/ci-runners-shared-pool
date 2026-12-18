// LOOK113, LOOK115: a Pool setup row opens its repository page; an unmet need links to the needs pane.
import { expect, test } from '@playwright/test';
import { repository, signedIn } from './fixtures';

test('a Pool setup row opens its repository page; an unmet need links to #needs', async ({
  page,
}) => {
  await signedIn()
    .on('GET', '/api/v1/github/repositories', {
      items: [
        {
          ...repository({ id: 1, full_name: 'octo/app', pool_on: true }),
          needs_status: 'needs_fix',
        },
      ],
      stale: { stale: false },
    })
    .install(page);
  await page.goto('/pool/repositories');
  // CRSP734 (prototype elements9.RepositoriesScreen): the row is the focus target and Enter opens it.
  const row = page.getByRole('row', { name: /^app\b/ });
  await row.focus();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(
    (u) => u.pathname + u.hash === '/pool/repositories/octo/app',
  );
  // D755: the title is the name, the owner stands under it, and the loading page shows the same title, so wait for
  // the loaded page's own heading before reading anything else.
  // D726 (LOOK429): the page is one tab per topic and opens on Overview, whose first pane is Now (Policy is its own tab).
  await expect(page.getByRole('heading', { level: 2, name: 'Now' })).toBeVisible();
  await expect(page.getByRole('heading', { level: 1, name: 'app' })).toBeVisible();
  await expect(page.locator('.ds-page-header__sub')).toHaveText('octo');
  await page.goBack();
  await expect(
    page.getByRole('heading', { level: 1, name: 'Repositories' }),
  ).toBeVisible();
  // The prototype's Fix action of a row that needs you opens the page at its needs pane.
  await page.getByRole('button', { name: 'Fix' }).first().click();
  await expect(page).toHaveURL(
    (u) => u.pathname + u.hash === '/pool/repositories/octo/app#needs',
  );
});

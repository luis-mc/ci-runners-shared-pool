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
  // CRSP723: the mocked service reports 1.4.0 and the e2e build is stamped with its own version, so the first route
  // change would reload the page once (racing Back). This tab has already had that reload.
  await page.addInitScript(() =>
    window.sessionStorage.setItem('crsp-version-reload', '1.4.0'),
  );
  await page.goto('/pool/repositories');
  // CRSP734 (prototype elements9.RepositoriesScreen): the row is the focus target and Enter opens it.
  const row = page.getByRole('row', { name: /^app\b/ });
  await row.focus();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(
    (u) => u.pathname + u.hash === '/pool/repositories/octo/app',
  );
  await expect(page.getByRole('heading', { level: 1, name: 'octo/app' })).toBeVisible();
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

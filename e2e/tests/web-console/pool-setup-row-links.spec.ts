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
  await page.goto('/setup/repositories');
  const row = page.getByRole('link', { name: /^octo\/app$/ });
  await row.focus();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(
    (u) => u.pathname + u.hash === '/setup/repositories/octo/app',
  );
  await page.goBack();
  await page.getByRole('link', { name: 'needs a fix' }).first().click();
  await expect(page).toHaveURL(
    (u) => u.pathname + u.hash === '/setup/repositories/octo/app#needs',
  );
});

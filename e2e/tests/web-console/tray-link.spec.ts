// tray R5.9: the page after a sign-in that the tray started. Nothing is written until Link is pressed, and the
// list of linked trays sits in Settings, Access.
import { expect, test } from '@playwright/test';
import { signedIn } from './fixtures';

test('the confirm page asks, and Link is the only thing that writes', async ({
  page,
}) => {
  const api = signedIn().on('POST', '/api/v1/auth/tray-link', undefined);
  await api.install(page);
  await page.goto('/tray/link?ticket=t1&return_to=/machines');
  await expect(page.getByRole('heading', { name: 'Link this tray' })).toBeVisible();
  await expect(page.getByText(/Link the tray of the account DESKTOP/)).toBeVisible();
  expect(api.calls.filter((c) => c.method === 'POST')).toHaveLength(0);
  await page.getByRole('button', { name: 'Link' }).click();
  await expect(
    page.getByText(/Linked\. The tray now opens the console as you/),
  ).toBeVisible();
  expect(api.calls.filter((c) => c.method === 'POST')).toHaveLength(1);
});

test('Cancel links nothing', async ({ page }) => {
  const api = signedIn().on('POST', '/api/v1/auth/tray-link/cancel', undefined);
  await api.install(page);
  await page.goto('/tray/link?ticket=t1');
  await page.getByRole('button', { name: 'Cancel' }).click();
  await expect(page.getByText(/Not linked\. Nothing was changed/)).toBeVisible();
  expect(api.calls.filter((c) => c.path === '/api/v1/auth/tray-link')).toHaveLength(
    1, // the read of the question, no write
  );
});

test('Settings, Access lists the linked trays', async ({ page }) => {
  await signedIn().install(page);
  // CRSP636, prototype detail (LOOK130): the linked trays are the setting Tray links, at /settings/tray-links.
  await page.goto('/settings/tray-links');
  await expect(page.getByRole('heading', { name: 'Linked trays' })).toBeVisible();
  await expect(page.getByText('DESKTOP\\alice')).toBeVisible();
});

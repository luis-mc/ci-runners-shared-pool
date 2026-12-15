import { test, expect } from '@playwright/test';
import { signedIn } from './fixtures';
// LOOK190 (port P37, owner answer to Q-S2): Setup > Pool configuration > Cloud connectors.
test('cloud overflow: the wait comes first, AWS EC2 stays, Save sends the wait', async ({
  page,
}) => {
  let saved: object = { overflow_after_minutes: 0 };
  await signedIn()
    .on('GET', '/api/v1/settings', () => saved)
    .on('PATCH', '/api/v1/settings', (c: { body?: object }) => (saved = c.body ?? saved))
    .install(page);
  // Prototype detail (CloudScreen): the address moved to Setup; the old Settings address goes there.
  await page.goto('/settings/cloud');
  await expect(page).toHaveURL(/\/pool\/configuration\/cloud$/);
  await expect(
    page.getByRole('heading', { name: 'Pool configuration', level: 1 }),
  ).toBeVisible();
  // Prototype detail (pane "When"): "Send a waiting job away" is the first control; Off is the start.
  const when = page.getByRole('radio', { name: /Off, never/ });
  await expect(when).toBeChecked();
  // Q-S2: AWS EC2 is kept (the prototype's "Coming later" is wrong).
  await expect(page.getByRole('checkbox', { name: /Use AWS EC2 runners/ })).toBeVisible();
  const bar = page.getByRole('region', { name: 'Cloud overflow' });
  await expect(bar.locator('.ds-action-bar__status')).toHaveText('Nothing changed yet.');
  await page.getByRole('radio', { name: /After 10 minutes of waiting/ }).check();
  await expect(bar.getByText('Unsaved change')).toBeVisible();
  await bar.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByText('Cloud overflow saved.')).toBeVisible();
  expect(saved).toMatchObject({ overflow_after_minutes: 10 });
});

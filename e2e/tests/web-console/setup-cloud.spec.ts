import { test, expect } from '@playwright/test';
import { signedIn } from './fixtures';
// LOOK190 (port P37), LOOK473, LOOK-compare112 (prototype AwsScreen): Setup > Pool > AWS holds the AWS pane, the Limits pane
// and the AWS machines now; the wait before a job goes away is crsp's own (Where jobs run), so the page has no wait control.
test('AWS tab: the old Settings address opens it, Save sends the label', async ({
  page,
}) => {
  let saved: object = {
    overflow_targets: [{ kind: 'aws_ec2', enabled: true, label: 'ec2-pool' }],
  };
  await signedIn()
    .on('GET', '/api/v1/settings', () => saved)
    .on('PATCH', '/api/v1/settings', (c: { body?: object }) => (saved = c.body ?? saved))
    .install(page);
  await page.goto('/settings/cloud');
  await expect(page).toHaveURL(/\/pool\/configuration\/aws$/);
  await expect(page.getByRole('heading', { name: 'Pool', level: 1 })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Limits' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'AWS machines now' })).toBeVisible();
  const bar = page.getByRole('region', { name: 'AWS settings' });
  await expect(bar.getByRole('button', { name: 'Save' })).toBeDisabled();
  await page.getByLabel(/^Label/).fill('ec2-big');
  await expect(bar.getByText('Unsaved change')).toBeVisible();
  await bar.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByText('AWS saved.')).toBeVisible();
  expect(saved).toMatchObject({
    overflow_targets: [{ kind: 'aws_ec2', label: 'ec2-big' }],
  });
});

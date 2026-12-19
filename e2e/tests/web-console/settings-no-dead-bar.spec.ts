// CRSP427 (UX-71), CRSP636 (UX-114): a setting's own page has one action bar with Cancel and Save, and Save stays disabled
// with its reason read out until the value changes. CRSP658: Look saves each change at once and has no bar, so only
// Repositories is checked here; no page has a bar that cannot be used or two bars.
import { expect, test } from '@playwright/test';
import { signedIn } from './fixtures';

// CRSP767: Public repositories left Settings (it is on Pool configuration), so the page with the bar is Stay signed in.
for (const path of ['/settings/sign-in']) {
  test(`${path} has one action bar at 1300 px`, async ({ page }) => {
    await page.setViewportSize({ width: 1300, height: 900 });
    await signedIn().install(page);
    await page.goto(path);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    const region = page.getByRole('region', { name: 'Actions' });
    await expect(region).toHaveCount(1);
    await expect(
      region
        .getByText(/^Nothing changed yet/)
        .and(page.locator(':not(.ds-visually-hidden)')),
    ).toHaveCount(1);
    await expect(region.getByRole('button', { name: 'Save' })).toBeDisabled();
  });
}

// LOOK481 (D693, LOOK473 owner 18 Dec): the Cloud connectors tab is named AWS, at /pool/configuration/aws.
// LOOK193 (port P39), prototype detail (settings6.tsx Group): the Cloud overflow row opens Setup > Pool configuration, so
// Settings has no page of its own with a bar for it; the list ends with the last change of a person, as a sentence.
test('Cloud overflow row opens Setup, and the list ends with the last person change', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1300, height: 900 });
  await signedIn()
    .on('GET', '/api/v1/audit', () => ({
      items: [
        {
          id: 'e1',
          kind: 'person',
          actor: 'luis-mc',
          action: 'settings.set',
          sentence: 'luis-mc set Job timeout from 360 to 120 minutes.',
        },
      ],
    }))
    .install(page);
  await page.goto('/settings');
  await expect(
    page.getByText('Last change: luis-mc set Job timeout from 360 to 120 minutes.'),
  ).toBeVisible();
  // LOOK401 (D727): Cloud overflow is in Jobs, on the Network and jobs tab.
  await page.goto('/settings?tab=network');
  await page.getByRole('button', { name: /^Cloud overflow/ }).click();
  await expect(page).toHaveURL(/\/pool\/configuration\/aws$/);
});

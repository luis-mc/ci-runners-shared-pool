// D477 (LOOK266): the one frame's two optional slots. The status line shows only in Mission Control (and only while
// something needs the owner: here an offline machine); the ruler row shows only in the Worksheet. Both are drawn in the
// DOM of every layout and hidden by the shared CSS, so the checks are on what a person sees.
import { expect, test, type Page } from '@playwright/test';
import { machine, signedIn } from './fixtures';

const LAYOUTS = [
  'current',
  'neon',
  'gates',
  'prompt',
  'bulletin',
  'phosphor',
  'mission',
  'pixel',
  'sheet',
  'radar',
] as const;

async function open(page: Page, layout: string) {
  await page.setViewportSize({ width: 1300, height: 900 });
  await page.addInitScript((l) => {
    localStorage.setItem('crsp.look', JSON.stringify({ layout: l }));
  }, layout);
  await signedIn()
    .on('GET', '/api/v1/me/preferences', {
      layout,
      theme: layout === 'current' ? 'default' : `${layout}-default`,
      mode: 'dark',
      textSize: 100,
      graphs: 'blocks',
    })
    .on('GET', '/api/v1/machines', {
      items: [machine({ online: false, last_seen_at: '2026-11-22T10:00:00Z' })],
    })
    .install(page);
  await page.goto('/');
  await ready(page, layout);
  await expect(page.locator('header.ds-header')).toHaveCount(1);
}

/** OPS107: the page is at rest when the saved look is on the page root (the preferences record has loaded) and no
 * part of the page still shows its loading state. */
async function ready(page: Page, layout: string) {
  const root = page.locator('html');
  await expect(root).toHaveAttribute('data-layout', layout);
  // The record's `default` scheme is Terminal's Dracula palette (look-picker.spec.ts).
  await expect(root).toHaveAttribute(
    'data-theme-id',
    layout === 'current' ? 'terminal-dracula' : `${layout}-default`,
  );
  await expect(page.locator('main .ds-h1').first()).toBeVisible();
  await expect(page.locator('[data-state="loading"]')).toHaveCount(0);
}

for (const layout of LAYOUTS) {
  test(`${layout}: the status line is ${layout === 'mission' ? 'on' : 'off'} and the ruler row is ${layout === 'sheet' ? 'on' : 'off'}`, async ({
    page,
  }) => {
    await open(page, layout);
    const status = page.locator('.ds-frame-status');
    const ruler = page.locator('.ds-frame-ruler');
    if (layout === 'mission') {
      await expect(status).toBeVisible();
      await expect(status.locator('h2')).not.toBeEmpty();
    } else await expect(status).toBeHidden();
    if (layout === 'sheet') {
      await expect(ruler).toBeVisible();
      await expect(ruler.locator('.ds-frame-ruler__l').first()).toBeVisible();
    } else await expect(ruler).toBeHidden();
  });
}

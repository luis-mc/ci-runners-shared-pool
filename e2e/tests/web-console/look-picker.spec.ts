// LOOK265 (D459, D461, D469): Settings > Look has two pickers, Layout and Colour scheme. Each pick shows on the whole
// page at once and is saved; a layout never changes the scheme and a scheme never changes the layout; a reload keeps
// both; a mirror from before version 2 is ignored; the Theme line names both.
import { expect, test, type Page } from '@playwright/test';
import { signedIn } from './fixtures';
import { headingShown } from './ux-guards';

const LAYOUTS: [slug: string, name: string][] = [
  ['current', 'Terminal'],
  ['radar', 'Radar'],
  ['bulletin', 'Bulletin'],
  ['phosphor', 'Phosphor'],
  ['neon', 'Neon'],
  ['gates', 'Gate Board'],
  ['prompt', 'Prompt'],
  ['mission', 'Mission Control'],
  ['pixel', 'Pixel'],
  ['sheet', 'Worksheet'],
];

/** The server keeps what the page PUTs and gives it back on GET, as the real controller does. */
async function install(page: Page, start: Record<string, unknown> = {}) {
  let saved: Record<string, unknown> = {
    layout: 'current',
    theme: 'default',
    mode: 'dark',
    textSize: 100,
    graphs: 'blocks',
    ...start,
  };
  const puts: Record<string, unknown>[] = [];
  await signedIn().install(page);
  await page.route('**/api/v1/me/preferences', async (route) => {
    if (route.request().method() === 'PUT') {
      const body = route.request().postDataJSON() as Record<string, unknown>;
      puts.push(body);
      saved = { ...saved, ...body };
    }
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(saved),
    });
  });
  return puts;
}

const open = async (page: Page) => {
  await page.goto('/settings/appearance');
  await headingShown(page);
};
const layoutCard = (page: Page, slug: string) =>
  page.getByRole('group', { name: 'Layout' }).locator(`button[data-slug="${slug}"]`);
const scheme = (page: Page, name: RegExp) => page.getByRole('radio', { name });

test.describe('look picker', () => {
  test('picking each layout keeps the colour scheme and names the Theme', async ({
    page,
  }) => {
    const puts = await install(page);
    await open(page);
    const root = page.locator('html');
    await scheme(page, /^Nord/).check({ force: true });
    await expect(root).toHaveAttribute('data-theme-id', 'nord');
    for (const [slug, name] of LAYOUTS) {
      await layoutCard(page, slug).click();
      await expect(root).toHaveAttribute('data-layout', slug);
      await expect(root).toHaveAttribute('data-theme-id', 'nord');
      await expect(page.getByText(`Theme: ${name} · Nord`)).toBeVisible();
      await expect(layoutCard(page, slug)).toHaveAttribute('aria-pressed', 'true');
    }
    // A layout pick sends the layout only.
    for (const body of puts.filter((b) => 'layout' in b))
      expect(Object.keys(body)).toEqual(['layout']);
  });

  test('picking a colour scheme keeps the layout', async ({ page }) => {
    const puts = await install(page);
    await open(page);
    const root = page.locator('html');
    await layoutCard(page, 'neon').click();
    await expect(root).toHaveAttribute('data-layout', 'neon');
    for (const [name, id] of [
      [/^Terminal Amber/, 'terminal-amber'],
      [/^Radar palette/, 'radar-default'],
      [/^Gruvbox/, 'gruvbox'],
    ] as const) {
      await scheme(page, name).check({ force: true });
      await expect(root).toHaveAttribute('data-theme-id', id);
      await expect(root).toHaveAttribute('data-layout', 'neon');
    }
    await expect(page.getByText('Theme: Neon · Gruvbox')).toBeVisible();
    for (const body of puts.filter((b) => 'theme' in b))
      expect(Object.keys(body)).toEqual(['theme']);
  });

  test('a reload keeps both', async ({ page }) => {
    await install(page);
    await open(page);
    await layoutCard(page, 'pixel').click();
    await scheme(page, /^Phosphor CRT palette/).check({ force: true });
    await expect(page.getByText('Theme: Pixel · Phosphor CRT palette')).toBeVisible();
    await page.reload();
    await headingShown(page);
    const root = page.locator('html');
    await expect(root).toHaveAttribute('data-layout', 'pixel');
    await expect(root).toHaveAttribute('data-theme-id', 'phosphor-default');
    await expect(layoutCard(page, 'pixel')).toHaveAttribute('aria-pressed', 'true');
    await expect(scheme(page, /^Phosphor CRT palette/)).toBeChecked();
  });

  test('a mirror from before version 2 is ignored and never sent', async ({ page }) => {
    const puts = await install(page, { layout: 'current', theme: 'default' });
    await page.addInitScript(() =>
      window.localStorage.setItem(
        'crsp.look',
        JSON.stringify({ layout: 'bulletin', theme: 'nord', mode: 'light' }),
      ),
    );
    await open(page);
    const root = page.locator('html');
    await expect(root).toHaveAttribute('data-layout', 'current');
    await expect(root).toHaveAttribute('data-theme-id', 'terminal-dracula');
    await expect(root).toHaveAttribute('data-theme', 'dark');
    expect(puts).toEqual([]);
  });

  test('a mirror of version 2 paints before the server answers', async ({ page }) => {
    await install(page, { layout: 'gates', theme: 'terminal-ice' });
    await page.addInitScript(() =>
      window.localStorage.setItem(
        'crsp.look',
        JSON.stringify({ v: 2, layout: 'gates', theme: 'terminal-ice', mode: 'dark' }),
      ),
    );
    await open(page);
    const root = page.locator('html');
    await expect(root).toHaveAttribute('data-layout', 'gates');
    await expect(root).toHaveAttribute('data-pal', 'ice');
    await expect(page.getByText('Theme: Gate Board · Ice')).toBeVisible();
  });
});

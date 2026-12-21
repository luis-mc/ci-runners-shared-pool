// LOOK265 (D459, D461, D469), LOOK286, LOOK287: Settings > Look has three tabs (compare 112): Layout, Colour scheme and Display; each step opens its tab first.
// Each pick shows on the whole page at once and is saved; picking a layout applies the layout's own scheme, a scheme
// picked after it stays, and a scheme never changes the layout; a reload keeps both; a mirror from before version 2 is
// ignored; the Theme line names both.
import { expect, test, type Page } from '@playwright/test';
import { signedIn } from './fixtures';
import { headingShown } from './ux-guards';

/** Each layout, its name, and the id and name of the scheme it brings (LOOK286; Terminal's paints Micro (C64), D627). */
const LAYOUTS: [slug: string, name: string, schemeId: string, schemeName: string][] = [
  ['current', 'Terminal', 'micro-c64', 'Micro (C64)'],
  ['radar', 'Radar', 'radar-default', 'Radar palette'],
  ['bulletin', 'Bulletin', 'bulletin-default', 'Bulletin palette'],
  ['phosphor', 'Phosphor', 'phosphor-default', 'Phosphor CRT palette'],
  ['neon', 'Neon', 'neon-default', 'Neon palette'],
  ['gates', 'Gate Board', 'gates-default', 'Gate Board palette'],
  ['prompt', 'Prompt', 'prompt-default', 'Prompt palette'],
  ['mission', 'Mission Control', 'mission-default', 'Mission Control palette'],
  ['pixel', 'Pixel', 'pixel-default', 'Pixel palette'],
  ['sheet', 'Worksheet', 'sheet-default', 'Worksheet palette'],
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
const tab = (page: Page, name: string) => page.getByRole('tab', { name }).click();
const layoutCard = (page: Page, slug: string) =>
  page.getByRole('group', { name: 'Layout' }).locator(`button[data-slug="${slug}"]`);
const scheme = (page: Page, name: RegExp) => page.getByRole('radio', { name });

test.describe('look picker', () => {
  test("picking each layout applies the layout's own scheme and names the Theme", async ({
    page,
  }) => {
    const puts = await install(page);
    await open(page);
    const root = page.locator('html');
    await tab(page, 'Colour scheme');
    await scheme(page, /^Nord/).check({ force: true });
    await expect(root).toHaveAttribute('data-theme-id', 'nord');
    for (const [slug, name, schemeId, schemeName] of [...LAYOUTS.slice(1), LAYOUTS[0]!]) {
      await tab(page, 'Layout');
      await layoutCard(page, slug).click();
      await expect(root).toHaveAttribute('data-layout', slug);
      await expect(root).toHaveAttribute('data-theme-id', schemeId);
      await tab(page, 'Colour scheme');
      await expect(page.getByText(`Theme: ${name} · ${schemeName}`)).toBeVisible();
      await tab(page, 'Layout');
      await expect(layoutCard(page, slug)).toHaveAttribute('aria-pressed', 'true');
      await tab(page, 'Colour scheme');
      await expect(
        scheme(page, new RegExp(`^${schemeName.replace(/[()]/g, '\\$&')}`)),
      ).toBeChecked();
    }
    // A layout pick sends the layout with its own scheme.
    for (const body of puts.filter((b) => 'layout' in b))
      expect(Object.keys(body).sort()).toEqual(['layout', 'theme']);
  });

  test('picking a colour scheme keeps the layout, and the scheme picked after the layout stays', async ({
    page,
  }) => {
    const puts = await install(page);
    await open(page);
    const root = page.locator('html');
    await tab(page, 'Layout');
    await layoutCard(page, 'neon').click();
    await expect(root).toHaveAttribute('data-layout', 'neon');
    for (const [name, id] of [
      [/^Amber/, 'terminal-amber'],
      [/^Radar palette/, 'radar-default'],
      [/^Gruvbox/, 'gruvbox'],
    ] as const) {
      await tab(page, 'Colour scheme');
      await scheme(page, name).check({ force: true });
      await expect(root).toHaveAttribute('data-theme-id', id);
      await expect(root).toHaveAttribute('data-layout', 'neon');
    }
    await tab(page, 'Colour scheme');
    await expect(page.getByText('Theme: Neon · Gruvbox')).toBeVisible();
    for (const body of puts.filter((b) => !('layout' in b)))
      expect(Object.keys(body)).toEqual(['theme']);
    // The saves reached the server in the order of the picks: the last pick is the one it keeps.
    await expect.poll(() => puts.at(-1)).toEqual({ theme: 'gruvbox' });
  });

  test('the picked scheme sticks across a reload, even right after a layout pick', async ({
    page,
  }) => {
    await install(page);
    await open(page);
    const root = page.locator('html');
    await tab(page, 'Layout');
    await layoutCard(page, 'radar').click();
    await tab(page, 'Colour scheme');
    await scheme(page, /^Mocha/).check({ force: true });
    await expect(root).toHaveAttribute('data-theme-id', 'terminal-mocha');
    await page.reload();
    await headingShown(page);
    await expect(root).toHaveAttribute('data-layout', 'radar');
    await expect(root).toHaveAttribute('data-theme-id', 'terminal-mocha');
    await tab(page, 'Colour scheme');
    await expect(scheme(page, /^Mocha/)).toBeChecked();
    await tab(page, 'Colour scheme');
    await expect(page.getByText('Theme: Radar · Mocha')).toBeVisible();
  });

  test('offers one scheme list with no Default entry and no "Terminal" names, each swatch in its own colours', async ({
    page,
  }) => {
    await install(page);
    await open(page);
    await tab(page, 'Colour scheme');
    const list = page.getByRole('group', { name: 'Colour scheme' });
    await expect(list.getByRole('radio')).toHaveCount(24);
    await expect(page.getByRole('radio', { name: /^Default colours/ })).toHaveCount(0);
    await expect(page.getByRole('radio', { name: /^Terminal / })).toHaveCount(0);
    await expect(page.getByRole('group', { name: 'Terminal palettes' })).toHaveCount(0);
    // Each Terminal palette swatch draws its own primary colour, not the Terminal base (btop, Dracula and Mocha share a black page). The names are exact: the machine schemes VT100 green and IBM amber also end in "green, Dark" and "amber, Dark" (LOOK359).
    const pageColour = (name: string) =>
      list
        .getByRole('img', { name, exact: true })
        .evaluate((el) =>
          getComputedStyle(el).getPropertyValue('--ds-color-primary').trim(),
        );
    const dark = await Promise.all(
      ['Green', 'Amber', 'Ice', 'btop', 'Dracula', 'Mocha'].map((n) =>
        pageColour(`${n}, Dark`),
      ),
    );
    expect(new Set(dark).size).toBe(dark.length);
  });

  test('a reload keeps both', async ({ page }) => {
    await install(page);
    await open(page);
    await tab(page, 'Layout');
    await layoutCard(page, 'pixel').click();
    await tab(page, 'Colour scheme');
    await scheme(page, /^Phosphor CRT palette/).check({ force: true });
    await tab(page, 'Colour scheme');
    await expect(page.getByText('Theme: Pixel · Phosphor CRT palette')).toBeVisible();
    await page.reload();
    await headingShown(page);
    const root = page.locator('html');
    await expect(root).toHaveAttribute('data-layout', 'pixel');
    await expect(root).toHaveAttribute('data-theme-id', 'phosphor-default');
    await tab(page, 'Layout');
    await expect(layoutCard(page, 'pixel')).toHaveAttribute('aria-pressed', 'true');
    await tab(page, 'Colour scheme');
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
    await expect(root).toHaveAttribute('data-theme-id', 'micro-c64');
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
    await tab(page, 'Colour scheme');
    await expect(page.getByText('Theme: Gate Board · Ice')).toBeVisible();
  });
});

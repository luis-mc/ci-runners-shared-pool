// CRSP792 (owner rules A-D, 09 Dec 2026) as changed by D466 (LOOK261: the prototype's top-bar order wins): every layout's
// topbar, at 360, 393, 1050 and 1300 px.
// A. The topbar names the product CRSP only: no visible "CI Runners Shared Pool" text and no role text in it.
// B. D466: the controls sit on the right, the version link, then Commands, then the person's menu last (version left of
//    Commands left of account); Commands and the account button share their top and bottom edges (within 1 px); the
//    account button has the person icon and the GitHub dot; the controls end at the header's right padding edge.
// C. The logo is not smaller than the original design's title.
// D. Every item of the header lies inside the header box: nothing drops below or overlaps its bottom rule.
import { expect, test, type Browser, type Page } from '@playwright/test';
import { signedIn } from './fixtures';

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
type Slug = (typeof LAYOUTS)[number];

const WIDTHS = [360, 393, 1050, 1300] as const;

/** The original design's title size in px (the prototype on LOOK145-review-1207, measured at 1300 px). */
const ORIGINAL_FONT: Readonly<Record<Slug, number>> = {
  current: 13.6,
  neon: 13.6,
  gates: 13.6,
  prompt: 14,
  bulletin: 14,
  phosphor: 13.6,
  mission: 13.6,
  pixel: 13.6,
  sheet: 11,
  radar: 15,
};
/** The original's drawn logo height in px, where it had one (Bulletin's block banner, Pixel's cartridge mark). */
const ORIGINAL_LOGO_HEIGHT: Partial<Readonly<Record<Slug, number>>> = {
  bulletin: 73,
  pixel: 48,
};

/** The smallest drawn mark height: the original's block art where it had one, else its title size. */
function tallOrFont(layout: Slug): number {
  return ORIGINAL_LOGO_HEIGHT[layout] ?? ORIGINAL_FONT[layout];
}

async function open(page: Page, layout: Slug, width: number) {
  await page.setViewportSize({ width, height: 800 });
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
    .install(page);
  await page.goto('/');
  // A layout other than Terminal is a chunk of its own; Terminal's frame stands in until it arrives (CRSP494).
  await page.waitForLoadState('networkidle');
  await page.evaluate(() => document.fonts.ready);
  await expect(page.locator('header.ds-header')).toHaveCount(1);
  await expect(
    page.locator('header.ds-header .ds-header__login a[href="/settings/updates"]'),
  ).toBeVisible();
}

interface Box {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

interface Topbar {
  header: Box;
  outside: string[];
  text: string;
  version: Box;
  user: Box;
  commands: Box;
  logoFont: number;
  logoHeight: number;
  padRight: number;
  hasIcon: boolean;
  hasDot: boolean;
  role: number;
}

function measure(page: Page): Promise<Topbar> {
  return page.evaluate(() => {
    const header = document.querySelector('header.ds-header') as HTMLElement;
    const box = (e: Element) => {
      const r = e.getBoundingClientRect();
      return { left: r.left, right: r.right, top: r.top, bottom: r.bottom };
    };
    const shown = (e: Element) => {
      const r = e.getBoundingClientRect();
      const s = getComputedStyle(e);
      return (
        r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none'
      );
    };
    const h = box(header);
    const outside: string[] = [];
    for (const e of Array.from(header.querySelectorAll<HTMLElement>('*'))) {
      if (!shown(e)) continue;
      const b = box(e);
      if (
        b.left < h.left - 1 ||
        b.right > h.right + 1 ||
        b.top < h.top - 1 ||
        b.bottom > h.bottom + 1
      )
        outside.push(
          `${e.tagName.toLowerCase()}.${(e.getAttribute('class') ?? '').split(' ').join('.')} ` +
            `${Math.round(b.left)},${Math.round(b.top)}-${Math.round(b.right)},${Math.round(b.bottom)} ` +
            `outside ${Math.round(h.left)},${Math.round(h.top)}-${Math.round(h.right)},${Math.round(h.bottom)}`,
        );
    }
    const frame = header.querySelector<HTMLElement>('.ds-header__frame') ?? header;
    const mark = getComputedStyle(frame, '::before');
    const markHeight = mark.content === 'none' ? 0 : parseFloat(mark.height) || 0;
    const one = (sel: string) => {
      const e = header.querySelector(sel);
      if (!e) throw new Error(`no ${sel} in the header`);
      return box(e);
    };
    const product = header.querySelector<HTMLElement>('.ds-header__product');
    if (!product) throw new Error('no .ds-header__product in the header');
    let logoFont = 0;
    for (const e of [
      product,
      ...Array.from(product.querySelectorAll<HTMLElement>('*')),
    ]) {
      const own = Array.from(e.childNodes).some(
        (n: ChildNode) =>
          n.nodeType === Node.TEXT_NODE && (n.textContent ?? '').trim() !== '',
      );
      if (own && shown(e))
        logoFont = Math.max(logoFont, parseFloat(getComputedStyle(e).fontSize));
    }
    return {
      padRight: parseFloat(getComputedStyle(frame).paddingRight) || 0,
      hasIcon: header.querySelector('.ds-usermenu > .ds-button svg') !== null,
      hasDot:
        header.querySelector('.ds-usermenu .ds-usermenu__dot[data-github]') !== null,
      role: header.querySelectorAll('.ds-header__role').length,
      header: h,
      outside,
      text: header.innerText,
      version: one('.ds-header__login a[href="/settings/updates"]'),
      user: one('.ds-usermenu > .ds-button'),
      commands: one('.ds-header__commands'),
      logoFont,
      logoHeight: markHeight,
    };
  });
}

/** Each case runs in a page of its own, as it did when it was a test of its own. */
async function inOwnPage(browser: Browser, check: (page: Page) => Promise<void>) {
  const context = await browser.newContext();
  try {
    await check(await context.newPage());
  } finally {
    await context.close();
  }
}

// OPS107 (TC-1): every layout at every width is one step of one test, so a failure names its case.
const CASES = LAYOUTS.flatMap((layout) => WIDTHS.map((width) => ({ layout, width })));

test.describe(() => {
  // The same 30 s per case each case had as a test of its own.
  test.describe.configure({ timeout: CASES.length * 30_000 });

  test('every layout at 360, 393, 1050 and 1300 px: CRSP only, controls right in the D466 order, nothing outside the header', async ({
    browser,
  }) => {
    for (const { layout, width } of CASES)
      await test.step(`${layout} topbar at ${width} px`, () =>
        inOwnPage(browser, async (page) => {
          await open(page, layout, width);
          const t = await measure(page);
          // A
          expect(t.text).not.toMatch(/CI Runners Shared Pool/i);
          await expect(
            page.locator('header.ds-header .ds-header__product'),
          ).toHaveAttribute('aria-label', 'CI Runners Shared Pool');
          expect(t.role).toBe(0);
          // B (D466: replaces the CRSP792 order version, account, Commands)
          expect(t.version.left).toBeLessThan(t.commands.left);
          expect(t.commands.left).toBeLessThan(t.user.left);
          expect(Math.abs(t.user.top - t.commands.top)).toBeLessThanOrEqual(1);
          expect(Math.abs(t.user.bottom - t.commands.bottom)).toBeLessThanOrEqual(1);
          expect(
            Math.abs(t.header.right - t.padRight - t.user.right),
          ).toBeLessThanOrEqual(1);
          if (width >= 1050)
            expect(t.version.left).toBeGreaterThan((t.header.left + t.header.right) / 2);
          expect(t.hasIcon).toBe(true);
          expect(t.hasDot).toBe(true);
          // C: the logo is now a CSS mask on the frame; its drawn height is measured, not the title text.
          expect(t.logoHeight).toBeGreaterThanOrEqual(tallOrFont(layout) - 1);
          // D
          expect(t.outside).toEqual([]);
        }));
  });
});

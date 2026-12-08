// CRSP164 (design system UX-57, UX-17): the keyboard walk. From the first control, ArrowDown reaches every
// focusable control in reading order to the last, and ArrowUp walks back to the first. A control that uses the arrow
// keys itself (a text box, a select, a radio group, a slider, a tab row) hands over with Tab and Shift+Tab. In the
// Ctrl+K palette, focus starts in the search box. These cases state the intended behaviour; a case that today's main
// fails is a test.fixme with its owner in ux-fixme.ts.
import { expect, test, type Page } from '@playwright/test';
import { consoleRoutes } from './routes';
import { fixmeFor } from './ux-fixme';
import { openRoute } from './ux-guards';

const NATIVE_ARROWS =
  'input:not([type=checkbox]):not([type=button]):not([type=submit]), select, textarea, [role=slider], [role=spinbutton], [role=tab], [role=radio], [role=combobox], [role=listbox], [role=textbox]';

const FOCUSABLE =
  'a[href], button:not([disabled]), summary, input:not([disabled]):not([type=hidden]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex^="-"])';

/** The controls a person can reach, in reading order, visible only. */
async function controls(page: Page): Promise<string[]> {
  return page.evaluate((sel) => {
    const out: string[] = [];
    const radioStop = new Map<string, Element>();
    document
      .querySelectorAll<HTMLInputElement>('input[type=radio][name]')
      .forEach((r) => {
        // A disabled radio (an option the machine cannot offer) is not a stop of its group.
        if (r.disabled) return;
        const cur = radioStop.get(r.name) as HTMLInputElement | undefined;
        if (!cur || (r.checked && !cur.checked)) radioStop.set(r.name, r);
      });
    document.querySelectorAll(sel).forEach((e, i) => {
      // A radio group is one stop (D10): its chosen radio, else its first.
      if (
        e instanceof HTMLInputElement &&
        e.type === 'radio' &&
        e.name &&
        radioStop.get(e.name) !== e
      )
        return;
      const r = e.getBoundingClientRect();
      const s = getComputedStyle(e);
      if (r.width === 0 || r.height === 0 || s.visibility === 'hidden') return;
      if (e.checkVisibility && !e.checkVisibility()) return; // inside a closed details: only its summary is a stop
      if (e.getAttribute('tabindex')?.startsWith('-')) return; // a roving member: its group's own keys
      if (e.closest('[inert], [hidden], [aria-hidden=true]')) return;
      // CRSP710: the scroll box of a one-line table is reached with Tab only; the arrows go on to the rows inside it.
      if (e.matches('.ds-hscroll__box') && e.querySelector(':scope > .ds-table-frame'))
        return;
      (e as HTMLElement).dataset.kwalk = String(i);
      out.push(String(i));
    });
    return out;
  }, FOCUSABLE);
}

async function current(page: Page): Promise<string | null> {
  return page.evaluate(
    () => (document.activeElement as HTMLElement | null)?.dataset.kwalk ?? null,
  );
}

async function step(page: Page, dir: 'down' | 'up'): Promise<void> {
  const native = await page.evaluate(
    (sel) => !!document.activeElement?.matches(sel),
    NATIVE_ARROWS,
  );
  if (native) {
    const key = dir === 'down' ? 'Tab' : 'Shift+Tab';
    await page.keyboard.press(key);
    // CRSP710: the scroll box of a one-line table is a Tab stop of its own and no arrow stop; the walk passes through it.
    const onBox = () =>
      page.evaluate(
        () =>
          !!document.activeElement?.matches('.ds-hscroll__box') &&
          !!document.activeElement.querySelector(':scope > .ds-table-frame'),
      );
    if (await onBox()) await page.keyboard.press(key);
  } else await page.keyboard.press(dir === 'down' ? 'ArrowDown' : 'ArrowUp');
}

const routes = consoleRoutes().filter((r) => !r.signedOut);

for (const route of routes) {
  test(`keyboard walk: ${route.pattern}`, async ({ page }) => {
    const why = fixmeFor('keyboard', route.pattern, 'data');
    test.fixme(why !== undefined, why ?? '');
    await openRoute(page, route);
    const all = await controls(page);
    test.skip(all.length === 0, 'nothing to focus on this screen');
    await page.locator(`[data-kwalk="${all[0]}"]`).focus();
    const down: string[] = [all[0] as string];
    for (let i = 1; i < all.length; i++) {
      await step(page, 'down');
      down.push((await current(page)) ?? 'none');
    }
    expect(down, 'ArrowDown reaches every control in order').toEqual(all);
    const up: string[] = [down[down.length - 1] as string];
    for (let i = all.length - 2; i >= 0; i--) {
      await step(page, 'up');
      up.push((await current(page)) ?? 'none');
    }
    expect(up, 'ArrowUp returns to the first').toEqual([...all].reverse());
  });
}

// CRSP750: `Ctrl+K opens the palette with focus in the search box` was deleted: ux-caret.spec.ts `Command palette: the
// block caret follows the text and goes on blur` opens the same page, presses Control+K and checks the same focus.

// LOOK18 (UX-57): Left and Right move along a horizontal menu; the ends wrap; Home and End jump.
test('Left and Right move along the top menu', async ({ page }) => {
  await openRoute(page, { url: '/', signedOut: false });
  const links = page.getByRole('navigation', { name: 'Areas' }).getByRole('link');
  const n = await links.count();
  expect(n).toBeGreaterThan(2);
  await links.first().focus();
  await page.keyboard.press('ArrowRight');
  await expect(links.nth(1)).toBeFocused();
  await page.keyboard.press('ArrowLeft');
  await expect(links.first()).toBeFocused();
  await page.keyboard.press('ArrowLeft');
  await expect(links.nth(n - 1)).toBeFocused();
  await page.keyboard.press('Home');
  await expect(links.first()).toBeFocused();
  await page.keyboard.press('End');
  await expect(links.nth(n - 1)).toBeFocused();
  await page.keyboard.press('ArrowDown');
  await expect(links.nth(n - 1)).not.toBeFocused();
});

// CRSP740: Help is a tree of topics with a search box. Typing filters the tree; Enter opens the first match and clears
// the box; the open topic is marked.
test('Enter in the Help search opens the first matching topic', async ({ page }) => {
  await openRoute(page, { url: '/help/what', signedOut: false });
  const tree = page.getByRole('navigation', { name: 'Help topics' });
  await expect(tree.getByRole('link', { name: 'What crsp is' })).toHaveAttribute(
    'aria-current',
    'page',
  );
  const search = page.getByLabel('Search topics');
  await search.fill('docker not running');
  await expect(tree.getByRole('link', { name: 'What crsp is' })).toHaveCount(0);
  await search.press('Enter');
  await expect(page).toHaveURL(/\/help\/fix-docker$/);
  await expect(
    page.getByRole('heading', { level: 1, name: 'Fix: Docker not running' }),
  ).toBeVisible();
  await expect(search).toHaveValue('');
});

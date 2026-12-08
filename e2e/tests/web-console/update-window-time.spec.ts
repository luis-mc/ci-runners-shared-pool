// Settings > Updates, the From and Until time pickers of the update window (CRSP411, component 36, UX-56):
// at 360, 393 and 1300 px the two lines share their left edge, the box height and the 44 px keys, nothing
// scrolls sideways, and a time is set by the keyboard (arrow keys, typing HH:MM) and saved. LOOK143: the pickers
// show only under the Nights choice, and nothing posts until Save.
import { expect, test, type Page } from '@playwright/test';
import { signedIn } from './fixtures';

const WIDTHS = [
  { width: 360, height: 780 },
  { width: 393, height: 852 },
  { width: 1300, height: 900 },
] as const;

interface Call {
  path: string;
  body: unknown;
}

async function updatesApi(page: Page, window: { start: string; end: string } | null) {
  const calls: Call[] = [];
  let status: Record<string, unknown> = {
    state: 'up_to_date',
    current: '1.4.0',
    available: null,
    required: false,
    policy: 'automatic_when_idle',
    window,
    next_check_at: '2026-11-21T20:00:00Z',
    failures: null,
    waiting_for_jobs: false,
  };
  await page.route('**/api/v1/update/**', async (route) => {
    const req = route.request();
    const path = new URL(req.url()).pathname;
    const text = req.postData();
    calls.push({ path, body: text ? (JSON.parse(text) as unknown) : undefined });
    if (req.method() === 'GET') {
      if (path.endsWith('/status')) return route.fulfill({ json: status });
      return route.fulfill({ json: [] });
    }
    if (path.endsWith('/policy'))
      status = { ...status, ...(text ? (JSON.parse(text) as object) : {}) };
    return route.fulfill({ json: {} });
  });
  return calls;
}

test('the From and Until lines share their edge and height at 360, 393 and 1300 px', async ({
  page,
}) => {
  await signedIn().install(page);
  // LOOK143: a status window reads as the Nights choice, so both From and Until lines are drawn.
  await updatesApi(page, { start: '01:00', end: '05:00' });
  await page.goto('/settings/updates');
  const lines = page.locator('.ds-timepicker__line');
  await expect(lines).toHaveCount(2);
  for (const size of WIDTHS) {
    await page.setViewportSize(size);
    const boxes = await lines.evaluateAll((els) =>
      els.map((el) => {
        const line = el.getBoundingClientRect();
        // LOOK219 (D358): on a phone the time is a button that opens the shared time sheet, in place of the box.
        const box = el
          .querySelector('.ds-timepicker__box, .ds-picker-sheet__trigger')!
          .getBoundingClientRect();
        const keys = Array.from(
          el.querySelectorAll<HTMLButtonElement>(
            '.ds-timepicker__box button, button.ds-picker-sheet__trigger',
          ),
        ).map((b) => {
          const r = b.getBoundingClientRect();
          return [r.width, r.height];
        });
        return { left: line.left, boxLeft: box.left, height: box.height, keys };
      }),
    );
    expect(boxes[0]!.left).toBeCloseTo(boxes[1]!.left, 0);
    expect(boxes[0]!.boxLeft).toBeCloseTo(boxes[1]!.boxLeft, 0);
    expect(boxes[0]!.height).toBeCloseTo(boxes[1]!.height, 0);
    for (const b of boxes)
      for (const [w, h] of b.keys) {
        expect(w).toBeGreaterThanOrEqual(44);
        expect(h).toBeGreaterThanOrEqual(44);
      }
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);
  }
});

test('the From and Until boxes of a new Nights choice also share their edge', async ({
  page,
}) => {
  await signedIn().install(page);
  await updatesApi(page, null);
  await page.goto('/settings/updates');
  // LOOK143: window null is Whenever the pool is idle (no pickers); choosing Nights draws From and Until.
  await page.getByRole('radio', { name: /Between set hours, 02:00 to 05:00/ }).click();
  // LOOK219 (D358): on a phone each time is a button that opens the shared time sheet, in place of the box.
  const boxes = page.locator('.ds-timepicker__box, .ds-picker-sheet__trigger');
  await expect(boxes).toHaveCount(2);
  for (const size of WIDTHS) {
    await page.setViewportSize(size);
    const rects = await boxes.evaluateAll((els) =>
      els.map((el) => {
        const r = el.getBoundingClientRect();
        return { left: r.left, height: r.height };
      }),
    );
    expect(rects[0]!.left).toBeCloseTo(rects[1]!.left, 0);
    expect(rects[0]!.height).toBeCloseTo(rects[1]!.height, 0);
  }
});

test('a time is set by the keyboard: arrow keys and typing HH:MM, and it is saved', async ({
  page,
}) => {
  await signedIn().install(page);
  const calls = await updatesApi(page, { start: '01:00', end: '05:00' });
  await page.goto('/settings/updates');
  const hours = page.getByRole('spinbutton', { name: 'Hours' });
  const minutes = page.getByRole('spinbutton', { name: 'Minutes' });
  await hours.nth(0).focus();
  await page.keyboard.press('ArrowUp');
  await expect(hours.nth(0)).toHaveAttribute('aria-valuenow', '2');
  await minutes.nth(1).focus();
  await page.keyboard.type('45');
  await expect(minutes.nth(1)).toHaveAttribute('aria-valuenow', '45');
  await hours.nth(1).focus();
  await page.keyboard.type('2230');
  await expect(hours.nth(1)).toHaveAttribute('aria-valuenow', '22');
  await expect(minutes.nth(1)).toHaveAttribute('aria-valuenow', '30');
  // LOOK143: the Nights title follows the pickers, and typing saves nothing; the POST happens at Save.
  await expect(
    page.getByRole('radio', { name: /Between set hours, 02:00 to 22:30/ }),
  ).toBeVisible();
  expect(calls.filter((c) => c.path.endsWith('/policy'))).toHaveLength(0);
  await page.getByRole('button', { name: 'Save' }).click();
  await expect
    .poll(() => calls.filter((c) => c.path.endsWith('/policy')).at(-1)?.body)
    .toEqual({ policy: 'automatic_when_idle', window: { start: '02:00', end: '22:30' } });
});

// LOOK144: the set-hours option names its hours (never "Nights"), the From and Until pickers sit right under it
// only while it is picked, and the three radios share one left edge, in Terminal (current) and Bulletin, at 393
// and 1300 px (UX-12, UX-22, component 13). The 1300 px run saves a screenshot when LOOK144_SHOTS is set.
const LOOK144_LAYOUTS = [
  { layout: 'current', theme: 'default' },
  { layout: 'bulletin', theme: 'bulletin-default' },
] as const;
for (const { layout, theme } of LOOK144_LAYOUTS)
  for (const size of [WIDTHS[1], WIDTHS[2]])
    test(`LOOK144 ${layout} at ${size.width} px: set hours, pickers under it, radios on one edge`, async ({
      page,
    }) => {
      await page.setViewportSize(size);
      await signedIn()
        .on('GET', '/api/v1/me/preferences', {
          layout,
          theme,
          mode: 'dark',
          textSize: 100,
          graphs: 'blocks',
        })
        .install(page);
      await updatesApi(page, { start: '13:00', end: '05:00' });
      await page.goto('/settings/updates');
      const setHours = page.getByRole('radio', {
        name: /Between set hours, 13:00 to 05:00/,
      });
      await expect(setHours).toBeChecked();
      // LOOK144 words: the live hours, the new hint, and no "Nights" anywhere in the option.
      await expect(page.getByText('crsp updates only inside these hours.')).toBeVisible();
      await expect(page.getByText(/Nights|Jobs rarely run then/)).toHaveCount(0);

      // LOOK144 placement: the From and Until pickers are in the set-hours option, after its radio in DOM order.
      const option = page.locator('.ds-choice__option', { has: setHours });
      await expect(option.getByRole('group', { name: 'From' })).toBeVisible();
      await expect(option.getByRole('group', { name: 'Until' })).toBeVisible();
      const radios = page.getByRole('radio');
      await expect(radios).toHaveCount(3);
      const order = await page.evaluate(() => {
        const radio = document.querySelector('input.ds-radio[value="night"]')!;
        const from = document.querySelector('.ds-timepicker__line')!;
        const idle = document.querySelector('input.ds-radio[value="idle"]')!;
        return {
          afterNight: Boolean(
            radio.compareDocumentPosition(from) & Node.DOCUMENT_POSITION_FOLLOWING,
          ),
          beforeIdle: Boolean(
            from.compareDocumentPosition(idle) & Node.DOCUMENT_POSITION_FOLLOWING,
          ),
        };
      });
      expect(order).toEqual({ afterNight: true, beforeIdle: true });

      // LOOK144 alignment: the three radios share one left x, and so do their labels.
      const lefts = async () => {
        const out: number[] = [];
        for (const r of await radios.all()) out.push((await r.boundingBox())!.x);
        return out;
      };
      const xs = await lefts();
      expect(
        Math.max(...xs) - Math.min(...xs),
        `radio x ${xs.join(', ')}`,
      ).toBeLessThanOrEqual(1);
      const labelXs = await page.evaluate(() =>
        Array.from(document.querySelectorAll('.ds-choice__row')).map(
          (row) => row.querySelector('.ds-choice__text')!.getBoundingClientRect().left,
        ),
      );
      expect(Math.max(...labelXs) - Math.min(...labelXs)).toBeLessThanOrEqual(1);

      if (size.width === 1300 && process.env.LOOK144_SHOTS) {
        await page.setViewportSize({ width: 1300, height: 1300 });
        await page.locator('fieldset.ds-choice').screenshot({
          path: `${process.env.LOOK144_SHOTS}/${layout}-1300-set-hours.png`,
        });
      }

      // LOOK144: another option hides the pickers, and the radios stay on one edge.
      await page.getByRole('radio', { name: /Whenever the pool is idle/ }).click();
      await expect(page.locator('.ds-timepicker__line')).toHaveCount(0);
      const xs2 = await lefts();
      expect(Math.max(...xs2) - Math.min(...xs2)).toBeLessThanOrEqual(1);
    });

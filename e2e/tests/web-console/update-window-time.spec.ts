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
        const box = el.querySelector('.ds-timepicker__box')!.getBoundingClientRect();
        const keys = Array.from(
          el.querySelectorAll<HTMLButtonElement>('.ds-timepicker__box button'),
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
  await page.getByRole('radio', { name: /Nights, 02:00 to 05:00/ }).click();
  const boxes = page.locator('.ds-timepicker__box');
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
  await expect(page.getByRole('radio', { name: /Nights, 02:00 to 22:30/ })).toBeVisible();
  expect(calls.filter((c) => c.path.endsWith('/policy'))).toHaveLength(0);
  await page.getByRole('button', { name: 'Save' }).click();
  await expect
    .poll(() => calls.filter((c) => c.path.endsWith('/policy')).at(-1)?.body)
    .toEqual({ policy: 'automatic_when_idle', window: { start: '02:00', end: '22:30' } });
});

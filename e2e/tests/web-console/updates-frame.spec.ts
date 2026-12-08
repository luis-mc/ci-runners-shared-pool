// Settings > Updates (CRSP772, D426): the page has one frame, the page's own (no pane inside a pane), and nothing
// overlaps at 360, 393 and 1300 px in the four states: idle, an update available (with a long version), updating
// and failed. Bounding boxes: panes are never nested, nothing sticks out of its pane or of the window, and the
// page's Save bar covers none of the page's content once the page is scrolled to its end.
import { expect, test, type Page } from '@playwright/test';
import { signedIn } from './fixtures';

const WIDTHS = [
  { width: 360, height: 780 },
  { width: 393, height: 852 },
  { width: 1300, height: 900 },
] as const;

const base = {
  state: 'up_to_date',
  current: '1.4.0',
  available: null,
  required: false,
  policy: 'automatic_when_idle',
  window: null,
  next_check_at: '2026-11-21T20:00:00Z',
  failures: null,
  waiting_for_jobs: false,
};

const LONG = '12.30.100-rc.11';

const STATES: Record<string, Record<string, unknown>> = {
  idle: {},
  available: {
    state: 'available',
    available: LONG,
    policy: 'ask_first',
    notes: 'Fixes.',
  },
  updating: {
    state: 'installing',
    available: '1.5.0',
    percent: 40,
    progress: {
      stage: 'installing',
      from: '1.4.0',
      to: '1.5.0',
      percent: 40,
      jobs: [{ id: 'j1', name: 'a-long-job-name / build (ubuntu-latest, node 24)' }],
      cancellable: true,
    },
  },
  failed: {
    state: 'rolled_back',
    available: '1.5.0',
    failures: { version: '1.5.0', count: 1, retry_at: '2026-11-21T20:00:00Z' },
    cause: 'The service did not answer after the install.',
    log_lines: [
      'a-log-line-without-any-break-point-abcdefghijklmnopqrstuvwxyz0123456789',
    ],
  },
};

async function api(page: Page, over: Record<string, unknown>) {
  const status = { ...base, ...over };
  await page.route('**/api/v1/update/**', async (route) => {
    const path = new URL(route.request().url()).pathname;
    if (route.request().method() === 'GET') {
      if (path.endsWith('/status')) return route.fulfill({ json: status });
      return route.fulfill({
        json: [
          { machine_id: 'm2', name: 'build-2', version: '1.3.0', state: 'needs_you' },
        ],
      });
    }
    return route.fulfill({ json: {} });
  });
}

for (const [name, over] of Object.entries(STATES))
  test(`Updates (${name}): one frame and no overlap at 360, 393 and 1300 px`, async ({
    page,
  }) => {
    await signedIn().install(page);
    await api(page, over);
    await page.goto('/settings/updates');
    await expect(page.getByRole('region', { name: 'Updates' })).toBeVisible();
    for (const size of WIDTHS) {
      await page.setViewportSize(size);
      // One frame: no pane sits inside another pane.
      await expect(page.locator('.ds-pane .ds-pane')).toHaveCount(0);
      const problems = await page.evaluate(() => {
        const out: string[] = [];
        const main = document.querySelector('main') ?? document.body;
        for (const pane of Array.from(main.querySelectorAll<HTMLElement>('.ds-pane'))) {
          const pr = pane.getBoundingClientRect();
          if (pr.right > window.innerWidth + 1) out.push(`pane right ${pr.right}`);
          for (const el of Array.from(pane.querySelectorAll<HTMLElement>('*'))) {
            const r = el.getBoundingClientRect();
            if (r.width === 0 || r.height === 0 || el.tagName === 'INPUT') continue;
            if (
              el.closest(
                '[data-scroll], .ds-scroll, pre, code, [role="region"][tabindex]',
              )
            )
              continue;
            if (r.right > pr.right + 1 || r.left < pr.left - 1)
              out.push(
                `${window.innerWidth}: ${el.tagName}.${el.className} ${r.left}-${r.right} leaves pane ${pr.left}-${pr.right}`,
              );
          }
        }
        if (document.documentElement.scrollWidth > window.innerWidth + 1)
          out.push('the page scrolls sideways');
        return out;
      });
      expect(problems).toEqual([]);
      // The Save bar covers none of the content once the page is scrolled to its end.
      const bar = page.locator('.ds-action-bar');
      await expect(bar).toBeVisible();
      const last = page.getByRole('button', { name: /^Remove crsp$/ });
      await last.scrollIntoViewIfNeeded();
      const b = (await bar.boundingBox())!;
      const l = (await last.boundingBox())!;
      expect(l.y + l.height).toBeLessThanOrEqual(b.y + 1);
    }
  });

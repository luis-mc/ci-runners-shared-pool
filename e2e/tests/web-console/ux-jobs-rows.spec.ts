// UX-72 (OPS34, RES17): table rows of the job lists are one line high on desktop, the rows of one table have one
// height, a button in a table does not wrap, and a row action uses only the words of the Row action words table in
// content.md (Open run, Open, Open job). At phone width the action of every card sits in the same place. The guard
// runs over every Jobs list the console has, with the mocked Jobs API; a breach is fixed, never listed.
import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { signedIn } from './fixtures';
import { insightsApi } from './insights-fixtures';
import { jobsAndDoctor } from './jobs-doctor-fixtures';
import { frames, settle } from './ux-guards';
import { rowActionWords } from './ux-measure-source';

// CRSP695: the Jobs lists of Pool are gone by design (port plan P13/P16, Q-X2). Every list of finished or waiting work the
// console has now: Now, History (flat, and grouped by repository), the queue analysis, the machines and Run elsewhere.
/** The screen with the mocked jobs (three finished, one waiting, one running): the shared route opener answers Jobs with none. */
async function openRoute(page: Page, route: { url: string }, opts: { width: number }) {
  await jobsAndDoctor(insightsApi(signedIn())).install(page);
  await page.setViewportSize({ width: opts.width, height: 900 });
  await page.goto(route.url);
  await settle(page, 'dark');
  await frames(page);
}

const SCREENS = [
  { name: 'Now', url: '/overview' },
  { name: 'History', url: '/pool/history?show=jobs' },
  { name: 'History grouped by repository', url: '/pool/history?show=jobs&result=failed' },
  { name: 'Queue analysis', url: '/analytics/queue' },
  { name: 'Machines', url: '/pool/machines' },
  { name: 'Run elsewhere', url: '/analytics/elsewhere' },
];

/** Runs in the page: the breaches of UX-72 in every visible table, as `{ table, what }`. */
const ROW_SOURCE = (labels: string[]) => `(() => {
  const labels = ${JSON.stringify(labels)};
  const px = (v) => {
    const probe = document.createElement('div');
    probe.style.cssText = 'position:absolute;visibility:hidden;inline-size:' + v;
    document.body.append(probe);
    const n = probe.getBoundingClientRect().width;
    probe.remove();
    return n;
  };
  // One line plus padding: the control height, the cell padding above and below, and the 1 px line.
  const control = px('var(--ds-control-height)');
  const oneLine = control + 2 * px('var(--ds-space-3)') + 2;
  const out = new Set();
  document.querySelectorAll('table.ds-table').forEach((t, n) => {
    if (!t.getClientRects().length || t.closest('.ds-table__expanded')) return;
    const cap = t.querySelector('caption');
    const name = (cap ? cap.textContent : 'table') + ' #' + n;
    const rows = [...(t.tBodies[0] ? t.tBodies[0].rows : [])].filter((r) => !r.classList.contains('ds-table__expanded'))
      // CRSP710: a row with a status reason stacks it under the state word, so it is taller by design.
      .filter((r) => !r.querySelector('[data-long]'));
    const heights = rows.map((r) => Math.round(r.getBoundingClientRect().height));
    const tall = Math.max(0, ...heights);
    if (tall > oneLine) out.add(name + ': a row is ' + tall + ' px high, more than one line (' + oneLine + ' px)');
    if (new Set(heights).size > 1) out.add(name + ': rows differ in height: ' + [...new Set(heights)].join(', ') + ' px');
    // RES18: a table needs no sideways scroll, and a fit cell is never cut (its text is whole).
    const frame = t.closest('.ds-table-frame') || t.parentElement;
    const box = t.closest('.ds-pane') || document.documentElement;
    const room = box === document.documentElement ? box.clientWidth : box.getBoundingClientRect().right;
    if (t.getBoundingClientRect().right > room + 1 || frame.scrollWidth > frame.clientWidth + 1)
      out.add(name + ': the table needs sideways scroll (it ends at ' + Math.round(t.getBoundingClientRect().right) + ' px, its pane at ' + Math.round(room) + ' px)');
    if (document.documentElement.scrollWidth > document.documentElement.clientWidth + 1)
      out.add(name + ': the page scrolls sideways');
    t.querySelectorAll('tbody td[data-kind="fit"], thead th[data-kind="fit"]').forEach((c) => {
      const cut = [c, ...c.querySelectorAll('*')].find((e) => getComputedStyle(e).overflowX !== 'visible' && e.scrollWidth > e.clientWidth + 1 && e.clientWidth > 0);
      if (cut) out.add(name + ': a fit cell is cut: "' + (c.textContent || '').trim() + '" in <' + cut.tagName + ' class=' + cut.getAttribute('class') + '> (' + cut.scrollWidth + ' px in ' + cut.clientWidth + ' px)');
    });
    t.querySelectorAll('thead th').forEach((th) => {
      const h = th.getBoundingClientRect().height;
      if (h > oneLine) out.add(name + ': the head "' + (th.textContent || '').trim() + '" wraps (' + Math.round(h) + ' px high)');
    });
    t.querySelectorAll('tbody .ds-button, tbody a[data-button]').forEach((b) => {
      const label = (b.textContent || '').trim();
      const h = b.getBoundingClientRect().height;
      if (h > control + 1) out.add(name + ': the button "' + label + '" wraps (' + Math.round(h) + ' px high)');
      if (!labels.includes(label)) out.add(name + ': the button "' + label + '" is not a word of Row action words');
    });
  });
  return [...out];
})()`;

/** Runs in the page at phone width: where the button of each card sits, per table. */
const CARD_SOURCE = `(() => [...document.querySelectorAll('table.ds-table')]
  .filter((t) => t.getClientRects().length)
  .map((t) => {
    const rows = [...(t.tBodies[0] ? t.tBodies[0].rows : [])].filter((r) => !r.classList.contains('ds-table__expanded'));
    const seen = new Set();
    for (const r of rows) {
      const b = r.querySelector('.ds-table__action .ds-button');
      if (!b) continue;
      const rr = r.getBoundingClientRect();
      const br = b.getBoundingClientRect();
      seen.add(Math.round(br.left - rr.left) + '/' + Math.round(rr.bottom - br.bottom) + '/' + Math.round(br.width));
    }
    return [...seen];
  }))()`;

// D102 (Repository and Workflow not narrower than Branch) is replaced by CRSP210: no table cuts a value, so a long
// repository or workflow is never hard-cut; `ux-table-cells.spec.ts` guards it with the `clipped-text` rule.

for (const s of SCREENS) {
  test(`rows of ${s.name} are one line with one set of words`, async ({ page }) => {
    await openRoute(page, { url: s.url }, { width: 1300 });
    expect(await page.evaluate<string[]>(ROW_SOURCE([...rowActionWords()]))).toEqual([]);
  });

  test(`rows of ${s.name} at 1220 px have no fit cell cut and no sideways scroll`, async ({
    page,
  }) => {
    await openRoute(page, { url: s.url }, { width: 1220 });
    expect(await page.evaluate<string[]>(ROW_SOURCE([...rowActionWords()]))).toEqual([]);
  });

  test(`cards of ${s.name} at 393 px have the action in the same place`, async ({
    page,
  }) => {
    await openRoute(page, { url: s.url }, { width: 393 });
    const spots = await page.evaluate<string[][]>(CARD_SOURCE);
    for (const seen of spots) expect(seen.length).toBeLessThanOrEqual(1);
  });
}

test('a job of History lands on the job page and the page does not scroll sideways at 1300 px', async ({
  page,
}) => {
  await openRoute(page, { url: '/pool/history?show=jobs' }, { width: 1300 });
  await page.locator('table a[href^="/runs/"][href*="/jobs/"]').first().click();
  await expect(page).toHaveURL(/\/runs\/\d+\/jobs\/\d+/);
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  // A build that is not the one the service reports reloads the page once, on the first move (CRSP723): the
  // measure is tried again when the reload takes its page away.
  await expect
    .poll(() =>
      page
        .evaluate(
          () =>
            document.documentElement.scrollWidth > document.documentElement.clientWidth,
        )
        .catch(() => null),
    )
    .toBe(false);
});

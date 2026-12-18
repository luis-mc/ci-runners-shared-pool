// LOOK35: the guards guard themselves. Each new measure of ux-guards.ts runs on a small page that breaks its rule (it
// must report) and on one that keeps it (it must report nothing), so a measure that goes blind turns this red.
import { expect, test, type Page } from '@playwright/test';
import {
  measure,
  openRoute,
  stickyWalk,
  stickyWalkAfterChange,
  type Measure,
} from './ux-guards';

const BASE = `<style>
  body { margin: 0; font: 16px/20px sans-serif; }
  .ds-pane { border: 1px solid #000; margin: 24px 8px; padding: 12px; position: relative; }
  .ds-pane__title { position: absolute; top: -10px; left: 8px; background: #fff; }
</style>`;

async function page_(page: Page, html: string, width = 1300): Promise<void> {
  await page.setViewportSize({ width, height: 600 });
  await page.setContent(
    `<!doctype html><html><body>${BASE}<main>${html}</main></body></html>`,
  );
}

const CASES: {
  measure: Measure;
  bad: string;
  good: string;
  width?: number;
  needle: string;
}[] = [
  {
    // D396: a 28 px control passes on the 44 px hit box it declares (a positioned ::after that takes presses);
    // a box that takes no press (pointer-events: none) is no hit area.
    measure: 'touch',
    needle: 'is 60x28 px',
    bad: '<style>.c{position:relative;width:60px;height:28px}.c::after{content:"";position:absolute;inset:-8px 0;pointer-events:none}</style><button class="c">All</button>',
    good: '<style>.c{position:relative;width:60px;height:28px}.c::after{content:"";position:absolute;inset:calc((100% - 44px) / 2) 0}</style><button class="c">All</button>',
  },
  {
    measure: 'wrapped',
    needle: 'wraps onto 2 lines',
    bad: '<button style="width:60px">Delete registration</button>',
    good: '<button style="white-space:nowrap">Delete registration</button>',
  },
  {
    measure: 'wrapped',
    needle: 'wraps onto',
    bad: '<span class="ds-chip" style="display:inline-block;width:80px">Active types: Private</span>',
    good: '<span class="ds-chip" style="display:inline-block;width:200px">Active types: Private</span>',
  },
  {
    measure: 'wordBroken',
    needle: 'is broken over lines',
    bad: '<button style="width:40px;overflow-wrap:anywhere">Remove</button>',
    good: '<button style="width:200px">Remove</button>',
  },
  {
    measure: 'wordBroken',
    needle: '"FINGERPRINT" in',
    bad: '<p style="width:60px;overflow-wrap:anywhere">The FINGERPRINT is shown</p>',
    good: '<p style="width:60px">The FINGERPRINT is shown</p>',
  },
  {
    measure: 'textOverText',
    needle: 'overlaps',
    bad: '<div style="position:relative"><p style="margin:0">First line of text</p><p style="margin:0;position:absolute;top:4px;left:0">Second line on top</p></div>',
    good: '<div><p style="margin:0">First line of text</p><p style="margin:0">Second line below</p></div>',
  },
  {
    measure: 'textOverText',
    needle: 'overlaps',
    // the middle-cut ShortText keeps its full text under the cut one: it is not judged
    bad: '<div style="position:relative"><p style="margin:0">Name</p><p style="margin:0;position:absolute;top:2px;left:0">Overlay</p></div>',
    good: '<span class="ds-short"><span aria-hidden="true">OPS34-jobs-s…ection</span><span class="ds-visually-hidden" style="position:absolute;top:0;left:0">OPS34-jobs-some-long-section</span></span>',
  },
  {
    measure: 'textOverBorder',
    needle: 'crosses the border of pane',
    bad: '<section class="ds-pane" aria-label="Machines" style="height:60px"><span class="ds-pane__title">Machines</span><p style="margin:0;position:absolute;top:-8px;left:150px">Stray text</p></section>',
    good: '<section class="ds-pane" aria-label="Machines" style="height:60px"><span class="ds-pane__title">Machines</span><p style="margin:0">Inside text</p></section>',
  },
  {
    measure: 'wordsGlued',
    needle: 'touches',
    bad: '<p>See <a href="#x">Shared</a><b>Pool</b> now</p>',
    good: '<p>See <a href="#x">Shared</a> <b>Pool</b> now</p>',
  },
  {
    measure: 'cutText',
    needle: 'short value "Wednesday" is cut',
    bad: '<span style="display:inline-block;width:30px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">Wednesday</span>',
    good: '<span style="display:inline-block;width:100px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">Wednesday</span>',
  },
  {
    measure: 'cutText',
    needle: 'cannot be read whole',
    bad: '<table><tbody><tr><td style="max-width:60px"><span style="display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">.github/workflows/ci.yml:12 needs</span></td></tr></tbody></table>',
    good: '<table><tbody><tr><td style="max-width:60px"><span title=".github/workflows/ci.yml:12 needs" style="display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">.github/workflows/ci.yml:12 needs</span></td></tr></tbody></table>',
  },
  {
    measure: 'rowHeights',
    needle: 'rows are',
    bad: '<table><tbody><tr><td>One</td></tr><tr><td style="height:80px">Two</td></tr></tbody></table>',
    good: '<table><tbody><tr><td>One</td></tr><tr><td>Two</td></tr></tbody></table>',
  },
  {
    measure: 'rowActionWords',
    needle: 'is not a Row action word',
    bad: '<table><tbody><tr><td>a</td><td><button>Modify</button></td></tr></tbody></table>',
    good: '<table><tbody><tr><td>a</td><td><button>Open run</button> <button>Remove</button></td></tr></tbody></table>',
  },
  {
    // CRSP741 (D360, UX-119): the docs layout body is prose; a section outside it is still judged
    measure: 'pane',
    needle: 'is outside a pane',
    bad: '<div class="ds-docs__body"><section><h2>Topic</h2><p>Prose</p></section></div><section><h2>Outside</h2></section>',
    good: '<div class="ds-docs__body"><section><h2>Topic</h2><p>Prose</p><ul><li>One</li></ul></section></div>',
  },
  {
    measure: 'primary',
    needle: 'more than one primary',
    bad: '<div class="ds-docs__body"><button data-kind="primary">Open</button></div><button data-kind="primary">Save</button><button data-kind="primary">Send</button>',
    good: '<div class="ds-docs__body"><button data-kind="primary">Open</button><button>Other</button></div><button data-kind="primary">Save</button>',
  },
  {
    measure: 'primary',
    needle: 'no primary button although the screen has actions',
    bad: '<div class="ds-docs__body"><button>Open</button></div><button>Save</button>',
    good: '<div class="ds-docs__body"><button>Open</button></div>',
  },
  {
    // CRSP742 (D369): the shared filter bar's "More filters" toggle and Clear are filter controls, not screen actions
    measure: 'primary',
    needle: 'no primary button although the screen has actions',
    bad: '<div class="ds-filter-bar"><button aria-expanded="false">More filters</button></div><button>Retry</button>',
    good: '<div class="ds-filter-bar"><button aria-expanded="false">More filters</button><button>Clear</button></div>',
  },
  {
    // D427: the phone Sort (LOOK223) is the table head's sort moved out, not a screen action
    measure: 'primary',
    needle: 'no primary button although the screen has actions',
    bad: '<div class="ds-table-sort"><button>Sort</button></div><button>Retry</button>',
    good: '<div class="ds-table-sort"><button aria-expanded="false">Sort</button></div>',
  },
  {
    // D429: the page header's live mark (LOOK222) is a status, not an action
    measure: 'primary',
    needle: 'no primary button although the screen has actions',
    bad: '<span class="ds-page-header__live"><button>Live 08:02</button></span><button>Retry</button>',
    good: '<span class="ds-page-header__live"><button aria-expanded="false">Live 08:02</button></span>',
  },
  {
    // LOOK428 (D772, D791): the controls of the setting rows save at once or open a menu, not screen actions; a button outside still is
    measure: 'primary',
    needle: 'no primary button although the screen has actions',
    bad: '<div class="ds-setting-rows"><button>Rename</button></div><button>Retry</button>',
    good: '<div class="ds-setting-rows"><button>Rename</button><button>Use the default</button></div>',
  },
  {
    // LOOK350 (D583): the Full screen button of a view frame is a view control, not a screen action; another button still is
    measure: 'primary',
    needle: 'no primary button although the screen has actions',
    bad: '<span class="ds-view-frame__button"><button>Full screen</button></span><button>Retry</button>',
    good: '<span class="ds-view-frame__button"><button>Full screen</button></span>',
  },
  {
    // LOOK350 (D584): at phone width a head that does not sort may wrap to two lines; a sortable head stays on one
    measure: 'tableHead',
    width: 393,
    needle: 'wraps onto 2 lines',
    bad: '<table style="table-layout:fixed;width:90px"><thead><tr><th data-sortable="">Change the size</th></tr></thead></table>',
    good: '<table style="table-layout:fixed;width:90px"><thead><tr><th>Change the size</th></tr></thead></table>',
  },
  {
    // LOOK350 (D584): a head over two lines fails even when it does not sort
    measure: 'tableHead',
    width: 393,
    needle: 'wraps onto',
    bad: '<table style="table-layout:fixed;width:60px"><thead><tr><th>Change the size here now please</th></tr></thead></table>',
    good: '<table style="table-layout:fixed;width:90px"><thead><tr><th>Change the size</th></tr></thead></table>',
  },
];

CASES.forEach((c, i) => {
  test(`${c.measure} #${i + 1} reports a breach`, async ({ page }) => {
    await page_(page, c.bad, c.width);
    const lines = await measure(page, c.measure);
    expect(lines.join('\n')).toContain(c.needle);
  });
  test(`${c.measure} #${i + 1} accepts a page that keeps the rule`, async ({ page }) => {
    await page_(page, c.good, c.width);
    expect(await measure(page, c.measure)).toEqual([]);
  });
});

test('rowHeights does not judge a phone-width page', async ({ page }) => {
  await page_(
    page,
    '<table><tbody><tr><td>One</td></tr><tr><td style="height:80px">Two</td></tr></tbody></table>',
    393,
  );
  expect(await measure(page, 'rowHeights')).toEqual([]);
});

const BAR = `<style>
  .tall { height: 2000px; }
  .ds-action-bar { position: sticky; inset-block-end: 0; height: 44px; background: #ccc; }
  .ds-action-bar.loose { position: static; }
  .wrap { height: 2100px; }
</style>`;

test('stickyWalk reports a bar that scrolls away', async ({ page }) => {
  await page.setViewportSize({ width: 800, height: 400 });
  await page.setContent(
    `<!doctype html><body>${BAR}<main><div class="tall">Long page</div><div class="ds-action-bar loose" aria-label="Save bar">Save</div></main></body>`,
  );
  const lines = await stickyWalk(page);
  expect(lines.join('\n')).toContain('Save bar');
  expect(lines.join('\n')).toContain('is at');
});

test('stickyWalk accepts a bar that sticks and ends the page above it', async ({
  page,
}) => {
  await page.setViewportSize({ width: 800, height: 400 });
  await page.setContent(
    `<!doctype html><body>${BAR}<main><div class="tall">Long page</div></main><div class="ds-action-bar" aria-label="Save bar">Save</div><div style="height:1px"></div></body>`,
  );
  expect(await stickyWalk(page)).toEqual([]);
});

test('stickyWalk reports a bar with no fallback for the key-hint offset (N5)', async ({
  page,
}) => {
  await page.setViewportSize({ width: 800, height: 400 });
  await page.setContent(
    `<!doctype html><body>${BAR}<style>.ds-action-bar { inset-block-end: var(--ds-keyhints-height); }</style><main><div class="wrap">Page</div></main><div class="ds-action-bar" aria-label="Save bar" style="position:static">Save</div></body>`,
  );
  expect((await stickyWalk(page)).length).toBeGreaterThan(0);
});

test('stickyWalk reports the last text hidden under the bar', async ({ page }) => {
  await page.setViewportSize({ width: 800, height: 400 });
  await page.setContent(
    `<!doctype html><body>${BAR}<style>.ds-action-bar { position: fixed; left: 0; right: 0; bottom: 0; }</style><main><div class="tall">Page</div><p style="margin:0">Last line</p></main><div class="ds-action-bar" aria-label="Save bar">Save</div></body>`,
  );
  expect((await stickyWalk(page)).join('\n')).toContain('covers "Last line"');
});

test('stickyWalk has nothing to say about a page that does not scroll', async ({
  page,
}) => {
  await page.setViewportSize({ width: 800, height: 400 });
  await page.setContent(
    `<!doctype html><body>${BAR}<main>Short</main><div class="ds-action-bar loose">Save</div></body>`,
  );
  expect(await stickyWalk(page)).toEqual([]);
});

test('stickyWalk reports a bar that overlaps the key-hint bar (B19)', async ({
  page,
}) => {
  await page.setViewportSize({ width: 800, height: 400 });
  await page.setContent(
    `<!doctype html><body>${BAR}<style>.ds-keyhints { position: fixed; left: 0; right: 0; bottom: 0; height: 44px; background: #eee; } .ds-action-bar { inset-block-end: 20px; }</style><main><div class="tall">Page</div></main><div class="ds-action-bar" aria-label="Save bar">Save</div><div class="ds-keyhints">j / k Move</div></body>`,
  );
  expect((await stickyWalk(page)).join('\n')).toContain('overlaps the key-hint bar');
});

test('stickyWalk accepts a bar that sits above the key-hint bar', async ({ page }) => {
  await page.setViewportSize({ width: 800, height: 400 });
  await page.setContent(
    `<!doctype html><body>${BAR}<style>.ds-keyhints { position: fixed; left: 0; right: 0; bottom: 0; height: 44px; background: #eee; } .ds-action-bar { inset-block-end: 44px; }</style><main><div class="tall">Page</div></main><div class="ds-action-bar" aria-label="Save bar">Save</div><div class="ds-keyhints">j / k Move</div></body>`,
  );
  expect(await stickyWalk(page)).toEqual([]);
});

test('stickyWalkAfterChange changes a field and walks the bar that appears', async ({
  page,
}) => {
  await page.setViewportSize({ width: 800, height: 400 });
  await page.setContent(
    `<!doctype html><body>${BAR}<main><input aria-label="Name" value="a" oninput="document.getElementById('b').hidden=false"><div class="tall">Page</div><div id="b" hidden class="ds-action-bar loose" aria-label="Save bar">Save</div></main></body>`,
  );
  expect((await stickyWalkAfterChange(page)).join('\n')).toContain('Save bar');
});

// OPS131 (F5): the page-ready signal the shared settle() waits for (web-console R6.16).
for (const url of ['/pool/history', '/pool/machines']) {
  test(`${url}: data-page-ready is true when the data is drawn, and false while a load never answers`, async ({
    page,
  }) => {
    const ready = page.locator('html[data-page-ready]');
    await openRoute(page, { url, signedOut: false }, { state: 'data' });
    await expect(ready).toHaveAttribute('data-page-ready', 'true');
    expect(await page.locator('[data-state="loading"]').count()).toBe(0);
    await page.unrouteAll({ behavior: 'ignoreErrors' });
    await openRoute(page, { url, signedOut: false }, { state: 'loading' });
    await expect(ready).toHaveAttribute('data-page-ready', 'false');
    await page.unrouteAll({ behavior: 'ignoreErrors' });
    await openRoute(page, { url, signedOut: false }, { state: 'failed' });
    await expect(ready).toHaveAttribute('data-page-ready', 'true');
  });
}

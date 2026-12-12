import { createRequire } from 'node:module';
const require = createRequire('C:/Users/Luis/AppData/Local/Temp/claude/794ea5571bcdd477/8d9789fe-96f1-4364-a479-6b58067a77ad/scratchpad/rev1204/apps/ci-run-prototype/package.json');
const { chromium } = require('@playwright/test');
const OUT = 'C:/Users/Luis/AppData/Local/Temp/claude/794ea5571bcdd477/8d9789fe-96f1-4364-a479-6b58067a77ad/scratchpad/look269/jobs/l292/';
const ok = (n, c, d = '') => console.log('ASSERT', n, c ? 'OK' : 'FAIL', d);
const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1300, height: 900 } });
const errs = []; p.on('console', m => { if (m.type() === 'error') errs.push(p.url().slice(22) + ' ' + m.text() + ' ' + JSON.stringify(m.location())); }); p.on('pageerror', e => errs.push(String(e)));
const base = 'http://127.0.0.1:5291';
const text = () => p.evaluate(() => document.querySelector('main').innerText.replace(/\s+/g, ' '));
const page = () => p.evaluate(() => document.body.innerText.replace(/\s+/g, ' '));
const openRun = async (id, l) => { await p.goto(`${base}/runs/${id}?layout=${l}&t=300&pause=1&tab=info`); await p.waitForSelector('.ds-sideframe'); await p.waitForSelector('text=Queue wait in all'); await p.waitForLoadState('networkidle'); await p.waitForTimeout(250); };
const openJob = async (run, job, l) => { await p.goto(`${base}/runs/${run}/jobs/${job}?layout=${l}&t=300&pause=1`); await p.waitForSelector('.ds-sideframe'); await p.waitForSelector('text=Steps'); await p.waitForLoadState('networkidle'); await p.waitForTimeout(400); };
const noMetrics = (tag, t) => ok(`${tag} no cores / GB peak / CPU and memory / Memory peak`, !/\bcores?\b|GB peak|CPU and memory|Memory .*peak|CPU .*(avg|now)|Disk written|Machine load/.test(t));
const runs = [8000001, 8000003, 8000010, 8000024, 8000030];
const jobs = [[8000000, 9000001], [8000000, 9000021], [8000001, 9000030], [8000002, 9000036]];
for (const [l, w] of [['current', 1300], ['radar', 1300], ['mission', 1300], ['terminal', 1300], ['current', 393]]) {
  await p.setViewportSize({ width: w, height: 900 });
  for (const id of runs) {
    const tag = `${l}@${w} run ${id}`;
    await openRun(id, l);
    const t = await text();
    ok(`${tag} no More fold`, !/\bMore\b/.test(t) && !(await p.getByRole('button', { name: /^More$/ }).count()) && !(await p.locator('summary').filter({ hasText: /^More$/ }).count()));
    ok(`${tag} no empty boxes/None`, !/Artifacts 0|\bArtifacts\b(?! \d)/.test(t) && !/\bNone\b|none in the branch name|None yet/.test(t));
    ok(`${tag} lead has Started + checks link`, /Started .*\d/.test(t) && (await p.locator('a:has-text("all checks of")').count()) === 1);
    ok(`${tag} old facts gone`, !/Commit and event|Pull request\b(?! #)|GitHub run id|Checks of this commit|Task /.test(t));
    const q = await p.evaluate(() => { const e = [...document.querySelectorAll('main *')].find(x => x.children.length === 0 && x.textContent.trim() === 'Queue wait in all'); return e?.closest('div,li,dl')?.parentElement?.innerText.replace(/\s+/g, ' ') ?? ''; });
    ok(`${tag} savings beside Queue wait`, /Queue wait in all/.test(q) && (/sooner/.test(t) === /sooner/.test(q)), q.slice(0, 140));
    ok(`${tag} Savings box gone`, !/\bSavings\b/.test(t));
    noMetrics(tag, t);
    ok(`${tag} no What went wrong / Annotations`, !/What went wrong|Last \d+ lines of the step/i.test(t));
    if (id === 8000001) ok(`${tag} failed run keeps its Problem banner`, /failed at step/.test(t));
    if (w === 393) ok(`${tag} no sideways scroll`, (await p.evaluate(() => document.documentElement.scrollWidth - innerWidth)) <= 0);
  }
  for (const [r, j] of jobs) {
    const tag = `${l}@${w} job ${j}`;
    await openJob(r, j, l);
    const t = await text();
    ok(`${tag} no More fold`, !/\bMore\b/.test(t) && !(await p.locator('summary').filter({ hasText: /^More$/ }).count()));
    ok(`${tag} lead has no Started/all checks`, !/all checks of|Started \d|Started Today/.test(t));
    noMetrics(tag, t);
    ok(`${tag} no sparkline in facts line`, (await p.locator('main [role="img"][aria-label^="CPU"], main [role="img"][aria-label^="Memory"]').count()) === 0);
    ok(`${tag} no Machine ready in / Waited in line / Runs on card`, !/Machine ready in|Waited in line|Start to end|Steps read from GitHub|Last checked with GitHub/.test(t));
    if (w === 393) ok(`${tag} no sideways scroll`, (await p.evaluate(() => document.documentElement.scrollWidth - innerWidth)) <= 0);
  }
  if (l !== 'terminal') {
    // waiting job
    await openJob(8000002, 9000036, l);
    const t = await text(); const all = await page();
    const phrase = (all.match(/waiting for a runner/gi) ?? []).length;
    ok(`${l}@${w} waiting job: banner with its button`, (await p.locator('text=/^Waiting: /').count()) >= 1 && (await p.locator('button:has-text("Wait for a slot"), button:has-text("Add the label"), button:has-text("Open the run"), button:has-text("Resume the machine"), button:has-text("Approve on GitHub"), button:has-text("Review on GitHub"), button:has-text("Wait for the layer")').count()) === 1, t.match(/Waiting: .{0,160}/)?.[0]);
    ok(`${l}@${w} waiting job: 'waiting for a runner' once`, phrase === 1, String(phrase));
    const inSteps = await p.evaluate(() => { const els = [...document.querySelectorAll('main *')].filter(e => e.children.length === 0 && /waiting for a runner/i.test(e.textContent)); return els.length === 1 && !!els[0].closest('.ds-row-timeline'); });
    ok(`${l}@${w} waiting job: that phrase is in the Steps timeline`, inSteps);
    const banner = (t.match(/Waiting: .*?(?=Result)/)?.[0] ?? '');
    ok(`${l}@${w} waiting job: banner has no duration and no 'waits'`, !/\d+ ?(s|min)\b/.test(banner) && !/for a runner/i.test(banner), banner.slice(0, 200));
    const result = t.match(/Result.{0,40}/)?.[0] ?? '';
    ok(`${l}@${w} waiting job: no wait time outside the timeline row`, !/waits \d|waited \d|queued \d/i.test(t), result);
    ok(`${l}@${w} waiting job: no 'No log yet' box`, !/No log yet/.test(t));
    ok(`${l}@${w} waiting job: labels once (not Needs fact too)`, (t.match(/It needs:/g) ?? []).length === 1 && !/\bNeeds\b(?! you)/.test(t.replace('Needs you', '')));
    ok(`${l}@${w} waiting job: no Debug shell`, (await p.locator('button:has-text("Debug shell")').count()) === 0);
    // running crsp job
    await openJob(8000000, 9000021, l);
    ok(`${l}@${w} running crsp job: Debug shell in header`, (await p.locator('header button:has-text("Debug shell"), main button:has-text("Debug shell"), button:has-text("Debug shell")').count()) === 1);
    await p.locator('button:has-text("Debug shell")').click(); await p.waitForSelector('text=Debug access');
    ok(`${l}@${w} Debug shell opens the debug card`, true);
    // finished job
    await openJob(8000000, 9000001, l);
    ok(`${l}@${w} finished job: no Debug shell`, (await p.locator('button:has-text("Debug shell")').count()) === 0);
  }
}

// LOOK311 and the dismissable Problem banner
const offsets = [];
for (const [l, w] of [['current', 1300], ['radar', 1300], ['terminal', 1300], ['current', 393]]) {
  await p.setViewportSize({ width: w, height: 900 });
  for (const [kind, url, firstTab, second] of [['run', `/runs/8000001`, 'Timeline', 'Info'], ['job', `/runs/8000001/jobs/9000030`, 'Steps', 'Info']]) {
    const tag = `${l}@${w} ${kind} tabs`;
    const go = async (q = '') => { await p.goto(`${base}${url}?layout=${l}&t=300&pause=1${q}`); await p.waitForSelector('.ds-sideframe'); await p.waitForSelector('[role="tablist"]'); await p.waitForLoadState('networkidle'); await p.waitForTimeout(300); };
    await p.evaluate(() => sessionStorage.clear()).catch(() => {});
    await go();
    const lay = await p.evaluate(() => {
      const frame = document.querySelector('.ds-sideframe'); const tl = [...frame.querySelectorAll('[role="tablist"]')].find(e => /How the jobs? (is|are) shown/.test(e.getAttribute('aria-label') ?? ''));
      const banner = frame.querySelector('.ds-message[data-tone="problem"]');
      const row = document.querySelector('.ds-jobslist__row[data-lead]');
      const pane = [...frame.querySelectorAll('.ds-pane')].find(e => e.getBoundingClientRect().top > tl.getBoundingClientRect().top);
      const next = (banner ?? null)?.nextElementSibling;
      return { banner: !!banner, tabTop: tl.getBoundingClientRect().top, bannerBottom: banner?.getBoundingClientRect().bottom ?? null, nextIsTabs: banner ? (next === tl || next?.contains(tl)) : null, rowTop: row?.getBoundingClientRect().top ?? null, paneTop: pane?.getBoundingClientRect().top ?? null, selected: tl.querySelector('[aria-selected="true"]')?.textContent.trim(), tabs: [...tl.querySelectorAll('[role="tab"]')].map(e => e.textContent.trim()) };
    });
    ok(`${tag} Problem banner then the tab row`, lay.banner && lay.nextIsTabs, JSON.stringify(lay));
    ok(`${tag} ${firstTab} is the default tab, then Info`, lay.selected === firstTab && lay.tabs.includes(second) && lay.tabs[0] === firstTab, JSON.stringify(lay.tabs));
    if (w === 1300 && lay.rowTop !== null && lay.paneTop !== null) { const d = Math.round(lay.paneTop - lay.rowTop); offsets.push(`${l} ${kind} with banner: ${d}`); }
    // Info tab shows the facts
    await p.getByRole('tab', { name: 'Info' }).click(); await p.waitForTimeout(1200);
    let t = await text();
    ok(`${tag} Info tab shows the facts`, kind === 'run' ? /jobs[\s\S]*queue wait in all/i.test(t) && /where it ran/i.test(t) : /result/i.test(t) && /ran on/i.test(t), t.slice(0, 0));
    ok(`${tag} Info is in the URL`, new URL(p.url()).searchParams.get('tab') === 'info', p.url().slice(-40));
    await go('&tab=info'); await p.waitForTimeout(900);
    t = await text();
    ok(`${tag} ?tab=info deep link opens Info`, (await p.evaluate(() => document.querySelector('.ds-sideframe [role="tablist"][aria-label^="How the job"] [aria-selected="true"]').textContent.trim())) === 'Info' && (kind === 'run' ? /Queue wait in all/.test(t) : /Ran on/.test(t)), `${await p.locator('[role="tab"][aria-selected="true"]').allInnerTexts()} :: ${t.slice(0, 20)} ${/Queue wait in all/.test(t)} ${/Ran on/.test(t)}`);
    // dismiss
    await go();
    const btn = p.locator('.ds-message[data-tone="problem"] button[aria-label="Hide this problem"]');
    ok(`${tag} banner has a Hide button and one cross glyph`, (await btn.count()) === 1 && (await btn.innerText()).trim() === 'Hide' && ((await p.locator('.ds-message[data-tone="problem"]').innerText()).match(/[✕×]/g) ?? []).length === 1);
    const before = await p.evaluate(() => document.querySelector('.ds-sideframe [role="tablist"][aria-label^="How the job"]').getBoundingClientRect().top + scrollY);
    await btn.click(); await p.waitForTimeout(300);
    const after = await p.evaluate(() => document.querySelector('.ds-sideframe [role="tablist"][aria-label^="How the job"]').getBoundingClientRect().top + scrollY);
    ok(`${tag} dismissed: banner gone, tab row moved up`, (await p.locator('.ds-message[data-tone="problem"]').count()) === 0 && after < before, `${Math.round(before)} -> ${Math.round(after)}`);
    if (w === 1300) { const d = await p.evaluate(() => { const f = document.querySelector('.ds-sideframe'); const tl = f.querySelector('[role="tablist"][aria-label^="How the job"]'); const pane = [...f.querySelectorAll('.ds-pane')].find(e => e.getBoundingClientRect().top > tl.getBoundingClientRect().top); window.scrollTo(0, 0); const row = document.querySelector('.ds-jobslist__row[data-lead]'); return row ? Math.round(pane.getBoundingClientRect().top - row.getBoundingClientRect().top) : 0; }); offsets.push(`${l} ${kind} banner hidden: ${d}`); ok(`${tag} job list first row to frame top <= 160 px (banner hidden)`, d <= 160, String(d)); }
    await p.reload(); await p.waitForSelector('[role="tablist"]'); await p.waitForLoadState('networkidle'); await p.waitForTimeout(300);
    ok(`${tag} reload keeps it dismissed`, (await p.locator('.ds-message[data-tone="problem"]').count()) === 0);
    // another failed run/job shows its own banner
    const other = kind === 'run' ? '/runs/8000006' : '/runs/8000006/jobs/9000079';
    await p.goto(`${base}${other}?layout=${l}&t=300&pause=1`); await p.waitForSelector('[role="tablist"]'); await p.waitForLoadState('networkidle'); await p.waitForTimeout(300);
    ok(`${tag} another failure still shows its banner`, (await p.locator('.ds-message[data-tone="problem"]').count()) === 1);
    if (w === 393) ok(`${tag} no sideways scroll`, (await p.evaluate(() => document.documentElement.scrollWidth - innerWidth)) <= 0);
  }
}
console.log('OFFSETS (list first row top to frame top, px):', offsets.join(' | '));

// Info tabs: screenshots and structure
for (const [l, w] of [['current', 1300], ['radar', 1300], ['pixel', 1300], ['current', 393]]) {
  await p.setViewportSize({ width: w, height: 900 });
  for (const [kind, url] of [['run', '/runs/8000001'], ['job', '/runs/8000001/jobs/9000030']]) {
    await p.goto(`${base}${url}?layout=${l}&t=300&pause=1&tab=info`); await p.waitForSelector('.ds-sideframe'); await p.waitForSelector('[role="tablist"]'); await p.waitForLoadState('networkidle'); await p.waitForTimeout(1200);
    const t = await text(); const tag = `${l}@${w} ${kind} Info`;
    if (kind === 'run') {
      ok(`${tag} jobs with glyph + count, machines table`, (await p.locator('.ds-sideframe .ds-status').count()) >= 2 && /machine/i.test(t) && /runners/i.test(t) && /where it ran/i.test(t) && /outcome/i.test(t) && /timing/i.test(t), t.slice(0, 0));
    } else {
      ok(`${tag} aligned list, tags, started/ended, steps`, /Result/.test(t) && /Ran on/.test(t) && /Runner labels/.test(t) && /Started/.test(t) && /Ended/.test(t) && /outcome/i.test(t) && /timing/i.test(t) && /dependencies|where it ran/i.test(t) && !/waiting for a runner/i.test(t));
    }
    if (w === 393) ok(`${tag} no sideways scroll`, (await p.evaluate(() => document.documentElement.scrollWidth - innerWidth)) <= 0);
    await p.screenshot({ path: `${OUT}info311-${kind}-${l}-${w}.png`, clip: { x: 0, y: 0, width: w, height: 900 } });
  }
}

// consistent Info layout, no panel title that repeats the tab, notitle screenshots
for (const [l, w] of [['current', 1300], ['radar', 1300], ['current', 393]]) {
  await p.setViewportSize({ width: w, height: 900 });
  const got = {};
  for (const [kind, url] of [['run', '/runs/8000001'], ['job', '/runs/8000001/jobs/9000030']]) {
    await p.goto(`${base}${url}?layout=${l}&t=300&pause=1&tab=info`); await p.waitForSelector('[role="tablist"][aria-label^="How the job"]'); await p.waitForLoadState('networkidle'); await p.waitForTimeout(1200);
    got[kind] = await p.evaluate(() => { const n = document.querySelector('.ds-sideframe .ds-inline-facts__name'); const r = n?.getBoundingClientRect(); const c = document.querySelector('.ds-sideframe .ds-pane-columns'); return { x: r ? Math.round(r.left) : null, w: r ? Math.round(r.width) : null, cols: !!c, titles: [...document.querySelectorAll('.ds-sideframe .ds-pane__title')].map(e => e.textContent.trim()) }; });
    ok(`${l}@${w} ${kind} Info uses the shared InfoPanel groups`, got[kind].cols && got[kind].titles.includes('Outcome') && got[kind].titles.includes('Timing'), JSON.stringify(got[kind].titles));
  }
  ok(`${l}@${w} run and job Info: same label column x and width`, got.run.x === got.job.x && Math.abs(got.run.w - got.job.w) <= 1, JSON.stringify([got.run.x, got.run.w, got.job.x, got.job.w]));
}
for (const [l, w] of [['current', 1300], ['radar', 1300]]) {
  await p.setViewportSize({ width: w, height: 900 });
  for (const [kind, url, tabName] of [['run', '/runs/8000001', 'Timeline'], ['run', '/runs/8000001?view=flow', 'Flow'], ['job', '/runs/8000001/jobs/9000030', 'Steps']]) {
    const sep = url.includes('?') ? '&' : '?';
    await p.goto(`${base}${url}${sep}layout=${l}&t=300&pause=1`); await p.waitForSelector('[role="tablist"][aria-label^="How the job"]'); await p.waitForLoadState('networkidle'); await p.waitForTimeout(1000);
    const r = await p.evaluate(() => { const sel = document.querySelector('.ds-sideframe [role="tablist"][aria-label^="How the job"] [aria-selected="true"]').textContent.trim(); const heads = [...document.querySelectorAll('.ds-sideframe .ds-pane__title')].map(e => e.textContent.replace(/[\d¹²³]+$/, '').trim()); const plain = document.querySelector('.ds-sideframe .ds-pane[data-plain]'); const cs = plain && getComputedStyle(plain); return { sel, heads, border: cs ? cs.borderTopWidth : null }; });
    ok(`${l}@${w} ${kind} ${tabName}: no frame, no title repeating the tab`, r.sel === tabName && !r.heads.includes(r.sel) && r.border === '0px', JSON.stringify(r));
    if (kind === 'job' || !url.includes('flow')) await p.screenshot({ path: `${OUT}noframe-${kind}-${l}-${w}.png`, clip: { x: 0, y: 0, width: w, height: 900 } });
  }
}

// the chosen tab follows the person between Summary and jobs
for (const l of ['current', 'radar']) {
  await p.setViewportSize({ width: 1300, height: 900 });
  const sel = () => p.evaluate(() => document.querySelector('.ds-sideframe [role="tablist"][aria-label^="How the job"] [aria-selected="true"]')?.textContent.trim());
  const settle = async () => { await p.waitForLoadState('networkidle'); await p.waitForTimeout(700); };
  const rows = p.locator('.ds-jobslist__row:not([data-lead])');
  const lead = p.locator('.ds-jobslist__row[data-lead]');
  await p.goto(`${base}/runs/8000001?layout=${l}&t=300&pause=1`); await p.waitForSelector('[role="tablist"][aria-label^="How the job"]'); await settle();
  await p.getByRole('tab', { name: 'Info' }).click(); await settle();
  const seen = [];
  for (const i of [1, 2]) { await rows.nth(i).click(); await settle(); seen.push(await sel()); }
  ok(`${l} Info stays Info across 2 jobs`, seen.every(x => x === 'Info') && /\/jobs\//.test(p.url()), seen.join(','));
  await lead.click(); await settle();
  ok(`${l} back to Summary keeps Info`, (await sel()) === 'Info' && !/\/jobs\//.test(p.url()));
  await p.reload(); await p.waitForSelector('[role="tablist"][aria-label^="How the job"]'); await settle();
  ok(`${l} reload keeps the tab`, (await sel()) === 'Info');
  await p.getByRole('tab', { name: 'Flow' }).click(); await settle();
  await rows.nth(1).click(); await settle();
  const onJob = await sel();
  await lead.click(); await settle();
  ok(`${l} Flow -> job opens Steps -> Summary shows Flow`, onJob === 'Steps' && (await sel()) === 'Flow', `${onJob}`);
}

// Info: no h-scroll anywhere, the table group is full width, labels sit on the first line of their value
for (const [l, w] of [['current', 1300], ['radar', 1300], ['pixel', 1300], ['current', 393], ['radar', 393], ['pixel', 393]]) {
  await p.setViewportSize({ width: w, height: 900 });
  for (const [kind, url] of [['run', '/runs/8000001'], ['job', '/runs/8000001/jobs/9000030']]) {
    await p.goto(`${base}${url}?layout=${l}&t=300&pause=1&tab=info`); await p.waitForSelector('[role="tablist"][aria-label^="How the job"]'); await p.waitForLoadState('networkidle'); await p.waitForTimeout(1200);
    const r = await p.evaluate(() => {
      const f = document.querySelector('.ds-sideframe');
      const wide = [...f.querySelectorAll('*')].filter(e => e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).overflowX !== 'visible' ? true : false).filter(e => getComputedStyle(e).overflowX === 'auto' || getComputedStyle(e).overflowX === 'scroll').map(e => e.className);
      const over = [...f.querySelectorAll('*')].filter(e => { const r = e.getBoundingClientRect(); return r.width > 0 && r.right > f.getBoundingClientRect().right + 1; }).length;
      const rows = [...f.querySelectorAll('.ds-inline-facts__name')].map(n => { const v = n.nextElementSibling; const range = document.createRange(); range.selectNodeContents(v); const first = range.getClientRects()[0]; return Math.abs(n.getBoundingClientRect().top - (first ? first.top : v.getBoundingClientRect().top)); });
      const table = f.querySelector('.ds-table, table, [role="table"], [role="grid"]');
      const grid = f.querySelector('.ds-info-panel');
      const tw = table?.closest('.ds-pane')?.getBoundingClientRect().width ?? null;
      return { hscroll: wide, over, maxLabelOffset: rows.length ? Math.max(...rows) : 0, tableW: tw, gridW: grid?.getBoundingClientRect().width ?? null };
    });
    ok(`${l}@${w} ${kind} Info: no h-scroll box, nothing past the frame`, r.hscroll.length === 0 && r.over === 0, JSON.stringify(r));
    if (kind === 'run') ok(`${l}@${w} run Info: Where it ran spans the grid`, r.tableW !== null && r.gridW !== null && r.tableW >= r.gridW * 0.9, `${r.tableW} / ${r.gridW}`);
    if (w === 393) ok(`${l}@${w} ${kind} Info: page has no sideways scroll`, (await p.evaluate(() => document.documentElement.scrollWidth - innerWidth)) <= 0);
    if (w === 1300 && (l === 'current' || l === 'radar')) await p.screenshot({ path: `${OUT}info311-${kind}-${l}-1300.png`, clip: { x: 0, y: 0, width: w, height: 900 } });
    if (w === 393 && l === 'current') await p.screenshot({ path: `${OUT}info311-${kind}-current-393.png`, clip: { x: 0, y: 0, width: w, height: 900 } });
  }
}

// Failures group, equal heights per row
for (const [l, w] of [['current', 1300], ['radar', 1300], ['pixel', 1300], ['current', 393], ['radar', 393], ['pixel', 393]]) {
  await p.setViewportSize({ width: w, height: 900 });
  for (const [kind, url, fails] of [['run', '/runs/8000001', true], ['job', '/runs/8000001/jobs/9000030', true], ['run', '/runs/8000002', false], ['job', '/runs/8000000/jobs/9000001', false]]) {
    await p.goto(`${base}${url}?layout=${l}&t=300&pause=1&tab=info`); await p.waitForSelector('[role="tablist"][aria-label^="How the job"]'); await p.waitForLoadState('networkidle'); await p.waitForTimeout(1300);
    const r = await p.evaluate(() => {
      const f = document.querySelector('.ds-sideframe');
      const titles = [...f.querySelectorAll('.ds-pane__title')].map(e => e.textContent.trim());
      const fail = [...f.querySelectorAll('.ds-pane')].find(e => /^Failures/.test(e.querySelector('.ds-pane__title')?.textContent.trim() ?? ''));
      const rows = new Map(); for (const g of f.querySelectorAll('.ds-pane-columns > .ds-pane')) { const k = Math.round(g.getBoundingClientRect().top); rows.set(k, [...(rows.get(k) ?? []), g.getBoundingClientRect().height]); }
      const unequal = [...rows.values()].filter(h => h.length > 1 && Math.max(...h) - Math.min(...h) > 1).length;
      const over = [...f.querySelectorAll('*')].filter(e => { const b = e.getBoundingClientRect(); return b.width > 0 && b.right > f.getBoundingClientRect().right + 1; }).length;
      return { titles, hasFail: !!fail, text: fail?.innerText.replace(/\s+/g, ' ') ?? '', links: fail ? [...fail.querySelectorAll('a')].map(a => a.textContent.trim()) : [], unequal, over };
    });
    ok(`${l}@${w} ${kind} ${url.slice(-7)} Info: Failures ${fails ? 'shown' : 'absent'}`, r.hasFail === fails, r.text.slice(0, 160));
    if (fails) ok(`${l}@${w} ${kind} Failures: step link, error lines, no overflow`, r.links.some(x => /Step \d+ of/.test(x)) && /Error lines/.test(r.text) && r.over === 0, JSON.stringify(r.links));
    if (fails && kind === 'run') ok(`${l}@${w} run Failures: job link`, r.links.length >= 2);
    if (w === 1300) ok(`${l}@${w} ${kind} Info: equal heights per grid row`, r.unequal === 0, String(r.unequal));
    if (w === 1300 && fails && (l === 'current' || l === 'radar')) await p.screenshot({ path: `${OUT}info311f-${kind}-${l}-1300.png`, clip: { x: 0, y: 0, width: w, height: 1000 } });
  }
}

// alignment and plain error lines
for (const [l, w] of [['current', 1300], ['radar', 1300], ['current', 393]]) {
  await p.setViewportSize({ width: w, height: 900 });
  for (const [kind, url] of [['run', '/runs/8000001'], ['job', '/runs/8000001/jobs/9000030']]) {
    await p.goto(`${base}${url}?layout=${l}&t=300&pause=1&tab=info`); await p.waitForSelector('[role="tablist"][aria-label^="How the job"]'); await p.waitForLoadState('networkidle'); await p.waitForTimeout(1500);
    const r = await p.evaluate(() => {
      const f = document.querySelector('.ds-info-panel');
      const base = (el) => { const probe = document.createElement('span'); probe.style.cssText = 'display:inline-block;width:0;height:0;vertical-align:baseline'; el.prepend(probe); const y = probe.getBoundingClientRect().bottom; probe.remove(); return y; };
      const facts = [...f.querySelectorAll('.ds-inline-facts__name')].map(n => { const v = n.nextElementSibling; return { name: n.textContent.trim(), d: Math.abs(base(n) - base(v)), x: Math.round(v.getBoundingClientRect().left), grid: getComputedStyle(n.parentElement.parentElement).rowGap }; });
      const res = [...f.querySelectorAll('.ds-inline-facts__name')].find(n => /^(Result|Wall time vs job time|Jobs)$/.test(n.textContent.trim()))?.nextElementSibling;
      const err = [...f.querySelectorAll('.ds-inline-facts__name')].find(n => /^Error lines$/.test(n.textContent.trim()))?.nextElementSibling;
      const st = (e) => { if (!e) return null; const c = getComputedStyle(e.firstElementChild ?? e); return { fs: c.fontSize, fw: c.fontWeight, color: c.color, border: c.borderTopWidth, bg: c.backgroundColor }; };
      const ann = [...f.querySelectorAll('.ds-inline-facts__name')].find(n => /^Annotations$/.test(n.textContent.trim()))?.nextElementSibling;
      return { facts, res: st(res), err: st(err), annW: ann ? ann.scrollWidth <= ann.clientWidth + 1 : null };
    });
    const worst = Math.max(...r.facts.map(x => x.d));
    ok(`${l}@${w} ${kind} Info: label and value share a baseline (<= 1 px)`, worst <= 1, JSON.stringify(r.facts.filter(x => x.d > 1)));
    if (w === 1300) { const xs = new Set(r.facts.map(x => x.x)); ok(`${l}@${w} ${kind} Info: one value column x`, Math.max(...r.facts.map(x => x.x)) - Math.min(...r.facts.map(x => x.x)) <= 600 && xs.size <= 4, [...xs].join(',')); }
    ok(`${l}@${w} ${kind} Info: error lines look like other values`, r.err && r.res && r.err.fs === r.res.fs && r.err.border === '0px' && r.err.bg === 'rgba(0, 0, 0, 0)', JSON.stringify([r.res, r.err]));
    ok(`${l}@${w} ${kind} Info: Annotations row whole`, r.annW !== false);
    if (w === 1300 && (l === 'current' || l === 'radar')) await p.screenshot({ path: `${OUT}info-align-${kind}-${l}-1300.png`, clip: { x: 0, y: 0, width: w, height: 1000 } });
  }
}
for (const l of ['radar', 'current']) {
  await p.setViewportSize({ width: 1300, height: 900 }); await openRun(8000001, l);
  await p.screenshot({ path: `${OUT}run306-${l}-1300.png`, fullPage: true });
}
ok('no console errors', errs.length === 0, errs.slice(0, 3).join(' | '));
await b.close();

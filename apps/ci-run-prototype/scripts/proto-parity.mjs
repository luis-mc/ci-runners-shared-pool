// LOOK270: parity between the old prototype (window.__protoDump) and Themes as CSS (/themes-css/).
//   node scripts/proto-parity.mjs baseline [--base http://127.0.0.1:5291]   writes look269/baseline.json + old/ screenshots
//   node scripts/proto-parity.mjs compare  [--base ...]                      compares /themes-css/ to the baseline
// Exit code 1 on any difference. Output folder: <scratchpad>/look269 (override with --out).
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const worktree = resolve(here, '../../..');
const arg = (name, fallback) => {
  const i = process.argv.indexOf(`--${name}`);
  return i > 0 ? process.argv[i + 1] : fallback;
};
const mode = process.argv[2] ?? 'baseline';
const base = arg('base', 'http://127.0.0.1:5291');
const out = resolve(arg('out', resolve(worktree, '../look269')));
const pw = await import(
  pathToFileURL(
    resolve(
      worktree,
      'node_modules/.pnpm/playwright@1.65.1/node_modules/playwright/index.mjs',
    ),
  ).href
);

/** The moments dumped: name, query string. */
const MOMENTS = [
  ['t300', 't=300&pause=1'],
  ['burst', 'preset=burst&pause=1'],
];
const SHOTS = [
  ['runs', '/runs'],
  ['run777', '/runs/46929866464'],
  ['jobs', '/jobs'],
  ['machines', '/pool/machines'],
  ['doctor', '/doctor'],
  ['analytics', '/analytics'],
];

async function oldDump(browser, query) {
  const page = await browser.newPage({ viewport: { width: 1300, height: 900 } });
  await page.goto(`${base}/?${query}`, { waitUntil: 'networkidle' });
  await page.waitForFunction(() => typeof window.__protoDump === 'function', null, {
    timeout: 30000,
  });
  const dump = await page.evaluate(() => window.__protoDump());
  await page.close();
  return dump;
}

function flat(o, prefix = '', acc = {}) {
  for (const [k, v] of Object.entries(o ?? {})) {
    const key = prefix ? `${prefix}.${k}` : k;
    if (v && typeof v === 'object' && !Array.isArray(v)) flat(v, key, acc);
    else acc[key] = JSON.stringify(v);
  }
  return acc;
}

const browser = await pw.chromium.launch();
try {
  if (mode === 'baseline') {
    mkdirSync(resolve(out, 'old'), { recursive: true });
    const baseline = {};
    for (const [name, q] of MOMENTS) baseline[name] = await oldDump(browser, q);
    writeFileSync(resolve(out, 'baseline.json'), JSON.stringify(baseline, null, 2));
    const page = await browser.newPage({ viewport: { width: 1300, height: 900 } });
    for (const [name, path] of SHOTS) {
      await page.goto(`${base}${path}?t=300&pause=1`, { waitUntil: 'networkidle' });
      await page.waitForTimeout(600);
      await page.screenshot({ path: resolve(out, 'old', `${name}.png`), fullPage: true });
    }
    await page.close();
    console.log(`baseline written to ${out}`);
  } else if (mode === 'compare') {
    const baseline = JSON.parse(readFileSync(resolve(out, 'baseline.json'), 'utf8'));
    const { compareNew, EXPECTED_DOM } = await import(
      pathToFileURL(resolve(here, 'proto-parity-new.mjs')).href
    );
    let diffs = 0;
    const report = {};
    for (const [name, q] of MOMENTS) {
      const b0 = structuredClone(baseline[name]);
      // The API names a runner `<machine>-<kind>-<n>`; the prototype adds GitHub's `-r<id>`.
      if (b0.named.gameRoomPC)
        b0.named.gameRoomPC.runners = b0.named.gameRoomPC.runners.map((r) =>
          r.replace(/-r\d+$/, ''),
        );
      const want = flat({ ...b0, unanswered: [], dom: EXPECTED_DOM, pageErrors: [] });
      const got = flat(await compareNew(browser, base, q, baseline[name]));
      const d = [];
      for (const k of new Set([...Object.keys(want), ...Object.keys(got)]))
        if (want[k] !== got[k]) d.push({ key: k, old: want[k], now: got[k] });
      report[name] = { checked: Object.keys(want).length, diffs: d };
      diffs += d.length;
      console.log(`${name}: ${Object.keys(want).length} values, ${d.length} differ`);
      for (const x of d) console.log(`  ${x.key}: old ${x.old} / now ${x.now}`);
    }
    writeFileSync(resolve(out, 'compare.json'), JSON.stringify(report, null, 2));
    if (diffs) process.exitCode = 1;
  } else throw new Error(`unknown mode ${mode}`);
} finally {
  await browser.close();
}

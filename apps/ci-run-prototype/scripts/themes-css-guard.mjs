// LOOK240 guard (owner decision D442): a Theme never changes the content of a page. For a few console routes it loads
// the Themes as CSS section under every layout, switches through every colour scheme with the section's own selects,
// and asserts that (1) the console's text, (2) its element tree (tags, classes, roles, selected state) and (3) the set
// of view tabs are identical in every layout x scheme, and that (4) no stylesheet on the page puts letters in `content:`.
// Run: pnpm --filter ci-run-prototype themes-guard  (starts its own Vite dev server on port 5291; needs Playwright).
import { chromium } from '@playwright/test';
import { createServer } from 'vite';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

const APP = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const LAYOUTS = [
  'current',
  'radar',
  'bulletin',
  'phosphor',
  'neon',
  'gates',
  'prompt',
  'mission',
  'pixel',
  'sheet',
];
const ROUTES = [
  '/',
  '/jobs',
  '/jobs?view=radar',
  '/jobs?view=board',
  '/runs/100',
  '/pool/machines',
  '/doctor',
];

const server = await createServer({
  root: APP,
  configFile: resolve(APP, 'vite.config.ts'),
  server: { port: 5291, strictPort: true, host: '127.0.0.1' },
  logLevel: 'error',
});
await server.listen();
const BASE = 'http://127.0.0.1:5291/themes-css/';

const browser = await chromium.launch(
  process.env.E2E_CHROMIUM_PATH ? { executablePath: process.env.E2E_CHROMIUM_PATH } : {},
);
const page = await browser.newPage({ viewport: { width: 1300, height: 900 } });
const problems = [];
let checks = 0;

/** What must not change: the text (digits folded, the clock ticks), the element tree and the view tabs. */
const snapshot = () =>
  page.evaluate(() => {
    const root = document.querySelector('[data-tc-console]');
    if (!root) return null;
    // The DOM's own text (not innerText, which shows CSS text-transform), each text node apart. Digits are folded and
    // a run of durations ("3 min 2 s") is one mark: the live clock ticks between two loads.
    const nodes = [];
    const tw = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    while (tw.nextNode()) nodes.push(tw.currentNode.nodeValue);
    const text = nodes
      .join(' ')
      .replace(/\s+/g, ' ')
      .replace(/\d+/g, '#')
      .replace(/(#\s?(d|h|min|s|ms)\b[ ,]*)+/g, 'T ')
      .trim();
    const tree = [];
    const walk = (el, d) => {
      const cls =
        typeof el.className === 'string'
          ? el.className.trim().split(/\s+/).sort().join('.')
          : '';
      const sel =
        el.getAttribute('aria-selected') ?? el.getAttribute('aria-current') ?? '';
      tree.push(`${d}:${el.tagName}.${cls}[${el.getAttribute('role') ?? ''}${sel}]`);
      for (const c of el.children) walk(c, d + 1);
    };
    walk(root, 0);
    const tabs = [...root.querySelectorAll('[role="tab"]')].map((t) =>
      t.textContent.trim(),
    );
    return { text, tree: tree.join('\n'), tabs: tabs.join('|') };
  });

const settle = async () => {
  await page.waitForSelector('[data-tc-console] .ds-page', { timeout: 20000 });
  await page.waitForFunction(
    () =>
      !/Loading/.test(
        document.querySelector('[data-tc-console]')?.innerText ?? 'Loading',
      ),
    null,
    { timeout: 20000 },
  );
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(1200);
};

/** The letters any `content:` of the page's stylesheets puts on screen (escapes decoded). */
const contentWords = () =>
  page.evaluate(() => {
    const out = [];
    const visit = (rules) => {
      for (const r of rules) {
        if (r.cssRules) visit(r.cssRules);
        const v = r.style?.getPropertyValue('content');
        if (!v) continue;
        const strings = [...v.matchAll(/(["'])((?:\\.|(?!\1).)*)\1/g)].map((m) =>
          m[2].replace(/\\([0-9a-fA-F]{1,6})\s?/g, (_, h) =>
            String.fromCodePoint(parseInt(h, 16)),
          ),
        );
        if (strings.some((s) => /\p{L}/u.test(s)))
          out.push(`${r.selectorText} { content: ${v} }`);
      }
    };
    for (const s of document.styleSheets) {
      try {
        visit(s.cssRules);
      } catch {
        // a cross-origin sheet: none on this page
      }
    }
    return out;
  });

for (const route of ROUTES) {
  let first;
  for (const layout of LAYOUTS) {
    await page.goto(`${BASE}?layout=${layout}&page=${encodeURIComponent(route)}`);
    await settle();
    const options = await page
      .locator('[data-tc-switch] select')
      .nth(1)
      .locator('option')
      .evaluateAll((os) => os.map((o) => o.value));
    for (const scheme of options) {
      await page.locator('[data-tc-switch] select').nth(1).selectOption(scheme);
      const attrs = await page.evaluate(() => [
        document.documentElement.getAttribute('data-layout'),
        document.documentElement.getAttribute('data-scheme'),
      ]);
      if (attrs[0] !== layout || attrs[1] !== scheme)
        problems.push(
          `${route}: the root says ${attrs.join(' + ')}, not ${layout} + ${scheme}`,
        );
      const s = await snapshot();
      checks += 1;
      if (!first) {
        first = { ...s, at: `${layout} + ${scheme}` };
        continue;
      }
      for (const k of ['tabs', 'tree', 'text'])
        if (s[k] !== first[k]) {
          const a = first[k].split(k === 'tree' ? '\n' : ' ');
          const b = s[k].split(k === 'tree' ? '\n' : ' ');
          const i = a.findIndex((x, n) => x !== b[n]);
          problems.push(
            `${route}: ${k} differs between ${first.at} and ${layout} + ${scheme} near "${a.slice(Math.max(0, i - 3), i + 3).join(' ')}" vs "${b.slice(Math.max(0, i - 3), i + 3).join(' ')}"`,
          );
        }
    }
  }
  console.log(`${route}: ${first?.tabs ? `tabs ${first.tabs}` : 'no tabs'}`);
}

const words = await contentWords();
for (const w of words) problems.push(`content with letters: ${w}`);

await browser.close();
await server.close();
if (problems.length) {
  console.error(`FAIL: ${problems.length} problem(s) in ${checks} theme checks`);
  const seen = new Set();
  for (const p of problems) {
    const kind = p.replace(/ and [a-z]+ \+ [a-z-]+ near.*/, '');
    if (seen.has(kind)) continue;
    seen.add(kind);
    console.error(`  ${p}`);
  }
  process.exit(1);
}
console.log(
  `PASS: ${checks} theme checks (${ROUTES.length} routes x ${LAYOUTS.length} layouts x every scheme), no content with letters`,
);

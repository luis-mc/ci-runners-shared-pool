// LOOK128 (port T3): the parity runner. For every entry of the table (`presets.ts`) it opens the review prototype
// and the console at the same address, layout, preset and width, takes one screenshot of each and writes a result
// file; `report.ts` then builds the side-by-side page and the difference list. A console page that does not exist
// yet is "missing", not failed. Run it with Playwright: `pnpm exec playwright test -c scripts/design/parity/playwright.config.ts`
// (the workflow `parity.yml` does), or let `e2e/tests/web-console/parity.spec.ts` call `registerParity`.
//   PARITY_PROTO_URL    the served prototype        (default http://127.0.0.1:5290)
//   PARITY_CONSOLE_URL  the served console build    (default http://127.0.0.1:4173)
//   PARITY_SCOPE        radar,terminal,bulletin,smoke,themes (default: all but themes, the LOOK260 scope)
//   PARITY_PAGES        a regular expression on the page id (default every page)
//   PARITY_SIDES        `both` or `proto` (the prototype alone proves its side)
//   PARITY_OUT          the output folder (default parity-out)
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Page, TestType } from '@playwright/test';
import { signedIn } from '../../../e2e/tests/web-console/fixtures';
import { insightsApi } from '../../../e2e/tests/web-console/insights-fixtures';
import { jobsAndDoctor } from '../../../e2e/tests/web-console/jobs-doctor-fixtures';
import { protoData } from '../../../e2e/tests/web-console/proto-data';
import { protoDataR2 } from '../../../e2e/tests/web-console/proto-data-r2';
import { installReview, reviewApi } from '../../../e2e/tests/web-console/review-fixtures';
import { entries, type ParityEntry, type Scope, type Step } from './presets';

export type PairStatus = 'ok' | 'missing' | 'proto-failed' | 'console-failed';

export interface PairResult {
  id: string;
  page: string;
  area: string;
  layout: string;
  preset: string;
  range: string | null;
  width: number;
  scope: Scope;
  protoUrl: string;
  consoleUrl: string;
  status: PairStatus;
  note: string;
  proto: string | null;
  console: string | null;
}

const env = (k: string, d: string) => process.env[k] ?? d;
export const OUT = env('PARITY_OUT', 'parity-out');
const PROTO = env('PARITY_PROTO_URL', 'http://127.0.0.1:5290');
const CONSOLE = env('PARITY_CONSOLE_URL', 'http://127.0.0.1:4173');
const SIDES = env('PARITY_SIDES', 'both');

export function selected(): ParityEntry[] {
  const scopes = env('PARITY_SCOPE', 'radar,terminal,bulletin,smoke')
    .split(',')
    .map((s) => s.trim()) as Scope[];
  const pages = new RegExp(env('PARITY_PAGES', '.'));
  return scopes.flatMap((s) => entries(s)).filter((e) => pages.test(e.page.id));
}

/** Does what a page needs before its screenshot: choose a range, press a button. Throws when the control is missing. */
async function doSteps(page: Page, steps: readonly Step[]): Promise<void> {
  for (const s of steps) {
    if (s.kind === 'range') {
      const label = {
        '24h': '24 h',
        '7d': '7 days',
        '14d': '14 days',
        '30d': '30 days',
        '90d': '90 days',
      }[s.range];
      const group = page.getByRole('group', { name: /Range for all of Analytics/ });
      const target = (await group.count()) ? group : page;
      // The console's first range is "1 day", not "24 h" (Q-A2): by design, so both words are the same control.
      const words = s.range === '24h' ? [label, '1 day'] : [label];
      const named = (n: string) =>
        target
          .getByRole('radio', { name: n, exact: true })
          .or(target.getByRole('button', { name: n, exact: true }));
      const control = words.map(named).reduce((a, b) => a.or(b));
      await control.first().click({ timeout: 4000 });
    } else if (s.kind === 'fold') {
      await page.getByText(new RegExp(s.summary)).first().click({ timeout: 4000 });
    } else {
      await page
        .getByRole('button', { name: new RegExp(s.name) })
        .first()
        .click({ timeout: 4000 });
    }
    await rest(page);
  }
}

/** Waits for the page to be at rest: network idle, fonts loaded, two frames, no animation. */
async function rest(page: Page): Promise<void> {
  await page.waitForLoadState('networkidle');
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
  await page.evaluate(
    () =>
      new Promise<void>((done) =>
        requestAnimationFrame(() => requestAnimationFrame(() => done())),
      ),
  );
}

async function openProto(page: Page, e: ParityEntry): Promise<void> {
  await page.setViewportSize({ width: e.width, height: e.height });
  await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' });
  await page.goto(`${PROTO}${e.protoUrl}`);
  await page.locator('h1').first().waitFor({ timeout: 15000 });
  await rest(page);
  // The prototype sends an address it does not know to Now: a wrong table entry must fail here, not pass as Now.
  const want = new URL(e.protoUrl, PROTO).pathname;
  const here = new URL(page.url()).pathname;
  // The Themes as CSS page keeps the console page in `?page=`, so its own path never changes.
  if (e.scope !== 'themes' && here !== want)
    throw new Error(`the prototype answered ${here} for ${want}`);
  await doSteps(page, e.steps);
}

/** The console with the prototype's pool, settings, audit log, Doctor problems and Analytics series answered by mocks. */
async function openConsole(page: Page, e: ParityEntry): Promise<'ok' | 'missing'> {
  const mock = reviewApi(insightsApi(jobsAndDoctor(signedIn())));
  protoData(mock);
  protoDataR2(mock, { preset: e.preset, range: e.range ?? '14d' });
  // The `themes` scope (LOOK260, D469): any layout in the default colours, set by the browser's mirror and the record.
  const themes = e.scope === 'themes';
  if (themes)
    await page.addInitScript(
      (look) => window.localStorage.setItem('crsp.look', look),
      JSON.stringify({ v: 2, layout: e.layout, theme: 'default' }),
    );
  mock.on('GET', '/api/v1/me/preferences', {
    layout: e.layout,
    theme: themes || e.layout === 'current' ? 'default' : `${e.layout}-default`,
    mode: 'dark',
    textSize: 100,
    graphs: 'blocks',
  });
  await installReview(page, mock);
  await page.setViewportSize({ width: e.width, height: e.height });
  await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' });
  await page.goto(`${CONSOLE}${e.consoleUrl}`);
  await page.locator('main').first().waitFor({ timeout: 15000 });
  await rest(page);
  // A page the console does not have yet: its not-found page, or a redirect away from the address.
  const gone = await page
    .getByRole('heading', { level: 1, name: 'Page not found' })
    .count();
  const here = new URL(page.url());
  const want = new URL(e.consoleUrl, CONSOLE);
  if (gone || here.pathname !== want.pathname) return 'missing';
  await doSteps(page, e.steps);
  return 'ok';
}

const png = (id: string, side: 'proto' | 'console') => join('pairs', `${id}.${side}.png`);

async function shoot(page: Page, file: string): Promise<void> {
  await page.screenshot({
    path: join(OUT, file),
    fullPage: true,
    animations: 'disabled',
  });
}

/** Registers one test per entry; each writes `<OUT>/results/<id>.json`. */
export function registerParity(test: TestType<any, any>): void {
  const list = selected();
  mkdirSync(join(OUT, 'results'), { recursive: true });
  mkdirSync(join(OUT, 'pairs'), { recursive: true });
  for (const e of list) {
    test(`${e.scope} ${e.id}`, async ({ browser }) => {
      const result: PairResult = {
        id: e.id,
        page: e.page.id,
        area: e.page.area,
        layout: e.layout,
        preset: e.preset,
        range: e.range,
        width: e.width,
        scope: e.scope,
        protoUrl: e.protoUrl,
        consoleUrl: e.consoleUrl,
        status: 'ok',
        note: '',
        proto: null,
        console: null,
      };
      const ctx = () =>
        browser.newContext({ ignoreHTTPSErrors: true, deviceScaleFactor: 1 });
      const a = await ctx();
      try {
        const page = await a.newPage();
        await openProto(page, e);
        await shoot(page, png(e.id, 'proto'));
        result.proto = png(e.id, 'proto');
      } catch (err) {
        result.status = 'proto-failed';
        result.note =
          String((err as Error).message).split('\n')[0] ??
          'the prototype page did not open';
      } finally {
        await a.close();
      }
      if (SIDES !== 'both') result.note = 'Prototype side only (PARITY_SIDES=proto).';
      if (SIDES === 'both' && result.status === 'ok') {
        const b = await ctx();
        try {
          const page = await b.newPage();
          const opened = await openConsole(page, e);
          await shoot(page, png(e.id, 'console'));
          result.console = png(e.id, 'console');
          if (opened === 'missing') {
            result.status = 'missing';
            result.note = 'The console has no page at this address yet.';
          }
        } catch (err) {
          const text = String((err as Error).message).split('\n')[0] ?? '';
          // A control the page lacks (a range bar, a button) is a page the console has not built yet.
          const missing = /locator\.click|waiting for (getBy|locator)/.test(text);
          result.status = missing ? 'missing' : 'console-failed';
          result.note = missing
            ? `The console lacks a control the prototype page has: ${text}`
            : text;
        } finally {
          await b.close();
        }
      }
      writeFileSync(
        join(OUT, 'results', `${e.id}.json`),
        `${JSON.stringify(result, null, 1)}\n`,
      );
      // `missing` is a finding, not a failure; only a prototype that does not open or a console that errors fails.
      if (result.status === 'proto-failed' || result.status === 'console-failed')
        throw new Error(`${e.id}: ${result.note}`);
    });
  }
}

// Shared parts of the UX guard specs (CRSP164): open any console route in a state, theme and width, and measure
// the DOM facts the design-system rules name. Every measure runs in the page and returns plain problem lines;
// a spec asserts the list is empty. No screenshots.
import type { Locator, Page } from '@playwright/test';
import { failure, machine, repository, runner, signedIn, type Mock } from './fixtures';
import { compareRead } from './analytics-fixtures';
import { insightsApi } from './insights-fixtures';
import { jobsAndDoctor } from './jobs-doctor-fixtures';
import type { ConsoleRoute } from './routes';
import {
  rowActionWords,
  rowActionWordsMeasure,
  TEXT_MEASURES,
  VISIBLE,
} from './ux-measure-source';

export const WIDTHS = [
  { width: 360, height: 780 },
  { width: 393, height: 852 },
  { width: 1300, height: 900 },
  { width: 1800, height: 1000 },
] as const;
export const MODES = ['dark', 'light'] as const;
export type Mode = (typeof MODES)[number];
/** `stress` is the data state with the stress data set (see `stressData`): long names, failed and offline machines. `loading` never answers a data call, so the page stays in its loading state. */
export type ScreenState = 'data' | 'empty' | 'failed' | 'stress' | 'loading';
/** The widths the text measures (LOOK35) run at: phone, large phone, desktop. */
export const TEXT_WIDTHS = WIDTHS.filter((w) => w.width !== 1800);

const SESSION = ['/api/v1/me', '/api/v1/me/preferences', '/api/v1/events'];

/** The collections a list screen reads; "empty" answers them with no rows. */
const LISTS = [
  '/api/v1/machines',
  '/api/v1/runners',
  '/api/v1/images',
  '/api/v1/registry/images',
  '/api/v1/caches',
  '/api/v1/users',
  '/api/v1/jobs',
  '/api/v1/runs',
  '/api/v1/jobs/groups',
  '/api/v1/github/repositories',
  '/api/v1/doctor/findings',
];

const LONG_HOST = 'mac-studio-ci-runner-with-a-very-long-hostname-01.local';
const LONG_REASON =
  'no usable backend: docker is not running (cannot connect to the Docker daemon at unix:///var/run/docker.sock) and persistent is not allowed on this machine';
const STRESS_MACHINES = [
  machine(),
  machine({
    id: 'm2',
    name: 'GameRoomPC',
    os: 'windows',
    container_os: 'linux',
    slots_used: 3,
    load: {
      memory_pct: 91,
      cpu_pct: 88,
      memory_known: true,
      cpu_known: true,
      sampled_at: '2026-11-14T10:00:00Z',
      stale: false,
    },
  }),
  machine({
    id: 'm3',
    name: LONG_HOST,
    os: 'darwin',
    arch: 'arm64',
    state: 'drained',
    accepting: false,
    taking: { taking_jobs: false, reason: 'stopped' },
  }),
  machine({
    id: 'm4',
    name: 'offline-box',
    online: false,
    state: 'offline',
    last_seen_at: '2026-11-10T10:00:00Z',
  }),
  machine({ id: 'm5', name: 'controller-nuc', is_controller: true }),
  machine({
    id: 'm6',
    name: 'old-agent',
    recovery: {
      state: 'needs_recovery',
      reason: 'old_protocol',
      has: '0.1.0',
      needs: '0.3.0',
      since: '2026-11-14T08:00:00Z',
      armed: false,
    },
  }),
];
const STRESS_RUNNERS = [
  runner(),
  runner({
    id: 'r2',
    name: 'crsp-linux-2',
    state: 'busy',
    current_job: {
      id: 9,
      repository: 'octo/app',
      run_id: 1,
      run_attempt: 1,
      github_job_id: 1,
      job_name: 'e2e',
      labels: [],
      state: 'running',
    },
  }),
  runner({
    id: 'r3',
    name: 'crsp-linux-3',
    state: 'failed',
    failed_reason: LONG_REASON,
    reason: LONG_REASON,
  }),
  runner({ id: 'r4', name: 'crsp-win-1', os: 'windows', state: 'offline' }),
  runner({
    id: 'r5',
    name: 'crsp-eph-5',
    kind: 'ephemeral',
    backend: 'docker',
    isolation: 'container',
    keeps_state: false,
    state: 'idle',
    managed: false,
  }),
  runner({
    id: 'r6',
    name: 'crsp-mac-6',
    os: 'darwin',
    arch: 'arm64',
    state: 'idle',
    unclean_reason: 'The clean-up of the work folder failed: the folder is in use.',
  }),
  runner({
    id: 'r7',
    name: 'crsp-a-very-long-runner-name-for-the-wrapping-check-7',
    state: 'not_registered',
  }),
];
const MANY_POLICIES = repository({
  policy: {
    priority: 10,
    max_parallel_jobs: 2,
    allow_fork_pull_requests: false,
    labels: [
      'self-hosted',
      'linux',
      'x64',
      'gpu',
      'large-memory',
      'nightly',
      'release',
      'docker',
      'persistent',
      'cache-heavy',
      'long-running-integration-label',
      'arm64',
    ],
    runner_groups: [
      'default',
      'release-builders',
      'nightly',
      'gpu-pool',
      'long-group-name-for-the-wrapping-check',
    ],
  },
  variables: [
    { name: 'CRSP_RUNS_ON_LINUX', status: 'ok', value: '["self-hosted","linux","x64"]' },
    {
      name: 'CRSP_RUNS_ON_WINDOWS',
      status: 'wrong',
      value: '["self-hosted","windows","x64","very-long-label-that-goes-on"]',
    },
    { name: 'CRSP_RUNS_ON_MACOS', status: 'missing' },
    { name: 'RUNS_ON_LIGHT', status: 'not_managed', value: '["ubuntu-latest"]' },
  ],
});

/** The stress data set (LOOK35, RES21): six machines, seven runners, a repository with many policies. */
export function stressData(mock: Mock): Mock {
  mock.on('GET', '/api/v1/machines', { items: STRESS_MACHINES });
  mock.on('GET', '/api/v1/runners', { items: STRESS_RUNNERS });
  mock.on(
    'GET',
    '/api/v1/runners/:id',
    (_c: unknown, p: Record<string, string>) =>
      STRESS_RUNNERS.find((r) => r.id === p.id) ?? STRESS_RUNNERS[0],
  );
  mock.on(
    'GET',
    '/api/v1/machines/:id',
    (_c: unknown, p: Record<string, string>) =>
      STRESS_MACHINES.find((m) => m.id === p.id) ?? STRESS_MACHINES[0],
  );
  mock.on('GET', '/api/v1/overview', {
    machines: STRESS_MACHINES,
    queued_count: 4,
    running: [],
    last_event_id: '1',
  });
  mock.on('GET', '/api/v1/repositories/:id', MANY_POLICIES);
  mock.on('GET', '/api/v1/github/repositories', {
    stale: { stale: false },
    items: [
      MANY_POLICIES,
      repository({
        id: 8,
        full_name: 'octo/another-repository-with-a-long-name',
        name: 'another-repository-with-a-long-name',
      }),
    ],
  });
  return mock;
}

/** Opens a route with the mocked controller. `failed` answers every data call with a 500, `empty` has no rows. */
export async function openRoute(
  page: Page,
  route: Pick<ConsoleRoute, 'url' | 'signedOut'>,
  opts: {
    mode?: Mode;
    state?: ScreenState;
    themeName?: string;
    width?: number;
    /** CRSP491: the saved look of the user (the preferences record); the default is Terminal at 100 %. */
    look?: { layout?: string; theme?: string; textSize?: number };
  } = {},
): Promise<Mock> {
  const mode = opts.mode ?? 'dark';
  const state = opts.state ?? 'data';
  const mock = insightsApi(jobsAndDoctor(signedIn()));
  // Analytics > Compare reads its own endpoint; without it the data state was the could-not-load one.
  mock.on('GET', '/api/v1/compare', compareRead);
  // The checks of one commit (Pool > Now > Checks): one failed, one passed.
  mock.on('GET', '/api/v1/commits/:sha/checks', {
    sha: 'a1b2c3d4e5f6',
    repository: 'octo/app',
    message: 'Retry the upload',
    branch: 'feature/retry-loop',
    required_known: true,
    items: [
      { name: 'lint', state: 'passed', external: false, required: true, seconds: 30 },
      {
        name: 'test (node 24)',
        state: 'failed',
        external: false,
        required: true,
        note: '2 tests failed',
        run_id: 8141,
        job_id: 77,
        seconds: 125,
      },
    ],
  });
  mock.on('GET', '/api/v1/me/preferences', {
    layout: opts.look?.layout ?? process.env.E2E_LAYOUT ?? 'current',
    theme:
      opts.look?.theme ??
      (process.env.E2E_LAYOUT === 'bulletin' ? 'bulletin-default' : 'default'),
    mode,
    textSize: opts.look?.textSize ?? 100,
    graphs: 'blocks',
  });
  // The AWS machine page (CRSP884) reads the fleet: one running machine, id 1 as the sample route asks; none when empty.
  mock.on('GET', '/api/v1/aws/machines', {
    items:
      state === 'empty'
        ? []
        : [
            {
              id: '1',
              name: 'aws-linux-1',
              kind: 'cloud',
              region: 'eu-west-1',
              type: 'c7a.large',
              arch: 'x64',
              system: 'linux-x64',
              state: 'running',
              hourly_usd: 0.1027,
              instance: 'i-0123456789abcdef0',
              launched_at: '2027-01-01T09:00:00Z',
            },
          ],
    spent_usd: 0.41,
    monthly_usd: 20,
  });
  if (state === 'stress') stressData(mock);
  // CRSP934: the Repositories page reads the activity of its repositories. The route is registered after the
  // repository-by-id routes, which would take its path for an id.
  const activity = (items: unknown[]) => ({
    items,
    window_hours: 24,
    total: items.length,
    truncated: false,
    generated_at: '2026-11-14T10:00:00Z',
  });
  mock.on(
    'GET',
    '/api/v1/repositories/activity',
    activity([
      {
        repository_id: 7,
        repository: 'octo/app',
        state: 'active',
        runs_active: 1,
        runs_waiting: 0,
        jobs_running: 1,
        jobs_waiting: 2,
        jobs_finished: 4,
        jobs_failed: 1,
        last_runs: [
          {
            run_id: 5,
            attempt: 1,
            result: 'success',
            created_at: '2026-11-14T09:00:00Z',
          },
        ],
      },
    ]),
  );
  if (route.signedOut)
    mock.on('GET', '/api/v1/me', failure(401, 'unauthenticated', 'Sign in.'));
  if (state === 'empty') {
    for (const p of LISTS) mock.on('GET', p, { items: [], stale: { stale: false } });
    mock.on('GET', '/api/v1/machines/:id', failure(404, 'not_found', 'No such machine.'));
    mock.on(
      'GET',
      '/api/v1/repositories/:id',
      failure(404, 'not_found', 'No such repository.'),
    );
    mock.on('GET', '/api/v1/jobs/:id', failure(404, 'not_found', 'No such job.'));
    mock.on('GET', '/api/v1/runs/:id', failure(404, 'not_found', 'No such run.'));
    mock.on('GET', '/api/v1/repositories/activity', activity([]));
  }
  await mock.install(page);
  if (state === 'failed' || state === 'loading')
    await page.route('**/api/v1/**', (r) => {
      const path = new URL(r.request().url()).pathname;
      if (SESSION.includes(path)) return r.fallback();
      if (state === 'loading') return; // never answered: the loading state stays
      return r.fulfill({
        status: 500,
        json: {
          error: { code: 'internal', message: 'The controller could not answer.' },
        },
      });
    });
  await page.emulateMedia({ colorScheme: mode });
  await page.addInitScript(
    ([name, m]) => {
      try {
        if (name) window.localStorage.setItem('crsp.theme-name', name);
        window.localStorage.setItem('crsp.theme-mode', m as string);
      } catch {
        // storage blocked: the page keeps its default
      }
    },
    [opts.themeName ?? '', mode],
  );
  await page.setViewportSize({
    width: opts.width ?? 1300,
    height: WIDTHS.find((w) => w.width === (opts.width ?? 1300))?.height ?? 900,
  });
  await page.goto(route.url);
  await settle(page, mode, state === 'loading');
  return mock;
}

/** Waits for the page to be at rest, and puts the mode on pages that have no stored one (sign-in, first run). */
/** Waits until the page has drawn after a change (a resize, a click): two animation frames, no fixed time. */
export async function frames(page: Page): Promise<void> {
  await page.evaluate(
    () =>
      new Promise<void>((done) =>
        requestAnimationFrame(() => requestAnimationFrame(() => done())),
      ),
  );
}

/** The page's first level heading is on screen: the page has rendered its data (or its empty or failed words). */
export async function headingShown(page: Page): Promise<void> {
  await page.getByRole('heading', { level: 1 }).first().waitFor({ state: 'visible' });
}

/**
 * OPS131 (F5): waits for the page's own ready signal, `<html data-page-ready>` (apps/controller-console/src/api/pageReady.ts):
 * "true" once every first load has ended and no loading part is on the page. No network wait, no counting of frames.
 * A page in its loading state (`loading`, a data call that never answers) is at rest once it is drawn with its one
 * heading: the signal is there and the first level heading is shown.
 */
export async function pageReady(page: Page, loading = false): Promise<void> {
  if (loading) {
    await page.locator('html[data-page-ready]').waitFor({ state: 'attached' });
    await headingShown(page);
  } else
    await page.locator('html[data-page-ready="true"]').waitFor({ state: 'attached' });
}

export async function settle(page: Page, mode: Mode, loading = false): Promise<void> {
  await page.locator('main').first().waitFor();
  await pageReady(page, loading);
  await page.evaluate(
    (m) => document.documentElement.setAttribute('data-theme', m),
    mode,
  );
  await frames(page);
}

/**
 * OPS131 (F2), the shape of CRSP795: a scroll and the measure that depends on it happen in ONE page call. The helper
 * scrolls to a fraction of the page, then waits inside the page until the scroll position and the page height have not
 * changed for two drawn frames (a late row, image or font moves the end of the page and the browser clamps the
 * scroll), so what the same call measures next is the page at that place. `installScrollSettled` puts it on the page
 * once; `window.__crspScrollSettled(fraction)` is awaited at the top of the measuring `evaluate`.
 */
const SCROLL_SETTLED = `(() => {
  window.__crspScrollSettled = async (fraction) => {
    const root = document.documentElement;
    const target = () => Math.max(0, Math.round((root.scrollHeight - window.innerHeight) * fraction));
    const frame = () => new Promise((done) => requestAnimationFrame(() => done()));
    let still = 0;
    let last = '';
    window.scrollTo(0, target());
    while (still < 2) {
      await frame();
      const now = window.scrollY + ',' + root.scrollHeight + ',' + window.innerHeight;
      if (window.scrollY === target() && now === last) still += 1;
      else {
        still = 0;
        window.scrollTo(0, target());
      }
      last = now;
    }
  };
})()`;

export async function installScrollSettled(page: Page): Promise<void> {
  await page.evaluate(SCROLL_SETTLED);
}

/** The window as the measuring `evaluate` sees it after `installScrollSettled`. */
export type ScrollWindow = Window & {
  __crspScrollSettled: (fraction: number) => Promise<void>;
};

/**
 * D430 (CRSP753), UX-93: a part may declare an invisible hit box (an absolute ::before or ::after that takes presses)
 * reaching past its painted box, as the compact view tab does. The box is no content: it widens scrollWidth, but
 * nothing is cut or scrolls. `sideOverflow(e)` is true when e's own content (its text and child boxes) is wider than
 * the box that shows it, with such hit boxes left out.
 */
const SIDE_OVERFLOW = `const hitBox = (e) => ['::before', '::after'].some((p) => { const cs = getComputedStyle(e, p); return cs.content !== 'none' && cs.content !== 'normal' && cs.display !== 'none' && (cs.position === 'absolute' || cs.position === 'fixed') && cs.pointerEvents !== 'none' && cs.visibility !== 'hidden'; });
    const sideOverflow = (e) => {
      if (!(e.scrollWidth > e.clientWidth + 1 && e.clientWidth > 0)) return false;
      if (!hitBox(e) && !Array.from(e.querySelectorAll('*')).some(hitBox)) return true;
      const r = e.getBoundingClientRect(); const s = getComputedStyle(e);
      const left = r.left + parseFloat(s.borderLeftWidth), right = left + e.clientWidth;
      const rg = document.createRange(); rg.selectNodeContents(e); const c = rg.getBoundingClientRect();
      return c.width > 0 && (c.right > right + 1 || c.left < left - 1);
    };`;

/** The measures. Each is a function body run in the page; it returns a list of problem lines. */
const MEASURES = {
  ...TEXT_MEASURES,
  rowActionWords: rowActionWordsMeasure(rowActionWords()),
  /**
   * UX-49, UX-72 (CRSP495): a table fits its pane and nothing in it is clipped. No table, table frame or pane is wider
   * inside than it shows (scrollWidth over clientWidth), no cell holds more than it shows, and no button or link of a
   * row is cut by the right or left edge of its pane.
   */
  tableFit: `${VISIBLE}
    const bad = [];
    for (const t of document.querySelectorAll('main table')) {
      if (!visible(t)) continue;
      const name = (t.querySelector('caption')?.textContent || 'table').trim();
      const boxes = [t, t.closest('.ds-table-frame'), t.closest('.ds-pane')].filter(Boolean);
      for (const b of boxes)
        if (b.scrollWidth > b.clientWidth + 1) bad.push(name + ': ' + (b === t ? 'table' : b.className.split(' ')[0]) + ' is wider than it shows (' + b.scrollWidth + ' px in ' + b.clientWidth + ' px)');
      const pane = t.closest('.ds-pane') || t.closest('.ds-table-frame') || t;
      const pr = pane.getBoundingClientRect();
      const ps = getComputedStyle(pane);
      const left = pr.left + parseFloat(ps.paddingLeft) - 1;
      const right = pr.right - parseFloat(ps.paddingRight) + 1;
      for (const c of t.querySelectorAll('tbody td')) {
        if (!visible(c)) continue;
        if (c.scrollWidth > c.clientWidth + 1) bad.push(name + ': a ' + (c.getAttribute('data-label') || 'cell') + ' cell holds more than it shows (' + c.scrollWidth + ' px in ' + c.clientWidth + ' px)');
      }
      for (const a of t.querySelectorAll('tbody button, tbody a[role=button]')) {
        if (!visible(a)) continue;
        const r = a.getBoundingClientRect();
        if (r.right > right || r.left < left) bad.push(name + ': the button ' + (a.textContent || '').trim() + ' is cut by its pane (' + Math.round(r.left) + ' to ' + Math.round(r.right) + ' px in ' + Math.round(left) + ' to ' + Math.round(right) + ' px)');
      }
    }
    return bad;`,
  /** UX-16: every control has a hit area of at least 44 by 44 px. */
  touch: `${VISIBLE}
    const sel = 'a[href], button, input:not([type=hidden]), select, textarea, summary, [role=button], [role=tab], [role=menuitem], [role=checkbox], [role=switch], [role=radio], [role=option]';
    const bad = [];
    for (const e of document.querySelectorAll(sel)) {
      if (!visible(e)) continue;
      let box = e;
      if (e.matches('input[type=checkbox], input[type=radio]')) { const l = e.closest('label'); if (l && visible(l)) box = l; }
      const r = box.getBoundingClientRect();
      if (r.width <= 2 && r.height <= 2) continue; // a skip link or a hidden control
      let w = r.width, h = r.height;
      // UX-16, UX-93, D396: a part may declare its hit area as an invisible positioned ::before or ::after box (the
      // ? term-help word, the 28 px compact chip whose box is 44 px tall). The hit area is the larger of the painted
      // box and that declared box; the painted look is never grown to pass.
      for (const p of ['::before', '::after']) {
        const cs = getComputedStyle(box, p);
        if (cs.content === 'none' || cs.content === 'normal' || cs.display === 'none') continue;
        if (cs.position !== 'absolute' && cs.position !== 'fixed') continue;
        if (cs.pointerEvents === 'none' || cs.visibility === 'hidden') continue; // a box that takes no press is no hit area
        w = Math.max(w, parseFloat(cs.width) || 0); h = Math.max(h, parseFloat(cs.height) || 0);
      }
      if (w < 43.5 || h < 43.5) bad.push(label(e) + ' is ' + Math.round(w) + 'x' + Math.round(h) + ' px');
    }
    return bad;`,
  /** UX-4: one primary button on the screen (a screen that offers an action has exactly one). The tabs and
   *  segmented switches that switch the section, the filter chips, the sort buttons of a table head, the row buttons of a table, the boxes of the job path (they jump to a card), the bars of the slot timeline (component 77: they open a job, like a row button) and the ? term-help buttons (component 66) and the rows of a row list (component 109, UX-112: a row opens its own page; CRSP636) and the choices of a choice group that saves at once (radio groups, the Layout picker cards of component 94; UX-71: no action bar, so no primary), the phone Sort of a table (LOOK223: the table head's sort moved out, D427) and the live mark of a page header's title line (LOOK222: a status, not an action, D429) and the controls of the setting rows (LOOK428, D772, D791: a switch, Use the default and a row menu each save at once or open a page of their own, so the pool settings have no bar and no primary) and the Hide x of a note (component 230: it closes the note) are not the screen's actions. LOOK481 (D623, D770, D771, D816): a resource page whose actions are the menu on its title row (the machine page: Restart the agent, Remove from the pool; every change saves at once, so there is no bar) or the Runner actions section of the runner page's Overview (Pause, Drain, Remove; its one primary is Save on the Settings tab) needs no primary; this names those two places only. LOOK350 (D583): a view page, whose only actions are view controls (the Runs | Jobs switch, the filters, the Failed toggle, Full screen), needs no primary; the run and job pages make Re-run their primary. */
  primary: `${VISIBLE}
    // CRSP741 (D360): the docs layout body is prose; its buttons only open pages, so it is not judged here.
    const inDocs = (e) => !!e.closest('.ds-docs__body');
    const all = Array.from(document.querySelectorAll('[data-primary], button[data-kind=primary], a[data-button][data-kind=primary]')).filter((e) => visible(e) && !inDocs(e));
    const names = all.map(label);
    const hasActions = Array.from(document.querySelectorAll('main button, main a[data-button]')).some((e) => visible(e) && !inDocs(e) && !e.closest('[role=tablist], .ds-docs__menu-button, .ds-segmented, .ds-chips, .ds-filter-bar, .ds-jobpath, .ds-timeline, [role=radiogroup], [role=radio], .ds-layout-card, table, [role=table], [role=row], [data-list-row], .ds-table-sort, .ds-page-header__live, .ds-message__dismiss, .ds-view-frame__button, .rdr-stage__full, .rdr-pausectl button, .rdr-gates button, .ds-pooltree__pick, .ds-pooltree__twist, .ds-pooltree__foldbtn, .ds-setting-rows, .ds-page-header .ds-usermenu, section.ds-pane[aria-label="Runner actions"]') && !e.hasAttribute('data-term-help'));
    if (names.length > 1) return ['more than one primary: ' + names.join(' | ')];
    if (names.length === 0 && hasActions) return ['no primary button although the screen has actions'];
    return [];`,
  /** UX-17: exactly one visible h1. */
  h1: `${VISIBLE}
    const h = Array.from(document.querySelectorAll('h1')).filter(visible);
    return h.length === 1 ? [] : ['found ' + h.length + ' h1: ' + h.map(label).join(' | ')];`,
  /** UX-12: where rows can be ticked, Select all N and Clear are in the toolbar. */
  selectAll: `${VISIBLE}
    const ticks = Array.from(document.querySelectorAll('main tbody input[type=checkbox], main [role=row] input[type=checkbox], main li input[type=checkbox]')).filter((e) => e.getClientRects().length > 0);
    if (ticks.length === 0) return [];
    const buttons = Array.from(document.querySelectorAll('main button')).filter(visible).map((b) => (b.textContent || '').trim());
    const out = [];
    if (!buttons.some((t) => /^Select all \\d+/.test(t))) out.push('rows can be ticked but there is no "Select all N" button');
    if (!buttons.some((t) => t === 'Clear')) out.push('rows can be ticked but there is no "Clear" button');
    return out;`,
  /** UX-15, UX-49: nothing in a nav, a menu or a tab row scrolls sideways. */
  navScroll: `${VISIBLE}
    ${SIDE_OVERFLOW}
    const bad = [];
    const roots = document.querySelectorAll('nav, [role=menu], [role=menubar], [role=tablist], .ds-topmenu, .ds-tabs, .ds-popover');
    const seen = new Set();
    for (const root of roots) {
      for (const e of [root, ...root.querySelectorAll('*')]) {
        if (seen.has(e) || !visible(e)) continue;
        seen.add(e);
        if (sideOverflow(e)) bad.push(label(e) + ' scrolls sideways (' + e.scrollWidth + ' px in ' + e.clientWidth + ' px)');
      }
    }
    return bad;`,
  /** UX-49 (LOOK29), UX-97: nothing shows a horizontal scroll bar: the page does not overflow, and no box that scrolls (overflow auto or scroll) has more width than it shows, unless it is an HScroll area whose native bar is hidden (scrollbar-width none) and whose text track stands under it. */
  noScrollbar: `${VISIBLE}
    const bad = [];
    const de = document.documentElement;
    if (de.scrollWidth > de.clientWidth) bad.push('the page scrolls sideways (' + de.scrollWidth + ' px in ' + de.clientWidth + ' px)');
    for (const e of document.querySelectorAll('body *')) {
      if (e.matches('input, textarea, select, option, svg, svg *') || !visible(e)) continue;
      const s = getComputedStyle(e);
      if (e.matches('.ds-hscroll__box') && s.scrollbarWidth === 'none') continue;
      if ((s.overflowX === 'auto' || s.overflowX === 'scroll') && e.scrollWidth > e.clientWidth + 1) bad.push(label(e) + ' has a horizontal scroll bar (' + e.scrollWidth + ' px in ' + e.clientWidth + ' px)');
    }
    return bad;`,
  /** UX-69 (A1): header, menu, main, banner and key-hint frames share one left and right edge, within 1 px. */
  frameEdges: `${VISIBLE}
    const bands = Array.from(document.querySelectorAll('[data-frame-band]')).filter(visible);
    if (bands.length === 0) return document.querySelector('header.ds-header') ? ['no frame band found'] : []; // a signed-out page has no frame
    const edge = (e) => { const r = e.getBoundingClientRect(); const s = getComputedStyle(e); return [r.left + parseFloat(s.paddingLeft), r.right - parseFloat(s.paddingRight)]; };
    const [l0, r0] = edge(bands[0]);
    const bad = [];
    for (const b of bands.slice(1)) {
      const [l, r] = edge(b);
      if (Math.abs(l - l0) > 1 || Math.abs(r - r0) > 1) bad.push(label(b) + ' edges ' + Math.round(l) + '-' + Math.round(r) + ' differ from ' + Math.round(l0) + '-' + Math.round(r0));
    }
    return bad;`,
  /** UX-69 (LOOK9): on a signed-in page the title, the first menu item and the page content share the frame's left edge, and the content fills the frame to its right edge, within 1 px. The sign-in frame is narrow and has no header. */
  pageEdges: `${VISIBLE}
    const title = document.querySelector('.ds-header__product');
    const first = document.querySelector('.ds-topmenu__link');
    const main = document.querySelector('main');
    if (!title || !main) return [];
    const content = Array.from(main.children).filter(visible);
    if (content.length === 0) return [];
    const textLeft = (e) => { const r = document.createRange(); r.selectNodeContents(e); const b = r.getBoundingClientRect(); return b.width > 0 ? b.left : e.getBoundingClientRect().left; };
    const mp = getComputedStyle(main);
    const mr = main.getBoundingClientRect();
    const frameL = mr.left + parseFloat(mp.paddingLeft);
    const frameR = mr.right - parseFloat(mp.paddingRight);
    const bad = [];
    const tl = textLeft(title);
    if (Math.abs(tl - frameL) > 1) bad.push('title starts at ' + Math.round(tl) + ' but the frame at ' + Math.round(frameL));
    if (first) { const fl = first.getBoundingClientRect().left; if (Math.abs(fl - tl) > 1) bad.push('first menu item starts at ' + fl.toFixed(1) + ' but the title at ' + tl.toFixed(1)); }
    for (const c of content) {
      const r = c.getBoundingClientRect();
      if (Math.abs(r.left - frameL) > 1) bad.push(label(c) + ' starts at ' + Math.round(r.left) + ' but the frame at ' + Math.round(frameL));
      if (Math.abs(r.right - frameR) > 1) bad.push(label(c) + ' ends at ' + Math.round(r.right) + ' but the frame at ' + Math.round(frameR));
    }
    return bad;`,
  /** UX-69 (LOOK36): the phone's Menu button, the first label of every tab row and the page title share the frame's left edge, and no tab label is cut or wrapped inside itself. A label starts where the page starts, not one tab padding further in. */
  tabEdges: `${VISIBLE}
    ${SIDE_OVERFLOW}
    const main = document.querySelector('main');
    if (!main) return [];
    const mp = getComputedStyle(main);
    const frameL = main.getBoundingClientRect().left + parseFloat(mp.paddingLeft);
    const textLeft = (e) => { const r = document.createRange(); r.selectNodeContents(e); const b = r.getBoundingClientRect(); return b.width > 0 ? b.left : e.getBoundingClientRect().left; };
    const bad = [];
    const toggle = Array.from(document.querySelectorAll('header ~ * button, header ~ button')).filter(visible).find((b) => /^(Menu:|Close the menu)/.test((b.textContent || '').trim()));
    if (toggle) {
      const l = toggle.getBoundingClientRect().left;
      if (Math.abs(l - frameL) > 1) bad.push('the Menu button box starts at ' + l.toFixed(1) + ' but the frame at ' + frameL.toFixed(1));
    }
    for (const list of document.querySelectorAll('[role=tablist]')) {
      if (!visible(list)) continue;
      const lr = list.getBoundingClientRect();
      const tabs = Array.from(list.querySelectorAll('[role=tab]')).filter(visible);
      const rows = new Map();
      for (const t of tabs) { const top = Math.round(t.getBoundingClientRect().top); if (!rows.has(top)) rows.set(top, t); }
      for (const t of rows.values()) {
        const l = textLeft(t);
        if (Math.abs(l - frameL) > 1) bad.push('tab "' + (t.textContent || '').trim() + '" starts a row at ' + l.toFixed(1) + ' but the frame at ' + frameL.toFixed(1));
      }
      for (const t of tabs) {
        const r = t.getBoundingClientRect();
        const name = '"' + (t.textContent || '').trim() + '"';
        if (r.right > lr.right + 1 || r.left < lr.left - 1) bad.push('tab ' + name + ' is cut by the tab row (' + Math.round(r.left) + '-' + Math.round(r.right) + ' in ' + Math.round(lr.left) + '-' + Math.round(lr.right) + ')');
        const tops = new Set();
        const rg = document.createRange(); rg.selectNodeContents(t);
        for (const x of rg.getClientRects()) tops.add(Math.round(x.top));
        if (tops.size > 1) bad.push('tab ' + name + ' wraps onto ' + tops.size + ' lines');
        if (sideOverflow(t)) bad.push('tab ' + name + ' is wider than its box');
      }
      const h1 = document.querySelector('main h1');
      if (h1 && visible(h1)) {
        const hl = textLeft(h1);
        if (tabs[0] && Math.abs(hl - textLeft(tabs[0])) > 1) bad.push('the title starts at ' + hl.toFixed(1) + ' but the first tab at ' + textLeft(tabs[0]).toFixed(1));
      }
    }
    return bad;`,
  /** UX-69 (LOOK36, tokens spacing): the block under a tab row (the page title, a pane, a table) is one page gap (--ds-space-5) below it. The gap rule of dom-layout judges the children of one group, and a tab row that sits in its own page has no sibling there, so this measures what is under it. */
  tabGap: `${VISIBLE}
    const probe = document.createElement('i');
    probe.style.cssText = 'position:absolute;visibility:hidden;width:0;height:0;padding-left:var(--ds-space-5)';
    document.body.appendChild(probe);
    const want = parseFloat(getComputedStyle(probe).paddingLeft) || 0;
    probe.remove();
    const bad = [];
    for (const list of document.querySelectorAll('[role=tablist]')) {
      if (!visible(list)) continue;
      const lr = list.getBoundingClientRect();
      let next = null;
      for (const e of document.querySelectorAll('main h1, main h2, main .ds-pane, main .ds-page-header, main .ds-breadcrumbs, main table, main form, main p, main .ds-state')) {
        if (!visible(e) || list.contains(e) || e.contains(list) || e.closest('.ds-action-bar') || (e.matches('h2') && e.closest('.ds-pane'))) continue; // a pane's title sits on the pane's border: the pane itself is measured; the sticky action bar floats over the page, it is not the block under the tabs
        const r = e.getBoundingClientRect();
        if (r.top < lr.bottom - 1 || r.top > lr.bottom + 400) continue;
        if (!next || r.top < next.getBoundingClientRect().top) next = e;
      }
      if (!next) continue;
      const gap = next.getBoundingClientRect().top - lr.bottom;
      if (gap < want - 1) bad.push(label(next) + ' is ' + Math.round(gap) + ' px under the tab row, the page gap is ' + want + ' px');
    }
    return bad;`,
  /** UX-69 (A3): the open menu item has no box: no side border, no outline, no fill. D656: a layout that declares reverse video (custom property --ds-menu-reverse: 1 on the page root: Phosphor and the 80s Terminal) may fill it. */
  navBox: `${VISIBLE}
    const bad = [];
    const reverse = getComputedStyle(document.documentElement).getPropertyValue('--ds-menu-reverse').trim() === '1';
    for (const e of document.querySelectorAll('.ds-topmenu [aria-current=page]')) {
      const s = getComputedStyle(e);
      for (const side of ['Left', 'Right', 'Top']) if (parseFloat(s['border' + side + 'Width']) > 0 && s['border' + side + 'Style'] !== 'none') bad.push(label(e) + ' has a ' + side.toLowerCase() + ' border');
      if (!reverse && s.backgroundColor !== 'rgba(0, 0, 0, 0)') bad.push(label(e) + ' has a fill ' + s.backgroundColor);
      if (parseFloat(s.borderBottomWidth) < 3) bad.push(label(e) + ' underline is under 3 px');
    }
    return bad;`,
  /** UX-69 (A6): no table header cell wraps. Phone width hides the header row, so it is judged where it shows.
   *  LOOK350 (D584): a head that does not sort may wrap to two lines at 360 and 393 px; a sortable head stays on one line. */
  tableHead: `${VISIBLE}
    const bad = [];
    for (const th of document.querySelectorAll('main th')) {
      if (!visible(th)) continue;
      const tops = [];
      const walk = document.createTreeWalker(th, NodeFilter.SHOW_TEXT);
      for (let n = walk.nextNode(); n; n = walk.nextNode()) {
        if (!(n.textContent || '').trim()) continue;
        const r = document.createRange(); r.selectNodeContents(n);
        for (const x of r.getClientRects()) tops.push(Math.round(x.top));
      }
      const lines = new Set(tops);
      const phone = window.innerWidth <= 400;
      const most = phone && !th.hasAttribute('data-sortable') ? 2 : 1;
      if (lines.size > most) bad.push(label(th) + ' wraps onto ' + lines.size + ' lines');
    }
    return bad;`,
  /** UX-69 (A7): no button sits on a pane border. */
  paneButtons: `${VISIBLE}
    const bad = [];
    for (const pane of document.querySelectorAll('.ds-pane')) {
      const p = pane.getBoundingClientRect();
      for (const b of pane.querySelectorAll('button, a[data-button]')) {
        if (!visible(b)) continue;
        const head = b.closest('thead');
        if (head && head.getBoundingClientRect().width <= 2) continue; // a table head folded away at phone width
        const r = b.getBoundingClientRect();
        const cross = (edge, lo, hi) => lo < edge - 0.5 && hi > edge + 0.5;
        if (cross(p.top, r.top, r.bottom) || cross(p.bottom, r.top, r.bottom)) bad.push(label(b) + ' overlaps the border of pane ' + (pane.getAttribute('aria-label') || ''));
      }
    }
    return bad;`,
  /** UX-69 (A8): each footer hint key appears once. */
  hintKeys: `${VISIBLE}
    const keys = Array.from(document.querySelectorAll('.ds-keyhints kbd')).map((k) => (k.textContent || '').toLowerCase().replace(/[\\s\\/,]+/g, ''));
    return keys.filter((k, i) => keys.indexOf(k) !== i).map((k) => 'key hint ' + k + ' is listed twice');`,
  /** OPS48 (UX-10, UX-51): the title of a pane never covers the title of the pane it sits in (a Card in a Section). */
  titleOverlap: `${VISIBLE}
    const bad = [];
    for (const t of document.querySelectorAll('.ds-pane__title')) {
      if (!visible(t)) continue;
      const a = t.getBoundingClientRect();
      let outer = t.closest('.ds-pane')?.parentElement?.closest('.ds-pane');
      while (outer) {
        const o = outer.querySelector(':scope > .ds-pane__title');
        if (o && visible(o)) {
          const b = o.getBoundingClientRect();
          if (a.left < b.right - 0.5 && a.right > b.left + 0.5 && a.top < b.bottom - 0.5 && a.bottom > b.top + 0.5)
            bad.push('title "' + (t.textContent || '').trim().slice(0, 30) + '" covers the title "' + (o.textContent || '').trim().slice(0, 30) + '" of its section');
        }
        outer = outer.parentElement?.closest('.ds-pane');
      }
    }
    return bad;`,
  /** Look Option B: every page section, list and table of the main area sits inside a Pane. */
  pane: `${VISIBLE}
    const main = document.querySelector('main');
    if (!main) return ['no main'];
    const inPane = (e) => !!e.closest('.ds-pane');
    // CRSP741 (D360): the docs layout body is prose, not panes; everything outside it is checked as before.
    const ignore = (e) => !!e.closest('nav, header, footer, .ds-pane, .ds-list-toolbar, .ds-segmented, .ds-chips, .ds-pager, [role=tablist], [role=listbox], [role=dialog], .ds-wizard, .ds-grant, .ds-strip, .ds-page-header, .ds-breadcrumbs, details, .ds-state');
    const bad = [];
    for (const e of main.querySelectorAll('section, table, ul, ol, [role=table], [role=list], h2')) {
      if (!visible(e) || inPane(e) || e.closest('.ds-docs__body')) continue;
      if (e.matches('ul, ol') && ignore(e)) continue;
      if (e.matches('section, table, [role=table], h2') && ignore(e)) continue;
      if (e.matches('ul, ol') && e.children.length === 0) continue;
      bad.push(label(e) + ' is outside a pane');
    }
    return bad;`,
};
export type Measure = keyof typeof MEASURES;

export async function measure(page: Page, what: Measure): Promise<string[]> {
  return page.evaluate<string[]>(`(() => { ${MEASURES[what]} })()`);
}

/** Opens the route at each width and mode and returns the problem lines of one measure, prefixed with where. */
export async function measureEverywhere(
  page: Page,
  route: Pick<ConsoleRoute, 'pattern' | 'url' | 'signedOut'>,
  what: Measure,
  state: ScreenState = 'data',
  widths: readonly { width: number; height: number }[] = WIDTHS,
): Promise<string[]> {
  const out: string[] = [];
  for (const mode of MODES) {
    await openRoute(page, route, { mode, state });
    for (const w of widths) {
      await page.setViewportSize(w);
      await frames(page);
      for (const line of await measure(page, what))
        out.push(`${route.pattern} ${state} ${mode} ${w.width}px: ${line}`);
    }
    await page.unrouteAll({ behavior: 'ignoreErrors' });
  }
  return out;
}

/**
 * UX-42, UX-71, component 5 and 48 (RES21 B01, B02, B03, B19, N3, N5): on a page that scrolls and has an action
 * bar, the bar is inside the window at scroll 0, half way and at the end, and at the end the last text ends above
 * the bar and above the key-hint bar. Returns problem lines; a page that does not scroll has none.
 */
export async function stickyWalk(page: Page): Promise<string[]> {
  const out: string[] = [];
  const info = await page.evaluate(() => ({
    max: document.documentElement.scrollHeight - window.innerHeight,
    has: document.querySelector('.ds-action-bar') !== null,
  }));
  if (!info.has || info.max < 40) return out;
  await installScrollSettled(page);
  for (const frac of [0, 0.5, 0.97, 1]) {
    // OPS131 (F2): scroll, wait for the scroll to stop and measure in this one call.
    const bars = await page.evaluate(async (f) => {
      await (window as unknown as ScrollWindow).__crspScrollSettled(f);
      return Array.from(document.querySelectorAll('.ds-action-bar')).map((bar) => {
        const r = bar.getBoundingClientRect();
        return {
          name:
            (bar.getAttribute('aria-label') ?? 'action bar') +
            ':' +
            (bar.textContent ?? '').trim().replace(/\s+/g, ' ').slice(0, 30),
          top: r.top,
          bottom: r.bottom,
          height: r.height,
          position: getComputedStyle(bar).position,
          inset: getComputedStyle(bar).insetBlockEnd,
          window: window.innerHeight,
          page: document.documentElement.scrollHeight,
          sticky: bar.getAttribute('data-sticky'),
          hints: Array.from(document.querySelectorAll('.ds-keyhints'))
            .map((h) => h.getBoundingClientRect())
            .filter((h) => h.height > 0 && h.top < window.innerHeight)
            .map((h) => h.top),
        };
      });
    }, frac);
    for (const b of bars)
      for (const hintTop of b.hints)
        if (b.height > 0 && b.bottom > hintTop + 1)
          out.push(
            `${b.name} overlaps the key-hint bar by ${Math.round(b.bottom - hintTop)} px at ${Math.round(frac * 100)}% of the page`,
          );
    for (const b of bars)
      if (b.height > 0 && b.sticky !== 'false' && (b.top < -1 || b.bottom > b.window + 1))
        out.push(
          `${b.name} (position ${b.position}, bottom offset ${b.inset}) is at ${Math.round(b.top)}..${Math.round(b.bottom)} in a ${b.window} px window at ${Math.round(frac * 100)}% of a ${b.page} px page`,
        );
  }
  const covered = await page.evaluate(async () => {
    await (window as unknown as ScrollWindow).__crspScrollSettled(1);
    const bars = Array.from(document.querySelectorAll('.ds-action-bar, .ds-keyhints'))
      .map((b) => b.getBoundingClientRect())
      .filter((r) => r.height > 0 && r.top < window.innerHeight);
    const walk = document.createTreeWalker(
      document.querySelector('main') ?? document.body,
      NodeFilter.SHOW_TEXT,
    );
    const hit: string[] = [];
    for (let n = walk.nextNode(); n; n = walk.nextNode()) {
      const el = n.parentElement;
      if (!el || !(n.textContent ?? '').trim()) continue;
      if (el.closest('.ds-action-bar, .ds-keyhints, .ds-visually-hidden, .ds-short, svg'))
        continue;
      if (!el.checkVisibility({ contentVisibilityAuto: true, visibilityProperty: true }))
        continue;
      const head = el.closest('thead');
      if (head && head.getBoundingClientRect().width <= 2) continue; // folded away at phone width
      const rg = document.createRange();
      rg.selectNodeContents(n);
      for (const raw of Array.from(rg.getClientRects())) {
        let { left, right, top, bottom } = raw;
        for (let x: Element | null = el; x && x !== document.body; x = x.parentElement) {
          const st = getComputedStyle(x);
          if (st.overflowX === 'visible' && st.overflowY === 'visible') continue;
          const b = x.getBoundingClientRect();
          if (st.overflowX !== 'visible') {
            left = Math.max(left, b.left);
            right = Math.min(right, b.right);
          }
          if (st.overflowY !== 'visible') {
            top = Math.max(top, b.top);
            bottom = Math.min(bottom, b.bottom);
          }
        }
        if (right - left <= 2 || bottom - top <= 2) continue;
        for (const b of bars)
          if (
            bottom > b.top + 3 &&
            top < b.bottom - 3 &&
            right > b.left &&
            left < b.right
          )
            hit.push((n.textContent ?? '').trim().slice(0, 30));
      }
    }
    return hit.slice(0, 3);
  });
  if (covered.length)
    out.push(`at the end of the page the bar covers "${covered.join('", "')}"`);
  await page.evaluate(() => window.scrollTo(0, 0));
  return out;
}

/** Waits until the element's box has not moved for three drawn frames (counted in frames, not in time). */
async function atRest(target: Locator): Promise<void> {
  await target.evaluate(
    (el) =>
      new Promise<void>((done) => {
        let last = '';
        let still = 0;
        const tick = () => {
          const r = el.getBoundingClientRect();
          const key = [r.x, r.y, r.width, r.height].join();
          still = key === last ? still + 1 : 0;
          last = key;
          if (still >= 3) done();
          else requestAnimationFrame(tick);
        };
        tick();
      }),
  );
}

/**
 * RES21 B02: the Save bar of an edit screen only exists after a change. Changes the first editable control of the
 * page (a text field, else a switch or box) and walks the bar. Returns no lines when the page has nothing to edit.
 */
export async function stickyWalkAfterChange(page: Page): Promise<string[]> {
  const text = page
    .locator(
      'main input:not([type]), main input[type=text], main input[type=number], main textarea',
    )
    .and(page.locator(':enabled:visible'))
    .first();
  const box = page.locator('main input[type=checkbox]:enabled:visible').first();
  if (await text.count()) {
    if ((await text.getAttribute('type')) === 'number') await text.fill('7');
    else await text.fill(`${await text.inputValue()}x`);
  } else if (await box.count()) {
    // A forced click skips Playwright's own stable-box check, so it landed while the list was still laying out
    // after the resize (OPS105). Scroll to the box, wait until it has not moved for three drawn frames, then click.
    await box.scrollIntoViewIfNeeded();
    await atRest(box);
    await box.click({ force: true });
  } else return [];
  await frames(page);
  return stickyWalk(page);
}

/** `stickyWalk` on the route at each width and mode, prefixed with where. */
export async function stickyEverywhere(
  page: Page,
  route: Pick<ConsoleRoute, 'pattern' | 'url' | 'signedOut'>,
  state: ScreenState = 'data',
  widths: readonly { width: number; height: number }[] = TEXT_WIDTHS,
  walk: (page: Page) => Promise<string[]> = stickyWalk,
): Promise<string[]> {
  const out: string[] = [];
  for (const mode of MODES) {
    await openRoute(page, route, { mode, state });
    for (const w of widths) {
      await page.setViewportSize(w);
      await frames(page);
      for (const line of await walk(page))
        out.push(`${route.pattern} ${state} ${mode} ${w.width}px: ${line}`);
    }
    await page.unrouteAll({ behavior: 'ignoreErrors' });
  }
  return out;
}

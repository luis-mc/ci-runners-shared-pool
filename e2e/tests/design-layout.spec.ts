import { expect, test } from '@playwright/test';
import { expectDomLayout } from '../../scripts/design/dom-layout';
import {
  failure,
  machine,
  needingRecovery,
  publicRows,
  signedIn,
  stoppedMachine,
} from './web-console/fixtures';
import { jobsAndDoctor } from './web-console/jobs-doctor-fixtures';
import { busyQueue } from './web-console/queue-fixtures';

// The DOM layout checker (design system, Enforcement kit) on the console's M1 screens, at 360, 393 and 1300 px.
// It uses the DOM only. The known list (scripts/design/layout.known.json) is empty and only shrinks.
const SCREENS: {
  name: string;
  path: string;
  ready: string;
  /** A heading only the loaded page has, for a page whose loading state shows the same title (D755). */
  loaded?: string;
  loads?: string[];
  recovery?: boolean;
  stopped?: boolean;
  publicRows?: boolean;
  signedOut?: boolean;
  policy?: boolean;
  tweak?: (m: ReturnType<typeof signedIn>) => unknown;
}[] = [
  { name: 'sign-in', path: '/sign-in', ready: 'Sign in', signedOut: true },
  { name: 'first-run wizard', path: '/setup?wizard=1', ready: 'Set up the pool' },
  {
    name: 'first-run without a setup link',
    path: '/setup?wizard=1',
    ready: 'Set up the pool',
    tweak: (m: ReturnType<typeof signedIn>) =>
      m.on('GET', '/api/v1/setup', {
        has_app: false,
        has_owner: false,
        setup_link_redeemed: false,
        steps: {
          connect_github: 'todo',
          first_machine: 'todo',
          first_repository: 'todo',
        },
      }),
  },
  // CRSP695: the Overview is Now (port plan P16): `/` and `/pool` open it.
  { name: 'now', path: '/', ready: 'CRSP' },
  // LOOK61: machine cards with their size, Next to start and Routing labels filled.
  {
    name: 'now with sizes, a queue and labels',
    path: '/',
    ready: 'CRSP',
    tweak: (m: ReturnType<typeof signedIn>) => {
      const job = (id: number, name: string, label: string) => ({
        id,
        repository: 'octo/app',
        run_id: id,
        run_attempt: 1,
        github_job_id: id,
        job_name: name,
        labels: [label],
        state: 'queued',
        queue_position: id,
        wait_reason: 'free_slot',
      });
      m.on('GET', '/api/v1/machines', {
        items: [
          {
            ...machine(),
            name: 'GameRoomPC with a long name for a narrow phone',
            facts: { threads: 6, cores: 6, memory_bytes: 9 * 1024 ** 3 },
          },
        ],
      });
      return m.on('GET', '/api/v1/overview', {
        machines: [],
        queued_count: 3,
        queued: [
          job(1, 'build', 'crsp-small-4c1d'),
          job(2, 'e2e-1', 'crsp-e2e-7f3a'),
          job(3, 'e2e-2', 'crsp-e2e-7f3a'),
        ],
        running: [],
        last_event_id: '1',
      });
    },
  },
  { name: 'repositories', path: '/pool/repositories', ready: 'Repositories' },
  {
    name: 'repositories with a public row while the setting is off',
    path: '/pool/repositories',
    ready: 'Repositories',
    publicRows: true,
  },
  {
    name: 'repository detail',
    path: '/pool/repositories/octo/app',
    ready: 'app',
    loaded: 'Policy',
  },
  {
    name: 'repository policy',
    path: '/pool/repositories/octo/app',
    ready: 'app',
    loaded: 'Policy',
    policy: true,
  },
  {
    name: 'turn on the pool',
    path: '/pool/repositories/turn-on',
    ready: 'Turn on the pool',
  },
  { name: 'setup summary', path: '/pool/configuration', ready: 'Pool configuration' },
  {
    name: 'setup size and backends',
    path: '/pool/configuration/sizes',
    ready: 'Sizes and backends',
    tweak: (m: ReturnType<typeof signedIn>) =>
      m.on('GET', '/api/v1/runner-classes', {
        preset: 'standard',
        presets: ['standard', 'compact', 'memory-heavy', 'custom'],
        classes: [
          { class: 'small', cpus: 2, memory_gib: 4, good_for: 'Linting and small tests' },
          {
            class: 'medium',
            cpus: 4,
            memory_gib: 8,
            good_for: 'Most builds (the default)',
          },
          {
            class: 'large',
            cpus: 8,
            memory_gib: 16,
            good_for: 'End-to-end tests and bundling',
          },
          {
            class: 'xl',
            cpus: 16,
            memory_gib: 32,
            good_for:
              'Xcode and Windows builds, the heaviest jobs that need a whole machine to themselves',
          },
        ],
        hints: [],
        unheld: [],
        reserve_after_passes: 3,
        reserve_after_minutes: 10,
      }),
  },
  { name: 'machines', path: '/pool/machines', ready: 'Machines' },
  { name: 'machine detail', path: '/pool/machines/m1', ready: 'build-1' },
  {
    name: 'machine detail stopped',
    path: '/pool/machines/m1',
    ready: 'build-1',
    stopped: true,
  },
  {
    name: 'machine detail needing recovery',
    path: '/pool/machines/m1',
    ready: 'build-1',
    recovery: true,
  },
  { name: 'add a machine', path: '/pool/machines/add', ready: 'Add a machine' },
  { name: 'runners', path: '/pool/runners', ready: 'Runners' },
  { name: 'pool now', path: '/', ready: 'CRSP' },
  // The layout's own visual page is the Pool timeline (LOOK350: /pool/timeline; the old /runs is the not-found page).
  {
    name: 'pool visual',
    path: '/pool/timeline',
    ready: 'Runs',
  },
  { name: 'queue analysis', path: '/analytics/queue', ready: 'Queue analysis' },
  // CRSP391: 16 queued jobs (7 ask for a label no runner has) and long running names: the panes take the full width,
  // the table fits, no text is cut. The screen with no jobs never showed the running pane that overflowed.
  {
    name: 'queue analysis with 16 jobs and running jobs',
    path: '/analytics/queue',
    ready: 'Queue analysis',
    tweak: (m: ReturnType<typeof signedIn>) =>
      m.on('GET', '/api/v1/overview', busyQueue()),
  },
  // LOOK350: History is a page of the Pool (`/pool/history`); with Jobs shown the page's h1 is Jobs.
  { name: 'pool history', path: '/pool/history?show=jobs', ready: 'Jobs' },
  // CRSP746 (prototype LOOK215): the Analytics area's pages, each with the title it has now.
  { name: 'analytics overview', path: '/analytics', ready: 'Analytics' },
  { name: 'analytics suggestions', path: '/analytics/suggestions', ready: 'Suggestions' },
  { name: 'analytics savings', path: '/analytics/savings', ready: 'Savings' },
  { name: 'analytics compare', path: '/analytics/compare', ready: 'Compare' },
  { name: 'analytics charts', path: '/analytics/charts', ready: 'Charts' },
  {
    name: 'analytics run elsewhere',
    path: '/analytics/elsewhere',
    ready: 'Run elsewhere',
  },
  { name: 'analytics run failures', path: '/analytics/failures', ready: 'Run failures' },
  { name: 'analytics insights', path: '/analytics/insights', ready: 'Insights' },
  {
    name: 'help how crsp picks',
    path: '/help/how-crsp-picks',
    ready: 'How crsp picks a machine',
  },
  {
    name: 'pool history empty',
    path: '/pool/history?show=jobs',
    ready: 'Jobs',
    tweak: (m: ReturnType<typeof signedIn>) =>
      m.on('GET', '/api/v1/jobs', { items: [], stale: { stale: false } }),
  },
  // LOOK350: a job is a job of its run page (`/runs/<run>/jobs/<job>`).
  { name: 'job detail', path: '/runs/100/jobs/2', ready: 'ci.yml · app' },
  { name: 'doctor', path: '/doctor', ready: 'Doctor' },
  {
    name: 'doctor with runner leftovers',
    path: '/doctor',
    ready: 'Doctor',
    tweak: (m: ReturnType<typeof signedIn>) =>
      m.on('GET', '/api/v1/doctor/findings', {
        items: [
          {
            check: 'machine.runner_leftovers',
            subject: { kind: 'machine', id: 'm1', name: 'build-1' },
            severity: 'warn',
            title: 'build-1 has runner leftovers no runner owns',
            fix: { text: 'Remove the leftovers.' },
            needs_admin: false,
            items: [
              {
                kind: 'service',
                name: 'actions.runner.octo-app.crsp-old',
                account: '.\\crsp-old',
                why: 'No runner of this controller owns it.',
              },
              {
                kind: 'folder',
                name: 'C:\\ProgramData\\crsp\\runners\\crsp-old\\_work',
                size_bytes: 2147483648,
                why: 'No runner record points to it.',
              },
            ],
            action: { id: 'remove_runner_leftovers', label: 'Remove' },
            milestone: 1,
            checked_at: '2026-11-14T10:00:12Z',
          },
        ],
        last_run_at: '2026-11-14T10:00:12Z',
      }),
  },
  { name: 'add runners', path: '/pool/runners/add', ready: 'Add runners' },
  // CRSP768 (D346): one Images page, eight tabs, each its own address.
  { name: 'images', path: '/pool/configuration/images', ready: 'Pool configuration' },
  {
    name: 'images builds',
    path: '/pool/configuration/images?tab=builds',
    ready: 'Pool configuration',
  },
  {
    name: 'images profiles',
    path: '/pool/configuration/images?tab=profiles',
    ready: 'Pool configuration',
  },
  {
    name: 'images caches',
    path: '/pool/configuration/images?tab=caches',
    ready: 'Pool configuration',
  },
  {
    name: 'images mirror',
    path: '/pool/configuration/images?tab=mirror',
    ready: 'Pool configuration',
  },
  {
    name: 'images retention',
    path: '/pool/configuration/images?tab=retention',
    ready: 'Pool configuration',
  },
  {
    name: 'images scans',
    path: '/pool/configuration/images?tab=scans',
    ready: 'Pool configuration',
  },
  {
    name: 'images settings',
    path: '/pool/configuration/images?tab=settings',
    ready: 'Pool configuration',
  },
  {
    name: 'image detail',
    path: '/pool/configuration/images/img_m1_linux',
    ready: 'build-1',
  },
  // CRSP636, prototype detail (LOOK130): Settings is a list of rows and each setting opens alone at /settings/<key>, so the
  // old tab addresses redirect to a page whose one heading is the setting's name.
  { name: 'settings access', path: '/settings/access', ready: 'Users' },
  { name: 'link this tray', path: '/tray/link?ticket=t1', ready: 'Link this tray' },
  // CRSP767: Public repositories and Queue order left Settings; Pool configuration has both (the old addresses redirect).
  {
    name: 'settings sign-in',
    path: '/settings/sign-in',
    ready: 'Stay signed in',
  },
  {
    name: 'pool configuration queue order (the old /settings/order address redirects here)',
    path: '/settings/order',
    ready: 'Pool configuration',
    loads: ['/api/v1/settings/queue'],
  },
  { name: 'settings themes', path: '/settings/themes', ready: 'Look' },
  { name: 'settings networking', path: '/settings/networking', ready: 'Notices' },
  { name: 'settings updates', path: '/settings/updates', ready: 'Update window' },
  { name: 'settings data', path: '/settings/data', ready: 'Keep job history' },
  { name: 'settings audit log', path: '/settings/audit', ready: 'Audit log' },
  { name: 'settings old address', path: '/settings/appearance', ready: 'Look' },
  // The small page the tray opens (TRAY4): asks first, follows the stage, says what failed.
  ...(['confirm', 'running', 'failed', 'done'] as const).map((state) => ({
    name: `update page ${state}`,
    path: '/update',
    ready: 'Update',
    tweak: (m: ReturnType<typeof signedIn>) =>
      m.on('GET', '/api/v1/update', updateStatus(state)),
  })),
];

function updateStatus(state: 'confirm' | 'running' | 'failed' | 'done') {
  const base = {
    current_version: '1.4.0',
    latest_version: '1.5.0',
    update_available: true,
    state: 'idle',
    auto_update: false,
    running_jobs: [],
    drain_timeout_minutes: 60,
  };
  if (state === 'running')
    return {
      ...base,
      state: 'downloading',
      stage: {
        name: 'downloading',
        percent: 42,
        version: '1.5.0',
        at: new Date().toISOString(),
      },
    };
  if (state === 'failed')
    return {
      ...base,
      state: 'failed',
      error: 'The installer failed with exit code 1603',
      stage: {
        name: 'failed',
        failed_at: 'installing',
        error: 'The installer failed with exit code 1603',
        log_path: 'C:\\ProgramData\\crsp\\logs\\msi-update.log',
        at: new Date().toISOString(),
      },
    };
  if (state === 'done')
    return {
      ...base,
      current_version: '1.5.0',
      update_available: false,
      stage: {
        name: 'done',
        percent: 100,
        version: '1.5.0',
        at: new Date().toISOString(),
      },
    };
  return base;
}

for (const screen of SCREENS) {
  test(`layout: ${screen.name}`, async ({ page }) => {
    const mock = jobsAndDoctor(signedIn());
    screen.tweak?.(mock);
    if (screen.recovery) mock.on('GET', '/api/v1/machines/:id', needingRecovery());
    if (screen.stopped) mock.on('GET', '/api/v1/machines/:id', stoppedMachine());
    if (screen.publicRows) mock.on('GET', '/api/v1/github/repositories', publicRows());
    if (screen.loads) {
      mock
        .on('GET', '/api/v1/settings/pool', {
          budget_memory_pct: 85,
          budget_cpu_pct: 60,
          size_slots_from_machine: true,
          default_job_slots: 2,
          drain_timeout_minutes: 60,
        })
        .on('GET', '/api/v1/settings/queue', {
          order: ['priority', 'event_class', 'fair_share', 'queued_at'],
          fair_share: true,
          no_runner_wait_minutes: 2,
        });
    }
    mock.on('GET', '/api/v1/audit', {
      items: [
        {
          id: 1,
          at: '2026-11-14T10:00:00Z',
          actor: 'octo',
          source: 'web',
          action: 'machine.drain',
          target_type: 'machine',
          target_id: 'm1',
          summary: 'drained build-1',
          sentence: 'octo drained build-1',
          result: 'done',
        },
        {
          id: 2,
          at: '2026-11-21T14:08:00Z',
          actor: 'luis-mc',
          source: 'web',
          action: 'variable.restored',
          target_type: 'repository',
          target_id: 'luis-mc/ci-runners-shared-pool',
          summary: 'restored the variable BUILD_CACHE_REGISTRY to its saved value',
          sentence:
            'luis-mc restored the variable BUILD_CACHE_REGISTRY to its saved value',
          result: 'done',
        },
      ],
    });
    if (screen.signedOut)
      mock.on('GET', '/api/v1/me', failure(401, 'unauthenticated', 'Sign in.'));
    await mock.install(page);
    await page.goto(screen.path);
    await expect(
      page.getByRole('heading', { level: 1, name: screen.ready }),
    ).toBeVisible();
    if (screen.loaded)
      await expect(
        page.getByRole('heading', { level: 2, name: screen.loaded }),
      ).toBeVisible();
    if (screen.loads) await expect(page.getByText('Queue order').first()).toBeVisible();
    if (screen.recovery)
      await expect(page.getByRole('button', { name: 'Recover' })).toBeVisible();
    await page.waitForLoadState('networkidle');
    if (screen.policy) {
      // The Policy pane sits in the page's More fold.
      await page
        .locator('details')
        .evaluateAll((els) =>
          els.forEach((d) => ((d as HTMLDetailsElement).open = true)),
        );
      await expect(page.getByRole('heading', { name: 'Policy' })).toBeVisible();
    }
    // After each width change the page gets two frames to lay out again, as a person sees it after a resize.
    await expectDomLayout(page, screen.name, {
      spaceVar: '--ds-space-',
      ready: () =>
        page.evaluate(
          () =>
            new Promise<void>((r) =>
              requestAnimationFrame(() => requestAnimationFrame(() => r())),
            ),
        ),
    });
  });
}

// LOOK185 (prototype MachineActionsPane): Pause and Resume are one row of the Machine actions pane; the
// button is at the end of its row and the Facts box does not move between the two states.
for (const width of [1300, 393, 360]) {
  test(`machine header: action at the end, same height in both states at ${width} px`, async ({
    page,
  }) => {
    const mock = jobsAndDoctor(signedIn());
    await mock.install(page);
    await page.setViewportSize({ width, height: 900 });
    const measure = async (word: string) => {
      await page.goto('/pool/machines/m1');
      const button = page.getByRole('button', { name: word, exact: true });
      await expect(button).toBeVisible();
      const header = (await page.locator('.ds-page-header').boundingBox())!;
      const b = (await button.boundingBox())!;
      // The Facts pane is measured from the block before it, so the box is judged by its gap to that block.
      const facts = await page
        .getByRole('region', { name: 'Machine facts' })
        .evaluate((el) => {
          const prev = el.previousElementSibling as HTMLElement;
          return {
            y: el.getBoundingClientRect().top - prev.getBoundingClientRect().bottom,
          };
        });
      return { header, b, facts };
    };
    const before = await measure('Pause');
    mock.on('GET', '/api/v1/machines/:id', stoppedMachine());
    const after = await measure('Resume');
    for (const m of [before, after]) {
      expect(m.b.x + m.b.width).toBeLessThanOrEqual(m.header.x + m.header.width + 1);
    }
    expect(Math.abs(after.header.height - before.header.height)).toBeLessThan(1);
    expect(Math.abs(after.facts.y - before.facts.y)).toBeLessThan(1);
  });
}

// UX-15: on a wide screen the step bar of a wizard is one row, not a wrapped narrow column (CRSP124).
for (const path of [
  '/pool/repositories/turn-on',
  '/pool/runners/add',
  '/pool/machines/add',
]) {
  test(`step bar is one row at 1300 px: ${path}`, async ({ page }) => {
    const mock = jobsAndDoctor(signedIn());
    await mock.install(page);
    await page.setViewportSize({ width: 1300, height: 900 });
    await page.goto(path);
    await expect(page.getByRole('list', { name: 'Steps' })).toBeVisible();
    const tops = await page
      .getByRole('list', { name: 'Steps' })
      .locator('li')
      .evaluateAll((els) => els.map((e) => Math.round(e.getBoundingClientRect().top)));
    expect(new Set(tops).size).toBe(1);
    const frame = await page.locator('.ds-page').first().boundingBox();
    expect(frame?.width ?? 0).toBeGreaterThan(900);
  });
}

// CRSP132, UX-11: on a wide screen the toolbar above a list is one row (search, filters, selection, count, actions).
// Pool > Jobs has no toolbar above its list since LOOK62: its search and filters sit in the Filters pane, judged by
// e2e/tests/web-console/pool-jobs.spec.ts at 360, 393 and 1300 px. Pool setup has no toolbar since CRSP359 (tick rows in groups).
for (const path of ['/pool/machines', '/pool/runners']) {
  test(`list toolbar is one row at 1300 px: ${path}`, async ({ page }) => {
    const mock = jobsAndDoctor(signedIn());
    await mock.install(page);
    await page.setViewportSize({ width: 1300, height: 900 });
    await page.goto(path);
    const bar = page.locator('.ds-list-toolbar').first();
    await expect(bar).toBeVisible();
    const tops = await bar.locator(':scope > *').evaluateAll((els) =>
      els.map((e) => {
        const r = e.getBoundingClientRect();
        return Math.round(r.top + r.height / 2);
      }),
    );
    expect(tops.length).toBeGreaterThan(1);
    expect(Math.max(...tops) - Math.min(...tops)).toBeLessThan(8);
  });
}

// CRSP740, UX-15, UX-16: Help is a docs site. At 1300 px the tree of topics is at the left and the topic fills the rest (no
// On this page column); on a phone the tree is behind a Topics button; the page never scrolls sideways.
for (const width of [1300, 393, 360]) {
  test(`help topics do not scroll sideways at ${width} px`, async ({ page }) => {
    const mock = jobsAndDoctor(signedIn());
    await mock.install(page);
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/help/how-crsp-picks');
    await expect(
      page.getByRole('heading', { level: 1, name: 'How crsp picks a machine' }),
    ).toBeVisible();
    const tree = page.getByRole('navigation', { name: 'Help topics' });
    if (width >= 900) await expect(tree).toBeVisible();
    else {
      await expect(tree).toBeHidden();
      await page.getByRole('button', { name: 'Topics' }).click();
      await expect(tree).toBeVisible();
    }
    await expect(page.locator('.ds-docs__aside')).toHaveCount(0);
    const page_ = await page.evaluate(
      () => document.documentElement.scrollWidth <= document.documentElement.clientWidth,
    );
    expect(page_).toBe(true);
  });
}

// CRSP140: every titled part of a page is a pane with its title in the top border.
test('settings access shows panes', async ({ page }) => {
  const mock = jobsAndDoctor(signedIn());
  await mock.install(page);
  await page.goto('/settings/access');
  await expect(page.locator('.ds-pane').first()).toBeVisible();
});

// CRSP159, UX-15, UX-16: on a phone the areas are not four rows of links; every area is reachable. CRSP772 (D367,
// prototype LOOK224): the phone menu is the shared tab bar at the window foot, four areas and More (the test keeps its
// name; the one Menu button became the tab bar).
for (const width of [360, 393]) {
  test(`the areas are one Menu button at ${width} px`, async ({ page }) => {
    const mock = jobsAndDoctor(signedIn());
    await mock.install(page);
    await page.setViewportSize({ width, height: 800 });
    await page.goto('/');
    const bar = page.getByRole('navigation', { name: 'Areas' });
    await expect(bar).toBeVisible();
    await expect(page.getByRole('button', { name: /^Menu:/ })).toHaveCount(0);
    await expect(bar.getByRole('link')).toHaveCount(4); // CRSP, Pool, Setup, Doctor
    const more = bar.getByRole('button', { name: 'More' });
    expect((await more.boundingBox())?.height ?? 0).toBeGreaterThanOrEqual(44);
    await more.click();
    const sheet = page.getByRole('dialog', { name: 'More' });
    for (const area of ['Analytics', 'Settings', 'Help'])
      await expect(sheet.getByRole('link', { name: area })).toBeVisible();
  });
}

// CRSP160, UX-6: with every step done the setup page offers one primary that goes on, and no word sends the owner to a terminal.
test('setup done: one primary, Open the overview, and no terminal words', async ({
  page,
}) => {
  await jobsAndDoctor(signedIn()).install(page);
  await page.goto('/setup?wizard=1');
  const go = page.getByRole('button', { name: 'Open the overview' });
  await expect(go).toBeVisible();
  await expect(page.locator('[data-kind="primary"]')).toHaveCount(1);
  await expect(page.locator('main')).not.toContainText(/crsp open|terminal/i);
  await go.click();
  // CRSP695: the Overview is Now (port plan P16); the button keeps its word until Setup (P38) renames it.
  await expect(
    page.getByRole('heading', { level: 1, name: 'CRSP', exact: true }),
  ).toBeVisible();
});

// CRSP160, UX-6: the first-run text offers the tray's Open, not a command.
test('setup without a link names the tray, not a terminal', async ({ page }) => {
  const mock = jobsAndDoctor(signedIn());
  mock.on('GET', '/api/v1/setup', {
    has_app: false,
    has_owner: false,
    setup_link_redeemed: false,
    steps: { connect_github: 'todo', first_machine: 'todo', first_repository: 'todo' },
  });
  await mock.install(page);
  await page.goto('/setup?wizard=1');
  await expect(page.getByText(/Open in the tray menu/)).toBeVisible();
  await expect(page.locator('main')).not.toContainText(/crsp open|terminal/i);
});

// LOOK36, UX-69, tokens (spacing): a tab row and the page under it. At every width the page title is one section gap
// (--ds-space-6) under a tab row drawn in the page, and the first tab label of every row and the title start on the
// frame's one left edge. A tab row follows component 3: it wraps onto more rows, no label is cut. CRSP772 (D367): on a
// phone the area's tab row is the shared phone menu's row at the top of the frame (the notes may sit between it and
// the title, so the gap rule is for a row inside the page), and the areas are its tab bar, not a Menu button. That row
// scrolls inside itself (LOOK219): the current tab is in view and the page never scrolls sideways.
for (const path of ['/pool/repositories', '/pool/configuration']) {
  for (const width of [1300, 393, 360]) {
    test(`tab row, title gap and left edges at ${width} px: ${path}`, async ({
      page,
    }) => {
      const mock = jobsAndDoctor(signedIn());
      await mock.install(page);
      await page.setViewportSize({ width, height: 900 });
      await page.goto(path);
      await expect(page.locator('[role=tablist]').first()).toBeVisible();
      await page.waitForLoadState('networkidle');
      const m = await page.evaluate(() => {
        const left = (e: Element) => {
          const r = document.createRange();
          r.selectNodeContents(e);
          return r.getBoundingClientRect().left;
        };
        const probe = document.createElement('i');
        probe.style.cssText =
          'position:absolute;visibility:hidden;padding-left:var(--ds-space-6)';
        document.body.appendChild(probe);
        const gapToken = parseFloat(getComputedStyle(probe).paddingLeft);
        probe.remove();
        const list = document.querySelector('[role=tablist]')!;
        const lr = list.getBoundingClientRect();
        const h1 = document.querySelector('main h1')!;
        const h1r = h1.getBoundingClientRect();
        const main = document.querySelector('main')!;
        const frameLeft =
          main.getBoundingClientRect().left +
          parseFloat(getComputedStyle(main).paddingLeft);
        const menu = Array.from(document.querySelectorAll('button')).find((b) =>
          /^Menu:/.test(b.textContent ?? ''),
        );
        const tabs = Array.from(list.querySelectorAll('[role=tab]'));
        const rowStarts = new Map<number, number>();
        for (const t of tabs) {
          const top = Math.round(t.getBoundingClientRect().top);
          if (!rowStarts.has(top)) rowStarts.set(top, left(t));
        }
        return {
          gapToken,
          inPage: main.contains(list),
          currentInView: (() => {
            const c = list.querySelector('[role=tab][aria-selected=true]');
            if (!c) return false;
            const r = c.getBoundingClientRect();
            return r.left >= lr.left - 1 && r.right <= lr.right + 1;
          })(),
          pageSideScroll: document.documentElement.scrollWidth > window.innerWidth + 1,
          bar: document.querySelector('nav[aria-label=Areas]') !== null,
          titleBelowTabs: h1r.top >= lr.bottom - 1,
          gap: h1r.top - lr.bottom,
          frameLeft,
          menuBox: menu?.getBoundingClientRect().left ?? null,
          tabLeft: [...rowStarts.values()],
          h1Left: left(h1),
          cut: tabs.filter((t) => t.getBoundingClientRect().right > lr.right + 1).length,
          wrapped: tabs.filter(
            (t) => t.getClientRects().length > 0 && t.scrollWidth > t.clientWidth + 1,
          ).length,
        };
      });
      if (m.inPage && m.titleBelowTabs)
        expect(Math.abs(m.gap - m.gapToken)).toBeLessThan(1.5);
      expect(Math.abs(m.h1Left - m.frameLeft)).toBeLessThan(1);
      if (width < 600) {
        expect(m.menuBox).toBeNull();
        expect(m.bar).toBe(true);
      }
      if (m.inPage) {
        for (const l of m.tabLeft) expect(Math.abs(l - m.frameLeft)).toBeLessThan(1);
        expect(m.cut).toBe(0);
      } else {
        expect(m.currentInView).toBe(true);
        expect(m.pageSideScroll).toBe(false);
      }
      expect(m.wrapped).toBe(0);
    });
  }
}

// LOOK49, UX-78: the audit log stays inside its pane, a date and time is one line, and Export sits with the rows
// (CRSP769: the pane's action, beside the rows; the prototype's AuditScreen has no Export of its own).
for (const width of [1300, 393, 360]) {
  test(`audit log: inside the pane, time on one line, Export with the rows at ${width} px`, async ({
    page,
  }) => {
    const mock = jobsAndDoctor(signedIn()).on('GET', '/api/v1/audit', {
      items: [
        {
          id: 2,
          at: '2026-11-21T14:08:00Z',
          actor: 'luis-mc',
          source: 'web',
          action: 'variable.restored',
          target_type: 'repository',
          target_id: 'luis-mc/ci-runners-shared-pool',
          summary: 'restored the variable BUILD_CACHE_REGISTRY to its saved value',
          sentence:
            'luis-mc restored the variable BUILD_CACHE_REGISTRY to its saved value',
          result: 'done',
          kind: 'person',
        },
      ],
    });
    await mock.install(page);
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/settings/audit');
    // CRSP769 (prototype settings215 AuditScreen): the audit log is the shared table named Audit log inside the pane
    // Audit log, one sentence for each change; the code, actor and event id sit under the row's Details fold.
    const pane = page.getByRole('region', { name: 'Audit log', exact: true });
    const table = pane.getByRole('table', { name: 'Audit log' });
    await expect(table).toBeVisible();
    const m = await page.evaluate(() => {
      const t = document.querySelector('.ds-pane table');
      const frame = t?.closest('.ds-pane');
      const box = t?.closest('.ds-hscroll__box') ?? t;
      const time = t?.querySelector('time') ?? null;
      const lines = time
        ? new Set(
            Array.from(
              (() => {
                const r = document.createRange();
                r.selectNodeContents(time);
                return r.getClientRects();
              })(),
            ).map((q) => Math.round(q.top)),
          ).size
        : 0;
      const exp = Array.from(document.querySelectorAll('button')).find(
        (b) => b.textContent === 'Export',
      );
      return {
        frameRight: frame?.getBoundingClientRect().right ?? 0,
        boxRight: box?.getBoundingClientRect().right ?? Infinity,
        lines,
        exportInPane: Boolean(frame && exp && frame.contains(exp)),
        rows: t?.textContent ?? '',
      };
    });
    expect(m.lines).toBe(1);
    expect(m.boxRight).toBeLessThanOrEqual(m.frameRight + 1);
    expect(m.exportInPane).toBe(true);
    expect(m.rows).not.toContain('detail=');
    await table.getByRole('button', { name: 'Details' }).click();
    await expect(pane).toContainText('luis-mc/ci-runners-shared-pool');
    await expectDomLayout(page, 'settings audit log', { spaceVar: '--ds-space-' });
  });
}

// LOOK49: the fields of Budget and slots top-align with their boxes on one line, however long a name or help is.
for (const width of [1300, 393, 360]) {
  test(`machine page: Budget and slots fields top-align at ${width} px`, async ({
    page,
  }) => {
    const mock = jobsAndDoctor(signedIn());
    await mock.install(page);
    await page.setViewportSize({ width, height: 900 });
    // LOOK334 (D598): one page, no tabs and no fold; Budget and slots is a section of it.
    await page.goto('/pool/machines/m1');
    await expect(page.getByRole('heading', { level: 1, name: 'build-1' })).toBeVisible();
    await expect(page.getByText('Time to finish running jobs')).toBeVisible();
    const rows = await page.evaluate(() => {
      const grid = document.querySelector('.ds-field-grid');
      const fields = Array.from(grid?.querySelectorAll(':scope > .ds-field') ?? []);
      return fields.map((f) => ({
        top: Math.round(f.getBoundingClientRect().top),
        box: Math.round(f.querySelector('.ds-number')?.getBoundingClientRect().top ?? -1),
      }));
    });
    // CRSP500, LOOK336: five fields; the job-started hook wait is in this grid again, saved by the page Save bar
    // (judged by machine-restart-gate.spec.ts).
    expect(rows.length).toBe(5);
    const byTop = new Map<number, number[]>();
    for (const r of rows) byTop.set(r.top, [...(byTop.get(r.top) ?? []), r.box]);
    for (const boxes of byTop.values()) expect(new Set(boxes).size).toBe(1);
    await expectDomLayout(page, 'machine detail', { spaceVar: '--ds-space-' });
  });
}

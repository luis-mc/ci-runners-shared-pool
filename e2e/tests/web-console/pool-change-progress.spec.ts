import { mkdirSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { judgeLayout, measureDomLayout } from '../../../scripts/design/dom-layout';
import { repository, signedIn } from './fixtures';
import { frames } from './ux-guards';

// CRSP405 (UX-10, UX-13, UX-51, UX-88): Setup > Pool setup > turning the pool off. The page reads the plan while the apply
// request is open, so the card's bar and the main bar fill step by step; the repository card clears the bar above it and its
// long name stays on one line at 360, 393 and 1300 px. CRSP405_SHOTS=<folder> keeps a picture of each state.
const LONG = 'luis-mc/shared-product-framework';
const OTHER = 'luis-mc/another-repository-with-a-long-name';
// TIMING.planPollMs of the console: how often the page asks for the plan.
const POLL_MS = 1000;

const step = (id: string, repo: number, action: string, text: string, state: string) => ({
  id,
  action,
  text,
  target: repo === 7 ? LONG : OTHER,
  repository_id: repo,
  needs_yes: false,
  state,
});
const frame = (planState: string, states: string[], error?: string) => ({
  id: 'p1',
  area: 'repositories',
  state: planState,
  created_at: '2026-11-28T10:00:00Z',
  created_by: 'octo',
  steps: [
    step('s1', 7, 'pool_off', `Turn the pool off for ${LONG}`, states[0] ?? 'planned'),
    step(
      's2',
      7,
      'sync_runners',
      `Adjust the pool runners for ${LONG}`,
      states[1] ?? 'planned',
    ),
    step('s3', 8, 'pool_off', `Turn the pool off for ${OTHER}`, states[2] ?? 'planned'),
    {
      ...step(
        's4',
        8,
        'sync_runners',
        `Adjust the pool runners for ${OTHER}`,
        states[3] ?? 'planned',
      ),
      ...(error ? { error } : {}),
    },
  ],
});

const FRAMES = {
  planned: frame('planned', []),
  start: frame('applying', ['running']),
  half: frame('applying', ['done', 'running']),
  second: frame('applying', ['done', 'done', 'running']),
  failed: frame(
    'failed',
    ['done', 'done', 'done', 'failed'],
    'GitHub refused: a permission is missing',
  ),
  done: frame('done', ['done', 'done', 'done', 'done']),
};

const repos = () => [
  repository({
    id: 7,
    full_name: LONG,
    owner: 'luis-mc',
    name: 'shared-product-framework',
    pool_on: true,
  }),
  repository({
    id: 8,
    full_name: OTHER,
    owner: 'luis-mc',
    name: 'another-repository-with-a-long-name',
    pool_on: true,
  }),
];

async function shot(page: Page, name: string, width: number) {
  const dir = process.env.CRSP405_SHOTS;
  if (!dir) return;
  mkdirSync(dir, { recursive: true });
  await page.screenshot({ path: `${dir}/${name}-${width}.png`, fullPage: true });
}

/** The judge measures at 360, 393 and 1300 px and leaves the page at the last: the page is put back to this test's width. */
async function judge(page: Page, name: string, size: { width: number; height: number }) {
  const problems = await measureDomLayout(page, {
    known: [],
    spaceVar: '--ds-space-',
    sectionGapVar: '--ds-space-6',
    focusVars: {
      width: '--ds-focus-width',
      offset: '--ds-focus-offset',
      glow: '--ds-glow-focus',
    },
    ready: () => frames(page),
  });
  await page.setViewportSize(size);
  expect(judgeLayout(name, problems, []).unknown).toEqual([]);
}

for (const size of [
  { width: 1300, height: 900 },
  { width: 393, height: 852 },
  { width: 360, height: 780 },
]) {
  test(`pool off: the bars fill step by step at ${size.width} px`, async ({ page }) => {
    // LOOK249 (OPT-30): the page asks for the plan every TIMING.planPollMs (1000 ms). The clock is faked, and each answer
    // that changes is followed by one poll period run at once, so the test does not wait for the real second.
    await page.clock.install();
    await page.setViewportSize(size);
    let current: unknown = FRAMES.planned;
    let release: () => void = () => {};
    const gate = new Promise<void>((r) => (release = r));
    const mock = signedIn()
      .on('GET', '/api/v1/github/repositories', {
        items: repos(),
        stale: { stale: false },
      })
      .on('POST', '/api/v1/repository-plans', FRAMES.planned)
      .on('POST', '/api/v1/repository-plans/:id/apply', async () => {
        await gate;
        return current;
      })
      .on('GET', '/api/v1/repository-plans/:id', () => current);
    await mock.install(page);
    await page.goto('/pool/repositories/change?to=off&repo=7&repo=8');
    await expect(page.getByText('What is removed').first()).toBeVisible();
    await shot(page, 'review', size.width);
    await page.getByRole('button', { name: /^Turn off 2 repositories/ }).click();
    await expect(page.locator('[data-primary][aria-busy="true"]')).toBeDisabled();
    await expect(page.getByRole('button', { name: 'Stop' })).toBeVisible();

    // One bar for the whole job, a counter in repositories, and one line per repository (CRSP514, UX-10, UX-13).
    const bar = page.getByRole('progressbar', { name: /of the whole job$/ });
    const counter = (text: string) => page.getByText(text, { exact: true });
    const row = (name: string, word: string) =>
      page
        .getByRole('list', { name: 'Progress' })
        .getByRole('listitem')
        .filter({ hasText: name })
        .filter({ hasText: word });

    current = FRAMES.start;
    await page.clock.runFor(POLL_MS);
    await expect(bar).toHaveAttribute('aria-valuenow', '0', { timeout: 10_000 });
    await expect(counter(`0 of 2 repositories done. Now: ${LONG}`)).toBeVisible();
    await expect(
      page.getByText(`Turning the pool off for ${LONG}`).first(),
    ).toBeVisible();
    // Only the repository whose turn has not started says waiting.
    await expect(row(OTHER, 'waiting')).toBeVisible();
    await expect(row(LONG, 'working')).toBeVisible();
    await judge(page, `pool change, started ${size.width}`, size);
    await shot(page, 'started', size.width);

    current = FRAMES.half;
    await page.clock.runFor(POLL_MS);
    await expect
      .poll(async () => Number(await bar.getAttribute('aria-valuenow')), {
        timeout: 10_000,
      })
      .toBeGreaterThan(0);
    await expect(
      page.getByText(`Adjusting the pool runners for ${LONG}`).first(),
    ).toBeVisible();
    await judge(page, `pool change, half ${size.width}`, size);
    await shot(page, 'halfway', size.width);

    // The page closes and opens again: the run goes on, and the step in hand is shown, never lost.
    current = FRAMES.second;
    await page.reload();
    await page.clock.runFor(POLL_MS);
    await expect(counter(`1 of 2 repositories done. Now: ${OTHER}`)).toBeVisible({
      timeout: 10_000,
    });
    await expect(row(LONG, 'done')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Stop' })).toBeVisible();
    await shot(page, 'reloaded', size.width);

    current = FRAMES.done;
    release();
    await page.clock.runFor(POLL_MS);
    await expect(page.getByText('The pool is off for 2 repositories.')).toBeVisible({
      timeout: 10_000,
    });
    await judge(page, `pool change, done ${size.width}`, size);
    await shot(page, 'done', size.width);
  });

  test(`pool off: a failed step is named with its error at ${size.width} px`, async ({
    page,
  }) => {
    await page.setViewportSize(size);
    const mock = signedIn()
      .on('GET', '/api/v1/github/repositories', {
        items: repos(),
        stale: { stale: false },
      })
      .on('GET', '/api/v1/repository-plans/:id', FRAMES.failed);
    await mock.install(page);
    await page.goto('/pool/repositories/change?to=off&repo=7&repo=8&plan=p1');
    await expect(
      page.getByText(/GitHub refused: a permission is missing/).first(),
    ).toBeVisible();
    await judge(page, `pool change, failed ${size.width}`, size);
    await shot(page, 'failed', size.width);
  });
}

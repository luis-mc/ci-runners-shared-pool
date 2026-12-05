// Settings > Updates and the Remove dialog (lifecycle standard) against the mocked API: policy and window, Check,
// the retry text after a failed test, an update on another machine, Remove disabled until a data choice is made,
// and the DOM layout of the page, the remove dialog and the banner at 360, 393, 1300 and 1800 px (guard A).
import type { components } from '../../../packages/contract/ts/generated/schema';
import { expect, test, type Page } from '@playwright/test';
import {
  domLayoutSource,
  judgeLayout,
  type LayoutProblem,
} from '../../../scripts/design/dom-layout';
import { signedIn } from './fixtures';

const WIDTHS = [
  { width: 360, height: 780 },
  { width: 393, height: 852 },
  { width: 1300, height: 900 },
  { width: 1800, height: 1000 },
] as const;

interface State {
  status: Record<string, unknown>;
  calls: { method: string; path: string; body: unknown }[];
}

// Typed by the contract: the mock can only say what the controller can say (CRSP225).
const base = (): components['schemas']['LifecycleStatus'] => ({
  state: 'up_to_date',
  current: '1.4.0',
  available: null,
  required: false,
  policy: 'automatic_when_idle',
  window: null,
  next_check_at: '2026-11-21T20:00:00Z',
  failures: null,
  waiting_for_jobs: false,
});

async function lifecycleApi(
  page: Page,
  over: Record<string, unknown> = {},
): Promise<State> {
  const st: State = { status: { ...base(), ...over }, calls: [] };
  await page.route('**/api/v1/update/**', async (route) => {
    const req = route.request();
    const path = new URL(req.url()).pathname;
    const text = req.postData();
    st.calls.push({
      method: req.method(),
      path,
      body: text ? (JSON.parse(text) as unknown) : undefined,
    });
    if (req.method() === 'GET') {
      if (path.endsWith('/status')) return route.fulfill({ json: st.status });
      if (path.endsWith('/history'))
        return route.fulfill({
          json: [
            {
              at: '2026-11-21T10:00:00Z',
              actor: 'luis',
              action: 'install',
              version: '1.4.0',
              result: 'ok',
            },
          ],
        });
      return route.fulfill({
        json: [
          { machine_id: 'm2', name: 'build-2', version: '1.3.0', state: 'needs_you' },
        ],
      });
    }
    if (path.endsWith('/policy'))
      st.status = { ...st.status, ...(text ? (JSON.parse(text) as object) : {}) };
    return route.fulfill({ json: {} });
  });
  await page.route('**/api/v1/remove', async (route) => {
    const text = route.request().postData();
    st.calls.push({
      method: 'POST',
      path: '/api/v1/remove',
      body: text ? (JSON.parse(text) as unknown) : undefined,
    });
    return route.fulfill({ json: {} });
  });
  return st;
}

async function layoutAtAllWidths(page: Page, screen: string): Promise<void> {
  const found: { width: number; rule: LayoutProblem['rule']; text: string }[] = [];
  for (const size of WIDTHS) {
    await page.setViewportSize(size);
    for (const p of await page.evaluate<LayoutProblem[]>(
      domLayoutSource({ spaceVar: '--ds-space-' }),
    ))
      found.push({ width: size.width, rule: p.rule, text: p.text });
  }
  const { unknown, stale } = judgeLayout(screen, found, []);
  expect([...unknown, ...stale]).toEqual([]);
}

test('Updates: policy, window and Look for updates (no history table, CRSP368)', async ({
  page,
}) => {
  await signedIn().install(page);
  const st = await lifecycleApi(page);
  await page.goto('/settings/updates');
  const card = page.getByRole('region', { name: 'Updates' });
  await expect(card).toBeVisible();
  await expect(card.getByText('Up to date. Version 1.4.0 is the newest.')).toBeVisible();
  await expect(page.getByRole('table', { name: 'Update history' })).toHaveCount(0);
  await expect(
    card.getByRole('link', { name: 'See all in the Audit log' }),
  ).toBeVisible();

  // LOOK143: choosing Only when I press Update posts nothing until Save; the body is the one choice.
  await card.getByRole('radio', { name: /Only when I press Update/ }).click();
  await expect(
    card.getByRole('radio', { name: /Only when I press Update/ }),
  ).toBeChecked();
  expect(st.calls.filter((c) => c.path === '/api/v1/update/policy')).toHaveLength(0);
  await page.getByRole('button', { name: 'Save' }).click();
  await expect
    .poll(() => st.calls.filter((c) => c.path === '/api/v1/update/policy').length)
    .toBe(1);
  expect(st.calls.find((c) => c.path === '/api/v1/update/policy')?.body).toEqual({
    choice: 'manual',
  });

  await card.getByRole('button', { name: 'Look for updates' }).click();
  await expect
    .poll(() => st.calls.filter((c) => c.path === '/api/v1/update/check').length)
    .toBe(1);
});

// LOOK143: Nights always has both times; From equal to Until is refused (Save disabled), and nothing posts until Save.
test('Updates: Nights needs a From that differs from Until', async ({ page }) => {
  await signedIn().install(page);
  const st = await lifecycleApi(page);
  await page.goto('/settings/updates');
  await page.getByRole('radio', { name: /Between set hours, 02:00 to 05:00/ }).click();
  const hours = page.getByRole('spinbutton', { name: 'Hours' });
  await hours.nth(0).focus();
  for (let i = 0; i < 3; i++) await page.keyboard.press('ArrowUp');
  await expect(
    page.getByRole('radio', { name: /Between set hours, 05:00 to 05:00/ }),
  ).toBeVisible();
  await expect(page.getByRole('button', { name: 'Save' })).toBeDisabled();
  expect(st.calls.filter((c) => c.path === '/api/v1/update/policy')).toHaveLength(0);
  await hours.nth(1).focus();
  await page.keyboard.press('ArrowUp');
  await page.getByRole('button', { name: 'Save' }).click();
  await expect
    .poll(() => st.calls.filter((c) => c.path === '/api/v1/update/policy').at(-1)?.body)
    .toEqual({
      policy: 'automatic_when_idle',
      window: { start: '05:00', end: '06:00' },
    });
});

test('Updates: a failed test says when it tries again; the banner offers a retry', async ({
  page,
}) => {
  await signedIn().install(page);
  await lifecycleApi(page, {
    state: 'rolled_back',
    available: '1.5.0',
    failures: { version: '1.5.0', count: 1, retry_at: '2026-11-21T20:00:00Z' },
  });
  await page.goto('/settings/updates');
  await expect(
    page
      .getByText(/failed its test\. Version 1\.4\.0 is running again\. We try again at/)
      .first(),
  ).toBeVisible();
  const banner = page.locator('[data-lifecycle="update-banner"]');
  await expect(banner).toHaveAttribute('data-state', 'failed');
  await expect(banner.getByRole('button', { name: 'Try again' })).toBeVisible();
});

test('Updates: start an update on another machine', async ({ page }) => {
  await signedIn().install(page);
  const st = await lifecycleApi(page, {
    state: 'available',
    available: '1.5.0',
    policy: 'ask_first',
  });
  await page.goto('/settings/updates');
  await page.getByRole('button', { name: 'Update build-2' }).click();
  const remote = page.getByRole('region', { name: 'Update build-2' });
  await remote.getByRole('button', { name: 'Update build-2' }).click();
  await expect
    .poll(() =>
      st.calls.find(
        (c) =>
          c.path === '/api/v1/update/install' &&
          (c.body as { machine_id?: string })?.machine_id,
      ),
    )
    .toBeTruthy();
});

test('Remove stays disabled until a data choice is made', async ({ page }) => {
  await signedIn().install(page);
  const st = await lifecycleApi(page);
  await page.goto('/settings/updates');
  await page.getByRole('button', { name: 'Remove crsp' }).click();
  const dialog = page.getByRole('dialog', { name: 'Remove crsp' });
  const confirm = dialog.getByRole('button', { name: 'Remove crsp' });
  await expect(confirm).toBeDisabled();
  await expect(dialog.getByText('Choose what happens to your data first.')).toBeVisible();
  await expect(dialog.getByRole('radio', { name: /Keep my data/ })).not.toBeChecked();
  await expect(
    dialog.getByRole('radio', { name: /Delete my data too/ }),
  ).not.toBeChecked();
  await dialog.getByRole('radio', { name: /Delete my data too/ }).check();
  await expect(confirm).toBeEnabled();
  await confirm.click();
  await expect
    .poll(() => st.calls.find((c) => c.path === '/api/v1/remove')?.body)
    .toEqual({ delete_data: true });
  await expect(page.getByText(/Removing crsp\. This page stops working/)).toBeVisible();
});

test('layout at 360, 393, 1300 and 1800 px: the page, the banner and the remove dialog', async ({
  page,
}) => {
  await signedIn().install(page);
  await lifecycleApi(page, {
    state: 'available',
    available: '1.5.0',
    policy: 'ask_first',
  });
  await page.goto('/settings/updates');
  await expect(page.getByRole('region', { name: 'Updates' })).toBeVisible();
  await expect(page.locator('[data-lifecycle="update-banner"]')).toBeVisible();
  await layoutAtAllWidths(page, 'settings updates lifecycle');
  await page.getByRole('button', { name: 'Remove crsp' }).click();
  await expect(page.getByRole('dialog', { name: 'Remove crsp' })).toBeVisible();
  await layoutAtAllWidths(page, 'remove dialog');
});

// LOOK143: the update window as Whenever the pool is idle (no pickers), Nights (From and Until) and across midnight.
test('layout at 360, 393, 1300 and 1800 px: the update window as idle and as Nights', async ({
  page,
}) => {
  await signedIn().install(page);
  await lifecycleApi(page);
  await page.goto('/settings/updates');
  await expect(
    page.getByRole('radio', { name: /Whenever the pool is idle/ }),
  ).toBeChecked();
  await layoutAtAllWidths(page, 'update window idle');
  await page.getByRole('radio', { name: /Between set hours, 02:00 to 05:00/ }).click();
  await expect(page.getByRole('group', { name: 'From' })).toBeVisible();
  await layoutAtAllWidths(page, 'update window nights');
});

test('layout at 360, 393, 1300 and 1800 px: the update window across midnight', async ({
  page,
}) => {
  await signedIn().install(page);
  await lifecycleApi(page, { window: { start: '22:00', end: '05:30' } });
  await page.goto('/settings/updates');
  await expect(page.getByRole('group', { name: 'From' })).toBeVisible();
  await layoutAtAllWidths(page, 'update window across midnight');
});

// CRSP409: a running update says its true stage, from and to, and what it waits on; Cancel ends it while it waits.
const running = (
  progress: components['schemas']['UpdateProgress'],
): Record<string, unknown> => ({
  state: progress.stage === 'waiting_for_jobs' ? 'waiting' : progress.stage,
  current: '0.1.32',
  available: '0.1.34',
  waiting_for_jobs: progress.stage === 'waiting_for_jobs',
  progress,
});
const answering: components['schemas']['UpdateProgress'] = {
  stage: 'waiting_for_jobs',
  from: '0.1.32',
  to: '0.1.34',
  since: '2026-11-28T21:38:42Z',
  jobs: 0,
  cancellable: true,
};
const waitingNoAnswer: components['schemas']['UpdateProgress'] = {
  ...answering,
  no_answer_since: '2026-11-28T21:38:42Z',
};

test('Updates: a running update says the stage, from and to, what it waits on, and cancels (CRSP409)', async ({
  page,
}) => {
  await signedIn().install(page);
  const st = await lifecycleApi(page, running(waitingNoAnswer));
  await page.goto('/settings/updates');
  const card = page.getByRole('region', { name: 'Updates' });
  await expect(card.getByText('Waiting for jobs to end')).toBeVisible();
  await expect(card.getByText('Updating 0.1.32 → 0.1.34')).toBeVisible();
  await expect(card.getByText(/^Waiting for the machine to answer since /)).toBeVisible();
  await expect(card.getByText('Installing')).toHaveCount(0);
  await expect(card.getByRole('progressbar')).toHaveCount(0);
  await layoutAtAllWidths(page, 'updates running waiting');
  await card.getByRole('button', { name: 'Cancel the update' }).click();
  await expect
    .poll(() => st.calls.filter((c) => c.path === '/api/v1/update/cancel').length)
    .toBe(1);
});

test('Updates: downloading shows its percent; installing has no Cancel (CRSP409)', async ({
  page,
}) => {
  await signedIn().install(page);
  const st = await lifecycleApi(
    page,
    running({
      ...answering,
      stage: 'downloading',
      percent: 55,
    }),
  );
  await page.goto('/settings/updates');
  const card = page.getByRole('region', { name: 'Updates' });
  await expect(card.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '55');
  await expect(card.getByText('Downloading 55%').first()).toBeVisible();
  await layoutAtAllWidths(page, 'updates running downloading');
  st.status = {
    ...st.status,
    ...running({
      ...answering,
      stage: 'installing',
      cancellable: false,
    }),
  };
  await page.reload();
  await expect(card.getByText('Installing').first()).toBeVisible();
  await expect(card.getByRole('button', { name: 'Cancel the update' })).toHaveCount(0);
  await layoutAtAllWidths(page, 'updates running installing');
});

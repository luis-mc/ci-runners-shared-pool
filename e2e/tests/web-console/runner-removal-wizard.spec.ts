// CRSP809 (owner D626, prototype LOOK363): the Remove a runner wizard against the mocked removal API (runners R5.218).
// First run (Confirm), running, stopped, failed, done and done after reload; later steps cannot be pressed, Stop is
// there while it runs, Remove is disabled and says Removing while it runs; the runner page and the Runners list say
// Removing k of n; a removed runner's address shows Done. DOM layout at 360, 393 and 1300 px (UX-10, UX-15) and the
// wizard rules (UX-5, UX-30, UX-54).
import { expect, test, type Page } from '@playwright/test';
import {
  domLayoutSource,
  judgeLayout,
  type LayoutProblem,
} from '../../../scripts/design/dom-layout';
import { failure, runner, signedIn } from './fixtures';

const WIDTHS = [
  { width: 360, height: 780 },
  { width: 393, height: 852 },
  { width: 1300, height: 900 },
] as const;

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

type State = 'running' | 'stopping' | 'stopped' | 'failed' | 'done';
const KINDS = ['wait', 'unregister', 'stop', 'files', 'record'] as const;
const plan = (state: State, at: number) => ({
  runner_id: 'r1',
  runner_name: 'crsp-linux-1',
  state,
  reason: state === 'failed' ? 'GitHub did not accept the request.' : undefined,
  steps: KINDS.map((kind, i) => ({
    id: `s${i + 1}`,
    kind,
    target: kind === 'record' || kind === 'wait' ? 'crsp-linux-1' : 'octo/app',
    state:
      state === 'done' || i < at - 1
        ? 'done'
        : i === at - 1
          ? state === 'failed'
            ? 'failed'
            : state === 'stopped'
              ? 'waiting'
              : 'running'
          : 'waiting',
    reason:
      state === 'failed' && i === at - 1
        ? 'GitHub did not accept the request.'
        : undefined,
  })),
  current: state === 'done' ? 0 : at,
  total: KINDS.length,
  can_stop: state === 'running',
  can_retry: state === 'failed' || state === 'stopped',
  record_gone: state === 'done',
  attempt: 1,
});
const ITEMS = [
  { kind: 'registration', text: 'The registration of runner crsp-linux-1 on GitHub' },
  { kind: 'folder', text: 'The runner folder /var/lib/crsp/runners/crsp-linux-1' },
];

function world(start: ReturnType<typeof plan> | undefined) {
  let current = start;
  const mock = signedIn()
    .on('GET', '/api/v1/runners/r1', () =>
      current?.record_gone ? failure(404, 'not_found', 'No such runner') : runner(),
    )
    .on('GET', '/api/v1/runners/r1/removal', () =>
      current ? current : failure(404, 'not_found', 'No removal'),
    )
    .on('DELETE', '/api/v1/runners/r1', (call: { query: URLSearchParams }) => {
      if (call.query.get('confirm') !== 'true')
        return failure(409, 'needs_confirmation', 'needs a yes', ITEMS);
      current = plan('running', current?.current || 1);
      return runner({ state: 'removing' });
    })
    .on('POST', '/api/v1/runners/r1/removal/stop', () => {
      current = plan('stopping', current?.current ?? 1);
      return current;
    });
  return { mock, set: (p: typeof current) => (current = p) };
}

test('first run: Confirm lists what goes, later steps are locked, Remove runs the plan and Stop is there', async ({
  page,
}) => {
  const w = world(undefined);
  await w.mock.install(page);
  await page.goto('/pool/runners/r1/remove');
  await expect(
    page.getByText('The registration of runner crsp-linux-1 on GitHub'),
  ).toBeVisible();
  await expect(
    page.getByText('Nothing is kept. crsp can make the runner again.'),
  ).toBeVisible();
  const steps = page.getByRole('list', { name: 'Steps' });
  await expect(steps.getByRole('button', { name: /Removing/ })).toBeDisabled();
  await expect(steps.getByRole('button', { name: /Done/ })).toBeDisabled();
  await layoutAtAllWidths(page, 'remove a runner, confirm');
  await page.getByRole('button', { name: 'Remove', exact: true }).click();
  await expect(
    page.getByText(/Step 1 of 5: Wait for the job of crsp-linux-1/),
  ).toBeVisible();
  await expect(page.getByRole('button', { name: 'Stop', exact: true })).toBeVisible();
  await expect(
    page.locator('button[data-kind="danger"][data-busy="true"]'),
  ).toBeDisabled();
  await layoutAtAllWidths(page, 'remove a runner, running');
  expect(
    w.mock.calls.filter((c) => c.method === 'DELETE').map((c) => c.query.get('confirm')),
  ).toEqual(['false', 'true']);
  w.set(plan('done', 5));
  await expect(page.getByText('crsp-linux-1 is removed')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Open Runners' })).toBeVisible();
  await layoutAtAllWidths(page, 'remove a runner, done');
});

test('stopped and failed: the note names the step, Resume and Try again go on', async ({
  page,
}) => {
  const w = world(plan('stopped', 3));
  await w.mock.install(page);
  await page.goto('/pool/runners/r1/remove');
  await expect(page.getByText(/Removal stopped before step 3 of 5\./)).toBeVisible();
  await layoutAtAllWidths(page, 'remove a runner, stopped');
  w.set(plan('failed', 2));
  await page.reload();
  await expect(
    page.getByText(/Step 2 of 5 did not finish: Take octo\/app off GitHub\./),
  ).toBeVisible();
  await expect(page.getByRole('button', { name: 'Close' })).toBeVisible();
  await layoutAtAllWidths(page, 'remove a runner, failed');
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(page.getByText(/Step 2 of 5: Take octo\/app off GitHub/)).toBeVisible();
});

test('a removed runner address shows Done after a reload, never an error', async ({
  page,
}) => {
  const w = world(plan('done', 5));
  await w.mock.install(page);
  await page.goto('/pool/runners/r1');
  await expect(page.getByText('crsp-linux-1 is removed')).toBeVisible();
  await expect(page.getByText(/Could not/)).toHaveCount(0);
  await layoutAtAllWidths(page, 'remove a runner, done after reload');
});

test('while a removal runs the runner page has one line and no Start, and the list says removing k/n', async ({
  page,
}) => {
  const running = plan('running', 3);
  const w = world(running);
  w.mock
    .on(
      'GET',
      '/api/v1/runners/r1',
      runner({ state: 'removing', can_start: true, removal: running }),
    )
    .on('GET', '/api/v1/runners', {
      items: [runner({ state: 'removing', removal: running })],
    });
  await w.mock.install(page);
  await page.goto('/pool/runners/r1');
  await expect(page.getByText(/Removing: step 3 of 5/)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Start', exact: true })).toHaveCount(0);
  await layoutAtAllWidths(page, 'runner page, removing');
  await page.goto('/pool/runners');
  await expect(page.getByText('removing 3/5')).toBeVisible();
});

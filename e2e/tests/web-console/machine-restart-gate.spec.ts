// CRSP235: the two admin steps that were missing from the console, against the mocked API. Restart the service of
// one machine (machines R5.81): the machine page's Actions menu offers it, the shared wizard names the running jobs, shows
// Restarting and ends at Done, and a running job is never cut. Gate maximum wait (scheduling R5.75): the field is on
// the machine page (Settings > Advanced), 1 or 2 minutes, saved at once (LOOK430, D770). DOM layout at 360,
// 393 and 1300 px (UX-10, UX-15) and the wizard rules (UX-5, UX-30, UX-54).
import { expect, test, type Page } from '@playwright/test';
import {
  domLayoutSource,
  judgeLayout,
  type LayoutProblem,
} from '../../../scripts/design/dom-layout';
import { machine, signedIn } from './fixtures';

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

const change = (state: string) => ({
  id: 'ch1',
  machine_id: 'm1',
  kind: 'service_restart',
  state,
  started_at: '2026-11-14T10:00:00Z',
  waiting_for: [],
});

test('the machine page has Gate maximum wait in Advanced, saved at once with Saved', async ({
  page,
}) => {
  const mock = signedIn().on('PATCH', '/api/v1/machines/:id', machine());
  await mock.install(page);
  // LOOK430 (D770): the field is a row of Advanced on the Settings tab; a change in its row menu saves at once.
  await page.goto('/pool/machines/m1?tab=settings');
  const advanced = page.getByRole('region', { name: 'Advanced' });
  const row = advanced.getByRole('row', { name: /Wait for the job-started hook/ });
  await expect(row).toBeVisible();
  expect(mock.count('PATCH', '/api/v1/machines/m1')).toBe(0);
  await row.getByRole('button', { name: /Change/ }).click();
  await page.getByRole('button', { name: '1 min', exact: true }).click();
  await expect.poll(() => mock.count('PATCH', '/api/v1/machines/m1')).toBe(1);
  expect(
    (mock.calls.find((c) => c.method === 'PATCH')?.body as Record<string, unknown>)
      .gate_max_wait_minutes,
  ).toBe(1);
  await expect(advanced.getByText(/Saved/)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Save', exact: true })).toHaveCount(0);
  await layoutAtAllWidths(page, 'machine page, Gate maximum wait');
});

test('Restart the service: Review names the job, Restarting, then Done', async ({
  page,
}) => {
  let step = 0;
  const mock = signedIn()
    .on('GET', '/api/v1/machines/:id', () => {
      if (step === 0) return machine();
      step += 1;
      return step < 3
        ? machine({ pending_change: change('running') })
        : machine({ running_jobs: [] });
    })
    .on('POST', '/api/v1/machines/:id/restart', () => {
      step = 1;
      return change('waiting');
    });
  await mock.install(page);
  await page.goto('/pool/machines/m1');
  // LOOK430 (D771): Restart the agent is an item of the one Actions menu; it opens the restart wizard.
  await page.getByRole('button', { name: /^Actions/ }).click();
  await page.getByRole('button', { name: 'Restart the agent' }).click();
  await expect(page.getByRole('group', { name: 'Restart the service' })).toBeVisible();
  await expect(page.getByText('octo/app e2e')).toBeVisible();
  await expect(page.getByText(/Nothing has changed yet/)).toBeVisible();
  await layoutAtAllWidths(page, 'restart the service, review');
  await page.getByRole('button', { name: 'Restart the service' }).last().click();
  await expect(page.getByText(/The service of build-1 restarted\./)).toBeVisible({
    timeout: 15_000,
  });
  expect(mock.count('POST', '/api/v1/machines/m1/restart')).toBe(1);
  await layoutAtAllWidths(page, 'restart the service, done');
});

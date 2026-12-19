// LOOK465 (port of LOOK446; D812, D813, D814): the First run checklist on /setup and the guide bar on the pages of the app, against the
// mocked API. DOM layout at 360, 393 and 1300 px (UX-10, UX-15) in each state of the checklist.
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

const setup = (machine: 'todo' | 'done', repository: 'todo' | 'done' = 'todo') => ({
  has_app: true,
  has_owner: true,
  setup_link_redeemed: true,
  steps: { connect_github: 'done', first_machine: machine, first_repository: repository },
});

test('the checklist has three lines and one primary: Add a machine (D812)', async ({
  page,
}) => {
  const mock = signedIn()
    .on('GET', '/api/v1/setup', setup('todo'))
    .on('GET', '/api/v1/github/repositories', { items: [], stale: { stale: false } });
  await mock.install(page);
  await page.goto('/setup?wizard=1');
  await expect(page.getByText('Step 2 of 3: Add machines.')).toBeVisible();
  await expect(page.getByText('This waits for Add machines.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'I only use this PC' })).toBeVisible();
  await expect(page.locator('[data-kind="primary"]:visible')).toHaveCount(1);
  await expect(page.getByText(/First run: step/)).toHaveCount(0);
  await layoutAtAllWidths(page, 'first run checklist, add machines');
});

test('Turn on a repository is the current line once a machine is in (D807, D814)', async ({
  page,
}) => {
  const mock = signedIn()
    .on('GET', '/api/v1/setup', setup('done'))
    .on('GET', '/api/v1/github/repositories', { items: [], stale: { stale: false } });
  await mock.install(page);
  await page.goto('/setup?wizard=1');
  await expect(page.getByText('Step 3 of 3: Turn on a repository.')).toBeVisible();
  await expect(page.getByText('A machine is in the pool.')).toBeVisible();
  await layoutAtAllWidths(page, 'first run checklist, turn on a repository');
});

test('the guide bar goes with the person to the pages of the app (D812)', async ({
  page,
}) => {
  const mock = signedIn()
    .on('GET', '/api/v1/setup', setup('todo'))
    .on('GET', '/api/v1/github/repositories', { items: [], stale: { stale: false } });
  await mock.install(page);
  await page.goto('/pool/repositories');
  await expect(page.getByText('First run: step 2 of 3, add a machine.')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Open the checklist' })).toBeVisible();
  await layoutAtAllWidths(page, 'first run guide bar');
  await page.getByRole('button', { name: 'Add a machine' }).first().click();
  expect(new URL(page.url()).pathname).toBe('/pool/machines/add');
  // On the page it asks for, the bar has no button for it.
  await expect(page.getByText('First run: step 2 of 3, add a machine.')).toBeVisible();
});

// LOOK483 (owner 19 Dec 2026, UX-126): every Issues row and every Doctor row has one button. When crsp cannot fix the
// row, the button opens the exact page of the thing the row is about (Open build-1, Open crsp-linux-1, Open octo/app),
// never the list the person came from (Open Runners, Open Machines, Open Repositories) and never Open Doctor.
import { expect, test, type Page } from '@playwright/test';
import { signedIn } from './fixtures';
import { finding } from './jobs-doctor-fixtures';

const lastRun = new Date(Date.now() - 60_000).toISOString();
const BAD = /^Open (Runners|Machines|Repositories|Doctor)\b/;

const items = [
  finding({
    check: 'machine.thing',
    subject: { kind: 'machine', id: 'm1', name: 'build-1' },
    title: 'build-1 needs a look',
    fix: { text: 'Look at it.', link: '/pool/machines' },
  }),
  finding({
    check: 'runner.thing',
    subject: { kind: 'runner', id: 'r1', name: 'crsp-linux-1' },
    title: 'crsp-linux-1 needs a look',
    fix: { text: 'Look at it.', link: '/pool/runners' },
  }),
  finding({
    check: 'repo.thing',
    subject: { kind: 'repository', id: '7', name: 'octo/app' },
    title: 'octo/app needs a look',
    fix: { text: 'Look at it.', link: '/pool/repositories' },
  }),
  finding({
    check: 'machine.other',
    subject: { kind: 'machine', id: 'm1', name: 'build-1' },
    title: 'build-1 needs another look',
    fix: { text: 'Look at it too.', link: '/doctor' },
  }),
];

const api = () =>
  signedIn().on('GET', '/api/v1/doctor/findings', { items, last_run_at: lastRun });

async function noListButtons(page: Page, region: string) {
  const pane = page.getByRole('region', { name: region, exact: true });
  await expect(pane).toBeVisible();
  await expect(pane.getByRole('button', { name: BAD })).toHaveCount(0);
  await expect(page.getByRole('button', { name: BAD })).toHaveCount(0);
  return pane;
}

test('Doctor: a row crsp cannot fix opens its own page, never a list or Doctor', async ({
  page,
}) => {
  await api().install(page);
  await page.goto('/doctor');
  const pane = await noListButtons(page, 'To fix');
  await pane.getByRole('button', { name: /^Open crsp-linux-1/ }).click();
  await expect.poll(() => new URL(page.url()).pathname).toBe('/pool/runners/r1');
});

test('Runners > Issues: the row opens the runner, and the one primary is not Open Doctor', async ({
  page,
}) => {
  await api().install(page);
  await page.goto('/pool/runners/issues');
  await noListButtons(page, 'Runner setup issues');
  await expect(page.getByRole('button', { name: 'Run checks again' })).toBeVisible();
});

test('Machines > Issues: the row opens the machine, not the Machines list', async ({
  page,
}) => {
  await api().install(page);
  await page.goto('/pool/machines/issues');
  const pane = await noListButtons(page, 'Machine and runner setup issues');
  await pane
    .getByRole('button', { name: /^Open build-1/ })
    .first()
    .click();
  await expect.poll(() => new URL(page.url()).pathname).toBe('/pool/machines/m1');
});

test('Repositories > Issues: the row opens the repository, not the Repositories list', async ({
  page,
}) => {
  await api().install(page);
  await page.goto('/pool/repositories/issues');
  const pane = await noListButtons(page, 'Repository issues');
  await pane
    .getByRole('button', { name: /^Open octo\/app/ })
    .first()
    .click();
  await expect
    .poll(() => new URL(page.url()).pathname)
    .toBe('/pool/repositories/octo/app');
});

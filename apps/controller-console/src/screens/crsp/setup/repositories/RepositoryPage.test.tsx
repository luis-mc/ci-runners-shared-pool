// LOOK429 (owner D726, replaces the LOOK336 one-page test): the repository page is TABS again: Overview (default), Setup steps, Jobs,
// Image, Policy. The tab is in `?tab=`; the old anchors open the tab that holds them (#needs -> Jobs, #runs-on-pr -> Setup steps,
// #hosted-fallback -> Policy). D599: no live data. D759 the needs table is on Jobs, D762 job sizes read only, D765 Image read only,
// D737 no hosted-fallback setting, D776 to D781 Policy has two overrides in row menus (no Labels, no Runner groups, no switches).
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import type { Schemas } from '../../../../api/api';
import { apiError, renderApp, repository, signedIn } from '../../../../testing/mock';
import { REPO_TAB_WORDS as T } from './repoWords';

afterEach(cleanup);

const r = repository({ pool_on: true });
const notBuilt = () =>
  apiError(501, 'not_implemented', 'this operation is not built yet');
const needsReport = {
  repository_id: 7,
  full_name: 'octo/app',
  status: 'needs_fix',
  scanned_at: '2026-12-02T09:00:00Z',
  items: [
    {
      id: 'n1',
      status: 'needs_fix',
      action: 'change_workflow',
      container: false,
      hosted: false,
      labels: ['self-hosted', 'big-box'],
      served_by: [],
      jobs: [{ workflow: 'ci.yml', job: 'build', line: 3 }],
      problem: 'The workflow names big-box in runs-on.',
    },
  ],
} as unknown as Schemas['RepositoryNeeds'];
const sizeRow = {
  repository: 'octo/app',
  job: 'build',
  class: 'normal',
  source: 'default',
  weight: { cpu: 2, memory: 4 },
  reasons: [],
  services: [],
  override_console: '',
  override_file: '',
  reset_note: '',
  copy_line: 'build: heavy',
} as Schemas['JobSizeRow'];
const profile = {
  id: 'rust',
  title: 'Rust',
  kind: 'standard',
  layers: [{ name: 'Rust toolchain layer', purpose: 'Compiler and cargo' }],
  toolchains: [{ tool: 'cargo-nextest', version: 'test runner' }],
  services: [],
  repositories: [],
} as unknown as Schemas['ImageProfile'];

// The mock repository keeps 2 parallel jobs; the pool's default is 6, so a repository at its defaults is built here.
const atDefaults = repository({
  pool_on: true,
  policy: { ...r.policy, max_parallel_jobs: 6, priority: 10 },
});
const world = (repo = atDefaults) =>
  signedIn()
    .on('GET', '/api/v1/github/repositories', { items: [repo], stale: { stale: false } })
    .on('GET', '/api/v1/repositories/:id', repo)
    .on('GET', '/api/v1/repositories/:id/needs', needsReport)
    .on('GET', '/api/v1/job-sizes', {
      repository: 'octo/app',
      items: [sizeRow],
      cost_table: [],
      file_error: '',
    })
    .on('GET', '/api/v1/repositories/:id/image-profile', {
      chosen: '',
      profile,
      choices: [profile],
    })
    .on('GET', '/api/v1/repositories/:repositoryId/switch-pr', notBuilt)
    .on('GET', '/api/v1/repositories/:repositoryId/workflow-checks', notBuilt)
    .on('GET', '/api/v1/insights/guardrails', notBuilt)
    .on('GET', '/api/v1/insights/findings', notBuilt)
    .on('GET', '/api/v1/doctor/findings', {
      items: [],
      last_run_at: '2026-12-02T09:00:00Z',
    });

const open = async (path = '') => {
  renderApp(world(), `/pool/repositories/octo/app${path}`);
  await screen.findByRole('heading', { level: 1, name: 'app' });
  // D755: the loading page shows the same title, so wait for the data before anything else.
  await waitFor(() => expect(screen.queryByText(/Loading the repository/)).toBeNull());
  await screen.findByRole('tablist', { name: T.label });
};
/** A number is set on the keypad of its field: the first key replaces the value, Done closes it. */
async function typeNumber(field: RegExp, keys: string[]) {
  fireEvent.click(await screen.findByRole('button', { name: field }));
  const dialog = await screen.findByRole('dialog');
  for (const k of keys) fireEvent.click(within(dialog).getByRole('button', { name: k }));
  fireEvent.click(within(dialog).getByRole('button', { name: 'Done' }));
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
}
const h2 = (name: string | RegExp) => screen.findByRole('heading', { level: 2, name });
const tabs = () =>
  within(screen.getByRole('tablist', { name: T.label })).getAllByRole('tab');
const selected = () =>
  tabs()
    .filter((t) => t.getAttribute('aria-selected') === 'true')
    .map((t) => t.textContent);

describe('repository page, tabs', () => {
  it('shows the name as the title with the owner under it (D755)', async () => {
    await open();
    const head = screen.getByRole('heading', { level: 1, name: 'app' }).closest('header');
    expect(head?.querySelector('.ds-page-header__sub')?.textContent).toBe('octo');
  });

  it('has the five tabs, Issues last and no Activity, Overview selected when the address names none (D726, D816, D817)', async () => {
    await open();
    expect(tabs().map((t) => t.textContent)).toEqual([
      T.overview,
      T.jobs,
      T.settings,
      T.about,
      'Issues 0',
    ]);
    expect(selected()).toEqual([T.overview]);
    expect(await h2('Now')).toBeTruthy();
    expect(screen.queryByRole('tab', { name: /Activity/ })).toBeNull();
    // D816: the setup steps are on the Overview; the Topics list and the runs pane are gone.
    expect(await h2(/^3\. Switch to crsp runners/)).toBeTruthy();
    expect(screen.queryByRole('heading', { level: 2, name: 'Topics' })).toBeNull();
    expect(screen.queryByRole('heading', { level: 2, name: 'Its runs' })).toBeNull();
  });

  it('opens each tab by its ?tab= address', async () => {
    const cases: [string, string, () => Promise<unknown>][] = [
      ['jobs', T.jobs, () => h2(/^Job sizes/)],
      ['settings', T.settings, () => h2('Which jobs and how many')],
      ['about', T.about, () => h2('Facts')],
      ['issues', 'Issues 0', () => h2(/^Repository issues/)],
    ];
    for (const [id, label, see] of cases) {
      cleanup();
      await open(`?tab=${id}`);
      expect(selected()).toEqual([label]);
      expect(await see()).toBeTruthy();
    }
  });

  it('a press on a tab puts it in the address and keeps the head', async () => {
    await open();
    fireEvent.click(screen.getByRole('tab', { name: T.jobs }));
    expect(await h2(/^Job sizes/)).toBeTruthy();
    expect(selected()).toEqual([T.jobs]);
    expect(screen.getByRole('heading', { level: 1, name: 'app' })).toBeTruthy();
    fireEvent.click(screen.getByRole('tab', { name: T.overview }));
    expect(await h2('Now')).toBeTruthy();
    expect(selected()).toEqual([T.overview]);
  });

  it('the old tab names land on the tab that took them over (D816)', async () => {
    for (const [id, label, see] of [
      ['steps', T.overview, () => h2(/^3\. Switch to crsp runners/)],
      ['image', T.settings, () => h2(/^What the image holds/)],
      ['policy', T.settings, () => h2('Which jobs and how many')],
      ['activity', T.overview, () => h2('Now')],
    ] as const) {
      cleanup();
      await open(`?tab=${id}`);
      expect(selected()).toEqual([label]);
      expect(await see()).toBeTruthy();
    }
  });

  it('an unknown ?tab= falls back to Overview', async () => {
    await open('?tab=rules');
    expect(selected()).toEqual([T.overview]);
    expect(await h2('Now')).toBeTruthy();
  });

  it('the old anchors open the tab that holds them', async () => {
    for (const [hash, label] of [
      ['#needs', T.jobs],
      ['#runs-on-pr', T.overview],
      ['#hosted-fallback', T.settings],
      ['#problem-x', 'Issues 0'],
    ] as const) {
      cleanup();
      await open(hash);
      expect(selected()).toEqual([label]);
    }
  });

  it('shows no live data: no last jobs, no live line, no machines used (D599)', async () => {
    await open();
    expect(
      screen.queryByRole('heading', { level: 2, name: /^Its last jobs/ }),
    ).toBeNull();
    expect(screen.queryByText('Machines used')).toBeNull();
    expect(
      screen.queryByText(/Checked against the machines that are online now/),
    ).toBeNull();
  });

  it('shows no pane of the one-page layout any more (D760, D763, D764, D776 to D781)', async () => {
    await open();
    for (const t of [
      'Job slots',
      'CI checks',
      'Extra packages',
      'Hosted fallback',
      'Guardrails',
      'Rollout',
    ])
      expect(screen.queryByRole('heading', { level: 2, name: t })).toBeNull();
    expect(screen.queryByRole('tab', { name: 'Rollout' })).toBeNull();
  });
});

describe('Setup steps on the Overview', () => {
  it('shows a done step as one line and the step that needs the person as a box (D758, D779)', async () => {
    await open();
    // D758: the done steps are one line; only the step that needs the person is a box.
    expect(await screen.findByText('Pool on')).toBeTruthy();
    expect(await h2(/^3\. Switch to crsp runners/)).toBeTruthy();
    expect(screen.queryByRole('heading', { level: 2, name: /^1\. / })).toBeNull();
  });
});

describe('Jobs tab', () => {
  it('holds the needs table and the job sizes, in that order (D759)', async () => {
    await open('?tab=jobs');
    const needs = (await h2('What the jobs need')).closest('.ds-pane') as HTMLElement;
    const sizes = (await h2(/^Job sizes/)).closest('.ds-pane') as HTMLElement;
    expect(
      needs.compareDocumentPosition(sizes) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(
      await within(needs).findByText('The workflow names big-box in runs-on.'),
    ).toBeTruthy();
  });

  it('shows the job sizes read only, a change goes through a row menu (D762)', async () => {
    await open('?tab=jobs');
    const table = await screen.findByRole('table', { name: 'Job sizes' });
    // No select or text box on a row: the size is one sentence.
    expect(within(table).queryByRole('combobox')).toBeNull();
    expect(within(table).queryByRole('textbox')).toBeNull();
    expect(
      within(table).getByText(/Normal · CPU 2, memory 4 · the default/),
    ).toBeTruthy();
    fireEvent.click(within(table).getByRole('button', { name: /Change size/ }));
    for (const w of ['Automatic (now)', 'Light', 'Normal', 'Heavy'])
      expect(await screen.findByRole('button', { name: w })).toBeTruthy();
  });
});

describe('Image on the Settings tab', () => {
  it('shows the layers from the image profile, read only (D765)', async () => {
    await open('?tab=settings');
    const table = await screen.findByRole('table', { name: 'What the image holds' });
    expect(within(table).getByText('Rust toolchain layer')).toBeTruthy();
    expect(within(table).getByText('Compiler and cargo')).toBeTruthy();
    expect(within(table).getByText('cargo-nextest')).toBeTruthy();
    expect(
      within(table).getAllByText('Detected from the repository: Rust.').length,
    ).toBeGreaterThan(0);
    // Nothing to pick or press in the table: it has no form control.
    expect(within(table).queryByRole('combobox')).toBeNull();
    expect(within(table).queryByRole('textbox')).toBeNull();
    // D818: Settings never fold, and the image comes after the policy.
    expect(document.querySelector('details')).toBeNull();
    expect(
      (await h2('Which jobs and how many')).compareDocumentPosition(
        table.closest('.ds-pane') as HTMLElement,
      ) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });
});

describe('Policy on the Settings tab', () => {
  it('has Maximum parallel jobs and Priority as rows with a row menu, no Labels or Runner groups (D776 to D781)', async () => {
    await open('?tab=settings');
    expect(
      await screen.findByText(/^Maximum parallel jobs: the pool shares/),
    ).toBeTruthy();
    expect(
      screen.getByText(/^Priority: the same as the other repositories/),
    ).toBeTruthy();
    // One Override menu per row, the first for Maximum parallel jobs, the second for Priority.
    expect(screen.getAllByRole('button', { name: 'Override' })).toHaveLength(2);
    expect(screen.queryByLabelText('Labels')).toBeNull();
    expect(screen.queryByLabelText(/Runner groups/)).toBeNull();
    expect(screen.queryByRole('textbox')).toBeNull();
    // No number field until an override is chosen; no switch for forks, database or caches.
    expect(
      screen.queryByRole('button', { name: /^(Maximum parallel jobs|Priority)/ }),
    ).toBeNull();
    expect(screen.queryByRole('checkbox')).toBeNull();
    expect(screen.queryByRole('radio')).toBeNull();
  });

  it('says the rest as facts and points to Where jobs run for the hosted fallback (D737, D781)', async () => {
    await open('?tab=settings');
    expect(await h2('How the jobs run')).toBeTruthy();
    expect(screen.getByText(/^A database for each job:/)).toBeTruthy();
    expect(screen.getByText(/^Caches: crsp keeps them/)).toBeTruthy();
    expect(
      screen.getByRole('link', { name: 'Open Where jobs run' }).getAttribute('href'),
    ).toBe('/pool/configuration');
    expect(screen.queryByRole('radio', { name: /GitHub-hosted/ })).toBeNull();
  });

  it('an override from the row menu shows the field; Save and Cancel come with the change, and Cancel puts it back', async () => {
    await open('?tab=settings');
    const save = () => screen.getByRole<HTMLButtonElement>('button', { name: 'Save' });
    expect(save().disabled).toBe(true);
    expect(screen.queryByText(/Unsaved changes/)).toBeNull();
    fireEvent.click((await screen.findAllByRole('button', { name: 'Override' }))[0]!);
    fireEvent.click(
      await screen.findByRole('button', { name: 'Override parallel jobs' }),
    );
    await typeNumber(/^Maximum parallel jobs/, ['3']);
    expect(screen.getByText('Unsaved changes (1)')).toBeTruthy();
    expect(save().disabled).toBe(false);
    expect(screen.getByText(/^Maximum parallel jobs: 3 \(your override\)/)).toBeTruthy();
    // The form state lives in the page body: a trip through another tab loses nothing.
    fireEvent.click(screen.getByRole('tab', { name: T.jobs }));
    await h2(/^Job sizes/);
    fireEvent.click(screen.getByRole('tab', { name: T.settings }));
    expect(await screen.findByText('Unsaved changes (1)')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(screen.queryByText(/Unsaved changes/)).toBeNull());
    expect(save().disabled).toBe(true);
  });

  it('saves the override with one PATCH of the policy', async () => {
    const a = world().on('PATCH', '/api/v1/repositories/:id/policy', atDefaults.policy);
    renderApp(a, '/pool/repositories/octo/app?tab=settings');
    fireEvent.click((await screen.findAllByRole('button', { name: 'Override' }))[1]!);
    fireEvent.click(await screen.findByRole('button', { name: 'Override priority' }));
    await typeNumber(/^Priority/, ['2', '0']);
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() =>
      expect(a.count('PATCH', '/api/v1/repositories/7/policy')).toBe(1),
    );
    const sent = a.calls.find((c) => c.method === 'PATCH')?.body as Record<
      string,
      unknown
    >;
    expect(sent['priority']).toBe(20);
    expect(sent['max_parallel_jobs']).toBe(6);
  });
});

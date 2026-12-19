// LOOK475 (D718, D721, D768, D770): the Overview panes "In use now" and "Jobs" that the machine's jobs model feeds, the share slider's
// jobs line from the same model, and the slider and Advanced saving `job_limits`. Each pane has its loading, error, empty and data state.
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import {
  apiError,
  jobsModel,
  machine,
  renderApp,
  signedIn,
  type MockApi,
} from '../../../../testing/mock';

afterEach(cleanup);

const GIB = 2 ** 30;
/** A PC of 8 CPUs and 16 GB at a 50 percent share: 4 CPUs, 8 GB. */
const pc = (over: Parameters<typeof machine>[0] = {}) =>
  machine({
    facts: { cores: 8, memory_bytes: 16 * GIB },
    settings: { ...machine().settings, budget_cpu_pct: 50, budget_memory_pct: 50 },
    ...over,
  });

const base = (m = pc(), model: unknown = jobsModel()): MockApi =>
  signedIn()
    .on('GET', '/api/v1/machines/:id', m)
    .on('PATCH', '/api/v1/machines/:id', m)
    .on('GET', '/api/v1/machines', { items: [m] })
    .on('GET', '/api/v1/machines/:id/jobs-model', model as Record<string, unknown>)
    .on('GET', '/api/v1/runners', { items: [] })
    .on('GET', '/api/v1/audit', { items: [] })
    .on('GET', '/api/v1/doctor/findings', { items: [] });

const pane = async (name: string) =>
  within((await screen.findByRole('heading', { name })).closest('section')!);

describe('Overview, In use now and Jobs panes', () => {
  it('shows the data: the use of the CI budget, no waiting job, and one line per system', async () => {
    renderApp(base(), '/pool/machines/m1');
    const use = await pane('In use now');
    expect(
      await use.findByText('2 of 6 CPUs and 4 of 12 GB of the CI budget in use'),
    ).toBeTruthy();
    expect(use.getByText('No job waits for room.')).toBeTruthy();
    expect(use.getByText(/Nothing is reserved for a runner/)).toBeTruthy();
    const jobs = await pane('Jobs');
    expect(await jobs.findByText('Linux jobs: fresh container each time')).toBeTruthy();
    expect(jobs.getByText('up to 3 at once')).toBeTruthy();
  });

  it('shows the jobs that wait for room, and a kept system with its runners', async () => {
    const m = pc({ os: 'windows' });
    const model = jobsModel({
      systems: [
        { os: 'linux', how: 'container' },
        { os: 'windows', how: 'kept', kept: { count: 2, size: 'medium' } },
      ],
      limits: { linux: 2, windows: 1 },
      now: { linux: { jobs: 1, cpus: 2, gb: 4 }, windows: { jobs: 1, cpus: 2, gb: 4 } },
      waiting: [{ os: 'linux', jobs: 1, cpus: 4, gb: 8 }],
      slots: 3,
    });
    renderApp(base(m, model), '/pool/machines/m1');
    const use = await pane('In use now');
    expect(await use.findByText('1 Linux job (needs 4 CPUs)')).toBeTruthy();
    const jobs = await pane('Jobs');
    expect(
      await jobs.findByText('Windows jobs: persistent runner, cleaned between jobs'),
    ).toBeTruthy();
    expect(jobs.getByText(/2 persistent runners, largest job up to/)).toBeTruthy();
    expect(jobs.getByText('Windows jobs')).toBeTruthy();
  });

  it('is empty when no job runs: the whole budget is free and nothing waits', async () => {
    const model = jobsModel({
      now: {},
      capacity: { cpus: { used: 0, free: 6 }, memory_gb: { used: 0, free: 12 } },
    });
    renderApp(base(pc(), model), '/pool/machines/m1');
    const use = await pane('In use now');
    expect(
      await use.findByText('0 of 6 CPUs and 0 of 12 GB of the CI budget in use'),
    ).toBeTruthy();
    expect(use.getByText('No job waits for room.')).toBeTruthy();
  });

  it('says it is loading while the model is read', async () => {
    const api = base();
    api.on('GET', '/api/v1/machines/:id/jobs-model', () => new Promise(() => undefined));
    renderApp(api, '/pool/machines/m1');
    const use = await pane('In use now');
    expect(await use.findByText(/Loading how this machine runs jobs/)).toBeTruthy();
    const jobs = await pane('Jobs');
    expect(jobs.getByText(/Loading how this machine runs jobs/)).toBeTruthy();
  });

  it('says it could not load, with Try again that asks again', async () => {
    const api = base();
    api.on('GET', '/api/v1/machines/:id/jobs-model', () =>
      apiError(500, 'internal', 'internal error'),
    );
    renderApp(api, '/pool/machines/m1');
    const use = await pane('In use now');
    expect(
      await use.findByText(/Could not load how this machine runs jobs/),
    ).toBeTruthy();
    const before = api.count('GET', '/api/v1/machines/m1/jobs-model');
    fireEvent.click(use.getByRole('button', { name: 'Try again' }));
    await waitFor(() =>
      expect(api.count('GET', '/api/v1/machines/m1/jobs-model')).toBeGreaterThan(before),
    );
  });

  it('reads the model once for the page, not once per pane', async () => {
    const api = base();
    renderApp(api, '/pool/machines/m1');
    await pane('Jobs');
    await waitFor(() =>
      expect(api.count('GET', '/api/v1/machines/m1/jobs-model')).toBe(1),
    );
  });
});

describe('Settings, the share slider and the jobs at once', () => {
  it('takes the jobs line from the model: what the controller runs, not a figure worked out in the page', async () => {
    // The model says 5 Linux jobs at once; the page rule would say 2 for 4 CPUs and 8 GB.
    renderApp(
      base(pc(), jobsModel({ limits: { linux: 5 }, slots: 5 })),
      '/pool/machines/m1?tab=settings',
    );
    expect(
      await screen.findByText('About 5 Linux jobs at once · 4 of 8 CPUs · 8 of 16 GB'),
    ).toBeTruthy();
  });

  it('shows the same rule for the new share while the handle moves, then the model after the save', async () => {
    const api = base(pc(), jobsModel({ limits: { linux: 5 }, slots: 5 }));
    renderApp(api, '/pool/machines/m1?tab=settings');
    const slider = await screen.findByRole<HTMLInputElement>('slider', {
      name: 'Share of this PC for CI',
    });
    await screen.findByText(/About 5 Linux jobs at once/);
    fireEvent.input(slider, { target: { value: '80' } });
    expect(
      await screen.findByText('About 3 Linux jobs at once · 6 of 8 CPUs · 13 of 16 GB'),
    ).toBeTruthy();
    expect(api.count('PATCH', '/api/v1/machines/m1')).toBe(0);
  });

  it('says it is loading and could not load in place of the jobs line, with Try again', async () => {
    const api = base();
    api.on('GET', '/api/v1/machines/:id/jobs-model', () =>
      apiError(500, 'internal', 'x'),
    );
    renderApp(api, '/pool/machines/m1?tab=settings');
    expect(await screen.findByText(/Could not load the jobs at once/)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Try again' })).toBeTruthy();
  });

  it('saves job_limits with the share, reads the model again, and Undo puts the old limits back', async () => {
    const api = base(pc(), jobsModel({ limits: { linux: 5 }, slots: 5 }));
    renderApp(api, '/pool/machines/m1?tab=settings');
    const slider = await screen.findByRole<HTMLInputElement>('slider', {
      name: 'Share of this PC for CI',
    });
    await screen.findByText(/About 5 Linux jobs at once/);
    const reads = api.count('GET', '/api/v1/machines/m1/jobs-model');
    fireEvent.change(slider, { target: { value: '80' } });
    await waitFor(() => expect(api.count('PATCH', '/api/v1/machines/m1')).toBe(1));
    const patches = api.calls.filter((c) => c.method === 'PATCH').map((c) => c.body);
    expect(patches[0]).toEqual({
      budget_cpu_pct: 80,
      budget_memory_pct: 80,
      job_limits: { linux: 3 },
    });
    await waitFor(() =>
      expect(api.count('GET', '/api/v1/machines/m1/jobs-model')).toBeGreaterThan(reads),
    );
    fireEvent.click(await screen.findByRole('button', { name: 'Undo' }));
    await waitFor(() => expect(api.count('PATCH', '/api/v1/machines/m1')).toBe(2));
    expect(api.calls.filter((c) => c.method === 'PATCH')[1]!.body).toEqual({
      budget_cpu_pct: 50,
      budget_memory_pct: 50,
      job_limits: { linux: 5 },
    });
  });

  it('saves no job_limits when the agent has not reported the size of the PC', async () => {
    const api = base(machine());
    renderApp(api, '/pool/machines/m1?tab=settings');
    const slider = await screen.findByRole<HTMLInputElement>('slider', {
      name: 'Share of this PC for CI',
    });
    fireEvent.change(slider, { target: { value: '60' } });
    await waitFor(() => expect(api.count('PATCH', '/api/v1/machines/m1')).toBe(1));
    const body = api.calls.find((c) => c.method === 'PATCH')!.body as Record<
      string,
      unknown
    >;
    expect(body).not.toHaveProperty('job_limits');
  });
});

// LOOK475 (D718, D721, D768, D770): the Overview panes "In use now" and "Jobs" that the machine's jobs model feeds, and the share
// sliders saving `job_limits` (the jobs line under the slider and the Advanced CPUs and Memory rows went with D824). Each pane has its loading, error, empty and data state.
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
    expect(await jobs.findByText('Linux jobs: a container for each job')).toBeTruthy();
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
    expect(await jobs.findByText('Windows jobs: cleaned between jobs')).toBeTruthy();
    expect(jobs.getByText(/Largest job up to/)).toBeTruthy();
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

describe('Settings, the share sliders and the jobs at once', () => {
  // D824 (LOOK463): the share is two sliders and Settings does not say the jobs at once; the Runners tab says them once.
  it('does not say the jobs at once under the sliders, and links to the Runners tab', async () => {
    renderApp(
      base(pc(), jobsModel({ limits: { linux: 5 }, slots: 5 })),
      '/pool/machines/m1?tab=settings',
    );
    await screen.findByRole('slider', { name: 'CPUs for jobs' });
    expect(screen.queryByText(/jobs at once/)).toBeNull();
    expect(screen.getByRole('link', { name: 'See what runs at once' })).toBeTruthy();
  });

  it('saves job_limits with a slider, reads the model again, and Undo puts the old limits back', async () => {
    const api = base(pc(), jobsModel({ limits: { linux: 5 }, slots: 5 }));
    renderApp(api, '/pool/machines/m1?tab=settings');
    const slider = await screen.findByRole<HTMLInputElement>('slider', {
      name: 'CPUs for jobs',
    });
    await waitFor(() =>
      expect(api.count('GET', '/api/v1/machines/m1/jobs-model')).toBeGreaterThan(0),
    );
    const reads = api.count('GET', '/api/v1/machines/m1/jobs-model');
    // 6 of 8 CPUs, with the 8 GB the memory slider holds: the jobs at once the controller's rule gives (2).
    fireEvent.change(slider, { target: { value: '6' } });
    await waitFor(() => expect(api.count('PATCH', '/api/v1/machines/m1')).toBe(1));
    const patches = api.calls.filter((c) => c.method === 'PATCH').map((c) => c.body);
    expect(patches[0]).toEqual({
      budget_cpu_pct: 75,
      job_limits: { linux: 2 },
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

  it('shows no slider, and saves nothing, when the agent has not reported the size of the PC', async () => {
    const api = base(machine());
    renderApp(api, '/pool/machines/m1?tab=settings');
    expect(
      await screen.findByText(/has not told crsp its CPUs and memory yet/),
    ).toBeTruthy();
    expect(screen.queryByRole('slider', { name: 'CPUs for jobs' })).toBeNull();
    expect(api.count('PATCH', '/api/v1/machines/m1')).toBe(0);
  });
});

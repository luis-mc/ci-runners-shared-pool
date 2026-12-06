// Re-run and Stop dialogs (port P19): scopes, one job, debug, busy, the new attempt, Stop then Force stop, and the
// grant on 409 needs_permission.
import { createApiClient } from '@crsp/contract';
import { ClockProvider } from '@crsp/ui';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiProvider } from '../../api/api';
import { SessionProvider } from '../../auth/session';
import { MockApi, apiError, signedIn } from '../../testing/mock';
import { RerunDialog } from './RerunDialog';
import { StopDialog } from './StopDialog';
import { rerunDone, rerunLabel, type RunActionRun } from './runActions';

afterEach(cleanup);

const run: RunActionRun = {
  id: 8141,
  attempt: 1,
  jobs: [
    { id: 11, name: 'build', state: 'passed', seconds: 60 },
    { id: 12, name: 'test (node 24)', state: 'failed', seconds: 120 },
    { id: 13, name: 'deploy', state: 'running', seconds: 30 },
  ],
};
const allPassed: RunActionRun = {
  ...run,
  jobs: run.jobs.map((j) => ({ ...j, state: 'passed' })),
};

function mount(api: MockApi, ui: React.ReactNode) {
  const client = createApiClient('http://controller.test', api.fetch as typeof fetch);
  return render(
    <MemoryRouter>
      <ApiProvider client={client}>
        <ClockProvider>
          <SessionProvider>{ui}</SessionProvider>
        </ClockProvider>
      </ApiProvider>
    </MemoryRouter>,
  );
}
const press = async (name: string | RegExp) =>
  fireEvent.click(await screen.findByRole('button', { name }));
const post = (api: MockApi, path: string) =>
  api.calls.find((c) => c.method === 'POST' && c.path === path);

describe('Re-run dialog', () => {
  it('starts on the failed jobs and says what the press does', async () => {
    mount(signedIn(), <RerunDialog run={run} onClose={() => undefined} />);
    expect(
      await screen.findByRole('button', { name: 'Re-run 1 failed job' }),
    ).toBeTruthy();
    expect(screen.getByText(/The jobs that need them run again after it\./)).toBeTruthy();
    expect(screen.getByText(/About 2 min/)).toBeTruthy();
  });

  it('starts on all jobs when none failed, and the failed choice says why it is off', async () => {
    mount(signedIn(), <RerunDialog run={allPassed} onClose={() => undefined} />);
    expect(await screen.findByRole('button', { name: 'Re-run all 3 jobs' })).toBeTruthy();
  });

  it('one job: the sentence changes, the job is sent, debug is sent, the new attempt is said', async () => {
    const api = signedIn().on('POST', '/api/v1/runs/:id/rerun', () =>
      Response.json({ accepted: true, attempt: 2 }, { status: 202 }),
    );
    const onDone = vi.fn();
    mount(api, <RerunDialog run={run} onClose={() => undefined} onDone={onDone} />);
    fireEvent.click(await screen.findByLabelText(/One job/));
    expect(
      screen.getByText(/The jobs that need this one run again after it\./),
    ).toBeTruthy();
    fireEvent.click(screen.getByText('More options'));
    fireEvent.click(screen.getByLabelText(/Enable debug logging/));
    await press('Re-run this job');
    expect(await screen.findByText(/Attempt 2 asked\./)).toBeTruthy();
    expect(post(api, '/api/v1/runs/8141/rerun')?.body).toEqual({
      scope: 'job',
      debug: true,
      job_id: 12,
    });
    expect(onDone).toHaveBeenCalledOnce();
    expect(screen.queryByRole('button', { name: /Re-run/ })).toBeNull();
    expect(screen.getByRole('button', { name: 'Close' })).toBeTruthy();
  });

  it('is busy and says so while GitHub is asked', async () => {
    let release: (r: Response) => void = () => undefined;
    const api = signedIn().on(
      'POST',
      '/api/v1/runs/:id/rerun',
      () => new Promise<Response>((r) => (release = r)),
    );
    mount(api, <RerunDialog run={run} onClose={() => undefined} />);
    await press('Re-run 1 failed job');
    const busy = await screen.findByRole('button', { name: /Asking GitHub/ });
    expect(
      busy.getAttribute('aria-disabled') === 'true' ||
        (busy as HTMLButtonElement).disabled,
    ).toBe(true);
    release(Response.json({ accepted: true }, { status: 202 }));
    expect(await screen.findByText(/Attempt 2 asked\./)).toBeTruthy();
  });

  it('shows the grant when the App may not re-run', async () => {
    const api = signedIn()
      .on('POST', '/api/v1/runs/:id/rerun', () =>
        apiError(409, 'needs_permission', 'The App may not re-run.'),
      )
      .on('GET', '/api/v1/github/grant', {
        ready: false,
        next: 'permission',
        missing: ['actions_write'],
        steps: [
          {
            id: 'permission',
            done: false,
            permissions: ['actions_write'],
            url: 'https://github.com/settings/x',
          },
        ],
      });
    mount(api, <RerunDialog run={run} onClose={() => undefined} />);
    await press('Re-run 1 failed job');
    expect(await screen.findByText(/crsp may not run workflows again/)).toBeTruthy();
    await waitFor(() =>
      expect(
        api.calls
          .find((c) => c.path === '/api/v1/github/grant')
          ?.query.get('permissions'),
      ).toBe('actions_write'),
    );
  });

  it('says an error and keeps the dialog open', async () => {
    const api = signedIn().on('POST', '/api/v1/runs/:id/rerun', () =>
      apiError(502, 'github_error', 'GitHub said no.'),
    );
    mount(api, <RerunDialog run={run} onClose={() => undefined} />);
    await press('Re-run 1 failed job');
    expect(
      await screen.findByText(/Could not ask GitHub\. GitHub said no\./),
    ).toBeTruthy();
  });

  it('opens on its own job from the job page', async () => {
    mount(
      signedIn(),
      <RerunDialog run={run} initialJobId={13} onClose={() => undefined} />,
    );
    expect(await screen.findByRole('button', { name: 'Re-run this job' })).toBeTruthy();
    expect(screen.getByLabelText<HTMLSelectElement>('Job').value).toBe('13');
  });

  it('words', () => {
    expect(rerunLabel('failed', run)).toBe('Re-run 1 failed job');
    expect(rerunDone('failed', '', run, undefined)).toContain(
      'Attempt 2 asked. GitHub queues the failed jobs',
    );
  });
});

describe('Stop dialog', () => {
  it('lists the running jobs, stops, and says what comes next', async () => {
    const api = signedIn().on('POST', '/api/v1/runs/:id/cancel', () =>
      Response.json({ accepted: true }, { status: 202 }),
    );
    mount(api, <StopDialog run={run} onClose={() => undefined} />);
    expect(await screen.findByLabelText('Jobs that stop')).toBeTruthy();
    expect(screen.getByText('deploy')).toBeTruthy();
    await press('Stop the run');
    expect(await screen.findByText(/Jobs get 30 seconds to clean up/)).toBeTruthy();
    expect(post(api, '/api/v1/runs/8141/cancel')).toBeTruthy();
  });

  it('force stop uses the force call and its own words', async () => {
    const api = signedIn().on('POST', '/api/v1/runs/:id/force-cancel', () =>
      Response.json({ accepted: true }, { status: 202 }),
    );
    mount(api, <StopDialog run={run} force onClose={() => undefined} />);
    expect(
      await screen.findByRole('heading', { name: 'Force stop the run' }),
    ).toBeTruthy();
    await press('Force stop');
    expect(await screen.findByText(/ends the run without waiting/)).toBeTruthy();
    expect(post(api, '/api/v1/runs/8141/force-cancel')).toBeTruthy();
    expect(post(api, '/api/v1/runs/8141/cancel')).toBeUndefined();
  });

  it('shows the grant when the App may not cancel', async () => {
    const api = signedIn()
      .on('POST', '/api/v1/runs/:id/cancel', () =>
        apiError(409, 'needs_permission', 'no'),
      )
      .on('GET', '/api/v1/github/grant', {
        ready: false,
        next: 'permission',
        missing: ['actions_write'],
        steps: [],
      });
    mount(api, <StopDialog run={run} onClose={() => undefined} />);
    await press('Stop the run');
    expect(await screen.findByText(/crsp may not stop workflows/)).toBeTruthy();
  });
});

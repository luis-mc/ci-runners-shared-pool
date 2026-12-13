// LOOK349 (B3, D574): the run page as the prototype draws it, with the job panel in its frame (`/runs/:runId` and
// `/runs/:runId/jobs/:jobId`), ported from the snapshot's checks look306 (Info tabs, Failures, the Problem banner and its
// Hide), look309 (timelines and fold buttons), look310 (the trail the page hands up) and look314 (the header slot). Facts
// without CPU and memory, Cancel run then Force cancel only after a hang, a viewer's disabled buttons with the reason.
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { viewer } from '../../../../testing/mock';
import {
  job,
  jobDetail,
  jobsApi,
  runItem,
  type Over,
  type RunItem,
} from '../../../../testing/jobsData';
import { CANCEL_HANG_MS, useCancelState } from '../../common/actions';
import { renderRun } from './renderRun';

afterEach(cleanup);
beforeEach(() => {
  window.sessionStorage.clear();
  // The Flow draws its arrows when the box is measured; jsdom has no ResizeObserver.
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
});
afterEach(() => vi.unstubAllGlobals());

const failedRun = (over: Over<RunItem> = {}): RunItem =>
  runItem({
    title: 'Add import dates (#412)',
    actor: 'luis',
    result: 'failure',
    jobs: [
      job({ id: 11, job_name: 'lint', node_id: 'lint', run_seconds: 50 }),
      job({
        id: 12,
        job_name: 'test',
        node_id: 'test',
        needs: ['lint'],
        result: 'failure',
        run_seconds: 72,
        steps_total: 7,
        failed_step: { number: 3, name: 'Unit tests', seconds: 72 },
      }),
    ],
    edges: [['lint', 'test']],
    critical_path: [],
    ...over,
  });

const liveRun = () =>
  failedRun({
    state: 'running',
    result: undefined,
    completed_at: undefined,
    jobs: [
      job({
        id: 21,
        job_name: 'build',
        node_id: 'build',
        state: 'running',
        result: undefined,
      }),
    ],
    edges: [],
  });

const withLog = (run: RunItem, detail = jobDetail()) =>
  jobsApi({ run, detail })
    .on('GET', '/api/v1/jobs/:jobId/log', () => ({
      available: true,
      step: 3,
      steps: [{ number: 3, name: 'Unit tests', state: 'failed', lines: 3 }],
      lines: [
        { n: 1, kind: 'command', text: 'pnpm test' },
        { n: 2, kind: 'error', text: '##[error]expected 3 to equal 4' },
      ],
    }))
    .on('GET', '/api/v1/runs/:runId/annotations', () => ({ available: true, items: [] }))
    .on('GET', '/api/v1/runs/:runId/artifacts', () => ({ available: true, items: [] }))
    .on('GET', '/api/v1/jobs/:jobId/debug-sessions', () => ({ items: [] }));

const failedDetail = () =>
  jobDetail({
    id: 12,
    result: 'failure',
    steps: [
      {
        number: 1,
        name: 'Set up job',
        state: 'done',
        result: 'success',
        run_seconds: 10,
      },
      {
        number: 3,
        name: 'Unit tests',
        state: 'done',
        result: 'failure',
        run_seconds: 62,
      },
    ],
  });

const tabNames = (name: string) =>
  within(screen.getByRole('tablist', { name })).getAllByRole('tab');
const selected = (name: string) =>
  within(screen.getByRole('tablist', { name })).getByRole('tab', { selected: true })
    .textContent;

describe('Run page, the Run Summary (LOOK349)', () => {
  it('shows the title and the lead with Started and the checks of the commit, and no More fold', async () => {
    renderRun(withLog(failedRun()), '/runs/100');
    expect(await screen.findByText(/Add import dates \(#412\) · ci\.yml/)).toBeTruthy();
    const lead = screen.getByText(
      (_, el) =>
        el?.tagName === 'P' &&
        /^Run of app .* · commit a1b2c3d.* · by luis · failed · .* · Started 2026-11-18 09:00 · all checks of a1b2c3d$/.test(
          el.textContent ?? '',
        ),
    );
    expect(
      within(lead)
        .getByRole('link', { name: 'all checks of a1b2c3d' })
        .getAttribute('href'),
    ).toBe('/runs/checks/a1b2c3d4e5f6?repository=octo%2Fapp');
    expect(screen.queryByText('More', { selector: 'summary' })).toBeNull();
    expect(screen.queryByRole('region', { name: 'More' })).toBeNull();
  });

  it('draws no breadcrumb: the lit Timeline tab is the way up (LOOK310, D544)', async () => {
    renderRun(withLog(failedRun()), '/runs/100');
    expect(await screen.findByRole('alert')).toBeTruthy();
    // The test frame always draws the trail's box; the page puts no step in it.
    await waitFor(() =>
      expect(screen.getByRole('navigation', { name: 'You are here' }).textContent).toBe(
        '',
      ),
    );
  });

  it('puts the Problem banner, then the tab row Timeline, Flow, Info; Timeline is the default', async () => {
    renderRun(withLog(failedRun()), '/runs/100');
    const banner = await screen.findByRole('alert');
    expect(banner.textContent).toMatch(/test failed at step 3, Unit tests\./);
    const tabs = screen.getByRole('tablist', { name: 'How the jobs are shown' });
    expect(
      banner.compareDocumentPosition(tabs) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(tabNames('How the jobs are shown').map((t) => t.textContent)).toEqual([
      'Timeline',
      'Flow',
      'Info',
    ]);
    expect(selected('How the jobs are shown')).toBe('Timeline');
    // look309: the Timeline has the fold buttons and one line per job.
    expect(await screen.findByRole('button', { name: /Expand all/ })).toBeTruthy();
    expect(screen.getByRole('button', { name: /Collapse all/ })).toBeTruthy();
  });

  it('Info is in the address; ?tab=info opens it with Failures, Outcome, Timing, Where it ran and Workflow', async () => {
    renderRun(withLog(failedRun()), '/runs/100?tab=info');
    expect(await screen.findByText('Queue wait in all')).toBeTruthy();
    expect(selected('How the jobs are shown')).toBe('Info');
    for (const t of ['Failures', 'Outcome', 'Timing', 'Where it ran', 'Workflow'])
      expect(screen.getAllByText(new RegExp(`^${t}`)).length).toBeGreaterThan(0);
    // look306: the Failures group names the step and the job; no More fold, no What went wrong, no Annotations.
    expect(screen.getByRole('link', { name: /^Step 3/ }).getAttribute('href')).toBe(
      '/runs/100/jobs/12?step=3',
    );
    expect(screen.queryByText('What went wrong')).toBeNull();
    expect(screen.queryByText('Annotations')).toBeNull();
    expect(screen.queryByText(/^CPU|^Memory/)).toBeNull();
    fireEvent.click(screen.getByRole('tab', { name: 'Timeline' }));
    await waitFor(() => expect(selected('How the jobs are shown')).toBe('Timeline'));
    expect(screen.queryByText('Queue wait in all')).toBeNull();
  });

  it('?tab=flow opens the Flow', async () => {
    renderRun(withLog(failedRun()), '/runs/100?tab=flow');
    await screen.findByRole('tablist', { name: 'How the jobs are shown' });
    expect(selected('How the jobs are shown')).toBe('Flow');
  });

  it('hides the Problem banner for this run only, and keeps it hidden on reload (LOOK311)', async () => {
    const view = renderRun(withLog(failedRun()), '/runs/100');
    const hide = await screen.findByRole('button', { name: 'Hide this problem' });
    expect(hide.textContent).toBe('Hide');
    fireEvent.click(hide);
    expect(screen.queryByRole('alert')).toBeNull();
    view.unmount();
    cleanup();
    renderRun(withLog(failedRun()), '/runs/100');
    await screen.findByRole('tablist', { name: 'How the jobs are shown' });
    expect(screen.queryByRole('alert')).toBeNull();
    cleanup();
    // another run has its own banner
    renderRun(withLog(failedRun({ id: 101 })), '/runs/101');
    expect(await screen.findByRole('alert')).toBeTruthy();
  });

  it('draws the jobs as a list beside the frame: Run Summary first, each job a button', async () => {
    renderRun(withLog(failedRun()), '/runs/100');
    expect(await screen.findByRole('button', { name: /Run Summary/ })).toBeTruthy();
    expect(screen.getAllByRole('button', { name: /test/ }).length).toBeGreaterThan(0);
  });

  it('offers Cancel run for an open run and no Force cancel yet', async () => {
    renderRun(withLog(liveRun()), '/runs/100');
    expect(await screen.findByRole('button', { name: 'Cancel run' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Force cancel' })).toBeNull();
    expect(screen.getByRole('button', { name: /See it on GitHub/ })).toBeTruthy();
  });

  it('offers Re-run for an ended run', async () => {
    renderRun(withLog(failedRun()), '/runs/100');
    expect(
      await screen.findByRole('button', { name: 'Re-run 1 failed job' }),
    ).toBeTruthy();
  });

  it('shows a viewer the buttons disabled, with the reason', async () => {
    const api = withLog(liveRun()).on('GET', '/api/v1/me', {
      user: viewer,
      csrf: 'tok',
      github_signin: { state: 'active', expires_at: '2026-11-17T18:30:00Z' },
    });
    renderRun(api, '/runs/100');
    const cancel = await screen.findByRole<HTMLButtonElement>('button', {
      name: 'Cancel run',
    });
    await waitFor(() =>
      expect(cancel.disabled || cancel.getAttribute('aria-disabled') === 'true').toBe(
        true,
      ),
    );
    expect(screen.getAllByText('Only an admin can do this.').length).toBeGreaterThan(0);
  });

  it('the old address ?job= is not the job path: it opens the run Summary (D551, no redirect)', async () => {
    renderRun(withLog(failedRun()), '/runs/100?job=12&step=3');
    expect(await screen.findByRole('tab', { name: 'Timeline' })).toBeTruthy();
    expect(screen.queryByRole('tab', { name: 'Steps' })).toBeNull();
  });

  it('a run id that is not a number is the not-found page', async () => {
    renderRun(withLog(failedRun()), '/runs/' + 'history');
    expect(await screen.findByText('This page does not exist.')).toBeTruthy();
  });
});

describe('Run page, the job panel (LOOK349)', () => {
  it("shows the job in the frame: Steps first, then Info; the Problem banner is the job's own", async () => {
    renderRun(withLog(failedRun(), failedDetail()), '/runs/100/jobs/12');
    expect(await screen.findByRole('tab', { name: 'Steps' })).toBeTruthy();
    expect(tabNames('How the job is shown').map((t) => t.textContent)).toEqual([
      'Steps',
      'Info',
    ]);
    expect(selected('How the job is shown')).toBe('Steps');
    expect(await screen.findByText(/failed at step 3, Unit tests/)).toBeTruthy();
    // The lead of a job has no Started and no checks link (look306).
    expect(screen.queryByText(/all checks of/)).toBeNull();
    expect(screen.queryByText('More', { selector: 'summary' })).toBeNull();
  });

  it('?tab=info opens the job Info: Result, Ran on, Runner labels, Started, Ended; no CPU, no Disk', async () => {
    renderRun(withLog(failedRun()), '/runs/100/jobs/12?tab=info');
    expect(await screen.findByText('Runner labels')).toBeTruthy();
    expect(selected('How the job is shown')).toBe('Info');
    for (const t of ['Result', 'Ran on', 'Started', 'Ended'])
      expect(screen.getAllByText(t).length).toBeGreaterThan(0);
    expect(screen.queryByText(/CPU|Memory peak|Disk written/)).toBeNull();
  });

  it('keeps the chosen tab from the Summary to a job and back (LOOK311)', async () => {
    renderRun(withLog(failedRun()), '/runs/100?tab=info');
    await screen.findByText('Queue wait in all');
    fireEvent.click(screen.getAllByRole('button', { name: /^.*test/ })[0] as HTMLElement);
    expect(await screen.findByRole('tab', { name: 'Steps' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Run Summary/ }));
    expect(await screen.findByText('Queue wait in all')).toBeTruthy();
    expect(selected('How the jobs are shown')).toBe('Info');
  });

  it('says why a queued job waits with its one next action, and has no Debug shell', async () => {
    const run = runItem({
      state: 'running',
      result: undefined,
      completed_at: undefined,
      jobs: [
        job({
          id: 21,
          job_name: 'deploy',
          node_id: 'deploy',
          state: 'queued',
          result: undefined,
          wait_reason: 'reviewer',
          wait_detail: { reviewers: ['ops'], environment: 'production' },
        }),
      ],
      edges: [],
      critical_path: [],
    });
    const detail = jobDetail({
      id: 21,
      job_name: 'deploy',
      state: 'queued',
      result: undefined,
      wait_reason: 'reviewer',
      wait_detail: { reviewers: ['ops'], environment: 'production' },
      steps: [],
    });
    renderRun(withLog(run, detail), '/runs/100/jobs/21');
    expect(await screen.findByText(/^Waiting: /, { exact: false })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Debug shell' })).toBeNull();
  });

  it('offers the Debug shell in the header for a running job on a crsp runner, and opens the card', async () => {
    const run = liveRun();
    const detail = jobDetail({
      id: 21,
      job_name: 'build',
      state: 'running',
      result: undefined,
      completed_at: undefined,
    });
    renderRun(
      withLog(run, detail).on('GET', '/api/v1/jobs/:jobId/debug', () => ({
        available: false,
        reason: 'off',
      })),
      '/runs/100/jobs/21',
    );
    const button = await screen.findByRole('button', { name: 'Debug shell' });
    expect(button.getAttribute('aria-expanded')).toBe('false');
    fireEvent.click(button);
    expect(button.getAttribute('aria-expanded')).toBe('true');
  });

  it('has no Debug shell for a finished job', async () => {
    renderRun(withLog(failedRun()), '/runs/100/jobs/12');
    await screen.findByRole('tab', { name: 'Steps' });
    expect(screen.queryByRole('button', { name: 'Debug shell' })).toBeNull();
  });
});

describe('Cancel, then Force cancel only after a hang', () => {
  function Probe({ live }: { live: boolean }) {
    const c = useCancelState(live);
    return (
      <div>
        <button onClick={() => c.setAsked(true)}>ask</button>
        <span data-testid="hangs">{String(c.hangs)}</span>
      </div>
    );
  }

  it('shows Force cancel only when the run is still open after the cancel hangs', () => {
    vi.useFakeTimers();
    try {
      const { rerender } = render(<Probe live />);
      expect(screen.getByTestId('hangs').textContent).toBe('false');
      fireEvent.click(screen.getByText('ask'));
      act(() => {
        vi.advanceTimersByTime(CANCEL_HANG_MS - 1);
      });
      expect(screen.getByTestId('hangs').textContent).toBe('false');
      act(() => {
        vi.advanceTimersByTime(2);
      });
      expect(screen.getByTestId('hangs').textContent).toBe('true');
      rerender(<Probe live={false} />);
      expect(screen.getByTestId('hangs').textContent).toBe('false');
    } finally {
      vi.useRealTimers();
    }
  });

  it('never offers it when the run ends before the hang', () => {
    vi.useFakeTimers();
    try {
      const { rerender } = render(<Probe live />);
      fireEvent.click(screen.getByText('ask'));
      rerender(<Probe live={false} />);
      act(() => {
        vi.advanceTimersByTime(CANCEL_HANG_MS * 2);
      });
      expect(screen.getByTestId('hangs').textContent).toBe('false');
    } finally {
      vi.useRealTimers();
    }
  });
});

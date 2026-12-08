// CRSP733 WP-B: the run page of the CRSP port. Facts without CPU and memory, the jobs on one clock with a real link per job,
// Cancel run then Force cancel only after a hang, a viewer's disabled buttons with the reason, and the "More" section that
// keeps the console features.
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { viewer } from '../../../../testing/mock';
import { renderApp } from '../../../../testing/mock';
import {
  job,
  jobsApi,
  runItem,
  type Over,
  type RunItem,
} from '../../../../testing/jobsData';
import { CANCEL_HANG_MS, useCancelState } from '../../common/actions';

afterEach(cleanup);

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

const withLog = (run: RunItem) =>
  jobsApi({ run })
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
    .on('GET', '/api/v1/runs/:runId/artifacts', () => ({ available: true, items: [] }));

describe('Run page (CRSP733)', () => {
  it('shows the title, the lead with links and the facts, with no CPU or Memory', async () => {
    renderApp(withLog(failedRun()), '/runs/100');
    await screen.findByText(/Add import dates \(#412\) · ci.yml/);
    const facts = await screen.findByRole('region', { name: 'Run' });
    expect(within(facts).getByText('Jobs')).toBeTruthy();
    expect(within(facts).queryByText(/^CPU/)).toBeNull();
    expect(within(facts).queryByText(/^Memory/)).toBeNull();
    expect(within(facts).getByText('Machines')).toBeTruthy();
  });

  it('draws the jobs on one clock and each job opens its own page', async () => {
    renderApp(withLog(failedRun()), '/runs/100');
    const timeline = await screen.findByRole('region', { name: 'Timeline' });
    const link = await within(timeline).findByRole('link', { name: /test/ });
    expect(link.getAttribute('href')).toBe('/jobs/12');
    expect(within(timeline).getByText(/Press a job to open its log below/)).toBeTruthy();
  });

  it('keeps the console features in one collapsed More section at the end', async () => {
    renderApp(withLog(failedRun()), '/runs/100');
    const more = await screen.findByRole('region', { name: 'More' });
    const all = screen.getAllByRole('region', { name: 'More' });
    expect(all).toHaveLength(1);
    // The summary opens the section; the named region is its body (component 136, CRSP738).
    const summary = screen.getByText('More', { selector: 'summary' });
    fireEvent.click(summary);
    expect(await within(more).findByText('Checks of this commit')).toBeTruthy();
    expect(
      within(more)
        .getByRole('link', { name: /all checks of a1b2c3d/ })
        .getAttribute('href'),
    ).toBe('/runs/checks/a1b2c3d4e5f6?repository=octo%2Fapp');
  });

  it('offers Cancel run for an open run and no Force cancel yet', async () => {
    renderApp(withLog(liveRun()), '/runs/100');
    expect(await screen.findByRole('button', { name: 'Cancel run' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Force cancel' })).toBeNull();
    expect(screen.getByRole('button', { name: /See it on GitHub/ })).toBeTruthy();
  });

  it('offers Re-run for an ended run', async () => {
    renderApp(withLog(failedRun()), '/runs/100');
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
    renderApp(api, '/runs/100');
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

  it('puts the failure first with the failed step and its error line', async () => {
    renderApp(withLog(failedRun()), '/runs/100');
    expect(await screen.findByText(/failed at step 3, Unit tests/)).toBeTruthy();
    expect(await screen.findByText('expected 3 to equal 4')).toBeTruthy();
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

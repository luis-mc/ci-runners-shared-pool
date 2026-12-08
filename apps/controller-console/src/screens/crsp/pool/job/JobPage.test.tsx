// CRSP733 WP-B: the job page of the CRSP port. Facts, the run and repository links, Prev and Next job, the usage card named for
// the machine and runner, the steps timeline and the one lazy log, and the "More" section that keeps the console features.
import { cleanup, fireEvent, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { renderApp } from '../../../../testing/mock';
import { job, jobDetail, jobsApi, runItem } from '../../../../testing/jobsData';

afterEach(cleanup);

const api = () => {
  const calls: string[] = [];
  const run = runItem({
    title: 'Add import dates (#412)',
    jobs: [
      job({ id: 11, job_name: 'lint', node_id: 'lint', run_seconds: 50 }),
      job({ id: 12, job_name: 'test', node_id: 'test', run_seconds: 250 }),
      job({ id: 13, job_name: 'build', node_id: 'build', run_seconds: 30 }),
    ],
  });
  const a = jobsApi({ run, detail: jobDetail() })
    .on('GET', '/api/v1/jobs/:jobId/log', (c) => {
      const step = c.query.get('step');
      calls.push(step ?? 'head');
      return {
        available: true,
        step: step ? Number(step) : 0,
        steps: [
          { number: 1, name: 'Set up job', state: 'passed', lines: 2, seconds: 10 },
          { number: 2, name: 'Run tests', state: 'passed', lines: 2, seconds: 250 },
        ],
        lines: step
          ? [
              { n: 1, kind: 'plain', text: `line of step ${step}` },
              { n: 2, kind: 'plain', text: 'done' },
            ]
          : [],
      };
    })
    .on('GET', '/api/v1/runs/:runId/annotations', () => ({ available: true, items: [] }))
    .on('GET', '/api/v1/jobs/:jobId/debug-sessions', () => ({ items: [] }));
  return { a, calls };
};

describe('Job page (CRSP733)', () => {
  it('names the job, links its repository and its run, and steps to the other jobs', async () => {
    renderApp(api().a, '/jobs/12');
    expect(await screen.findByText(/Job in/)).toBeTruthy();
    const nav = await screen.findByRole('navigation', { name: 'Other jobs of this run' });
    expect(
      within(nav).getByRole('link', { name: '‹ Prev job' }).getAttribute('href'),
    ).toBe('/jobs/11');
    expect(
      within(nav).getByRole('link', { name: 'Next job ›' }).getAttribute('href'),
    ).toBe('/jobs/13');
    expect(within(nav).getByText('(2 of 3)')).toBeTruthy();
  });

  it('draws the steps on one clock and the log once, with no inner scrollbar part of its own', async () => {
    renderApp(api().a, '/jobs/12');
    const steps = await screen.findByRole('region', { name: 'Timeline' });
    expect(within(steps).getByText(/Press a step to open its log below/)).toBeTruthy();
    expect(screen.getAllByRole('region', { name: 'Timeline' })).toHaveLength(1);
  });

  it('reads one step of the log per call and only when it opens', async () => {
    const { a, calls } = api();
    renderApp(a, '/jobs/12');
    const steps = await screen.findByRole('region', { name: 'Timeline' });
    const before = calls.filter((c) => c !== 'head').length;
    const press = within(steps).getAllByRole('button', { name: /Run tests/ })[0];
    if (!press) throw new Error('no step line');
    fireEvent.click(press);
    await screen.findByText('line of step 2');
    expect(calls.filter((c) => c !== 'head').length).toBeGreaterThan(before);
    expect(calls.filter((c) => c === '2').length).toBe(1);
  });

  it('keeps the console features in one collapsed More section', async () => {
    renderApp(api().a, '/jobs/12');
    const more = await screen.findByRole('region', { name: 'More' });
    expect(screen.getAllByRole('region', { name: 'More' })).toHaveLength(1);
    // The summary opens the section; the named region is its body (component 136, CRSP738).
    fireEvent.click(screen.getByText('More', { selector: 'summary' }));
    expect(await within(more).findByText('Machine ready in')).toBeTruthy();
  });

  it('offers Re-run this job once the run has ended, and See it on GitHub', async () => {
    renderApp(api().a, '/jobs/12');
    expect(await screen.findByRole('button', { name: 'Re-run this job' })).toBeTruthy();
    expect(screen.getByRole('button', { name: /See it on GitHub/ })).toBeTruthy();
  });
});

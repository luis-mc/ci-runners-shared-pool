// CIX24 (ci-run-insights R5.47 to R5.49): a run is not finished while a run it started next is. The Run page and
// the Done list say "Started next: Installers, running", keep the run's own result, and the words come from words.ts.
import { cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { renderApp } from '../../testing/mock';
import { jobsApi, runItem } from '../../testing/jobsData';
import { followUpWords, startedNextWords } from './words';

afterEach(cleanup);

const installers = {
  workflow_name: 'Installers',
  run_id: 900,
  state: 'running' as const,
  started_at: '2026-11-21T06:57:34Z',
  link: 'https://github.com/octo/app/actions/runs/900',
};

describe('follow-up words', () => {
  it('says the workflow and where it stands', () => {
    expect(followUpWords(installers)).toBe('Installers, running');
    expect(followUpWords({ ...installers, state: 'done', result: 'failure' })).toBe(
      'Installers, failure',
    );
    expect(
      startedNextWords([
        installers,
        { ...installers, workflow_name: 'Docs', run_id: 901 },
      ]),
    ).toBe('Installers, running; Docs, running');
    expect(startedNextWords(undefined)).toBe('');
  });
});

describe('Run page, started next', () => {
  it('shows the follow-up next to the run result, with a link to its run', async () => {
    renderApp(
      jobsApi({
        run: runItem({
          overall_state: 'follow_up_running',
          started_next: [installers],
        }),
      }),
      '/runs/100',
    );
    // CRSP738: the old lead line is gone; the follow-up is in the folded More section (the summary opens it).
    fireEvent.click(await screen.findByText('More', { selector: 'summary' }));
    expect(screen.getByText('follow-up running')).toBeTruthy();
    expect(screen.getAllByText('passed').length).toBeGreaterThan(0); // the run's own result stays
    const link = screen.getByRole('link', { name: 'Installers' });
    expect(link.getAttribute('href')).toContain('/runs/900');
    expect(link.parentElement?.textContent).toBe('Installers, running');
  });

  it('adds nothing for a run that started nothing', async () => {
    renderApp(jobsApi({ run: runItem() }), '/runs/100');
    // CRSP738: the old lead line is gone; the folded More section marks that the page has loaded.
    fireEvent.click(await screen.findByText('More', { selector: 'summary' }));
    expect(screen.queryByText('follow-up running')).toBeNull();
    expect(screen.queryByText('Started next')).toBeNull();
  });
});

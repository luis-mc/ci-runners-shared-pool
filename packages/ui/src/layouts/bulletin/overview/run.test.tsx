// CRSP550: the Bulletin Run template: the prototype's title and board first, the console's own sections one fold away.
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it } from 'vitest';
import type { RunScreenData } from '../../registry';
import { BulletinRun, runStatus, runStepJobs } from './Run';

afterEach(cleanup);

const data: RunScreenData = {
  id: 4120,
  repository: 'octo/app',
  jobs: [
    {
      id: 1,
      name: 'e2e',
      state: 'queued',
      waitReason: 'free_slot',
      update: 'waits for a slot',
    },
    {
      id: 2,
      name: 'gpu',
      state: 'queued',
      waitReason: 'no_runner_with_labels',
      update: '',
    },
    { id: 3, name: 'typecheck', state: 'running', update: 'running on build-linux-01' },
    {
      id: 4,
      name: 'unit',
      state: 'running',
      update: 'running 2 min 41 s on build-linux-01',
    },
    {
      id: 5,
      name: 'build',
      state: 'done',
      result: 'cancelled',
      update: 'cancelled after 47 s',
    },
  ],
};

describe('Bulletin run board', () => {
  it('puts each job in its step with its tone', () => {
    const by = Object.fromEntries(runStepJobs(data.jobs).map((j) => [j.name, j]));
    expect(by.e2e).toMatchObject({ step: 'room', tone: 'warn' });
    expect(by.gpu).toMatchObject({ step: 'finding', tone: 'problem' });
    expect(by.typecheck).toMatchObject({ step: 'starting', tone: 'info' });
    expect(by.unit).toMatchObject({ step: 'running', tone: 'info' });
    expect(by.build).toMatchObject({ step: 'finished', tone: 'off' });
  });
  it('says the run in one line', () => {
    expect(runStatus(data)).toBe(
      'Run 4120 on octo/app: 1 of 5 jobs finished, 2 running, 2 waiting',
    );
  });
  it('shows the title, the board and the console sections in a fold; Pause holds the picture', () => {
    render(
      <MemoryRouter>
        <BulletinRun
          title="ci.yml"
          lead="octo/app"
          data={data}
          slots={{ head: <p>the head</p>, details: <p>the details</p> }}
        >
          <p>own page</p>
        </BulletinRun>
      </MemoryRouter>,
    );
    expect(screen.getByRole('heading', { name: 'Run', level: 1 })).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Where the jobs are' })).toBeTruthy();
    expect(screen.getByText('typecheck')).toBeTruthy();
    const fold = screen.getByText(
      'The run: facts, job graph, savings, timeline and jobs',
    );
    expect(
      within(fold.closest('details') as HTMLElement).getByText('the details'),
    ).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Pause/ }));
    expect(screen.getByText('PAUSED')).toBeTruthy();
  });
});

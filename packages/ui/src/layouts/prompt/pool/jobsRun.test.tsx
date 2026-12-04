// The Prompt Jobs and Run (LOOK102): each template over real-shaped slots and data, and that no other layout reads them.
import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it } from 'vitest';
import { useFrameExtras } from '../../../components/FrameExtras';
import { LAYOUTS, type RunScreenData } from '../../registry';
import { PROMPT_LAYOUT } from '../index';
import { PromptJobs } from './PromptJobs';
import { PromptRun, promptStepJobs } from './PromptRun';

afterEach(cleanup);

const data: RunScreenData = {
  id: 4120,
  repository: 'octo/app',
  jobs: [
    {
      id: 1,
      name: 'lint',
      state: 'queued',
      waitReason: 'free_slot',
      update: 'waits for a slot',
    },
    { id: 2, name: 'unit', state: 'running', update: 'running 2 min on box' },
    {
      id: 3,
      name: 'build',
      state: 'done',
      result: 'cancelled',
      update: 'cancelled after 47 s',
    },
    {
      id: 4,
      name: 'e2e',
      state: 'queued',
      waitReason: 'no_runner_with_labels',
      update: '',
    },
  ],
};

function Probe() {
  const x = useFrameExtras();
  return <p data-s="extras">{`${x.commandLines === true} ${x.listBoard === true}`}</p>;
}

describe('Prompt jobs and run', () => {
  it('are the prompt entry screens', () => {
    expect(PROMPT_LAYOUT.screens?.jobs).toBe(PromptJobs);
    expect(PROMPT_LAYOUT.screens?.run).toBe(PromptRun);
  });
  it('shows the list with command lines and counts only inside the Jobs page, then the export', () => {
    const { container } = render(
      <>
        <PromptJobs
          title="Jobs"
          lead="x"
          data={undefined}
          slots={{ list: <Probe />, actions: <p data-s="actions" /> }}
        >
          <p>console page</p>
        </PromptJobs>
        <Probe />
      </>,
    );
    const [inside, outside] = Array.from(container.querySelectorAll('[data-s="extras"]'));
    expect(inside?.textContent).toBe('true true');
    expect(outside?.textContent).toBe('false false');
    expect(container.querySelector('.prompt-jobs [data-s="actions"]')).toBeTruthy();
  });
  it('reads each job of a run into its step', () => {
    expect(promptStepJobs(data.jobs).map((j) => [j.name, j.step, j.tone])).toEqual([
      ['lint', 'room', 'warn'],
      ['unit', 'running', 'info'],
      ['build', 'finished', 'off'],
      ['e2e', 'finding', 'problem'],
    ]);
  });
  it('draws the run as a heading, one status line and the board, the console page one fold below', () => {
    const { container } = render(
      <MemoryRouter>
        <PromptRun
          title="Run"
          lead="x"
          data={data}
          slots={{ head: <p>head</p>, details: <p>details</p> }}
        >
          <p>console page</p>
        </PromptRun>
      </MemoryRouter>,
    );
    expect(screen.getByRole('heading', { level: 1, name: 'Run' })).toBeTruthy();
    expect(screen.getByRole('status').textContent).toBe(
      'Run 4120 on octo/app: 1 of 4 jobs finished, 1 running, 2 waiting',
    );
    expect(container.querySelector('.prompt-board')).toBeTruthy();
    expect(screen.queryByText('console page')).toBeNull();
  });
  it('are opt-in: layouts that do not name a jobs or run screen keep the console page', () => {
    const own = LAYOUTS.filter((l) => l.screens?.jobs || l.screens?.run).map(
      (l) => l.slug,
    );
    // The layouts that arrange Pool > Jobs or the run, each with its own template (LOOK89 to LOOK108).
    expect(own.sort()).toEqual([
      'bulletin',
      'classic',
      'current',
      'gates',
      'pixel',
      'prompt',
      'radar',
      'sheet',
    ]);
  });
});

// LOOK343 (A3): the timeline and log parts ported from the review prototype: row timeline (caret, axis ticks, rows that
// open to a log), the log lines (groups fold), the log search and the state legend.
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it } from 'vitest';
import { JobLog, type JobLogItem, type JobLogStepData } from './JobLog';
import { findLogHits } from './RowLogs';
import { RowTimeline, type TLGroup } from './RowTimeline';
import { StateLegend, StateSwatch } from './StateSwatch';
import { StepBoard } from './StepBoard';

afterEach(cleanup);

const ln = (no: number, text: string, kind: 'plain' | 'error' = 'plain') => ({
  no,
  ts: '00:00:0' + no,
  kind,
  text,
});

const items: JobLogItem[] = [
  { type: 'line', line: ln(1, 'start') },
  {
    type: 'group',
    group: {
      id: 1,
      head: ln(2, 'Run build'),
      lines: [ln(3, 'compiling'), ln(4, 'linking')],
    },
  },
  { type: 'line', line: ln(5, 'boom', 'error') },
];

const step = (
  n: number,
  name: string,
  over: Partial<JobLogStepData> = {},
): JobLogStepData => ({
  n,
  name,
  kind: 'ok',
  stateWord: 'passed',
  time: '2 s',
  items,
  lineCount: 5,
  ...over,
});

const groups: TLGroup[] = [
  {
    id: 'r1',
    title: 'Run 4',
    status: 'running',
    statusWord: 'running',
    bar: { start: 0, end: 60, live: true },
    items: [
      {
        id: 'a',
        label: 'build',
        status: 'ok',
        start: 0,
        end: 60,
        value: '1 min',
        words: 'build passed',
        detail: () => <p>build details</p>,
      },
    ],
  },
];

const timeline = (g: readonly TLGroup[], extra = {}) => (
  <MemoryRouter>
    <RowTimeline
      label="Jobs"
      emptyText="none"
      from={0}
      to={120}
      tick={(x) => `+${x}s`}
      groups={g}
      {...extra}
    />
  </MemoryRouter>
);

describe('LOOK343 row timeline', () => {
  it('draws the axis ticks with the caller words', () => {
    const { container } = render(timeline(groups));
    const ticks = [...container.querySelectorAll('.ds-row-timeline__tick')].map(
      (t) => t.textContent,
    );
    expect(ticks.length).toBeGreaterThan(1);
    expect(ticks[0]).toBe('+0s');
    expect(ticks.every((t) => /^\+\d+s$/.test(t ?? ''))).toBe(true);
  });

  it('the caret folds a run header and opens it again, and a line opens its details', () => {
    render(timeline(groups));
    const caret = screen.getByRole('button', { name: 'Fold the jobs of Run 4' });
    expect(screen.getByRole('button', { name: /^build/ })).toBeTruthy();
    fireEvent.click(caret);
    expect(screen.queryByRole('button', { name: /^build/ })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Show the jobs of Run 4' }));
    fireEvent.click(screen.getByRole('button', { name: /^build/ }));
    expect(screen.getByText('build details')).toBeTruthy();
  });

  it('a row without details or a log is a plain line, not a button', () => {
    const plain: TLGroup[] = [
      {
        id: 'p',
        items: [
          {
            id: 'x',
            label: 'lint',
            status: 'ok',
            start: 0,
            end: 5,
            value: '5 s',
            words: 'lint passed',
          },
        ],
      },
    ];
    const { container } = render(timeline(plain));
    expect(screen.queryByRole('button', { name: /^lint/ })).toBeNull();
    expect(container.querySelector('[data-plain]')).toBeTruthy();
  });

  it('a row with a log opens to its steps lines', () => {
    const logged: TLGroup[] = [
      {
        id: 's',
        items: [
          {
            id: 's-1',
            label: 'Build step',
            status: 'ok',
            start: 0,
            end: 0,
            waiting: true,
            value: '2 s',
            words: 'Build step: passed',
            log: { items, lineCount: 5 },
            logKey: 1,
          },
        ],
      },
    ];
    render(timeline(logged, { logs: { id: 7 } }));
    expect(screen.queryByText('start')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /^Build step/ }));
    expect(screen.getByText('start')).toBeTruthy();
    expect(screen.getByText('boom')).toBeTruthy();
  });
});

describe('LOOK343 log lines', () => {
  const open = () =>
    render(
      timeline(
        [
          {
            id: 's',
            items: [
              {
                id: 's-1',
                label: 'Compile',
                status: 'ok',
                start: 0,
                end: 0,
                waiting: true,
                value: '2 s',
                words: 'Compile: passed',
                log: { items, lineCount: 5 },
                logKey: 1,
              },
            ],
          },
        ],
        { logs: { id: 3 } },
      ),
    );

  it('groups fold and open', () => {
    open();
    fireEvent.click(screen.getByRole('button', { name: /^Compile/ }));
    expect(screen.getByText('Run build')).toBeTruthy();
    expect(screen.queryByText('compiling')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /Run build/ }));
    expect(screen.getByText('compiling')).toBeTruthy();
    expect(screen.getByText('linking')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Run build/ }));
    expect(screen.queryByText('compiling')).toBeNull();
  });

  it('finds every match in the lines read so far', () => {
    const hits = findLogHits([step(1, 'a'), step(2, 'b')], 'link');
    expect(hits).toEqual([
      { step: 1, no: 4 },
      { step: 2, no: 4 },
    ]);
    expect(findLogHits([step(1, 'a')], 'l')).toEqual([]);
  });

  it('shows the empty text when no step has lines', () => {
    render(
      <MemoryRouter>
        <JobLog
          jobId={3}
          name="build"
          kind="ok"
          stateWord="passed"
          sub=""
          steps={[step(1, 'Compile', { items: [], lineCount: 0 })]}
          emptyText="No lines yet"
        />
      </MemoryRouter>,
    );
    expect(screen.getByText('No lines yet')).toBeTruthy();
  });
});

describe('LOOK343 state legend', () => {
  it('lists the five states with their words', () => {
    const { container } = render(<StateLegend />);
    const words = [...container.querySelectorAll('.ds-state-swatch')].map(
      (e) => e.textContent,
    );
    expect(words).toEqual(['Waiting', 'Running', 'Done', 'Failed', 'Not started']);
  });
  it('one swatch can carry its own word', () => {
    const { container } = render(<StateSwatch state="failed" word="Broke" />);
    expect(within(container).getByText('Broke')).toBeTruthy();
  });
});

describe('LOOK343 rich step board', () => {
  it('folds a lane and cuts a crowded cell to a more button', () => {
    const many = Array.from({ length: 6 }, (_, i) => ({
      id: `j${i}`,
      name: `job ${i}`,
      step: 'running' as const,
      tone: 'info' as const,
      update: 'running',
      group: 'repo-a',
      lines: ['Run 1'],
    }));
    render(<StepBoard jobs={many} rich noSwitch chipLimit={2} />);
    expect(screen.queryByRole('tab')).toBeNull();
    fireEvent.click(
      screen.getByRole('button', { name: 'Show 4 more Running jobs of repo-a' }),
    );
    expect(screen.getByText('job 5')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Fold repo-a' }));
    expect(screen.queryByText('job 0')).toBeNull();
  });
});

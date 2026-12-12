// LOOK211: the parts promoted from the review prototype (row timeline, job log, fold, meters) and their shared look.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it } from 'vitest';
import { ExpandAll } from './ExpandAll';
import { JobLog, type JobLogStepData } from './JobLog';
import { PercentMeter } from './PercentMeter';
import { RowTimeline } from './RowTimeline';
import { Status } from './Status';
import { Table } from './Table';
import { TrendBars } from './TrendBars';

afterEach(cleanup);
const css = readFileSync(join(import.meta.dirname, '..', 'components.css'), 'utf8');
const rule = (selector: string): string => {
  const at =
    css.indexOf(`
${selector} {`) + 1;
  expect(at, selector).toBeGreaterThan(0);
  return css.slice(at, css.indexOf('}', at));
};

const line = (no: number, text: string) => ({
  no,
  ts: '00:00:0' + no,
  kind: 'plain' as const,
  text,
});
const steps: JobLogStepData[] = [
  {
    n: 1,
    name: 'Set up job',
    kind: 'ok',
    stateWord: 'passed',
    time: '1 s',
    lineCount: 1,
    items: [{ type: 'line', line: line(1, 'hello') }],
  },
  {
    n: 2,
    name: 'Run tests',
    kind: 'failed',
    stateWord: 'failed',
    time: '12 s',
    lineCount: 1,
    errorNo: 1,
    items: [{ type: 'line', line: line(1, 'boom') }],
  },
];

describe('shared job log', () => {
  it('opens the failed step and draws its lines in the page flow', () => {
    render(
      <MemoryRouter>
        <JobLog
          jobId={1}
          name="build"
          kind="failed"
          stateWord="failed"
          sub="failed in 13 s"
          steps={steps}
          emptyText="none"
          search="none"
        />
      </MemoryRouter>,
    );
    expect(screen.getByText('boom')).toBeTruthy();
    expect(screen.queryByText('hello')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /Set up job/ }));
    expect(screen.getByText('hello')).toBeTruthy();
  });

  it('has no inner scrollbar and uses the shared type scale', () => {
    const lines = rule('.ds-job-log__lines');
    expect(lines).not.toMatch(/max-(height|block-size)|overflow/);
    expect(lines).toMatch(/font-size: var\(--ds-size-code\)/);
    expect(rule('.ds-job-log__text')).toMatch(/pre-wrap/);
    expect(rule('.ds-job-log__step-head')).toMatch(/font-size: var\(--ds-size-row\)/);
    // CRSP738 (next-version C20): the dense row is at least the touch target high.
    expect(rule('.ds-job-log__step-head')).toMatch(
      /min-block-size: max\(var\(--ds-row-block\), var\(--ds-target-min\)\)/,
    );
    expect(css).toMatch(
      /\n\.ds-row-timeline__line \{[^}]*font-size: var\(--ds-size-row\)/,
    );
    expect(css).toMatch(
      /\n\.ds-row-timeline__line \{[^}]*min-block-size: max\(var\(--ds-row-block\), var\(--ds-target-min\)\)/,
    );
    expect(rule('.ds-row-timeline__value')).toMatch(/font-size: var\(--ds-size-row\)/);
    expect(rule('.ds-row-timeline__legend')).toMatch(/--ds-size-caption/);
  });
});

describe('shared row timeline', () => {
  it('draws one line per item and opens its details', () => {
    render(
      <MemoryRouter>
        <RowTimeline
          label="Jobs"
          emptyText="none"
          tick={(x) => `+${x}`}
          groups={[
            {
              id: 'g',
              items: [
                {
                  id: 'a',
                  label: 'build',
                  status: 'ok',
                  start: 0,
                  end: 10,
                  value: '10 s',
                  words: 'build passed',
                  detail: () => <p>build passed</p>,
                },
              ],
            },
          ]}
        />
      </MemoryRouter>,
    );
    // CRSP738: the name starts with the visible label and value, then the words (WCAG 2.5.3).
    fireEvent.click(screen.getByRole('button', { name: 'build 10 s. build passed' }));
    expect(screen.getAllByText('build passed').length).toBeGreaterThan(0);
  });
});

describe('small shared parts', () => {
  it('the glyph-only status keeps its word for screen readers', () => {
    render(<Status kind="ok" word="passed" iconOnly />);
    expect(screen.getByRole('img', { name: 'passed' })).toBeTruthy();
  });
  it('expand all disables the button with nothing to do', () => {
    render(
      <ExpandAll allOpen allClosed={false} onExpand={() => {}} onCollapse={() => {}} />,
    );
    expect(
      screen.getByRole<HTMLButtonElement>('button', { name: /Expand all/ }).disabled,
    ).toBe(true);
  });
  it('the percent meter says its number in words', () => {
    render(<PercentMeter label="CPU" value={42} />);
    expect(screen.getByRole('meter').getAttribute('aria-valuetext')).toBe('42%');
  });
  it('trend bars fill a fixed count', () => {
    const { container } = render(<TrendBars label="Wait" values={[1, 2, 3]} />);
    expect(container.querySelectorAll('.ds-trend-bars__bar').length).toBe(32);
  });
});

describe('row states', () => {
  it('a found row carries data-found and the fill of an open row is scoped to the details cell', () => {
    const { container } = render(
      <Table<{ id: string }>
        caption="Rows"
        columns={[{ id: 'n', header: 'Name', cell: (r) => r.id }]}
        rows={[{ id: 'a' }, { id: 'b' }]}
        rowKey={(r) => r.id}
        found={new Set(['b'])}
      />,
    );
    expect(container.querySelectorAll('tr[data-found]').length).toBe(1);
    expect(css).toMatch(/\.ds-table__expanded > td \{/);
    expect(css).not.toMatch(/\.ds-table__expanded td \{/);
    expect(css).toMatch(/\.ds-table tr\[aria-expanded='true'\] \{/);
  });
});

// @vitest-environment jsdom
// The parts gallery of the port (LOOK149): every part of components 118 to 128 drawn once with the data of the prototype's
// Radar demo, and every `ds-` class a part writes is defined in components.css (a part that writes a class nobody styles
// would draw bare in every layout). Layout at 393 and 1300 px under Radar, Terminal and Bulletin is the DOM layout kit's.
import { cleanup, render } from '@testing-library/react';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it } from 'vitest';
import { FactGrid } from './FactGrid';
import { Freshness } from './Freshness';
import { HeaderNeedsCount, HeaderUpdate, ServiceBanner } from './HeaderParts';
import { JobList, RunBlock, type JobRowData } from './Jobs';
import { LogViewer, type LogStep } from './LogViewer';
import { ManualSteps } from './ManualSteps';
import { MarkdownLite } from './MarkdownLite';
import { MeterRow } from './MeterRow';
import { ProblemRow } from './ProblemRow';
import { QuestionPanes } from './QuestionPanes';
import { CodeDiff, ProgressList, StatusRow, StatusRows } from './StatusRow';
import { StepList } from './StepList';
import { TrendRows } from './TrendRow';

afterEach(cleanup);
const css = ['components.css', 'ui.css']
  .map((f) => readFileSync(join(import.meta.dirname, '..', f), 'utf8'))
  .join('\n');

const job = (
  state: JobRowData['state'],
  extra: Partial<JobRowData> = {},
): JobRowData => ({
  state,
  name: `job ${state}`,
  to: `/pool/now/jobs/${state}`,
  line: `Line of ${state}`,
  ...extra,
});
const log: LogStep[] = [
  {
    n: 1,
    name: 'Set up',
    state: 'passed',
    secs: 2,
    quiet: true,
    lines: [{ text: 'ready', kind: 'plain' }],
  },
  {
    n: 2,
    name: 'Test',
    state: 'failed',
    secs: 40,
    lines: [
      { text: 'start', kind: 'group' },
      { text: 'download 1%', kind: 'noise' },
      { text: 'careful', kind: 'warn' },
      { text: 'Error: boom', kind: 'error' },
    ],
  },
  {
    n: 3,
    name: 'Live',
    state: 'running',
    secs: 3,
    lines: [{ text: 'tick', kind: 'plain' }],
  },
];

function Gallery() {
  return (
    <MemoryRouter>
      <Freshness at="14:05" by="runner" />
      <HeaderNeedsCount count={2} />
      <HeaderUpdate ready version="v2" installs="tonight 02:00" />
      <ServiceBanner service="down" machine="Build box" runners={3} onStart={() => {}} />
      <RunBlock
        run={{
          state: 'running',
          title: 'Fix the cart',
          to: '/pool/now/runs/1',
          meta: 'acme/shop · #1 · PR #2',
          jobs: [
            job('running', { where: 'pool on box', time: '1 min' }),
            job('waiting', {
              queue: '1st of 2 in line',
              where: 'for box',
              time: 'waiting 2 s',
            }),
            job('failed'),
          ],
        }}
      />
      <JobList jobs={[job('passed', { inRun: '#7' })]} />
      <StepList
        steps={[
          { n: 1, name: 'a', state: 'passed', secs: 1 },
          { n: 2, name: 'b', state: 'failed', secs: 2, log: ['Error: x'] },
          { n: 3, name: 'c', state: 'pending', secs: 0 },
        ]}
      />
      <MarkdownLite text={'### Result\n- ok\nplain'} />
      <LogViewer steps={log} />
      <ProblemRow
        kind="failed"
        word="offline"
        title="Box is offline"
        detail="No heartbeat."
        fix={{
          label: 'Fix it',
          busyLabel: 'Reconnecting',
          busy: false,
          does: 'reconnect its agent',
          onPress: () => {},
        }}
        manual={{
          summary: "I'll do it myself",
          steps: (
            <ManualSteps
              title="Start Docker"
              body={{ windows: { steps: ['Open it'], code: 'x' } }}
            />
          ),
        }}
      />
      <TrendRows
        rows={[
          {
            name: 'shop',
            to: '/a',
            status: { kind: 'waiting', word: '9% slower' },
            label: 'shop',
            values: [1, 2],
          },
        ]}
      />
      <QuestionPanes
        panes={[
          { title: 'One?', children: <p>1</p> },
          { title: 'Two?', children: <p>2</p> },
          { title: 'Three?', children: <p>3</p> },
        ]}
      />
      <StatusRows>
        <StatusRow
          kind="ok"
          word="ok"
          title="Variables"
          detail="3 of 3"
          actions={<span>act</span>}
        />
      </StatusRows>
      <ProgressList steps={['a', 'b', 'c']} at={1} />
      <CodeDiff label="runs-on" file="ci.yml" line={3} before="a" after="b" />
      <FactGrid unknownOn="macOS" items={[{ name: 'Uptime', value: '*' }]} />
      <MeterRow meters={[{ key: 'm', label: 'Memory', value: 50, text: 'Memory 50%' }]} />
    </MemoryRouter>
  );
}

describe('parts gallery (LOOK149)', () => {
  it('draws every part', () => {
    const { container } = render(<Gallery />);
    for (const sel of [
      '.ds-fresh',
      '.ds-run',
      '.ds-job',
      '.ds-steplist',
      '.ds-md',
      '.ds-logstep',
      '.ds-log',
      '.ds-problem',
      '.ds-manual',
      '.ds-trend-row',
      '.ds-pane-columns[data-columns="3"]',
      '.ds-statusrow',
      '.ds-progresslist',
      '.ds-codediff',
      '.ds-fact-grid__note',
      '.ds-meter-row',
      '.ds-header-update',
    ])
      expect(container.querySelector(sel), sel).not.toBeNull();
  });
  it('writes no style attribute except the bars of components 79 and 110, which already write one', () => {
    const { container } = render(<Gallery />);
    const styled = [...container.querySelectorAll('[style]')].filter(
      (e) =>
        !e.classList.contains('ds-trend-bars__bar') &&
        !e.classList.contains('ds-segs__cell'),
    );
    expect(styled.map((e) => e.className)).toEqual([]);
  });
  it('every ds- class the parts write is styled', () => {
    const { container } = render(<Gallery />);
    const used = new Set<string>();
    for (const e of container.querySelectorAll('[class]'))
      for (const c of e.classList) if (c.startsWith('ds-')) used.add(c);
    // Classes that are state or structure hooks only, styled by their parent or by none.
    const hooks = new Set([
      'ds-link',
      'ds-header-update',
      'ds-manual',
      'ds-step__log',
      'ds-step__line',
      'ds-log__text',
      'ds-status__glyph',
      'ds-status__word',
      'ds-message__action',
    ]);
    const missing = [...used].filter((c) => !hooks.has(c) && !css.includes(`.${c}`));
    expect(missing).toEqual([]);
  });
});

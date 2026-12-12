// @vitest-environment jsdom
// The gallery of the picture parts (LOOK342): Pool tree, Run flow, Run jobs list, State board and State swatch drawn once with
// demo data, and every `ds-` class a part writes is defined in components.css (a part that writes a class nobody styles would
// draw bare in every layout).
import { cleanup, fireEvent, render } from '@testing-library/react';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PoolTree, type PoolData } from './PoolTree';
import { RunFlow, type RunFlowNode, type RunFlowWords } from './RunFlow';
import { RunJobsList } from './RunJobsList';
import { StateBoard } from './StateBoard';
import { StateSwatch, type SwatchState } from './StateSwatch';

const css = readFileSync(join(import.meta.dirname, '..', 'components.css'), 'utf8');
const words: RunFlowWords = {
  group: (n) => `${n} jobs`,
  show: 'Show all jobs',
  hide: 'Hide jobs',
  blocked: 'Waiting for another job',
  after: 'after',
  label: 'Run flow',
};
const job = (id: string, extra: Partial<RunFlowNode> = {}): RunFlowNode => ({
  id,
  label: id,
  status: 'ok',
  word: 'passed',
  onOpen: () => undefined,
  ...extra,
});
const jobs = [
  job('plan'),
  job('t1', { group: 'tests', status: 'failed', word: 'failed' }),
  job('t2', { group: 'tests' }),
  job('t3', { group: 'tests', current: true }),
  job('ship', { blocked: true, status: 'waiting', word: 'waiting' }),
];
const pool: PoolData = {
  nodes: [
    {
      id: 'r',
      side: 'work',
      kind: 'repository',
      label: 'repo',
      tone: 'ok',
      parent: null,
    },
    { id: 'j', side: 'work', kind: 'job', label: 'job', tone: 'ok', parent: 'r' },
    { id: 's', side: 'pool', kind: 'system', label: 'sys', tone: 'ok', parent: null },
    { id: 'm', side: 'pool', kind: 'machine', label: 'machine', tone: 'ok', parent: 's' },
  ],
  links: [{ from: 'j', to: 'm' }],
};

function Gallery() {
  return (
    <MemoryRouter>
      <PoolTree
        data={pool}
        selected="j"
        info={() => <span>facts</span>}
        gates={{ j: { label: 'gate', tone: 'warn' } }}
      />
      <RunFlow
        nodes={jobs}
        edges={[
          ['plan', 't1'],
          ['plan', 't2'],
          ['plan', 't3'],
          ['t1', 'ship'],
        ]}
        words={words}
        empty="No jobs"
      />
      <RunJobsList
        nodes={jobs}
        label="All jobs"
        empty="No jobs"
        groupText={(n) => `${n} jobs`}
        lead={{ label: 'Summary', current: false, onOpen: () => undefined }}
      />
      <StateBoard
        label="Board"
        columns={[
          { id: 'w', title: 'Waiting', count: 0, cards: [], emptyText: 'None' },
          {
            id: 'd',
            title: 'Done',
            count: 1,
            cards: [
              {
                id: 'c',
                to: '/x',
                title: 'job',
                status: 'failed',
                word: 'Failed',
                lines: ['a'],
              },
            ],
            emptyText: 'None',
          },
        ]}
      />
      {(['waiting', 'running', 'ok', 'failed', 'forecast'] as SwatchState[]).map((s) => (
        <StateSwatch key={s} state={s} />
      ))}
    </MemoryRouter>
  );
}

beforeEach(() => {
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      disconnect() {}
      unobserve() {}
    },
  );
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('Picture parts gallery (LOOK342)', () => {
  it('draws every part', () => {
    const { container } = render(<Gallery />);
    for (const cls of [
      '.ds-pooltree',
      '.ds-runflow',
      '.ds-jobslist__list',
      '.ds-state-board',
      '.ds-state-swatch',
    ])
      expect(container.querySelector(cls), cls).toBeTruthy();
  });
  it('every ds- class the parts write is styled, also the opened group and the lit route', () => {
    const { container } = render(<Gallery />);
    fireEvent.click(container.querySelector('.ds-runflow__toggle') as HTMLElement);
    const used = new Set<string>();
    for (const e of container.querySelectorAll('[class]'))
      for (const c of e.classList) if (c.startsWith('ds-')) used.add(c);
    // Classes that are hooks only, styled by their parent or by the shared parts.
    const hooks = new Set([
      'ds-link',
      'ds-chip__count',
      'ds-status__glyph',
      'ds-status__word',
      'ds-jobslist__group',
    ]);
    const missing = [...used].filter((c) => !hooks.has(c) && !css.includes(`.${c}`));
    expect(missing).toEqual([]);
  });
});

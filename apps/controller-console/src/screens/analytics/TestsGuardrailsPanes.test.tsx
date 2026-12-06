// LOOK184: the folded Tests and Guardrails panes: the pure words and the folds on the landing's pane.
import { cleanup, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it } from 'vitest';
import type { Schemas } from '../../api/api';
import { renderApp } from '../../testing/mock';
import { jobsApi } from '../../testing/jobsData';
import {
  GUARDRAIL_NAMES,
  guardRows,
  guardrailsSummary,
  GuardrailsBody,
} from './GuardrailsPane';
import { seenNote, testsSummary, type TestViews } from './TestsPane';

afterEach(cleanup);

const state = (
  guardrail: Schemas['Guardrail'],
  over: Partial<Schemas['GuardrailState']> = {},
): Schemas['GuardrailState'] => ({
  guardrail,
  state: 'pass',
  source: 'crsp',
  ...over,
});
const week = (...v: number[]) =>
  v.map((value, i) => ({ day: `2026-11-${10 + i}`, value }));

describe('guardrail rows', () => {
  it('sums breaks and the weekly series over projects, one row per guardrail', () => {
    const rows = guardRows({
      items: [
        {
          repository_id: 1,
          repository: 'a/x',
          guardrails: [
            state('G1', { state: 'break', breaks: 4, breaks_by_week: week(5, 4) }),
            state('G4', { state: 'break', count: 2 }),
          ],
        },
        {
          repository_id: 2,
          repository: 'a/y',
          guardrails: [
            state('G1', { state: 'break', breaks: 3, breaks_by_week: week(3, 3) }),
          ],
        },
      ],
    });
    expect(rows.map((r) => r.id)).toEqual(['G1', 'G2', 'G3', 'G4', 'G5', 'G6', 'G7']);
    expect(rows[0]).toMatchObject({
      breaks: 7,
      series: [8, 7],
      name: GUARDRAIL_NAMES.G1,
    });
    expect(rows[3]?.breaks).toBe(2);
    expect(guardrailsSummary(rows)).toBe(
      '5 of 7 hold. G1 has 7 breaks, G4 has 2 breaks.',
    );
  });

  it('says only how many hold when nothing breaks', () => {
    expect(guardrailsSummary(guardRows({ items: [] }))).toBe('7 of 7 hold.');
  });

  it('draws a row with its state in words and a picture with its label', () => {
    render(
      <MemoryRouter>
        <GuardrailsBody
          rows={[
            { id: 'G1', name: 'Every test has a time limit', breaks: 7, series: [9, 7] },
          ]}
        />
      </MemoryRouter>,
    );
    expect(screen.getByText('7 breaks')).toBeTruthy();
    expect(screen.getByRole('img', { name: /G1 breaks over 8 weeks/ })).toBeTruthy();
  });
});

describe('test rows', () => {
  const t = (over: Partial<Schemas['TestInsight']> = {}): Schemas['TestInsight'] => ({
    test_id: 't',
    name: 'n',
    repository: 'a/x',
    runs: 23,
    ...over,
  });
  it('builds the Seen note from the counts', () => {
    expect(seenNote('slowest', t({ runs: 30 }))).toBe('median over 30 runs');
    expect(seenNote('flaky', t({ failures: 5 }))).toBe(
      'failed 5 of 23 runs, passed when re-run',
    );
    expect(seenNote('duplicated', t({ copies: 2 }))).toBe(
      'same name and same checks in 2 files',
    );
    expect(seenNote('no_assertions', t())).toBe('runs, checks nothing');
  });
  it('sums the summary line from the four lists', () => {
    const page = (n: number): Schemas['TestInsightList'] => ({
      items: Array.from({ length: n }, (_, i) => t({ test_id: String(i) })),
      total: n,
      reports_found: true,
    });
    const v: TestViews = {
      slowest: page(4),
      flaky: page(2),
      duplicated: page(2),
      no_assertions: page(3),
    };
    expect(testsSummary(v)).toBe(
      '4 slowest, 2 flaky, 2 duplicated, 3 that check nothing.',
    );
  });
});

describe('the panes on the landing', () => {
  it('Tests: a folded pane with a count and the summary, the days it was asked for', async () => {
    const seen: string[] = [];
    const api = jobsApi().on('GET', '/api/v1/insights/tests', (c) => {
      seen.push(`${c.query.get('view')}:${c.query.get('days')}`);
      return { items: [], total: 0, reports_found: false };
    });
    renderApp(api, '/analytics/tests?days=7');
    const pane = await screen.findByRole('region', { name: 'Tests' });
    expect(
      within(pane).getByText(/No test reports found\. crsp reads JUnit/),
    ).toBeTruthy();
    expect(seen.sort()).toEqual([
      'duplicated:7',
      'flaky:7',
      'no_assertions:7',
      'slowest:7',
    ]);
  });
});

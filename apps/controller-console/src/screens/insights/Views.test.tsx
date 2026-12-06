// Run insights, Tests and Guardrails (spec 4.1): each view reads its answer and keeps its h1.
import { cleanup, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { renderApp } from '../../testing/mock';
import { jobsApi } from '../../testing/jobsData';

afterEach(cleanup);

describe('the insight views', () => {
  it('Tests: four folds with a count, the formats line, one list of formats', async () => {
    renderApp(jobsApi(), '/analytics/tests');
    const pane = await screen.findByRole('region', { name: 'Tests' });
    expect(within(pane).getByText('Slowest tests: 2')).toBeTruthy();
    expect(within(pane).getByText('Flaky tests: 2')).toBeTruthy();
    expect(within(pane).getByText('Duplicated tests: 2')).toBeTruthy();
    expect(within(pane).getByText('Tests that check nothing: 2')).toBeTruthy();
    expect(
      within(pane).getByText(/JUnit, Playwright, vitest, go test, nextest and TRX/),
    ).toBeTruthy();
    expect(within(pane).getByRole('link', { name: 'History' })).toBeTruthy();
  });

  it('Guardrails: one row per guardrail G1 to G7 with its breaks in words', async () => {
    renderApp(jobsApi(), '/analytics/guardrails');
    const pane = await screen.findByRole('region', { name: 'Guardrails' });
    expect(within(pane).getByText(/6 of 7 hold\. G1 has 3 breaks\./)).toBeTruthy();
    expect(within(pane).getByText('G1 Every test has a time limit')).toBeTruthy();
    expect(within(pane).getByText('3 breaks')).toBeTruthy();
    expect(within(pane).getAllByText('holds').length).toBe(6);
  });
});

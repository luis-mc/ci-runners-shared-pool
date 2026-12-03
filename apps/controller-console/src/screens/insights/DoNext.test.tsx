// Analytics > Suggestions (spec 4.1, LOOK56): the first tab of Analytics; ranked by minutes, a tie to the older finding.
import { cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { renderApp } from '../../testing/mock';
import { jobsApi } from '../../testing/jobsData';
import { confidenceOf } from './words';

afterEach(cleanup);

describe('Do next', () => {
  it('opens Analytics on Suggestions, first of six tabs, and ranks by minutes saved', async () => {
    renderApp(jobsApi(), '/analytics');
    await screen.findByRole('region', { name: 'Suggestions, best first' });
    const tabs = screen.getAllByRole('tab').map((t) => t.textContent);
    expect(tabs).toEqual([
      'Suggestions',
      'Insights',
      'Savings',
      'Compare',
      'Charts',
      'Run elsewhere',
    ]);
    expect(
      screen.getByRole('tab', { name: 'Suggestions' }).getAttribute('aria-selected'),
    ).toBe('true');
    const rows = screen.getAllByRole('row').map((r) => r.textContent ?? '');
    const at = (t: string) => rows.findIndex((r) => r.includes(t));
    expect(at('wait a median')).toBeLessThan(at('no timeout'));
    expect(at('no timeout')).toBeLessThan(at('G1: 3 unit tests'));
    // LOOK65: the columns of the approved prototype, with the fix inline and one primary below the table.
    expect(screen.getAllByRole('columnheader').map((h) => h.textContent)).toEqual([
      '#',
      'Change',
      'Sure?',
      'Saves a week',
      'Who decides',
    ]);
    expect(screen.getAllByText(/^Fix: /).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/^about \d+ min$/).length).toBeGreaterThan(0);
    expect(screen.getByRole('button', { name: 'Review the first change' })).toBeTruthy();
  });

  it('keeps the repository filter and names the digest fold', async () => {
    renderApp(jobsApi(), '/analytics');
    await screen.findByRole('region', { name: 'Suggestions, best first' });
    fireEvent.click(await screen.findByRole('button', { name: 'octo/api' }));
    expect(await screen.findByText(/3 unit tests run over/)).toBeTruthy();
    expect(screen.queryByText(/have no timeout/)).toBeNull();
    expect(screen.getByText(/Weekly digest, 2026-W46/)).toBeTruthy();
  });

  it('puts an All chip first and marks the number and the confidence of each row', async () => {
    renderApp(jobsApi(), '/analytics');
    await screen.findByRole('region', { name: 'Suggestions, best first' });
    const chips = screen.getByRole('group', { name: 'Project' });
    const buttons = [...chips.querySelectorAll('button')];
    expect(buttons[0]?.textContent).toBe('All');
    expect(buttons[0]?.getAttribute('aria-pressed')).toBe('true');
    expect(document.querySelectorAll('td [data-rank]').length).toBeGreaterThan(0);
    expect(document.querySelectorAll('td [data-confidence]').length).toBeGreaterThan(0);
    fireEvent.click(await screen.findByRole('button', { name: 'octo/api' }));
    expect(buttons[0]?.getAttribute('aria-pressed')).toBe('false');
    fireEvent.click(buttons[0]!);
    expect(await screen.findByText(/have no timeout/)).toBeTruthy();
  });

  it('says sure, likely or a guess from what crsp can do and what it saves', () => {
    expect(confidenceOf({ action_kind: 'machine_slots', minutes_saved_week: 190 })).toBe(
      'sure',
    );
    expect(confidenceOf({ action_kind: 'machine_slots', minutes_saved_week: 22 })).toBe(
      'likely',
    );
    expect(confidenceOf({ minutes_saved_week: 30 })).toBe('likely');
    expect(confidenceOf({ minutes_saved_week: 12 })).toBe('a guess');
  });
});

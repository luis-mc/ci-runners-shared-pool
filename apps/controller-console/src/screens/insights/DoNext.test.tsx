// Analytics > Suggestions (spec 4.1, LOOK56): the first tab of Analytics; ranked by minutes, a tie to the older finding.
import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { renderApp } from '../../testing/mock';
import { jobsApi } from '../../testing/jobsData';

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
    // CRSP532: the All chip comes first and is pressed until a repository is chosen.
    const chips = screen.getAllByRole('button', { pressed: true });
    expect(chips.map((c) => c.textContent)).toContain('All');
    fireEvent.click(await screen.findByRole('button', { name: 'octo/api' }));
    expect(await screen.findByText(/3 unit tests run over/)).toBeTruthy();
    expect(screen.queryByText(/have no timeout/)).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'All' }));
    expect(await screen.findByText(/wait a median/)).toBeTruthy();
    expect(screen.getByText(/Weekly digest, 2026-W46/)).toBeTruthy();
  });

  it('puts an All chip first and marks the number of each row', async () => {
    renderApp(jobsApi(), '/analytics');
    await screen.findByRole('region', { name: 'Suggestions, best first' });
    const chips = screen.getByRole('group', { name: 'Project' });
    const buttons = [...chips.querySelectorAll('button')];
    expect(buttons[0]?.textContent).toBe('All');
    expect(buttons[0]?.getAttribute('aria-pressed')).toBe('true');
    expect(document.querySelectorAll('td [data-rank]').length).toBeGreaterThan(0);
    fireEvent.click(await screen.findByRole('button', { name: 'octo/api' }));
    expect(buttons[0]?.getAttribute('aria-pressed')).toBe('false');
    fireEvent.click(buttons[0]!);
    expect(await screen.findByText(/have no timeout/)).toBeTruthy();
  });
});

describe('Do next in the Radar layout (CRSP508)', () => {
  it('keeps the list and draws the pool map beside it', async () => {
    const api = jobsApi().on('GET', '/api/v1/me/preferences', {
      layout: 'radar',
      theme: 'radar-default',
      mode: 'dark',
      textSize: 100,
      graphs: 'blocks',
    });
    const { container } = renderApp(api, '/analytics');
    await screen.findByRole('region', { name: 'Suggestions, best first' });
    await waitFor(() => expect(container.querySelector('.rdr-split')).not.toBeNull());
    expect(container.querySelector('.rdr-split__list table')).not.toBeNull();
    expect(screen.getByRole('button', { name: 'Review the first change' })).toBeTruthy();
  });

  it('leaves the tab row to the frame, which draws the sub-menu itself', async () => {
    const api = jobsApi().on('GET', '/api/v1/me/preferences', {
      layout: 'radar',
      theme: 'radar-default',
      mode: 'dark',
      textSize: 100,
      graphs: 'blocks',
    });
    renderApp(api, '/analytics');
    await screen.findByRole('region', { name: 'Suggestions, best first' });
    await waitFor(() => expect(document.querySelector('.rdr-split')).not.toBeNull());
    expect(screen.queryByRole('tab', { name: 'Insights' })).toBeNull();
  });
});

describe('Suggestions words and filter (CRSP535)', () => {
  it('names the confidence by the kind of finding, as the prototype does', async () => {
    const { confidenceOf } = await import('./words');
    const f = (kind: string, minutes: number, action?: 'machine_slots') => ({
      kind,
      minutes_saved_week: minutes,
      ...(action ? { action_kind: action } : {}),
    });
    expect(confidenceOf(f('wait.slot', 190, 'machine_slots'))).toBe('sure');
    expect(confidenceOf(f('workflow.timeout', 45))).toBe('sure');
    expect(confidenceOf(f('wait.parallel_limit', 30))).toBe('likely');
    expect(confidenceOf(f('cache.near_cap', 22))).toBe('likely');
    expect(confidenceOf(f('test.over_limit', 12))).toBe('a guess');
    expect(confidenceOf({ minutes_saved_week: 0 })).toBe('a guess');
  });

  it('has an All chip first, pressed until a repository is chosen', async () => {
    renderApp(jobsApi(), '/analytics');
    await screen.findByRole('region', { name: 'Suggestions, best first' });
    const chips = screen.getByRole('group', { name: 'Project' });
    expect(chips.querySelector('button')?.textContent).toBe('All');
    expect(chips.querySelector('button')?.getAttribute('aria-pressed')).toBe('true');
    fireEvent.click(await screen.findByRole('button', { name: 'octo/api' }));
    expect(screen.getByRole('button', { name: 'All' }).getAttribute('aria-pressed')).toBe(
      'false',
    );
  });
});

// LOOK173: the Analytics frame: crumbs on a sub-page, the range bar on every page, no tab row.
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { analyticsArea } from '../../shell/areas/analytics';
import { AnalyticsLayout } from './AnalyticsLayout';

beforeEach(() => window.localStorage.clear());
afterEach(cleanup);

function Where() {
  const l = useLocation();
  return <p data-testid="where">{l.pathname + l.search}</p>;
}

const show = (url: string) =>
  render(
    <MemoryRouter initialEntries={[url]}>
      <Routes>
        <Route path="analytics" element={<AnalyticsLayout />}>
          <Route index element={<p>landing body</p>} />
          <Route path="savings" element={<p>savings body</p>} />
        </Route>
      </Routes>
      <Where />
    </MemoryRouter>,
  );

describe('AnalyticsLayout', () => {
  it('has no tab row and no sub-pages in the nav', () => {
    show('/analytics');
    expect(screen.queryByRole('tablist')).toBeNull();
    expect(analyticsArea.pages).toBeUndefined();
  });
  it('shows the range bar with 14 days chosen and no crumb on the landing', () => {
    show('/analytics');
    const group = screen.getByRole('group', { name: 'Range for all of Analytics' });
    expect(group).toBeTruthy();
    expect(
      screen.getByRole('button', { name: '14 days' }).getAttribute('aria-pressed'),
    ).toBe('true');
    expect(screen.getByRole('button', { name: '1 day' })).toBeTruthy();
    expect(
      screen.getByText(
        'Every number and chart on Analytics and its pages follows this range.',
      ),
    ).toBeTruthy();
    expect(screen.queryByRole('navigation', { name: 'You are here' })).toBeNull();
    expect(screen.getByText('landing body')).toBeTruthy();
  });
  it('shows crumbs and a Back link on a sub-page, with the same range bar', () => {
    show('/analytics/savings?days=7');
    const crumbs = screen.getByRole('navigation', { name: 'You are here' });
    expect(crumbs.textContent).toContain('Savings');
    expect(screen.getByRole('link', { name: '← Back to Analytics' })).toBeTruthy();
    expect(
      screen.getByRole('button', { name: '7 days' }).getAttribute('aria-pressed'),
    ).toBe('true');
    expect(screen.getByText('From the last 7 days.')).toBeTruthy();
  });
  it('changes the range in the address and omits 14', () => {
    show('/analytics/savings');
    fireEvent.click(screen.getByRole('button', { name: '90 days' }));
    expect(screen.getByTestId('where').textContent).toBe('/analytics/savings?days=90');
    fireEvent.click(screen.getByRole('button', { name: '14 days' }));
    expect(screen.getByTestId('where').textContent).toBe('/analytics/savings');
  });
});

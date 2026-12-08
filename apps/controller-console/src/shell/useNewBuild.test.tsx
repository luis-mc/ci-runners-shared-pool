// CRSP723: the page older than the service, and the reload that never loops.
import { act, cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter, Navigate, Route, Routes, useNavigate } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { FaultBoundary, reloadOnceForNewBuild } from '../screens/common';
import { reloadForVersionOnce, versionChanged } from './buildVersion';
import { useNewBuild } from './useNewBuild';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  window.sessionStorage.clear();
});

let go: (to: string) => void = () => undefined;
function Probe({ running, built }: { running: string | undefined; built: string }) {
  const notice = useNewBuild(running, built);
  const navigate = useNavigate();
  go = (to) => void navigate(to);
  return <>{notice}</>;
}
const open = (running: string | undefined, built: string) =>
  render(
    <MemoryRouter initialEntries={['/pool/radar']}>
      <Probe running={running} built={built} />
    </MemoryRouter>,
  );

describe('version change notice', () => {
  it('tells a change only when both versions are known and differ', () => {
    expect(versionChanged('0.1.73', '0.1.72')).toBe(true);
    expect(versionChanged('0.1.73', '0.1.73')).toBe(false);
    expect(versionChanged('0.1.73', '')).toBe(false);
    expect(versionChanged(undefined, '0.1.72')).toBe(false);
  });

  it('shows the one line with Refresh when the service runs a newer version', () => {
    open('0.1.73', '0.1.72');
    expect(
      screen.getByText('crsp was updated to v0.1.73. Refresh to use it.'),
    ).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Refresh' })).toBeTruthy();
  });

  it('shows nothing when the versions agree', () => {
    open('0.1.73', '0.1.73');
    expect(screen.queryByText(/crsp was updated/)).toBeNull();
  });

  it('reloads on the next route change, once per running version', () => {
    const assign = vi.fn();
    vi.stubGlobal('location', { assign, reload: vi.fn() });
    open('0.1.73', '0.1.72');
    expect(assign).not.toHaveBeenCalled();
    act(() => go('/pool/configuration'));
    expect(assign).toHaveBeenCalledWith('/pool/configuration');
    act(() => go('/help'));
    expect(assign).toHaveBeenCalledTimes(1);
    expect(reloadForVersionOnce('0.1.73')).toBe(false);
  });

  it('does not count a redirect (replace) as a move by the user', () => {
    const assign = vi.fn();
    vi.stubGlobal('location', { assign, reload: vi.fn() });
    render(
      <MemoryRouter initialEntries={['/old']}>
        <Probe running="0.1.73" built="0.1.72" />
        <Routes>
          <Route path="/old" element={<Navigate to="/new" replace />} />
          <Route path="/new" element={<p>new</p>} />
        </Routes>
      </MemoryRouter>,
    );
    expect(screen.getByText('new')).toBeTruthy();
    expect(assign).not.toHaveBeenCalled();
    act(() => go('/help'));
    expect(assign).toHaveBeenCalledWith('/help');
  });

  it('does not reload on a move when the versions agree', () => {
    const assign = vi.fn();
    vi.stubGlobal('location', { assign, reload: vi.fn() });
    open('0.1.73', '0.1.73');
    act(() => go('/pool/configuration'));
    expect(assign).not.toHaveBeenCalled();
  });
});

describe('stale chunk fault page', () => {
  const Boom = (): never => {
    throw new TypeError(
      'Failed to fetch dynamically imported module: http://127.0.0.1:8460/assets/visual-BuopIOWE.js',
    );
  };
  it('reloads once, then says the service was updated, never the raw error', () => {
    const reload = vi.fn();
    vi.stubGlobal('location', { reload });
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const view = () => (
      <FaultBoundary>
        <Boom />
      </FaultBoundary>
    );
    const first = render(view());
    expect(reload).toHaveBeenCalledTimes(1);
    first.unmount();
    render(view());
    expect(reload).toHaveBeenCalledTimes(1); // the guard: no second automatic reload
    expect(screen.getByText('crsp was updated.')).toBeTruthy();
    expect(screen.queryByText(/This page hit a fault/)).toBeNull();
    expect(screen.queryByText(/dynamically imported/)).toBeNull();
    expect(screen.getByRole('button', { name: 'Refresh' })).toBeTruthy();
  });

  it('the guard allows one reload within the gap', () => {
    vi.stubGlobal('location', { reload: vi.fn() });
    expect(reloadOnceForNewBuild(5_000_000)).toBe(true);
    expect(reloadOnceForNewBuild(5_000_001)).toBe(false);
  });
});

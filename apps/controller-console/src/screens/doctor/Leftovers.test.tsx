// LOOK180 (port P24): the pool-wide leftovers pane lists every item per machine, asks first, removes machine by
// machine and says what happened to each item (removed, already gone, kept, failed).
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Schemas } from '../../api/api';
import { createApiClient } from '@crsp/contract';
import { ApiProvider } from '../../api/api';
import { MockApi } from '../../testing/mock';
import { LeftoversPane, poolLeftovers } from './Leftovers';

afterEach(cleanup);
type Finding = Schemas['DoctorFinding'];

const REMOVE = (id: string) => `/api/v1/machines/${id}/runner-leftovers/remove`;

function finding(id: string, name: string, items: Finding['items']): Finding {
  return {
    check: 'machine.runner_leftovers',
    subject: { kind: 'machine', id, name },
    severity: 'warn',
    title: `Runner leftovers on ${name}`,
    fix: { text: 'Remove them.' },
    needs_admin: false,
    milestone: 1,
    checked_at: '2026-11-14T10:00:12Z',
    finding_id: `machine.runner_leftovers:${id}`,
    action: { id: 'remove_runner_leftovers', label: 'Remove' },
    items,
  } as Finding;
}
const FINDINGS = [
  finding('m1', 'GameRoomPC', [
    {
      kind: 'service',
      name: 'actions.runner.win-1',
      why: 'service of a runner that is gone',
    },
    {
      kind: 'folder',
      name: 'C:\\actions-runner\\win-1',
      size_bytes: 100_000_000,
      why: 'work folder of a runner that is gone',
    },
  ]),
  finding('m2', 'Linux server', [
    {
      kind: 'folder',
      name: '/opt/old-1',
      size_bytes: 50_000_000,
      why: 'work folder of a runner that is gone',
    },
  ]),
];

describe('poolLeftovers', () => {
  it('joins the items of every finding with their machine and skips other findings', () => {
    const { action: _a, ...rest } = FINDINGS[0] as Finding;
    const other: Finding = rest;
    const list = poolLeftovers([...FINDINGS, other]);
    expect(list.map((i) => `${i.machine}:${i.name}`)).toEqual([
      'GameRoomPC:actions.runner.win-1',
      'GameRoomPC:C:\\actions-runner\\win-1',
      'Linux server:/opt/old-1',
    ]);
  });
});

describe('LeftoversPane', () => {
  const withClient = (ui: React.ReactElement) => {
    const api = new MockApi()
      .on('POST', REMOVE('m1'), {
        results: [
          {
            kind: 'service',
            name: 'actions.runner.win-1',
            outcome: 'removed',
            steps: [],
          },
          {
            kind: 'folder',
            name: 'C:\\actions-runner\\win-1',
            outcome: 'refused',
            error: 'a file in it is open',
            steps: [],
          },
        ],
      })
      .on('POST', REMOVE('m2'), {
        results: [
          { kind: 'folder', name: '/opt/old-1', outcome: 'already_gone', steps: [] },
        ],
      });
    return { api, ...renderPane(api, ui) };
  };
  // renderApp mounts the whole console; the pane is mounted through a tiny route-less helper.
  function renderPane(api: MockApi, ui: React.ReactElement) {
    const client = createApiClient('http://controller.test', api.fetch as typeof fetch);
    return render(<ApiProvider client={client}>{ui}</ApiProvider>);
  }

  it('lists the items per machine and asks first, removing nothing before the answer', async () => {
    const onRemoved = vi.fn();
    const { api } = withClient(
      <LeftoversPane findings={FINDINGS} admin onRemoved={onRemoved} />,
    );
    expect(screen.getByText('Remove 3 leftovers?')).toBeTruthy();
    const m1 = screen.getByRole('region', { name: 'GameRoomPC' });
    expect(within(m1).getByText('actions.runner.win-1')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Remove 3 items' }));
    expect(
      await screen.findByText('Remove 3 leftovers?', { selector: 'h2,h3' }),
    ).toBeTruthy();
    expect(api.calls).toHaveLength(0);
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(api.calls).toHaveLength(0);
  });

  it('removes machine by machine and says removed, kept and already gone per item', async () => {
    const onRemoved = vi.fn();
    withClient(<LeftoversPane findings={FINDINGS} admin onRemoved={onRemoved} />);
    fireEvent.click(screen.getByRole('button', { name: 'Remove 3 items' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Remove' }));
    await waitFor(() => expect(onRemoved).toHaveBeenCalled());
    expect(screen.getByText('Leftovers: 2 of 3 removed')).toBeTruthy();
    expect(screen.getByText('removed')).toBeTruthy();
    expect(screen.getByText('kept')).toBeTruthy();
    expect(screen.getByText('already gone')).toBeTruthy();
    expect(screen.getByText(/Result: kept: a file in it is open/)).toBeTruthy();
    expect(screen.getByText(/1 item was kept/)).toBeTruthy();
  });

  it('is disabled with the reason for a person who is not admin', () => {
    withClient(
      <LeftoversPane
        findings={FINDINGS}
        admin={false}
        why="Ask an admin."
        onRemoved={() => undefined}
      />,
    );
    const b = screen.getByRole('button', { name: 'Remove 3 items' });
    expect(
      b.getAttribute('aria-disabled') ?? (b as HTMLButtonElement).disabled,
    ).toBeTruthy();
  });

  it('shows nothing when there are no leftovers', () => {
    const { container } = withClient(
      <LeftoversPane findings={[]} admin onRemoved={() => undefined} />,
    );
    expect(container.textContent).toBe('');
  });
});

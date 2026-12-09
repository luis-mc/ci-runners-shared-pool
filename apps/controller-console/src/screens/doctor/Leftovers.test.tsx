// LOOK180 (port P24), CRSP745: the pool-wide leftovers pane lists every item per machine, removes machine by machine
// and says what happened to each item (removed, already gone, kept, failed). The To fix row "Remove N" opens it; after
// the removal the check runs again and the page says the leftovers are handled.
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
import { MockApi, renderApp, signedIn, viewer } from '../../testing/mock';
import { LeftoverPane, noRightsOn, poolLeftovers, useLeftovers } from './Leftovers';

afterEach(cleanup);
type Finding = Schemas['DoctorFinding'];

const lastRun = new Date(Date.now() - 5 * 60_000).toISOString();
const REMOVE = (id: string) => `/api/v1/machines/${id}/runner-leftovers/remove`;

function finding(
  id: string,
  name: string,
  items: Finding['items'],
  over: Partial<Finding> = {},
): Finding {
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
    ...over,
  } as Finding;
}
const findings = (over: Partial<Finding> = {}): Finding[] => [
  finding(
    'm1',
    'GameRoomPC',
    [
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
    ],
    over,
  ),
  finding('m2', 'Linux server', [
    {
      kind: 'folder',
      name: '/opt/old-1',
      size_bytes: 50_000_000,
      why: 'work folder of a runner that is gone',
    },
  ]),
];
const FINDINGS = findings();

const removeReplies = (api: MockApi): MockApi =>
  api
    .on('POST', REMOVE('m1'), {
      results: [
        { kind: 'service', name: 'actions.runner.win-1', outcome: 'removed', steps: [] },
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

describe('poolLeftovers and noRightsOn', () => {
  it('joins the items of every finding with their machine and skips other findings', () => {
    const { action: _a, ...rest } = FINDINGS[0] as Finding;
    const other: Finding = rest;
    const list = poolLeftovers([...FINDINGS, other]);
    expect(list.map((i) => `${i.machine}:${i.name}`)).toEqual([
      'GameRoomPC:actions.runner.win-1',
      'GameRoomPC:C:\\actions-runner\\win-1',
      'Linux server:/opt/old-1',
    ]);
    expect(list.map((i) => i.machineId)).toEqual(['m1', 'm1', 'm2']);
  });

  it('names the machines whose agent has no administrator rights', () => {
    expect(noRightsOn(FINDINGS)).toEqual([]);
    expect(noRightsOn(findings({ needs_admin: true }))).toEqual(['GameRoomPC']);
  });
});

describe('LeftoverPane', () => {
  function Harness({
    list = FINDINGS,
    admin = true,
    onRemoved,
  }: {
    list?: Finding[];
    admin?: boolean;
    onRemoved: () => void;
  }) {
    const lo = useLeftovers(list, onRemoved);
    return (
      <>
        <button type="button" onClick={lo.open}>
          open pane
        </button>
        {lo.phase === 'idle' ? null : (
          <LeftoverPane
            lo={lo}
            findings={list}
            admin={admin}
            viewerReason="Ask an admin."
          />
        )}
      </>
    );
  }
  function mount(ui: React.ReactElement) {
    const api = removeReplies(new MockApi());
    const client = createApiClient('http://controller.test', api.fetch as typeof fetch);
    render(<ApiProvider client={client}>{ui}</ApiProvider>);
    fireEvent.click(screen.getByRole('button', { name: 'open pane' }));
    return api;
  }

  it('lists the items per machine and removes nothing before the press, nor on Cancel', () => {
    const api = mount(<Harness onRemoved={vi.fn()} />);
    expect(screen.getByRole('region', { name: 'Remove 3 leftovers?' })).toBeTruthy();
    const m1 = screen.getByRole('region', { name: 'GameRoomPC' });
    expect(within(m1).getByText('actions.runner.win-1')).toBeTruthy();
    expect(within(m1).getAllByRole('listitem')).toHaveLength(2);
    expect(
      within(screen.getByRole('region', { name: 'Linux server' })).getAllByRole(
        'listitem',
      ),
    ).toHaveLength(1);
    expect(screen.getByText(/These 3 items were made by an older install/)).toBeTruthy();
    expect(api.calls).toHaveLength(0);
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByRole('region', { name: 'Remove 3 leftovers?' })).toBeNull();
    expect(api.calls).toHaveLength(0);
  });

  it('removes machine by machine and says removed, kept and already gone per item', async () => {
    const onRemoved = vi.fn();
    const api = mount(<Harness onRemoved={onRemoved} />);
    fireEvent.click(screen.getByRole('button', { name: 'Remove 3 items' }));
    await waitFor(() => expect(onRemoved).toHaveBeenCalled());
    expect(await screen.findByText('Leftovers: 2 of 3 removed')).toBeTruthy();
    expect(screen.getByText('removed')).toBeTruthy();
    expect(screen.getByText('kept')).toBeTruthy();
    expect(screen.getByText('already gone')).toBeTruthy();
    expect(screen.getByText(/Result: kept: a file in it is open/)).toBeTruthy();
    expect(screen.getByText(/1 item was kept/)).toBeTruthy();
    expect(api.calls.map((c) => c.path)).toEqual([REMOVE('m1'), REMOVE('m2')]);
    expect(api.calls[0]?.body).toEqual({
      items: [
        { kind: 'service', name: 'actions.runner.win-1' },
        { kind: 'folder', name: 'C:\\actions-runner\\win-1' },
      ],
    });
    // The list stays after the removal; the buttons are gone.
    expect(screen.queryByRole('button', { name: 'Cancel' })).toBeNull();
  });

  it('says why a failed call stopped and lets the person try again', async () => {
    const api = new MockApi().on('POST', REMOVE('m1'), () => {
      throw new Error('the agent did not answer');
    });
    const client = createApiClient('http://controller.test', api.fetch as typeof fetch);
    render(
      <ApiProvider client={client}>
        <Harness onRemoved={vi.fn()} />
      </ApiProvider>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'open pane' }));
    fireEvent.click(screen.getByRole('button', { name: 'Remove 3 items' }));
    expect(await screen.findByText(/Could not remove the leftovers\./)).toBeTruthy();
    expect(
      screen.getByRole<HTMLButtonElement>('button', { name: 'Remove 3 items' }).disabled,
    ).toBe(false);
  });

  it('is disabled with the reason for a person who is not admin', () => {
    mount(<Harness admin={false} onRemoved={vi.fn()} />);
    const b = screen.getByRole<HTMLButtonElement>('button', { name: 'Remove 3 items' });
    expect(b.disabled).toBe(true);
    expect(screen.getByText('Ask an admin.')).toBeTruthy();
  });

  it('is disabled with the reason when an agent has no administrator rights', () => {
    mount(<Harness list={findings({ needs_admin: true })} onRemoved={vi.fn()} />);
    expect(
      screen.getByRole<HTMLButtonElement>('button', { name: 'Remove 3 items' }).disabled,
    ).toBe(true);
    expect(
      screen.getByText(
        'The agent on GameRoomPC has no administrator rights. Run it as a service with rights.',
      ),
    ).toBeTruthy();
  });
});

describe('Leftovers on the Doctor page', () => {
  const setup = (list: Finding[] = FINDINGS, who = signedIn()) =>
    removeReplies(
      who
        .on('GET', '/api/v1/doctor/findings', { items: list, last_run_at: lastRun })
        .on('POST', '/api/v1/doctor/runs', {
          id: 'r1',
          trigger: 'web',
          state: 'done',
          started_at: lastRun,
          counts: {},
          findings: [],
        }),
    );

  it('has a Remove N row button that opens the pane, which lists the items per machine', async () => {
    const api = setup();
    renderApp(api, '/doctor');
    const pane = await screen.findByRole('region', { name: 'To fix' });
    // LOOK237: the leftovers of two machines are one row, with the one button.
    expect(within(pane).getAllByRole('button', { name: 'Remove 3' })).toHaveLength(1);
    expect(within(pane).getByText(/2 machines/)).toBeTruthy();
    fireEvent.click(
      within(pane).getAllByRole('button', { name: 'Remove 3' })[0] as HTMLElement,
    );
    const lo = await screen.findByRole('region', { name: 'Remove 3 leftovers?' });
    expect(within(lo).getByRole('region', { name: 'GameRoomPC' })).toBeTruthy();
    expect(within(lo).getByRole('region', { name: 'Linux server' })).toBeTruthy();
    expect(api.count('POST', REMOVE('m1'))).toBe(0);
    fireEvent.click(within(lo).getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByRole('region', { name: 'Remove 3 leftovers?' })).toBeNull();
    expect(api.count('POST', REMOVE('m1'))).toBe(0);
  });

  it('removes the items, shows the result per item, checks again and says they are handled', async () => {
    const api = setup();
    renderApp(api, '/doctor');
    const pane = await screen.findByRole('region', { name: 'To fix' });
    fireEvent.click(
      within(pane).getAllByRole('button', { name: 'Remove 3' })[0] as HTMLElement,
    );
    fireEvent.click(await screen.findByRole('button', { name: 'Remove 3 items' }));
    // CRSP763 (D410, prototype LOOK214): once done, Doctor hides the pane and keeps the done line.
    expect(await screen.findByText('The 3 leftovers are handled.')).toBeTruthy();
    expect(screen.queryByText('Leftovers: 2 of 3 removed')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Remove 3 items' })).toBeNull();
    expect(api.count('POST', REMOVE('m1'))).toBe(1);
    expect(api.count('POST', REMOVE('m2'))).toBe(1);
    await waitFor(() =>
      expect(api.calls.find((c) => c.path === '/api/v1/doctor/runs')?.body).toEqual({
        scope: { checks: ['machine.runner_leftovers'] },
      }),
    );
  });

  it('disables the row button and says why when the agent has no administrator rights', async () => {
    renderApp(setup(findings({ needs_admin: true })), '/doctor');
    const pane = await screen.findByRole('region', { name: 'To fix' });
    fireEvent.click(
      within(pane).getAllByRole('button', { name: 'Remove 3' })[0] as HTMLElement,
    );
    expect(
      await screen.findByText(
        'The agent on GameRoomPC has no administrator rights. Run it as a service with rights.',
      ),
    ).toBeTruthy();
    expect(
      screen.getByRole<HTMLButtonElement>('button', { name: 'Remove 3 items' }).disabled,
    ).toBe(true);
  });

  it('keeps a viewer from removing and says why (UX-38)', async () => {
    renderApp(setup(FINDINGS, signedIn(viewer)), '/doctor');
    const pane = await screen.findByRole('region', { name: 'To fix' });
    for (const b of within(pane).getAllByRole<HTMLButtonElement>('button', {
      name: 'Remove 3',
    }))
      expect(b.disabled).toBe(true);
    expect(screen.getAllByText('Admins only.').length).toBeGreaterThan(0);
  });

  it('has no Remove on a finding without the action', async () => {
    const { action: _action, ...bare } = finding('m1', 'GameRoomPC', FINDINGS[0]?.items);
    renderApp(setup([bare]), '/doctor');
    await screen.findByRole('region', { name: 'To fix' });
    expect(screen.queryByRole('button', { name: /^Remove/ })).toBeNull();
  });
});

// CRSP924: the draft of the Runner proposal is decided while drawing, by the machine and the signature of what is made, not by an effect
// after the first paint. An effect ran after the first row the person changed (the switch, a count) and put the rows back, so that press
// was lost on a busy machine. These tests hold the rule the replacement keeps: an edit stays while the numbers are the same, and the rows
// start again from the new numbers when what is made, the share or the machine changes.
import { act, renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { describe, expect, it } from 'vitest';
import { createApiClient } from '@crsp/contract';
import { ApiProvider } from '../../api/api';
import { SessionProvider, useSession } from '../../auth/session';
import { signedIn } from '../../testing/mock';
import type { RunnerProposalData } from './api';
import { useProposalModel } from './RunnerProposal';

const proposal = (made: number, machine = 'm1', cpus = 8): RunnerProposalData => ({
  machine_id: machine,
  machine_name: `build-${machine}`,
  state: 'approved',
  share_pct: 50,
  budget: { cpus, memory_gb: 16 },
  lines: [
    {
      id: 'windows-host',
      system: 'windows',
      kind: 'persistent',
      how: 'On the machine',
      available: true,
      why: 'About one runner for every 4 cores.',
      max: 8,
      up_to: false,
      at_once: 0,
      suggested: { count: 2, size: 'small', cap: '' },
      made: { count: made, size: 'small', cap: '' },
    },
  ],
  learned: {
    classes: [{ id: 'light', cpus: 1, gb: 2 }],
    typical: { linux: { cpus: 2, gb: 4 }, windows: { cpus: 4, gb: 8 } },
  },
});

const setup = (first: RunnerProposalData) => {
  const client = createApiClient(
    'http://controller.test',
    signedIn().fetch as typeof fetch,
  );
  const wrapper = ({ children }: { children: ReactNode }) => (
    <ApiProvider client={client}>
      <SessionProvider>{children}</SessionProvider>
    </ApiProvider>
  );
  const view = renderHook(
    ({ p, id }: { p: RunnerProposalData; id: string }) => {
      const m = useProposalModel(id, p, () => undefined);
      return { m, ready: useSession().state.status === 'ready' };
    },
    { wrapper, initialProps: { p: first, id: first.machine_id } },
  );
  return view;
};

const count = (r: { current: { m: ReturnType<typeof useProposalModel> } }) =>
  r.current.m?.draft['windows-host']?.count;

describe('useProposalModel draft (CRSP924)', () => {
  it('starts from what is made, and keeps an edit when the same numbers arrive again', async () => {
    const { result, rerender } = setup(proposal(3));
    await waitFor(() => expect(result.current.ready).toBe(true));
    expect(count(result)).toBe(3);
    act(() => result.current.m?.setCount('windows-host', 1));
    expect(count(result)).toBe(1);
    // A reload that answers the same numbers is a new object, not a new draft.
    rerender({ p: proposal(3), id: 'm1' });
    expect(count(result)).toBe(1);
  });

  it('starts again from the new numbers when what is made changes', async () => {
    const { result, rerender } = setup(proposal(3));
    await waitFor(() => expect(result.current.ready).toBe(true));
    act(() => result.current.m?.setCount('windows-host', 1));
    rerender({ p: proposal(1), id: 'm1' });
    expect(count(result)).toBe(1);
    act(() => result.current.m?.setCount('windows-host', 5));
    expect(count(result)).toBe(5);
    rerender({ p: proposal(2), id: 'm1' });
    expect(count(result)).toBe(2);
  });

  it('starts again when the share changes, and when another machine is shown', async () => {
    const { result, rerender } = setup(proposal(3));
    await waitFor(() => expect(result.current.ready).toBe(true));
    act(() => result.current.m?.setCount('windows-host', 1));
    rerender({ p: proposal(3, 'm1', 16), id: 'm1' });
    expect(count(result)).toBe(3);
    act(() => result.current.m?.setCount('windows-host', 1));
    rerender({ p: proposal(3, 'm2', 16), id: 'm2' });
    expect(count(result)).toBe(3);
  });
});

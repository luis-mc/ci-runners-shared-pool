// CRSP928 (D292 to D296): the Start time pane on the machine page: five stages, the usual start against the aim, the longest part,
// the latest starts with their repository, and the words for a machine with few or no starts.
import { cleanup, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { vmStart } from '../../../../testing/machineHealthData';
import { renderApp, machine, signedIn } from '../../../../testing/mock';
import { VmStartPane } from './VmStartPane';
import { VM_START_WORDS as W } from './vmStartWords';

afterEach(cleanup);

describe('Start time pane', () => {
  it('shows the usual start within the aim, the longest part, one bar per stage and the latest starts with the repository', () => {
    render(<VmStartPane report={vmStart()} />);
    const pane = screen.getByRole('region', { name: /^Start time/ });
    expect(within(pane).getByText('Usual start')).toBeTruthy();
    expect(within(pane).getByText('1 min 12 s')).toBeTruthy();
    expect(within(pane).getByText('Within the aim')).toBeTruthy();
    expect(within(pane).getByText('Booting Windows, 38 s')).toBeTruthy();
    expect(within(pane).getByText('the last 50 starts on this machine')).toBeTruthy();
    for (const stage of [
      'Making the job disk',
      'Creating the VM',
      'Closing the network',
      'Booting Windows',
      'Waiting for the runner service in the VM',
    ])
      expect(within(pane).getAllByText(stage).length).toBeGreaterThan(0);
    expect(screen.queryByText(/Only \d+ starts? so far/)).toBeNull();
    const table = screen.getByRole('table', { name: 'Latest starts' });
    expect(within(table).getAllByText('luis-mc/padevia').length).toBeGreaterThan(0);
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('names the longest part when the usual start is over the aim', () => {
    render(
      <VmStartPane
        report={vmStart({
          median_ms: 115_000,
          slowest: 'disk',
          stages: [{ name: 'disk', ms: 60_000 }],
        })}
      />,
    );
    expect(screen.getByText('Over the aim')).toBeTruthy();
    expect(screen.getByText(/The longest part is making the job disk\./)).toBeTruthy();
  });

  it('says the usual time firms up from 10 starts when there are fewer', () => {
    render(<VmStartPane report={vmStart({ count: 3 })} />);
    expect(screen.getByText(W.few(3))).toBeTruthy();
    expect(W.fewBelow).toBe(10);
  });

  it('says so in words when no Windows job has started a VM yet, and invents no numbers', () => {
    render(
      <VmStartPane
        report={{
          known: false,
          count: 0,
          median_ms: 0,
          target_ms: 90_000,
          stages: [],
          recent: [],
        }}
      />,
    );
    expect(screen.getByText(W.none)).toBeTruthy();
    expect(screen.queryByText('Usual start')).toBeNull();
    expect(screen.queryByRole('table')).toBeNull();
  });
});

describe('Start time on the machine page', () => {
  const api = (health: Record<string, unknown>) => {
    const m = machine();
    return signedIn()
      .on('GET', '/api/v1/machines/:id', m)
      .on('GET', '/api/v1/machines', { items: [m] })
      .on('GET', '/api/v1/runners', { items: [] })
      .on('GET', '/api/v1/audit', { items: [] })
      .on('GET', '/api/v1/doctor/findings', { items: [] })
      .on('GET', '/api/v1/machines/:id/health', health);
  };
  const health = (over: Record<string, unknown>) => ({
    machine_id: 'm1',
    reported: true,
    stale: false,
    volumes: [],
    ...over,
  });

  it('is on the Overview of a machine that reports start times', async () => {
    renderApp(api(health({ vm_start: vmStart() })), '/pool/machines/m1');
    expect(await screen.findByRole('region', { name: /^Start time/ })).toBeTruthy();
  });

  it('is not there on a machine whose agent has no Windows VM backend', async () => {
    renderApp(api(health({})), '/pool/machines/m1');
    await screen.findByRole('region', { name: /^Now/ });
    expect(screen.queryByRole('region', { name: /^Start time/ })).toBeNull();
  });
});

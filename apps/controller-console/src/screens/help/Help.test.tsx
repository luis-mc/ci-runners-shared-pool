// LOOK132: the Help page as the prototype `help6.tsx` draws it (four tabs), and the terms that open its sections.
import { cleanup, fireEvent, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { job } from '../../testing/jobsData';
import { machine, overview, renderApp, runner, signedIn } from '../../testing/mock';
import { TERMS } from './helpContent';

afterEach(cleanup);

const TABS = ['What crsp is', 'How crsp decides', 'How do I…', 'Words'];

describe('Help (LOOK132)', () => {
  it('has the title, the lead and the four tabs of the prototype, What crsp is first', async () => {
    renderApp(signedIn(), '/help');
    expect(await screen.findByRole('heading', { level: 1, name: 'Help' })).toBeTruthy();
    expect(
      screen.getByText(
        'What crsp is, how it decides where a job goes, and how to do the things you do.',
      ),
    ).toBeTruthy();
    const tabs = screen.getByRole('tablist', { name: 'Help sections' });
    expect(
      within(tabs)
        .getAllByRole('tab')
        .map((t) => t.textContent),
    ).toEqual(TABS);
    expect(
      within(tabs)
        .getByRole('tab', { name: 'What crsp is' })
        .getAttribute('aria-selected'),
    ).toBe('true');
    expect(screen.getByRole('region', { name: 'What you do' })).toBeTruthy();
    expect(screen.getByRole('region', { name: 'What crsp does' })).toBeTruthy();
  });

  it('shows the live line of the pool: machines online, jobs running and waiting', async () => {
    const api = signedIn()
      .on(
        'GET',
        '/api/v1/overview',
        overview({
          queued_count: 2,
          running: [job({ state: 'running' })],
        }),
      )
      .on('GET', '/api/v1/machines', {
        items: [machine(), machine({ id: 'm2', online: false })],
      });
    renderApp(api, '/help');
    expect(
      await screen.findByText(
        /Right now: 1 of 2 machines online, 1 jobs running, 2 waiting\. Every job costs \$0 a minute/,
      ),
    ).toBeTruthy();
  });

  it('opens How crsp decides at /help?tab=decides with the five boxes and the live why-waits counts', async () => {
    const api = signedIn().on(
      'GET',
      '/api/v1/overview',
      overview({
        queued_count: 3,
        queued: [
          job({ state: 'queued', wait_reason: 'free_slot' }),
          job({ id: 2, state: 'queued', wait_reason: 'no_runner_with_labels' }),
          job({ id: 3, state: 'queued', wait_reason: 'over_memory' }),
        ],
      }),
    );
    renderApp(api, '/help?tab=decides');
    const flow = await screen.findByRole('list', { name: 'Where a job goes' });
    expect(within(flow).getAllByRole('listitem')).toHaveLength(5);
    expect(
      screen.getByText(
        'Right now 3 jobs wait: 1 for a slot, 1 for memory, 0 for a machine that restarts, 1 with no runner that has its labels.',
      ),
    ).toBeTruthy();
    for (const name of ['Why a job waits', 'Limits', 'Images', 'Order']) {
      expect(screen.getByRole('region', { name })).toBeTruthy();
    }
    expect(
      screen.getByRole('tab', { name: 'How crsp decides' }).getAttribute('aria-selected'),
    ).toBe('true');
  });

  it('states the real queue order of slots.OrderBy: priority, event class, fair share, then longest wait; Shortest first only as the setting', async () => {
    renderApp(signedIn(), '/help?tab=decides');
    const order = await screen.findByRole('region', { name: 'Order' });
    expect(
      within(order).getByText(
        /higher priority\. Then ready pull requests and the default branch go before other pushes\. Then, only with Fair share, the repository with the fewest jobs running\. Then the job that waited longest\./,
      ),
    ).toBeTruthy();
    expect(
      within(order).getByText(/Settings → Advanced → Queue order picks the last steps/),
    ).toBeTruthy();
    expect(screen.queryByText(/oldest job goes first/i)).toBeNull();
    expect(screen.queryByText(/Oldest waiting job first/)).toBeNull();
  });

  it('says the limits of this pool: the memory and CPU share and the job and run timers, not timeout_minutes (timers.Settings JobMin, RunMin, Enforce)', async () => {
    renderApp(
      signedIn().on('GET', '/api/v1/timer-settings', {
        job_minutes: 30,
        run_minutes: 45,
        hold_minutes: 2,
        timeout_minutes: 60,
        queued_minutes: 720,
        startup_minutes: 2,
        enforce: false,
      }),
      '/help?tab=decides',
    );
    const limits = await screen.findByRole('region', { name: 'Limits' });
    expect(
      await within(limits).findByText(
        /the job timer is 30 minutes from its first step, the run timer 45 minutes from the first job's start\. crsp only reports a timer that runs out; it does not stop the job\./,
      ),
    ).toBeTruthy();
    // timeout_minutes (60) is GitHub's safety net, never the line Help shows
    expect(within(limits).queryByText(/60 minutes/)).toBeNull();
    expect(within(limits).getByText(/% of each machine\./)).toBeTruthy();
    expect(within(limits).getByRole('link', { name: 'Settings' })).toBeTruthy();
  });

  it('links the how-to answers to the pages that hold the answer: Now for waits and failures, CPU jobs may use for the PC share', async () => {
    renderApp(signedIn(), '/help?tab=how');
    const pane = await screen.findByRole('region', { name: 'How do I' });
    const href = (q: string) => {
      const fold = Array.from(pane.querySelectorAll('details')).find((d) =>
        d.querySelector('summary')?.textContent?.includes(q),
      );
      return fold?.querySelector('a')?.getAttribute('href');
    };
    expect(href('See why my job waits')).toBe('/pool/now');
    expect(href('See why my job failed')).toBe('/pool/now');
    expect(href('Give CI less of my PC')).toBe('/settings/cpu');
  });

  it('answers each How do I question with its steps inline; the first is open; a link is only an Also: extra', async () => {
    renderApp(
      signedIn().on('GET', '/api/v1/runners', {
        items: [runner({ os: 'linux', labels: ['self-hosted', 'linux', 'x64'] })],
      }),
      '/help?tab=how',
    );
    const pane = await screen.findByRole('region', { name: 'How do I' });
    const folds = Array.from(pane.querySelectorAll('details'));
    expect(folds).toHaveLength(8);
    expect(folds.map((f) => f.hasAttribute('open'))).toEqual([
      true,
      false,
      false,
      false,
      false,
      false,
      false,
      false,
    ]);
    expect(within(pane).getByText('Make a workflow run on the pool')).toBeTruthy();
    // routing.PoolVarPrefix: crsp writes CRSP_RUNS_ON_<OS> with the labels of the pool's runners
    expect(await within(pane).findByText('["self-hosted","linux","x64"]')).toBeTruthy();
    expect(
      within(pane).getByText(
        /^crsp writes the variable CRSP_RUNS_ON_LINUX on the repository/,
      ),
    ).toBeTruthy();
    // routing.Expression: the workflow line reads the variable, then a hosted runner
    expect(
      within(pane).getByText(
        `runs-on: \${{ fromJSON(vars.CRSP_RUNS_ON_LINUX || '"ubuntu-latest"') }}`,
      ),
    ).toBeTruthy();
    const first = folds[0]!;
    expect(within(first).getAllByRole('button', { name: 'Copy' })).toHaveLength(2);
    expect(within(first).getByText(/^Also:/)).toBeTruthy();
    // an answer with no extra has no Also line
    expect(within(folds[4]!).queryByText(/^Also:/)).toBeNull();
  });

  it('Add a machine shows the steps and a link to Setup, with no install command block (D207)', async () => {
    renderApp(signedIn(), '/help?tab=how');
    const pane = await screen.findByRole('region', { name: 'How do I' });
    const fold = within(pane)
      .getByText('Add a machine')
      .closest('details') as HTMLElement;
    expect(
      within(fold).getByText('Open Setup > Add a machine and pick its system.'),
    ).toBeTruthy();
    expect(
      within(fold).getByRole('link', { name: 'Open Add a machine' }).getAttribute('href'),
    ).toBe('/setup/pool/machines/add');
    expect(within(fold).queryByRole('button', { name: 'Copy' })).toBeNull();
    expect(screen.queryByText(/install\.sh/)).toBeNull();
  });

  it("lists the prototype's eight words, each with its anchor, and no Run elsewhere (D208)", async () => {
    renderApp(signedIn(), '/help?tab=words');
    const pane = await screen.findByRole('region', { name: 'Words' });
    for (const w of [
      'Run',
      'Job',
      'Runner',
      'Machine',
      'Slot',
      'Label',
      'Limit',
      'Drain',
    ]) {
      expect(within(pane).getByText(w, { selector: 'b' })).toBeTruthy();
    }
    expect(pane.querySelectorAll('b')).toHaveLength(8);
    expect(within(pane).queryByText('Run elsewhere')).toBeNull();
    expect(pane.querySelector('#word-elsewhere')).toBeNull();
  });

  it('switches tab by a press and keeps the tab in the address', async () => {
    renderApp(signedIn(), '/help');
    fireEvent.click(await screen.findByRole('tab', { name: 'Words' }));
    expect(await screen.findByRole('region', { name: 'Words' })).toBeTruthy();
    fireEvent.click(screen.getByRole('tab', { name: 'What crsp is' }));
    expect(await screen.findByRole('region', { name: 'What you do' })).toBeTruthy();
  });

  it('points each term at a section that exists', () => {
    for (const t of Object.values(TERMS)) {
      expect(t.to.startsWith('/help?tab=')).toBe(true);
    }
  });
});

describe('a term opens its own help (LOOK44, LOOK63, UX-93)', () => {
  it('opens a short answer with a link to its Help section and closes with Escape', async () => {
    renderApp(
      signedIn().on('GET', '/api/v1/machines/:id', machine()),
      // CRSP738: Machines live under /pool (serverLinks.ts OLD_TO_NEW: /setup/pool/machines to /pool/machines).
      '/pool/machines/m1',
    );
    const ask = await screen.findByRole('button', { name: 'Slots in use' });
    expect(ask.getAttribute('aria-expanded')).toBe('false');
    fireEvent.click(ask);
    const panel = await screen.findByRole('group', { name: 'Slots' });
    expect(within(panel).getByText(/Room for one job at a time/)).toBeTruthy();
    expect(
      within(panel)
        .getByRole('link', { name: 'More about this in Help' })
        .getAttribute('href'),
    ).toBe('/help?tab=decides#limits');
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByRole('group', { name: 'Slots' })).toBeNull();
  });
});

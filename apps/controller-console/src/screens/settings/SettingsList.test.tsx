// LOOK130 (UX-114, UX-112, component 109), LOOK401 (D727, D729): Settings is five tabs of topic groups (Pool left in
// CRSP767: its values moved to Pool configuration and Machines); a row opens one setting alone with its facts, its field, Save and Cancel. Each assertion names the
// prototype detail it checks (`settings6.tsx`, `store.ts` SETTING_DEFS, pinned d39fc0e8).
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { renderApp, signedIn } from '../../testing/mock';
import { SETTING_ROWS, rowsOf } from './settingRows';
import { GROUPS, SETTING_TABS, TAB_GROUPS, type SettingGroup } from './settingTabs';
import { queueBodyOf, queueChoiceOf } from './SettingFields';

afterEach(cleanup);

const pool = {
  budget_memory_pct: 85,
  budget_cpu_pct: 60,
  size_slots_from_machine: true,
  default_job_slots: 4,
  drain_timeout_minutes: 60,
};

const api = () =>
  signedIn()
    .on('GET', '/api/v1/settings/pool', pool)
    .on('GET', '/api/v1/settings/queue', {
      order: ['priority', 'event_class', 'queued_at'],
      fair_share: false,
      no_runner_wait_minutes: 10,
    });

describe('Settings list (settings6.tsx SettingsScreen)', () => {
  it('has five tabs, each stacking its topic groups in order, each frame with its count (D727, D729)', async () => {
    renderApp(api(), '/settings');
    await screen.findByRole('button', { name: /^Look/ });
    expect(screen.getAllByRole('tab').map((t) => t.textContent)).toEqual([
      'You 2',
      'Access 6',
      'Updates and notices 3',
      'Data 5',
      'Network and jobs 5',
    ]);
    expect([...SETTING_TABS]).toEqual(['you', 'access', 'updates', 'data', 'network']);
    expect(GROUPS).toEqual(SETTING_TABS.flatMap((t) => TAB_GROUPS[t]));
    const titles = screen
      .getAllByRole('heading', { level: 2 })
      .map((h) => h.textContent ?? '');
    expect(titles.map((t) => /^[A-Za-z ]+?(?= ?\d|$)/.exec(t)?.[0])).toEqual(['You']);
  });

  it('shows the name on line 1 and the value under it, with Change or Open at the end', async () => {
    renderApp(api(), '/settings');
    const row = await screen.findByRole('button', { name: /^Look/ });
    await waitFor(() =>
      expect(row.textContent).toMatch(/Terminal · .+ · (dark|light|system)/),
    );
    expect(row.textContent).toContain('Change ›');
    cleanup();
    renderApp(api(), '/settings?tab=data');
    const audit = await screen.findByRole('button', { name: /Audit log/ });
    expect(audit.textContent).toContain('Open ›');
  });

  it('draws each tab as titled frames in one column, in the order of D729', async () => {
    const want: Record<string, string[]> = {
      you: ['You'],
      access: ['People and access', 'GitHub'],
      updates: ['Updates', 'Notices'],
      data: ['Data and history'],
      network: ['Network', 'Jobs'],
    };
    for (const t of SETTING_TABS) {
      const view = renderApp(api(), t === 'you' ? '/settings' : `/settings?tab=${t}`);
      await screen.findByRole('tab', { selected: true });
      await waitFor(() => {
        const titles = screen
          .getAllByRole('heading', { level: 2 })
          .map((h) => (h.textContent ?? '').replace(/\s*\d+$/, ''));
        expect(titles).toEqual(want[t]);
      });
      expect(view.container.querySelector('.ds-pane-columns')).toBeNull();
      view.unmount();
      cleanup();
    }
  });

  it('puts the D727 split in its groups, with no Update channel row', () => {
    const names = (g: SettingGroup) => rowsOf(g).map((r) => r.name);
    expect(names('You')).toEqual(['Look', 'Stay signed in']);
    expect(names('People and access')).toEqual([
      'Users',
      'Sign-in address',
      'CLI tokens',
      'Tray links',
    ]);
    expect(names('GitHub')).toEqual(['GitHub App key', 'Webhooks']);
    expect(names('Updates')).toEqual(['Update window', 'Agent installers']);
    expect(names('Notices')).toEqual(['Notices']);
    expect(names('Data and history')).toEqual([
      'Keep job history',
      'Log retention',
      'Backups',
      'Config export',
    ]);
    expect(names('Network')).toEqual([
      'Network ports',
      'Scan the local network',
      'Metrics',
    ]);
    expect(names('Jobs')).toEqual(['Defaults for new machines', 'Cloud overflow']);
    expect(SETTING_ROWS.some((r) => /Update channel/i.test(r.name))).toBe(false);
    expect(SETTING_ROWS.map((r) => r.key).sort()).toEqual(
      GROUPS.flatMap((g) => rowsOf(g).map((r) => r.key)).sort(),
    );
  });

  it('has the tab row, and no whole-tab bar', async () => {
    renderApp(api(), '/settings');
    await screen.findByRole('button', { name: /^Look/ });
    expect(screen.getByRole('tablist', { name: 'Settings sections' })).toBeTruthy();
    expect(screen.queryByRole('region', { name: 'Actions' })).toBeNull();
  });

  it('puts the tab in the address, You without one, and an unknown tab is You', async () => {
    renderApp(api(), '/settings?tab=network');
    expect(
      await screen.findByRole('button', { name: /Defaults for new machines/ }),
    ).toBeTruthy();
    expect(screen.getByRole('tab', { selected: true }).textContent).toBe(
      'Network and jobs 5',
    );
    fireEvent.click(screen.getByRole('tab', { name: /^You/ }));
    expect(await screen.findByRole('button', { name: /^Look/ })).toBeTruthy();
    cleanup();
    renderApp(api(), '/settings?tab=nonsense');
    expect(await screen.findByRole('button', { name: /^Look/ })).toBeTruthy();
  });

  it('opens one setting alone from its row', async () => {
    renderApp(api(), '/settings?tab=network');
    fireEvent.click(
      await screen.findByRole('button', { name: /Defaults for new machines/ }),
    );
    expect(
      await screen.findByRole('heading', {
        name: 'Defaults for new machines',
        level: 1,
      }),
    ).toBeTruthy();
  });

  it('sends the old Memory, CPU, Public repositories, Job timeout and Queue order addresses to their new place (CRSP767)', async () => {
    for (const [from, heading] of [
      ['/settings/memory', 'Default settings'],
      ['/settings/cpu', 'Default settings'],
      ['/settings/public', 'Pool'],
      ['/settings/timeout', 'Pool'],
      ['/settings/order', 'Pool'],
    ] as const) {
      const view = renderApp(api(), from);
      expect((await screen.findAllByText(heading)).length).toBeGreaterThan(0);
      view.unmount();
      cleanup();
    }
  });
});

describe('One setting alone (settings6.tsx SettingScreen)', () => {
  it('has the one frame trail and no Back link, the why as the lead, and the facts Now and After Save', async () => {
    renderApp(api(), '/settings/budgets');
    await screen.findByRole('heading', { name: 'Defaults for new machines', level: 1 });
    expect(screen.queryByRole('link', { name: /Back to Settings/ })).toBeNull();
    // LOOK258 (owner, 09 Dec 18:40; replaces "one frame trail"): a page of two steps is lit in the menu, the trail
    // shows from three; there is still never a second trail.
    expect(screen.queryAllByRole('navigation', { name: 'You are here' })).toHaveLength(0);
    // D468 (LOOK258, owner 09 Dec; replaces the assertion that the lead said it): a page that is not a Help article shows its title alone.
    expect(screen.queryByText(/Used when a machine is added/)).toBeNull();
    expect(screen.getAllByText('Now').length).toBeGreaterThan(0);
    expect(screen.getByText('After Save')).toBeTruthy();
    expect(screen.getByText(/Applies to machines added after you save/)).toBeTruthy();
  });

  it('keeps Save off, with Nothing changed yet. in the bar, until the value changes', async () => {
    renderApp(api(), '/settings/budgets');
    await screen.findByRole('heading', { name: 'Defaults for new machines', level: 1 });
    const bar = screen.getByRole('region', { name: 'Actions' });
    expect(within(bar).getAllByText('Nothing changed yet.').length).toBeGreaterThan(0); // status; Save's quiet reason repeats it
    expect(
      within(bar).getByRole<HTMLButtonElement>('button', { name: 'Save' }).disabled,
    ).toBe(true);
    expect(within(bar).getByRole('button', { name: 'Cancel' })).toBeTruthy();
  });

  it('says an unknown setting is not in the list', async () => {
    renderApp(api(), '/settings/nonsense');
    expect(await screen.findByText('This setting is not in the list.')).toBeTruthy();
  });

  it('sends an old tab address to the setting that held its first section', async () => {
    renderApp(api(), '/settings/networking');
    expect(
      await screen.findByRole('heading', { name: 'Notices', level: 1 }),
    ).toBeTruthy();
  });
});

describe('Queue order (content.md Queue order words; the field moved to Pool configuration in CRSP767)', () => {
  it('maps the three choices to the order keys and back', () => {
    expect(queueChoiceOf(queueBodyOf('oldest'))).toBe('oldest');
    expect(queueChoiceOf(queueBodyOf('fair'))).toBe('fair');
    expect(queueChoiceOf(queueBodyOf('short'))).toBe('short');
    expect(queueBodyOf('short').order).toContain('shortest_first');
  });
});

describe('Look page and row values (CRSP658)', () => {
  it('the Look page has no Change it frame, no Save bar and no Nothing changed yet', async () => {
    renderApp(api(), '/settings/look');
    await screen.findByRole('group', { name: 'Layout' });
    expect(screen.queryByRole('heading', { name: 'Change it' })).toBeNull();
    expect(screen.queryByRole('region', { name: 'Actions' })).toBeNull();
    expect(screen.queryByText('Nothing changed yet.')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Save' })).toBeNull();
    // Compare 112 (LOOK396): Layout, Colour scheme and Display are three tabs, one section on screen.
    expect(screen.getAllByRole('tab').map((t) => t.textContent)).toEqual([
      'Layout',
      'Colour scheme',
      'Display',
    ]);
    expect(
      screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent),
    ).toEqual(['Layout']);
  });

  it('Now says the layout name and mode, the same words as the list row; Current marks the layout in use only', async () => {
    const row = renderApp(api(), '/settings');
    const listRow = await screen.findByRole('button', { name: /^Look/ });
    const line = /Terminal · .+ · (dark|light|system)/.exec(
      listRow.textContent ?? '',
    )?.[0];
    expect(line).toBeTruthy();
    row.unmount();
    renderApp(api(), '/settings/look');
    await screen.findByRole('group', { name: 'Layout' });
    expect(
      screen.getAllByText('Now').some((el) => el.nextSibling?.textContent === line),
    ).toBe(true);
    expect(screen.getAllByText('✓ Current')).toHaveLength(1);
  });

  it('says a change in one status line', async () => {
    const a = api().on('PUT', '/api/v1/me/preferences', (c) => c.body);
    renderApp(a, '/settings/look?tab=display');
    fireEvent.click(await screen.findByRole('button', { name: /^Light/ }));
    await waitFor(() =>
      expect(screen.getByRole('status').textContent).toBe('Saved the mode.'),
    );
    expect(screen.getAllByRole('status')).toHaveLength(1);
  });

  it('fills the values of Notices, Network ports, Cloud overflow, Sign-in address, Webhooks and App key (settings6.tsx show)', async () => {
    const a = api()
      .on('GET', '/api/v1/notification-channels', {
        items: [
          { id: 'c1', kind: 'desktop', enabled: true },
          { id: 'c2', kind: 'email', enabled: true },
        ],
      })
      .on('GET', '/api/v1/settings/listen-address', {
        running: '10.0.0.5:8460',
        stored: 'crsp.example.com:8460',
        from_env: false,
        candidates: [],
      })
      .on('GET', '/api/v1/settings', { overflow_after_minutes: 30 })
      .on('GET', '/api/v1/app/webhook', {
        state: 'on',
        address: 'https://hooks.example.com',
      })
      .on('GET', '/api/v1/setup', {
        has_app: true,
        has_owner: true,
        setup_link_redeemed: true,
        app: {
          id: 1,
          slug: 'crsp-home',
          owner_login: 'luis-mc',
          html_url: '',
          webhook_active: true,
        },
      });
    const text = async (tab: string, name: RegExp, want: string) => {
      const view = renderApp(a, `/settings?tab=${tab}`);
      const row = await screen.findByRole('button', { name });
      await waitFor(() => expect(row.textContent).toContain(want));
      view.unmount();
      cleanup();
    };
    await text('updates', /^Notices/, 'Tray icon and email');
    await text('network', /^Network ports/, 'Console 8460, agents 8444');
    await text('network', /^Cloud overflow/, 'After 30 minutes of waiting');
    await text('access', /^Sign-in address/, 'crsp.example.com');
    await text('access', /^Webhooks/, 'On, https://hooks.example.com');
    await text('access', /^GitHub App key/, 'App crsp-home');
    await text(
      'network',
      /^Defaults for new machines/,
      "Job slots 4, longest wait 10 min; each machine's Budget tab can change it",
    );
  });

  it('opens Cloud overflow in the AWS tab of Pool, and the old address goes there (D728)', async () => {
    const row = SETTING_ROWS.find((r) => r.key === 'cloud');
    expect(row?.to).toBe('/pool/configuration/aws');
    expect(row?.aside).toBe('Open');
    renderApp(api(), '/settings/cloud');
    expect((await screen.findAllByText('AWS')).length).toBeGreaterThan(0);
  });

  it('sends the old Cloud connectors address to Where jobs run (LOOK473, LOOK407)', async () => {
    renderApp(api(), '/pool/configuration/cloud');
    const tab = await screen.findByRole('tab', { name: 'Where jobs run' });
    expect(tab.getAttribute('aria-selected')).toBe('true');
    expect(screen.queryByRole('tab', { name: 'Cloud connectors' })).toBeNull();
  });

  it('says the last change as the sentence of the newest person entry, asking for people only', async () => {
    const a = api().on('GET', '/api/v1/audit', (c) => ({
      items: [
        {
          id: 'e1',
          kind: 'person',
          actor: 'luis-mc',
          action: 'settings.set',
          sentence: 'luis-mc set Job timeout from 360 to 120 minutes.',
        },
      ],
      query: c.query,
    }));
    renderApp(a, '/settings');
    await screen.findByText(
      /Last change: luis-mc set Job timeout from 360 to 120 minutes\./,
    );
    expect(
      a.calls.some(
        (c) =>
          c.path.startsWith('/api/v1/audit') &&
          String(c.query ?? c.path).includes('person'),
      ),
    ).toBe(true);
  });
});

describe('Scan the local network and the old GitHub address (compare 112)', () => {
  it('/settings/scan-network is a page: the switch, saved at once, and the ignored machines', async () => {
    const a = api()
      .on('GET', '/api/v1/settings/network-scan', { enabled: false })
      .on('PUT', '/api/v1/settings/network-scan', { enabled: true })
      .on('GET', '/api/v1/network-scan/ignored', { items: [] });
    renderApp(a, '/settings/scan-network');
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Scan the local network' }),
    ).toBeTruthy();
    fireEvent.click(
      await screen.findByRole('checkbox', {
        name: /Scan the local network for machines/,
      }),
    );
    await waitFor(() => expect(a.count('PUT', '/api/v1/settings/network-scan')).toBe(1));
    expect(await screen.findByText(/No machine is ignored/)).toBeTruthy();
  });

  it('lists Scan the local network under Network and jobs, with its value', async () => {
    const a = api().on('GET', '/api/v1/settings/network-scan', { enabled: false });
    renderApp(a, '/settings?tab=network');
    const row = await screen.findByRole('button', { name: /^Scan the local network/ });
    await waitFor(() => expect(row.textContent).toContain('Off, not allowed yet'));
  });

  it('/settings/github opens the GitHub App key, not a blank page', async () => {
    renderApp(api(), '/settings/github');
    expect(
      await screen.findByRole('heading', { level: 1, name: 'GitHub App key' }),
    ).toBeTruthy();
  });

  it('an address that is no setting still has its heading and says so', async () => {
    renderApp(api(), '/settings/nothing-here');
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Settings' }),
    ).toBeTruthy();
    expect(screen.getByText('This setting is not in the list.')).toBeTruthy();
  });
});

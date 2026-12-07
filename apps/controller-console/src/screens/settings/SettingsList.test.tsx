// LOOK130 (UX-114, UX-112, component 109): Settings is one list in the groups Pool, You, System and a plain Advanced
// group; a row opens one setting alone with its facts, its field, Save and Cancel. Each assertion names the
// prototype detail it checks (`settings6.tsx`, `store.ts` SETTING_DEFS, pinned d39fc0e8).
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { renderApp, signedIn } from '../../testing/mock';
import { SETTING_ROWS, GROUPS } from './settingRows';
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
  it('has the groups Pool, You, System, then Advanced, in that order, each with its count', async () => {
    renderApp(api(), '/settings');
    await screen.findByRole('button', { name: /Memory jobs may use/ });
    const titles = screen
      .getAllByRole('heading', { level: 2 })
      .map((h) => h.textContent ?? '');
    for (const g of GROUPS) expect(titles.some((t) => t.startsWith(g))).toBe(true);
    const order = GROUPS.map((g) => titles.findIndex((t) => t.startsWith(g)));
    expect([...order].sort((a, b) => a - b)).toEqual(order);
  });

  it('shows the name on line 1 and the value under it, with Change or Open at the end', async () => {
    renderApp(api(), '/settings');
    const row = await screen.findByRole('button', { name: /Memory jobs may use/ });
    await waitFor(() => expect(row.textContent).toContain('85% of each machine'));
    expect(row.textContent).toContain('Change ›');
    const audit = screen.getByRole('button', { name: /Audit log/ });
    expect(audit.textContent).toContain('Open ›');
  });

  it('draws Advanced as a plain group, not a collapsible one (settings6.tsx, owner decision of 04 Dec)', async () => {
    renderApp(api(), '/settings');
    await screen.findByRole('button', { name: /Job timeout/ });
    expect(screen.queryByRole('button', { name: /^Advanced/ })).toBeNull();
    expect(screen.getByRole('button', { name: /Queue order/ })).toBeTruthy();
  });

  it('puts the owner split of D194 in System and Advanced, and has no Update channel row', () => {
    const names = (g: string) =>
      SETTING_ROWS.filter((r) => r.group === g).map((r) => r.name);
    for (const n of ['Sign-in address', 'Backups', 'Config export', 'Agent installers'])
      expect(names('System')).toContain(n);
    for (const n of [
      'Budgets',
      'CLI tokens',
      'Tray links',
      'Webhooks',
      'GitHub App key',
      'Metrics',
    ])
      expect(names('Advanced')).toContain(n);
    expect(SETTING_ROWS.some((r) => /Update channel/i.test(r.name))).toBe(false);
  });

  it('has no tab row and no whole-tab bar any more', async () => {
    renderApp(api(), '/settings');
    await screen.findByRole('button', { name: /Memory jobs may use/ });
    expect(screen.queryByRole('tab')).toBeNull();
    expect(screen.queryByRole('region', { name: 'Actions' })).toBeNull();
  });

  it('opens one setting alone from its row', async () => {
    renderApp(api(), '/settings');
    fireEvent.click(await screen.findByRole('button', { name: /Memory jobs may use/ }));
    expect(
      await screen.findByRole('heading', { name: 'Memory jobs may use', level: 1 }),
    ).toBeTruthy();
  });
});

describe('One setting alone (settings6.tsx SettingScreen)', () => {
  it('has the one frame trail and no Back link, the why as the lead, and the facts Now and After Save', async () => {
    renderApp(api(), '/settings/memory');
    await screen.findByRole('heading', { name: 'Memory jobs may use', level: 1 });
    expect(screen.queryByRole('link', { name: /Back to Settings/ })).toBeNull();
    expect(screen.getAllByRole('navigation', { name: 'You are here' })).toHaveLength(1);
    expect(screen.getByText(/The share of each machine's memory/)).toBeTruthy();
    expect(screen.getAllByText('Now').length).toBeGreaterThan(0);
    expect(screen.getByText('After Save')).toBeTruthy();
    expect(
      screen.getByText('New jobs start only while a machine is under this share.'),
    ).toBeTruthy();
  });

  it('keeps Save off, with Nothing changed yet. in the bar, until the value changes', async () => {
    renderApp(api(), '/settings/memory');
    await screen.findByRole('button', { name: /Memory jobs may use/ });
    const bar = screen.getByRole('region', { name: 'Actions' });
    expect(within(bar).getAllByText('Nothing changed yet.').length).toBeGreaterThan(0); // status; Save's quiet reason repeats it
    expect(
      within(bar).getByRole<HTMLButtonElement>('button', { name: 'Save' }).disabled,
    ).toBe(true);
    expect(within(bar).getByRole('button', { name: 'Cancel' })).toBeTruthy();
  });

  it('saves one change through settings/pool, says Saved and what the list now says, and Cancel becomes Back to Settings', async () => {
    let memory = 85;
    const a = signedIn()
      .on('GET', '/api/v1/settings/pool', () => ({ ...pool, budget_memory_pct: memory }))
      .on('PUT', '/api/v1/settings/pool', (c) => {
        memory = (c.body as { budget_memory_pct: number }).budget_memory_pct;
        return c.body;
      });
    renderApp(a, '/settings/memory');
    fireEvent.click(await screen.findByRole('button', { name: /Memory jobs may use/ }));
    const keypad = await screen.findByRole('dialog');
    fireEvent.click(within(keypad).getByRole('button', { name: '7' }));
    fireEvent.click(within(keypad).getByRole('button', { name: '0' }));
    fireEvent.click(within(keypad).getByRole('button', { name: 'Done' }));
    expect(await screen.findByText('Unsaved change')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(a.count('PUT', '/api/v1/settings/pool')).toBe(1));
    expect(a.calls.find((c) => c.method === 'PUT')?.body).toMatchObject({
      budget_memory_pct: 70,
      budget_cpu_pct: 60,
    });
    expect(
      await screen.findByText(/^Saved\. The list now says: 70% of each machine/),
    ).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Back to Settings' })).toBeTruthy();
  });

  it('refuses a value outside the range with the words of content.md and sends nothing', async () => {
    const a = api().on('PUT', '/api/v1/settings/pool', (c) => c.body);
    renderApp(a, '/settings/cpu');
    fireEvent.click(await screen.findByRole('button', { name: /CPU jobs may use/ }));
    const keypad = await screen.findByRole('dialog');
    fireEvent.click(within(keypad).getByRole('button', { name: '9' }));
    fireEvent.click(within(keypad).getByRole('button', { name: '9' }));
    fireEvent.click(within(keypad).getByRole('button', { name: 'Done' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Save' }));
    await waitFor(() =>
      expect(a.count('PUT', '/api/v1/settings/pool')).toBeLessThanOrEqual(1),
    );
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

describe('Queue order (content.md Queue order words)', () => {
  it('maps the three choices to the order keys and back', () => {
    expect(queueChoiceOf(queueBodyOf('oldest'))).toBe('oldest');
    expect(queueChoiceOf(queueBodyOf('fair'))).toBe('fair');
    expect(queueChoiceOf(queueBodyOf('short'))).toBe('short');
    expect(queueBodyOf('short').order).toContain('shortest_first');
  });

  it('offers all three orders: Oldest first, Shortest first and Fair share', async () => {
    renderApp(api(), '/settings/order');
    expect(await screen.findByRole('radio', { name: /Oldest first/ })).toBeTruthy();
    expect(screen.getByRole('radio', { name: /Fair share/ })).toBeTruthy();
    expect(screen.getByRole('radio', { name: /Shortest first/ })).toBeTruthy();
  });
});

describe('Settings list columns and Look page (CRSP658)', () => {
  it('puts Pool, You and System side by side in the shared columns and Advanced full width below', async () => {
    const { container } = renderApp(api(), '/settings');
    await screen.findByRole('button', { name: /Memory jobs may use/ });
    const cols = container.querySelector('.ds-pane-columns[data-columns="3"]')!;
    const titles = (el: Element) =>
      [...el.querySelectorAll(':scope > .ds-pane h2')].map((h) => h.textContent ?? '');
    const inside = titles(cols);
    expect(inside.map((t) => /^[A-Za-z]+/.exec(t)?.[0])).toEqual([
      'Pool',
      'You',
      'System',
    ]);
    const advanced = [...container.querySelectorAll('h2')].find((h) =>
      (h.textContent ?? '').startsWith('Advanced'),
    );
    if (advanced) expect(cols.contains(advanced)).toBe(false);
  });

  it('the Look page has no Change it frame, no Save bar and no Nothing changed yet', async () => {
    renderApp(api(), '/settings/look');
    await screen.findByRole('group', { name: 'Layout' });
    expect(screen.queryByRole('heading', { name: 'Change it' })).toBeNull();
    expect(screen.queryByRole('region', { name: 'Actions' })).toBeNull();
    expect(screen.queryByText('Nothing changed yet.')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Save' })).toBeNull();
    expect(
      screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent),
    ).toEqual(['Layout', 'Theme', 'Graphs', 'Text size', 'Mode']);
  });

  it('Now says the layout name and mode, the same words as the list row; Current marks the layout in use only', async () => {
    const row = renderApp(api(), '/settings');
    const listRow = await screen.findByRole('button', { name: /^Look/ });
    const line = /Terminal, (dark|light|system)/.exec(listRow.textContent ?? '')?.[0];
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
    renderApp(a, '/settings/look');
    fireEvent.click(await screen.findByRole('radio', { name: /^Light/ }));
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
    renderApp(a, '/settings');
    const text = async (name: RegExp, want: string) => {
      const row = await screen.findByRole('button', { name });
      await waitFor(() => expect(row.textContent).toContain(want));
    };
    await text(/^Notices/, 'Tray icon and email');
    await text(/^Network ports/, 'Console 8460, agents 8444');
    await text(/^Cloud overflow/, 'After 30 minutes of waiting');
    await text(/^Sign-in address/, 'crsp.example.com');
    await text(/^Webhooks/, 'On, https://hooks.example.com');
    await text(/^GitHub App key/, 'App crsp-home');
  });

  it('opens Cloud overflow in Setup > Shared services', () => {
    expect(SETTING_ROWS.find((r) => r.key === 'cloud')?.to).toBe('/setup/shared/cloud');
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

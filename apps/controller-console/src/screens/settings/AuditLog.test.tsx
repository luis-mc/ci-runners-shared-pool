// Audit log (web-console 4.9, observability R5.24 to R5.27, UX-39, UX-112, UX-117; LOOK131): sentences, the machine
// switch, Details, Export and the live refresh. Each test names the prototype detail (settings6.tsx AuditScreen) it checks.
import { act, cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  renderApp,
  signedIn,
  viewer,
  apiError,
  FakeEventSource,
} from '../../testing/mock';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const row = (id: number, action: string, over: object = {}) => ({
  id,
  at: '2026-11-14T10:00:00Z',
  actor: 'octo',
  source: 'web',
  action,
  target_type: 'machine',
  target_id: 'm1',
  summary: `did ${action}`,
  sentence: `octo did ${action}.`,
  kind: 'person',
  result: 'done',
  ...over,
});

const file = (name: string, body: string, type: string) =>
  new Response(body, {
    headers: {
      'Content-Type': type,
      'Content-Disposition': `attachment; filename="${name}"`,
    },
  });

let saved: { name: string; text: Promise<string> }[] = [];

beforeEach(() => {
  saved = [];
  URL.createObjectURL = (b: Blob) => {
    saved.push({ name: '', text: b.text() });
    return 'blob:x';
  };
  URL.revokeObjectURL = () => undefined;
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
    this: HTMLAnchorElement,
  ) {
    const last = saved[saved.length - 1];
    if (last) last.name = this.download;
  });
});

describe('Audit log', () => {
  const api = () =>
    signedIn().on('GET', '/api/v1/audit', (c) =>
      c.query.get('kind') === 'person'
        ? { items: [row(2, 'machine.pause'), row(1, 'settings.update')] }
        : {
            items: [
              row(3, 'machine.facts.change', {
                actor: 'agent',
                source: 'agent',
                kind: 'machine',
                sentence: 'GameRoomPC: Docker stopped.',
              }),
              row(2, 'machine.pause'),
              row(1, 'settings.update'),
            ],
          },
    );

  it('prototype: the one frame trail "Settings › Audit log", no Back link, title and lead', async () => {
    renderApp(api(), '/settings/audit');
    await screen.findByRole('list', { name: 'Audit log' });
    expect(screen.getByRole('heading', { name: 'Audit log' })).toBeTruthy();
    const trail = screen.getByRole('navigation', { name: 'You are here' });
    expect(within(trail).getByRole('link', { name: 'Settings' })).toBeTruthy();
    expect(screen.queryByRole('link', { name: /Back to Settings/ })).toBeNull();
    expect(screen.getAllByRole('navigation', { name: 'You are here' })).toHaveLength(1);
    expect(
      screen.getByText(
        "What people changed, newest first. crsp's own actions (cleaning, updates, new runners) are machine reports, hidden until you ask.",
      ),
    ).toBeTruthy();
  });

  it('prototype: people only by default; each row is the sentence, newest first, pane "Changes" with its count', async () => {
    const a = api();
    renderApp(a, '/settings/audit');
    const list = await screen.findByRole('list', { name: 'Audit log' });
    const items = within(list).getAllByRole('listitem');
    expect(items).toHaveLength(2);
    expect(items[0]?.textContent).toContain('octo did machine.pause.');
    expect(items[1]?.textContent).toContain('octo did settings.update.');
    expect(screen.getByRole('heading', { name: 'Changes2' })).toBeTruthy();
    expect(a.calls.find((c) => c.path === '/api/v1/audit')?.query.get('kind')).toBe(
      'person',
    );
    expect(screen.queryByText(/Docker stopped/)).toBeNull();
  });

  it('prototype: the time is one line (UX-78) and sits before the sentence', async () => {
    renderApp(api(), '/settings/audit');
    const list = await screen.findByRole('list', { name: 'Audit log' });
    const first = within(list).getAllByRole('listitem')[0];
    const time = first?.querySelector('time.ds-datetime');
    expect(time?.getAttribute('datetime')).toBe('2026-11-14T10:00:00.000Z');
    expect(first?.textContent?.indexOf(time?.textContent ?? '?')).toBe(0);
    expect(time?.parentElement?.className).toContain('ds-sub');
  });

  it('prototype: "Show machine reports" is off at first; on adds the machine rows and renames the pane', async () => {
    const a = api();
    renderApp(a, '/settings/audit');
    await screen.findByRole('list', { name: 'Audit log' });
    const sw = screen.getByRole('switch', { name: 'Show machine reports' });
    expect(sw.getAttribute('aria-checked')).toBe('false');
    fireEvent.click(sw);
    expect(await screen.findByText('GameRoomPC: Docker stopped.')).toBeTruthy();
    expect(
      screen.getByRole('heading', { name: /Changes and machine reports/ }),
    ).toBeTruthy();
    const last = a.calls.filter((c) => c.path === '/api/v1/audit').at(-1);
    expect(last?.query.get('kind')).toBeNull();
    fireEvent.click(screen.getByRole('switch', { name: 'Show machine reports' }));
    await waitFor(() => expect(screen.queryByText(/Docker stopped/)).toBeNull());
  });

  it('prototype: the code, actor and event id are only under a per-row Details fold, never in the sentence', async () => {
    renderApp(api(), '/settings/audit');
    const list = await screen.findByRole('list', { name: 'Audit log' });
    const first = within(list).getAllByRole('listitem')[0] as HTMLElement;
    const fold = first.querySelector('details');
    expect(fold?.querySelector('summary')?.textContent).toBe('Details');
    expect(fold?.hasAttribute('open')).toBe(false);
    expect(fold?.querySelector('code')?.textContent).toContain('machine.pause');
    expect(fold?.querySelector('code')?.textContent).toContain('event 2');
    const sentence = (first.textContent ?? '').replace(fold?.textContent ?? '', '');
    expect(sentence).not.toContain('event 2');
    expect(sentence).not.toContain('m1');
  });

  it('prototype: nothing yet says one line', async () => {
    renderApp(signedIn().on('GET', '/api/v1/audit', { items: [] }), '/settings/audit');
    expect(
      await screen.findByText(
        'No changes yet. A change somebody makes in the console shows up here.',
      ),
    ).toBeTruthy();
  });

  it('live: an audit.added event puts the new change on top, the loaded rows stay, and no timer asks (CRSP613)', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    try {
      let items = [row(1, 'settings.update')];
      const a = signedIn().on('GET', '/api/v1/audit', () => ({ items }));
      renderApp(a, '/settings/audit');
      await screen.findByText('octo did settings.update.');
      const asked = () => a.calls.filter((c) => c.path === '/api/v1/audit').length;
      // Nothing was written: a minute passes and the page does not ask again.
      const before = asked();
      await vi.advanceTimersByTimeAsync(60_000);
      expect(asked()).toBe(before);
      items = [row(2, 'machine.pause'), ...items];
      act(() =>
        FakeEventSource.latest().emit({
          id: '9',
          type: 'audit.added',
          at: '2026-11-14T10:00:05Z',
          audit: row(2, 'machine.pause') as never,
        }),
      );
      expect(await screen.findByText('octo did machine.pause.')).toBeTruthy();
      const list = screen.getByRole('list', { name: 'Audit log' });
      expect(within(list).getAllByRole('listitem')).toHaveLength(2);
    } finally {
      vi.useRealTimers();
    }
  });

  it('puts Export in the list toolbar, not over the rows (UX-78, LOOK49)', async () => {
    renderApp(api(), '/settings/audit');
    await screen.findByRole('list', { name: 'Audit log' });
    const bar = screen.getByRole('group', { name: 'Audit log toolbar' });
    expect(within(bar).getByRole('button', { name: /Export/ })).toBeTruthy();
  });

  it('Export asks for every row and saves the file the controller named (UX-39)', async () => {
    const a = api().on('GET', '/api/v1/exports/audit', () =>
      file('crsp-audit-2026-11-14-1005.csv', 'id,at\n2,x\n', 'text/csv'),
    );
    renderApp(a, '/settings/audit');
    await screen.findByRole('list', { name: 'Audit log' });
    fireEvent.click(screen.getByRole('button', { name: 'Export' }));
    await waitFor(() => expect(saved).toHaveLength(1));
    const call = a.calls.find((c) => c.path === '/api/v1/exports/audit');
    expect(call?.query.get('limit')).toBeNull();
    expect(call?.query.get('cursor')).toBeNull();
    expect(saved[0]?.name).toBe('crsp-audit-2026-11-14-1005.csv');
    expect(await saved[0]?.text).toBe('id,at\n2,x\n');
  });

  it('a failed export says so in one line and the button works again', async () => {
    const a = api().on('GET', '/api/v1/exports/audit', () =>
      apiError(500, 'internal', 'internal error'),
    );
    renderApp(a, '/settings/audit');
    await screen.findByRole('list', { name: 'Audit log' });
    fireEvent.click(screen.getByRole('button', { name: 'Export' }));
    expect(
      await screen.findByText(/Could not export the audit log\. internal error/),
    ).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Export' }).hasAttribute('disabled')).toBe(
      false,
    );
  });

  it('a viewer may read and export the audit log', async () => {
    renderApp(
      signedIn(viewer).on('GET', '/api/v1/audit', { items: [row(1, 'machine.pause')] }),
      '/settings/audit',
    );
    await screen.findByRole('list', { name: 'Audit log' });
    expect(screen.getByRole('button', { name: 'Export' }).hasAttribute('disabled')).toBe(
      false,
    );
  });
});

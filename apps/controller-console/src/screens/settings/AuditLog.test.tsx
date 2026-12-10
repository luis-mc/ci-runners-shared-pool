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

  it('prototype: title, lead, and the Audit log table with People chosen by default', async () => {
    const a = api();
    renderApp(a, '/settings/audit');
    const table = await screen.findByRole('table', { name: 'Audit log' });
    expect(screen.getByRole('heading', { name: 'Audit log' })).toBeTruthy();
    // D468 (LOOK258, owner 09 Dec; replaces the assertion that the lead said it): a page that is not a Help article shows its title alone.
    expect(screen.queryByText('Who changed what, newest first.')).toBeNull();
    expect(within(table).getByText('octo did machine.pause.')).toBeTruthy();
    expect(a.calls.find((c) => c.path === '/api/v1/audit')?.query.get('kind')).toBe(
      'person',
    );
    expect(screen.queryByText(/Docker stopped/)).toBeNull();
    for (const h of ['When', 'Who', 'What'])
      expect(within(table).getByText(h)).toBeTruthy();
  });

  it('prototype: the From chips All and crsp and machines add the machine rows', async () => {
    const a = api();
    renderApp(a, '/settings/audit');
    await screen.findByRole('table', { name: 'Audit log' });
    fireEvent.click(screen.getByRole('button', { name: /^All/ }));
    expect(await screen.findByText('GameRoomPC: Docker stopped.')).toBeTruthy();
    // CRSP747: All asks the server for both kinds (no kind means people only) and counts what it shows.
    expect(
      a.calls.filter((c) => c.path === '/api/v1/audit').map((c) => c.query.get('kind')),
    ).toContain('all');
    expect(screen.getByRole('button', { name: /^All\s*3/ })).toBeTruthy();
  });

  it('prototype: a search narrows the rows and an empty answer says what to do', async () => {
    renderApp(api(), '/settings/audit');
    await screen.findByRole('table', { name: 'Audit log' });
    fireEvent.change(screen.getByLabelText('Search the audit log'), {
      target: { value: 'nothing like this' },
    });
    expect(
      await screen.findByText('No change matches. Choose All or clear the search.'),
    ).toBeTruthy();
  });

  it('prototype: Export stays beside the rows', async () => {
    renderApp(api(), '/settings/audit');
    await screen.findByRole('table', { name: 'Audit log' });
    expect(screen.getByRole('button', { name: /Export/ })).toBeTruthy();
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
      expect(screen.getByText('octo did settings.update.')).toBeTruthy();
    } finally {
      vi.useRealTimers();
    }
  });

  it('Export asks for every row and saves the file the controller named (UX-39)', async () => {
    const a = api().on('GET', '/api/v1/exports/audit', () =>
      file('crsp-audit-2026-11-14-1005.csv', 'id,at\n2,x\n', 'text/csv'),
    );
    renderApp(a, '/settings/audit');
    await screen.findByRole('table', { name: 'Audit log' });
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
    await screen.findByRole('table', { name: 'Audit log' });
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
    await screen.findByRole('table', { name: 'Audit log' });
    expect(screen.getByRole('button', { name: 'Export' }).hasAttribute('disabled')).toBe(
      false,
    );
  });
});

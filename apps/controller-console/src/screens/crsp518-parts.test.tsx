// CRSP518 (components 106 and 107): Add a machine draws its option choices as choice chips, and the Machine and
// Runner pages draw their key-value panes as a fact grid, with the same words, links and values as before.
import { cleanup, fireEvent, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { machine, renderApp, runner, signedIn } from '../testing/mock';

afterEach(cleanup);

describe('CRSP518 shared parts on the screens', () => {
  // LOOK439 (D696, D791, R4.8): Add a machine finds the machine first. Its System chips are on the sign-in step the manual
  // choice opens, and "How the machine joins" is no question any more (SSH or a link follows from the machine).
  it('Add a machine: System is a chip radio group on the manual choice', async () => {
    renderApp(
      signedIn()
        .on('GET', '/api/v1/machines', { items: [] })
        .on('GET', '/api/v1/settings/network-scan', { enabled: true })
        .on('POST', '/api/v1/network-scan', {
          id: 's1',
          state: 'done',
          network: '192.168.1.0/24',
          scanned: 1,
          total: 1,
          found: [],
          skipped: 0,
          source: { kind: 'controller' },
        })
        .on('GET', '/api/v1/network-scan/ignored', { items: [] }),
      '/pool/machines/add',
    );
    fireEvent.click(
      await screen.findByRole('radio', { name: /Not listed\? Open a link/ }),
    );
    fireEvent.click(await screen.findByRole('button', { name: /^(Next|Go on)$/ }));
    const group = await screen.findByRole('group', { name: 'System' });
    expect(group.classList.contains('ds-chips')).toBe(true);
    expect(group.querySelector('.ds-chip[data-selected]')).not.toBeNull();
    expect(
      within(group)
        .getAllByRole('radio')
        .map((r) => r.closest('label')?.textContent),
    ).toEqual(['Windows', 'macOS', 'Linux']);
  });

  it('Machine page: the Machine facts pane is a fact grid with the short list of facts (LOOK334)', async () => {
    renderApp(
      signedIn()
        .on('GET', '/api/v1/machines', { items: [machine()] })
        .on('GET', '/api/v1/machines/:id', machine()),
      '/pool/machines/m1?tab=about',
    );
    const panes = await screen.findAllByRole('region', { name: 'Machine facts' });
    const pane = panes[0]!;
    const grid = pane.querySelector('dl.ds-fact-grid');
    expect(grid).not.toBeNull();
    const names = Array.from(grid!.querySelectorAll('dt')).map((d) => d.textContent);
    expect(names).toEqual(expect.arrayContaining(['Status', 'System']));
    for (const gone of ['Slots in use', 'Load budget', 'Last seen', 'Runner limit'])
      expect(names).not.toContain(gone);
    expect(pane.querySelector('dl.ds-facts')).toBeNull();
  });

  it('Runner page: the Setup pane is a fact grid and the machine stays a link', async () => {
    renderApp(
      signedIn()
        .on('GET', '/api/v1/runners', { items: [runner()] })
        .on('GET', '/api/v1/runners/:id', runner())
        .on('GET', '/api/v1/jobs', { items: [], total: 0 }),
      '/pool/runners/r1?tab=about',
    );
    const pane = await screen.findByRole('region', { name: 'Setup' });
    expect(pane.querySelector('dl.ds-fact-grid')).not.toBeNull();
    const link = within(pane).getByRole('link', { name: 'box' });
    expect(link.getAttribute('href')).toBe('/pool/machines/m1');
  });
});

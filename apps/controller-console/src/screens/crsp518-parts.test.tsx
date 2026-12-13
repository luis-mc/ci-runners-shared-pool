// CRSP518 (components 106 and 107): Add a machine draws its option choices as choice chips, and the Machine and
// Runner pages draw their key-value panes as a fact grid, with the same words, links and values as before.
import { cleanup, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { machine, renderApp, runner, signedIn } from '../testing/mock';

afterEach(cleanup);

describe('CRSP518 shared parts on the screens', () => {
  it('Add a machine: System and How the machine joins are chip radio groups', async () => {
    renderApp(
      signedIn().on('GET', '/api/v1/machines', { items: [] }),
      '/pool/machines/add',
    );
    for (const name of ['System of the new machine', 'How the machine joins']) {
      const group = await screen.findByRole('group', { name });
      expect(group.classList.contains('ds-chips')).toBe(true);
      expect(group.querySelector('.ds-chip[data-selected]')).not.toBeNull();
    }
    const os = screen.getByRole('group', { name: 'System of the new machine' });
    expect(
      within(os)
        .getAllByRole('radio')
        .map((r) => r.closest('label')?.textContent),
    ).toEqual(['Linux', 'macOS', 'Windows']);
  });

  it('Machine page: the Machine facts pane is a fact grid with the short list of facts (LOOK334)', async () => {
    renderApp(
      signedIn()
        .on('GET', '/api/v1/machines', { items: [machine()] })
        .on('GET', '/api/v1/machines/:id', machine()),
      '/pool/machines/m1',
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
      '/pool/runners/r1?tab=setup',
    );
    const pane = await screen.findByRole('region', { name: 'Setup' });
    expect(pane.querySelector('dl.ds-fact-grid')).not.toBeNull();
    const link = within(pane).getByRole('link', { name: 'box' });
    expect(link.getAttribute('href')).toBe('/pool/machines/m1');
  });
});

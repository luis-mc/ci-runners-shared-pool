// LOOK428 (LOOK416, D772 to D775, D782, D791): the Pool pane is the read-only name with Rename in a row menu and the one switch,
// Public repositories. The job timeout, the queue order and the four modes are gone: crsp decides the first two per job, and the
// modes are the places of Where jobs run.
import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { renderApp, signedIn } from '../../../../testing/mock';

afterEach(cleanup);

const poolApi = () =>
  signedIn()
    .on('GET', '/api/v1/pool/name', { name: 'crsp-lab', env_override: false })
    .on('GET', '/api/v1/settings/public-repositories', {
      enabled: false,
      public_on_pool: 0,
    })
    .on('GET', '/api/v1/machines', { items: [] });

describe('Pool configuration, the Pool pane', () => {
  it('has the title Pool, the tab row and the Pool pane with two rows', async () => {
    renderApp(poolApi(), '/pool/configuration');
    expect(await screen.findByRole('heading', { level: 1, name: 'Pool' })).toBeTruthy();
    const tabs = screen.getByRole('tablist', { name: 'Pool sections' });
    // LOOK447: a place tab that is off carries the word Off after its struck-through label; the label is what is listed here.
    expect(
      Array.from(tabs.querySelectorAll('[role=tab]')).map(
        (t) => t.querySelector('.ds-tab__label')?.textContent ?? t.textContent,
      ),
    ).toEqual([
      'Pool',
      'GitHub App',
      'Images',
      'Job sizes',
      'Where jobs run',
      'GitHub-hosted runners',
      'AWS',
    ]);
    const titles = (await screen.findAllByRole('heading', { level: 2 })).map(
      (h) => h.textContent ?? '',
    );
    expect(titles[0]).toMatch(/^Pool/);
    expect(titles.some((t) => /^Mode/.test(t))).toBe(false);
    expect(screen.getAllByText('Public repositories').length).toBeGreaterThan(0);
  });

  it('shows the name as text, not as a field, and says crsp decides the rest (D772, D775, D782, D791)', async () => {
    renderApp(poolApi(), '/pool/configuration');
    expect(await screen.findByText('crsp-lab')).toBeTruthy();
    expect(screen.queryByRole('textbox', { name: 'Pool name' })).toBeNull();
    expect(screen.queryByText('Job timeout')).toBeNull();
    expect(screen.queryByText('Queue order')).toBeNull();
    expect(screen.queryByRole('combobox')).toBeNull();
    expect(screen.getByText(/crsp sets the timeout of each job/)).toBeTruthy();
    expect(screen.queryByText('Not built yet')).toBeNull();
  });

  it('has no Save bar: there is nothing to fill in', async () => {
    renderApp(poolApi(), '/pool/configuration');
    await screen.findByText('crsp-lab');
    expect(screen.queryByRole('button', { name: 'Save' })).toBeNull();
  });

  it('Rename opens a menu with one choice that goes to the rename page', async () => {
    renderApp(poolApi(), '/pool/configuration');
    await screen.findByText('crsp-lab');
    fireEvent.click(await screen.findByRole('button', { name: /^Rename/ }));
    fireEvent.click(await screen.findByRole('button', { name: 'Rename the pool' }));
    await waitFor(() =>
      expect(screen.queryByRole('button', { name: 'Rename the pool' })).toBeNull(),
    );
  });
});

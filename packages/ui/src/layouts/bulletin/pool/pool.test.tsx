// CRSP511: the Bulletin Machines and Machine bodies, and the rules of the pool css.
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it } from 'vitest';
import { BULLETIN_LAYOUT } from '../index';
import { BulletinMachine } from './BulletinMachine';
import { BulletinMachines } from './BulletinMachines';
import { BulletinPool } from './BulletinPool';
import { BulletinRunner } from './BulletinRunner';

afterEach(cleanup);

describe('BulletinMachines', () => {
  it('is the machines screen of the Bulletin entry', () => {
    expect(BULLETIN_LAYOUT.screens?.machines).toBe(BulletinMachines);
  });
  it('draws the list with the Action column, then the action, and leaves the pool size cards out', () => {
    const { container } = render(
      <BulletinMachines
        title="Machines"
        lead=""
        data={{ pool: undefined }}
        slots={{
          list: <p>plain list</p>,
          listWithActions: <p>list with actions</p>,
          sizes: <p>cards</p>,
          actions: <button type="button">Add a machine</button>,
        }}
      >
        <p>console page</p>
      </BulletinMachines>,
    );
    expect(screen.getByText('list with actions')).toBeTruthy();
    expect(screen.queryByText('plain list')).toBeNull();
    expect(screen.queryByText('cards')).toBeNull();
    expect(screen.queryByText('console page')).toBeNull();
    expect(container.querySelector('.bulletin-page--machines')?.textContent).toMatch(
      /list with actions.*Add a machine/,
    );
  });
  it('falls back to the plain list when the console gives no list with actions', () => {
    render(
      <BulletinMachines
        title="Machines"
        lead=""
        data={{ pool: undefined }}
        slots={{ list: <p>plain list</p>, sizes: null, actions: null }}
      >
        <p>console page</p>
      </BulletinMachines>,
    );
    expect(screen.getByText('plain list')).toBeTruthy();
  });
});

describe('BulletinMachine', () => {
  const show = () =>
    render(
      <BulletinMachine
        title="build-1"
        lead="linux x64"
        data={{
          machineId: 'm1',
          name: 'build-1',
          hint: 'Running jobs finish first.',
          pool: undefined,
        }}
        slots={{
          action: <button type="button">Stop new jobs</button>,
          notices: <p>a notice</p>,
          sections: (
            <>
              <section>
                <h2>Facts</h2>
              </section>
              <section>
                <h2>Service</h2>
              </section>
            </>
          ),
          edit: <p>the edit bar</p>,
          dialogs: <p>the dialogs</p>,
        }}
      >
        <p>console page</p>
      </BulletinMachine>,
    );
  it('is the machine screen of the Bulletin entry', () => {
    expect(BULLETIN_LAYOUT.screens?.machine).toBe(BulletinMachine);
  });
  it('writes the name, the lettered row of sections, the action with its line, the grid and the edit bar', async () => {
    const { container } = show();
    expect(screen.getByRole('heading', { level: 1, name: 'build-1' })).toBeTruthy();
    await waitFor(() =>
      expect(container.querySelectorAll('.bulletin-jump button').length).toBe(2),
    );
    expect(container.querySelector('.bulletin-jump')?.textContent).toBe(
      '[a] Facts[b] Service',
    );
    expect(container.querySelector('.bulletin-actions')?.textContent).toBe(
      'Stop new jobsRunning jobs finish first.',
    );
    expect(container.querySelectorAll('.bulletin-grid--machine h2').length).toBe(2);
    expect(screen.getByText('the edit bar')).toBeTruthy();
    expect(screen.getByText('the dialogs')).toBeTruthy();
    expect(screen.queryByText('console page')).toBeNull();
  });
});

describe('BulletinPool', () => {
  it('is the pool screen of the Bulletin entry', () => {
    expect(BULLETIN_LAYOUT.screens?.pool).toBe(BulletinPool);
  });
  it('writes the title, the tabs, the counts, then the open tab', () => {
    const { container } = render(
      <BulletinPool
        title="Pool"
        lead="What runs."
        data={{ tab: 'jobs', cli: 'crsp job list', overview: undefined }}
        slots={{
          tabs: <p>the tabs</p>,
          tiles: <p>the counts</p>,
          outlet: <p>the tab</p>,
        }}
      >
        <p>console page</p>
      </BulletinPool>,
    );
    expect(screen.getByRole('heading', { level: 1, name: 'Pool' })).toBeTruthy();
    expect(container.querySelector('.bulletin-counts')?.textContent).toBe('the counts');
    expect(container.querySelector('.bulletin-pool')?.textContent).toBe('the tab');
    expect(screen.queryByText('console page')).toBeNull();
  });
  it('leaves the counts out on a tab that has none', () => {
    const { container } = render(
      <BulletinPool
        title="Pool"
        lead=""
        data={{ tab: 'queue' }}
        slots={{ tiles: null, outlet: null }}
      >
        <p>console page</p>
      </BulletinPool>,
    );
    expect(container.querySelector('.bulletin-counts')).toBeNull();
  });
});

describe('pool.css', () => {
  const css = readFileSync(join(import.meta.dirname, 'pool.css'), 'utf8');
  it('puts every rule under the layout root class, with no raw hex colour', () => {
    const rules = css
      .replace(/\/\*[\s\S]*?\*\//g, '')
      .split('{')
      .map((s) => s.split('}').pop()?.trim() ?? '')
      .filter((s) => s && !s.startsWith('@'));
    expect(rules.length).toBeGreaterThan(10);
    for (const sel of rules)
      for (const part of sel.replace(/:has\([^)]*\)/g, ':has()').split(','))
        expect(part.trim(), part).toMatch(/layout-bulletin/);
    expect(css).not.toMatch(/#[0-9a-f]{3,8}\b/i);
  });
});

describe('Machine fields (V.md: one-line form fields)', () => {
  const css = readFileSync(join(import.meta.dirname, 'pool.css'), 'utf8').replace(
    /\s+/g,
    ' ',
  );
  it('draws a short field on one line: name, box, then its help', () => {
    const rule = (sel: string) => css.split(`${sel} {`)[1]?.split('}')[0] ?? '';
    const field =
      ".layout-bulletin .bulletin-grid--machine .ds-field[data-width='short']";
    expect(rule(field)).toMatch(
      /display: flex;[\s\S]*flex-wrap: wrap;[\s\S]*align-items: center;/,
    );
    expect(rule(`${field} > .ds-field__head`)).toContain('order: 0');
    expect(rule(`${field} > .ds-input`)).toContain('order: 1');
    expect(rule(`${field} > .ds-field__help`)).toContain('order: 2');
  });
});

describe('BulletinRunner (CRSP552)', () => {
  const lane = {
    name: 'crsp-1',
    chips: [
      {
        id: 7,
        name: 'lint',
        step: 'running' as const,
        tone: 'info' as const,
        title: 'lint',
        to: '/pool/jobs/7',
        update: 'running 41 s',
      },
    ],
    finished: 0,
  };
  it('is the runner screen of the Bulletin entry', () => {
    expect(BULLETIN_LAYOUT.screens?.runner).toBe(BulletinRunner);
  });
  it('draws the runner board, the machine board and the folded health', () => {
    const { container } = render(
      <MemoryRouter>
        <BulletinRunner
          title="build-1"
          lead="lead"
          data={{
            machineId: 'm1',
            machineName: 'build-1',
            pool: undefined,
            boards: { runner: lane, machine: [lane] },
          }}
          slots={{ crumbs: <p>crumbs</p>, content: <p>health</p> }}
        >
          <p>console page</p>
        </BulletinRunner>
      </MemoryRouter>,
    );
    expect(container.querySelectorAll('.bov-board')).toHaveLength(2);
    expect(screen.getAllByText('running 41 s')).toHaveLength(2);
    expect(container.querySelector('details')?.textContent).toContain('health');
    expect(screen.queryByText('console page')).toBeNull();
  });
  it('leaves the console page while the jobs have not arrived', () => {
    render(
      <BulletinRunner
        title="b"
        lead=""
        data={undefined}
        slots={{ crumbs: null, content: null }}
      >
        <p>console page</p>
      </BulletinRunner>,
    );
    expect(screen.getByText('console page')).toBeTruthy();
  });
});

// The Pixel setup routes (CRSP581): each arrangement places the console's own slots in order and draws no step of its own.
import { cleanup, render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it } from 'vitest';
import { PIXEL_LAYOUT } from '../index';
import { PixelAddMachine } from './PixelAddMachine';
import { PixelMachine } from './PixelMachine';
import { PixelMachines } from './PixelMachines';
import { PixelRunner } from './PixelRunner';

afterEach(cleanup);

const order = (c: HTMLElement) =>
  [...c.querySelectorAll('[data-s]')].map((e) => (e as HTMLElement).dataset['s']);

describe('PixelMachines', () => {
  it('is the machines screen of the pixel entry', () => {
    expect(PIXEL_LAYOUT.screens?.machines).toBe(PixelMachines);
  });
  it('places the list with its Action column, then the action', () => {
    const { container } = render(
      <MemoryRouter>
        <PixelMachines
          title="Machines"
          lead=""
          data={undefined}
          slots={{
            list: <p data-s="list" />,
            listWithActions: <p data-s="listWithActions" />,
            sizes: <p data-s="sizes" />,
            actions: <p data-s="actions" />,
          }}
        >
          <p>console page</p>
        </PixelMachines>
      </MemoryRouter>,
    );
    expect(order(container)).toEqual(['listWithActions', 'actions']);
    expect(container.querySelector('.px-yardline')).toBeNull();
  });
});

describe('PixelMachine', () => {
  it('is the machine screen of the pixel entry', () => {
    expect(PIXEL_LAYOUT.screens?.machine).toBe(PixelMachine);
  });
  it('places the action and its line, the notices, the jump plates, the sections, the edit bar and the dialogs', () => {
    const { container, getByRole } = render(
      <MemoryRouter>
        <PixelMachine
          title="build-1"
          lead=""
          data={{
            machineId: 'm1',
            name: 'build-1',
            hint: 'Finishes the jobs first.',
            pool: undefined,
          }}
          slots={{
            action: <button data-s="action">Stop new jobs</button>,
            notices: <p data-s="notices" />,
            sections: (
              <div data-s="sections">
                <h2 tabIndex={-1}>Budget</h2>
                <h2 tabIndex={-1}>Remove</h2>
              </div>
            ),
            edit: <p data-s="edit" />,
            dialogs: <p data-s="dialogs" />,
          }}
        >
          <p>console page</p>
        </PixelMachine>
      </MemoryRouter>,
    );
    expect(order(container)).toEqual([
      'action',
      'notices',
      'sections',
      'edit',
      'dialogs',
    ]);
    expect(container.querySelector('.px-hint')?.textContent).toBe(
      'Finishes the jobs first.',
    );
    const nav = getByRole('navigation', { name: 'Sections' });
    expect([...nav.querySelectorAll('button')].map((b) => b.textContent)).toEqual([
      '1 Budget',
      '2 Remove',
    ]);
  });
});

describe('PixelRunner', () => {
  it('is the runner screen of the pixel entry and places the crumbs, then the content', () => {
    expect(PIXEL_LAYOUT.screens?.runner).toBe(PixelRunner);
    const { container } = render(
      <MemoryRouter>
        <PixelRunner
          title="Runner"
          lead=""
          data={undefined}
          slots={{ crumbs: <p data-s="crumbs" />, content: <p data-s="content" /> }}
        >
          <p>console page</p>
        </PixelRunner>
      </MemoryRouter>,
    );
    expect(order(container)).toEqual(['crumbs', 'content']);
  });
});

describe('PixelAddMachine', () => {
  it('is the add machine screen of the pixel entry and places the crumbs, the title, then the whole wizard', () => {
    expect(PIXEL_LAYOUT.screens?.addMachine).toBe(PixelAddMachine);
    const { container, getByRole } = render(
      <MemoryRouter>
        <PixelAddMachine
          title="Add a machine"
          lead=""
          data={undefined}
          slots={{ crumbs: <p data-s="crumbs" />, wizard: <p data-s="wizard" /> }}
        >
          <p>console page</p>
        </PixelAddMachine>
      </MemoryRouter>,
    );
    expect(order(container)).toEqual(['crumbs', 'wizard']);
    expect(getByRole('heading', { level: 1 }).textContent).toBe('Add a machine');
  });
});

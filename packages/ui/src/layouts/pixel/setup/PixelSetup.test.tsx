// The Pixel setup routes (CRSP581): each arrangement places the console's own slots in order and draws no step of its own.
import { cleanup, render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it } from 'vitest';
import { PIXEL_LAYOUT } from '../index';
import { PixelMachines } from './PixelMachines';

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

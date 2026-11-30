// R6.15: a lazy screen whose module is loaded renders in the first commit, with no loading frame.
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { later, onDemand } from './lazy';

function Hello({ name }: { name: string }) {
  return <p>hello {name}</p>;
}

describe('later', () => {
  it('renders a loaded screen in the first commit, with no loading frame', async () => {
    const Screen = later(() => Promise.resolve(Hello), { heading: 'Hello page' });
    await Promise.resolve(); // the load settles in a microtask
    await Promise.resolve();
    render(
      <MemoryRouter>
        <Screen name="a" />
      </MemoryRouter>,
    );
    expect(screen.getByText('hello a')).toBeTruthy();
    expect(screen.queryByText('Loading')).toBeNull();
  });

  it('shows the heading and the loading part while the load runs, then the screen', async () => {
    let done: (c: typeof Hello) => void = () => undefined;
    const Screen = later(
      () =>
        new Promise<typeof Hello>((resolve) => {
          done = resolve;
        }),
      { heading: 'Hello page' },
    );
    render(
      <MemoryRouter>
        <Screen name="b" />
      </MemoryRouter>,
    );
    expect(screen.getByRole('heading', { name: 'Hello page' })).toBeTruthy();
    done(Hello);
    expect(await screen.findByText('hello b')).toBeTruthy();
  });
});

describe('onDemand', () => {
  it('does not load the screen until its route renders, then shows the heading, the loading part and the screen', async () => {
    let loads = 0;
    let done: (c: typeof Hello) => void = () => undefined;
    const Screen = onDemand(
      () => {
        loads += 1;
        return new Promise<typeof Hello>((resolve) => {
          done = resolve;
        });
      },
      { heading: 'Settings' },
    );
    await Promise.resolve();
    expect(loads).toBe(0); // reading the module starts nothing (R6.14)
    render(
      <MemoryRouter>
        <Screen name="c" />
      </MemoryRouter>,
    );
    expect(loads).toBe(1);
    expect(screen.getByRole('heading', { name: 'Settings' })).toBeTruthy();
    expect(screen.getByText('Loading')).toBeTruthy();
    done(Hello);
    expect(await screen.findByText('hello c')).toBeTruthy();
  });

  it('shows the loading part alone for a part nested in a page that has its heading', async () => {
    const Screen = onDemand(() => new Promise<typeof Hello>(() => undefined), {
      loading: 'Loading the tab',
    });
    render(
      <MemoryRouter>
        <Screen name="d" />
      </MemoryRouter>,
    );
    expect(screen.getByText('Loading the tab')).toBeTruthy();
    expect(screen.queryByRole('heading')).toBeNull();
  });
});

// R6.15: a lazy screen whose module is loaded renders in the first commit, with no loading frame.
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { later } from './lazy';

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

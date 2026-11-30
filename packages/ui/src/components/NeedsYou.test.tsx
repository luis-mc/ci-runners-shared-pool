// Component 100: worst first, three forms, the empty words, More.
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { NeedsYou, sortNeedsYou, type NeedsYouItem } from './NeedsYou';

afterEach(cleanup);

const items: NeedsYouItem[] = [
  { id: 'a', tone: 'note', text: 'A note' },
  { id: 'b', tone: 'needs-you', text: 'Add a title' },
  { id: 'c', tone: 'problem', text: 'A runner failed' },
  { id: 'd', tone: 'needs-you', text: 'Sign in again' },
];

const at = (ui: React.ReactElement) => render(<MemoryRouter>{ui}</MemoryRouter>);

describe('NeedsYou', () => {
  it('sorts worst first and keeps the given order within a tone', () => {
    expect(sortNeedsYou(items).map((i) => i.id)).toEqual(['c', 'b', 'd', 'a']);
  });

  it('list: a titled list, each row a glyph, a word, a sentence and its one action', () => {
    const onPress = vi.fn();
    at(
      <NeedsYou
        items={[
          {
            id: 'x',
            tone: 'needs-you',
            text: 'Add a title',
            action: { label: 'Add', onPress },
          },
          {
            id: 'y',
            tone: 'problem',
            text: 'Failed',
            action: { label: 'Open', to: '/doctor' },
          },
        ]}
      />,
    );
    const rows = screen.getAllByRole('listitem');
    expect(rows[0]?.textContent).toContain('Problem');
    expect(rows[0]?.textContent).toContain('✕');
    expect(screen.getByRole('link', { name: 'Open' }).getAttribute('href')).toBe(
      '/doctor',
    );
    fireEvent.click(screen.getByRole('button', { name: 'Add' }));
    expect(onPress).toHaveBeenCalledOnce();
    expect(screen.getByRole('region', { name: 'Needs you' })).toBeTruthy();
  });

  it('list: shows `max` rows, then a button that shows the rest', () => {
    at(<NeedsYou items={items} max={2} />);
    expect(screen.getAllByRole('listitem')).toHaveLength(2);
    fireEvent.click(screen.getByRole('button', { name: 'Show 2 more' }));
    expect(screen.getAllByRole('listitem')).toHaveLength(4);
    expect(screen.queryByRole('button', { name: /more/ })).toBeNull();
  });

  it('strip: the worst item, the count and Open all', () => {
    at(<NeedsYou items={items} variant="strip" to="/overview" />);
    const strip = screen.getByRole('region', { name: 'Needs you' });
    expect(strip.textContent).toContain('A runner failed');
    expect(strip.textContent).toContain('Needs you 4');
    expect(screen.getByRole('link', { name: 'Open all' }).getAttribute('href')).toBe(
      '/overview',
    );
  });

  it('count: a link with the count, nothing when there is nothing to do', () => {
    const { container, rerender } = at(
      <NeedsYou items={items} variant="count" to="/overview" />,
    );
    expect(screen.getByRole('link', { name: /Needs you 4/ }).getAttribute('href')).toBe(
      '/overview',
    );
    rerender(
      <MemoryRouter>
        <NeedsYou items={[]} variant="count" to="/overview" />
      </MemoryRouter>,
    );
    expect(container.textContent).toBe('');
  });

  it('says so when nothing needs a person, in every list form', () => {
    for (const variant of ['list', 'strip'] as const) {
      const { container, unmount } = at(<NeedsYou items={[]} variant={variant} />);
      expect(container.textContent).toContain('Nothing needs you.');
      unmount();
    }
  });

  it('takes the words from the page', () => {
    at(<NeedsYou items={[]} words={{ empty: 'All clear.' }} />);
    expect(screen.getByText(/All clear\./)).toBeTruthy();
  });
});

// @vitest-environment jsdom
// Component 109 (LOOK127): a row list draws one open row per item, title above value, and opens the item's page.
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, describe, expect, it } from 'vitest';
import { RowList } from './RowList';

afterEach(cleanup);
const items = [
  { key: 'a', title: 'Insights', line: '3 findings', to: '/analytics/insights' },
  {
    key: 'b',
    title: 'Tests',
    line: '12 flaky',
    aside: 'See all',
    to: '/analytics/tests',
  },
];

describe('RowList (component 109)', () => {
  it('one row per item in order, title then line, with the aside or Open', () => {
    const { container } = render(
      <MemoryRouter>
        <RowList items={items} />
      </MemoryRouter>,
    );
    const rows = Array.from(container.querySelectorAll('.ds-open-row'));
    expect(rows).toHaveLength(2);
    expect(rows[0]?.textContent).toBe('Insights3 findingsOpen ›');
    expect(rows[1]?.textContent).toBe('Tests12 flakySee all ›');
    expect(container.querySelector('.ds-row-list')?.getAttribute('data-gap')).toBe(
      'tight',
    );
  });
  it('a press opens the item page', async () => {
    render(
      <MemoryRouter>
        <Routes>
          <Route path="/" element={<RowList items={items} />} />
          <Route path="/analytics/tests" element={<p>tests page</p>} />
        </Routes>
      </MemoryRouter>,
    );
    await userEvent.click(screen.getByRole('button', { name: /Tests/ }));
    expect(screen.getByText('tests page')).toBeTruthy();
  });
  it('an empty list draws no row', () => {
    const { container } = render(
      <MemoryRouter>
        <RowList items={[]} />
      </MemoryRouter>,
    );
    expect(container.querySelectorAll('.ds-open-row')).toHaveLength(0);
  });
});

// Component 137: the docs layout. Typing filters the tree, Enter opens the first topic, the open topic is marked,
// the groups and the Previous and Next links show.
import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { afterEach, describe, expect, it } from 'vitest';
import { DocsLayout, filterDocs, type DocsGroup } from './DocsLayout';

afterEach(cleanup);

const groups: DocsGroup[] = [
  {
    title: 'Getting started',
    items: [
      { to: '/help/what', label: 'What crsp is', keywords: 'overview pool' },
      { to: '/help/machine', label: 'Add a machine', keywords: 'install join' },
    ],
  },
  {
    title: 'Reference',
    items: [{ to: '/help/words', label: 'Words', keywords: 'glossary' }],
  },
];

function Where() {
  return <p data-testid="where">{useLocation().pathname}</p>;
}

function setup(at = '/help/machine') {
  render(
    <MemoryRouter initialEntries={[at]}>
      <DocsLayout
        label="Help topics"
        groups={groups}
        searchLabel="Search topics"
        onThisPage={[{ id: 'a', label: 'First part' }]}
        prev={{ to: '/help/what', label: 'What crsp is' }}
        next={{ to: '/help/words', label: 'Words' }}
      >
        <h2 id="a">First part</h2>
      </DocsLayout>
      <Routes>
        <Route path="*" element={<Where />} />
      </Routes>
    </MemoryRouter>,
  );
  return { user: userEvent.setup() };
}

const topicLinks = () =>
  within(screen.getByRole('navigation', { name: 'Help topics' }))
    .getAllByRole('link')
    .map((a) => a.textContent);

describe('DocsLayout', () => {
  it('draws the groups in order with a link per topic', () => {
    setup();
    const nav = screen.getByRole('navigation', { name: 'Help topics' });
    const titles = within(nav)
      .getAllByRole('heading')
      .map((h) => h.textContent);
    expect(titles).toEqual(['Getting started', 'Reference']);
    expect(topicLinks()).toEqual(['What crsp is', 'Add a machine', 'Words']);
  });

  it('marks the open topic with aria-current', () => {
    setup();
    const nav = screen.getByRole('navigation', { name: 'Help topics' });
    expect(
      within(nav)
        .getByRole('link', { name: 'Add a machine' })
        .getAttribute('aria-current'),
    ).toBe('page');
    expect(
      within(nav).getByRole('link', { name: 'Words' }).getAttribute('aria-current'),
    ).toBeNull();
  });

  it('filters as you type, by title and by keyword', async () => {
    const { user } = setup();
    const box = screen.getByRole('textbox', { name: 'Search topics' });
    await user.type(box, 'glossary');
    expect(topicLinks()).toEqual(['Words']);
    await user.clear(box);
    await user.type(box, 'machine');
    expect(topicLinks()).toEqual(['Add a machine']);
  });

  it('says so when nothing matches', async () => {
    const { user } = setup();
    await user.type(screen.getByRole('textbox', { name: 'Search topics' }), 'zzzz');
    expect(screen.getByRole('status').textContent).toContain('Nothing matches');
  });

  it('opens the first match on Enter and clears the search', async () => {
    const { user } = setup('/help/what');
    const box = screen.getByRole('textbox', { name: 'Search topics' });
    await user.type(box, 'install{Enter}');
    expect(screen.getByTestId('where').textContent).toContain('/help/machine');
    expect((box as HTMLInputElement).value).toBe('');
  });

  it('shows Previous and Next and On this page', () => {
    setup();
    const pager = screen.getByRole('navigation', { name: 'Previous / Next' });
    expect(
      within(pager)
        .getByRole('link', { name: /Previous/ })
        .getAttribute('href'),
    ).toBe('/help/what');
    expect(within(pager).getByRole('link', { name: /Next/ }).getAttribute('href')).toBe(
      '/help/words',
    );
    expect(
      screen.getAllByRole('link', { name: 'First part', hidden: true }).length,
    ).toBeGreaterThan(0);
  });

  it('draws no On this page column when the page passes no list', () => {
    const { container } = render(
      <MemoryRouter initialEntries={['/help/what']}>
        <DocsLayout label="Help topics" groups={groups} searchLabel="Search topics">
          <p>Body</p>
        </DocsLayout>
      </MemoryRouter>,
    );
    expect(container.querySelector('.ds-docs__aside')).toBeNull();
    expect(container.querySelector('.ds-docs__toc-narrow')).toBeNull();
    expect(screen.queryByText('On this page')).toBeNull();
  });

  it('opens the tree from the Topics button', async () => {
    const { user } = setup();
    const button = screen.getByRole('button', { name: 'Topics' });
    expect(button.getAttribute('aria-expanded')).toBe('false');
    await user.click(button);
    expect(button.getAttribute('aria-expanded')).toBe('true');
  });
});

describe('filterDocs', () => {
  it('needs every word and drops empty groups', () => {
    expect(filterDocs(groups, 'add install').map((g) => g.title)).toEqual([
      'Getting started',
    ]);
    expect(filterDocs(groups, 'add words')).toEqual([]);
    expect(filterDocs(groups, '  ')).toHaveLength(2);
  });
});

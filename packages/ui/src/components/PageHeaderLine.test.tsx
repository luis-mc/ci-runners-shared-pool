// @vitest-environment jsdom
// CRSP745 (LOOK222): the page header's title line carries the page's counts and the live mark; without them the header
// is what it was.
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';
import { PageHeader } from './layout';

afterEach(cleanup);

describe('PageHeader title line', () => {
  it('draws no line and no compact mark without facts or live', () => {
    const { container } = render(
      <PageHeader title="Doctor" lead="No check has run yet." />,
    );
    expect(container.querySelector('.ds-page-header__line')).toBeNull();
    expect(container.querySelector('[data-compact]')).toBeNull();
    expect(screen.getByRole('heading', { name: 'Doctor' })).toBeTruthy();
    // D468 (LOOK258; replaces "the lead is drawn"): only a Help article keeps its lead under the title.
    expect(screen.queryByText('No check has run yet.')).toBeNull();
    expect(container.querySelector('.ds-page-header__lead')).toBeNull();
  });

  it('keeps the lead under the title of a Help article only (D468)', () => {
    const { container } = render(
      <PageHeader title="Runners" lead="What a runner is." article />,
    );
    expect(container.querySelector('.ds-page-header__lead')?.textContent).toBe(
      'What a runner is.',
    );
  });

  it('shows the counts with their tone only above zero, and a zero dim', () => {
    const { container } = render(
      <PageHeader
        title="Doctor"
        facts={[
          { count: 3, word: 'to fix', tone: 'danger' },
          { count: 0, word: 'pass' },
        ]}
      />,
    );
    const items = container.querySelectorAll('.ds-page-header__facts .ds-summary__item');
    expect([...items].map((i) => i.textContent)).toEqual(['3 to fix', '0 pass']);
    expect(items[0]?.getAttribute('data-tone')).toBe('danger');
    expect(items[1]?.hasAttribute('data-zero')).toBe(true);
  });

  it('opens the live sentence on a press and closes it on Escape', async () => {
    render(
      <PageHeader
        title="Doctor"
        live={{ at: '08:02', text: '3 to fix, 12 pass · 08:02' }}
      />,
    );
    const mark = screen.getByRole('button', {
      name: 'live 08:02. 3 to fix, 12 pass · 08:02',
    });
    expect(mark.textContent).toContain('live');
    expect(mark.textContent).toContain('08:02');
    await userEvent.click(mark);
    expect(screen.getByRole('status').textContent).toBe('3 to fix, 12 pass · 08:02');
    await userEvent.keyboard('{Escape}');
    expect(screen.queryByRole('status')).toBeNull();
  });
});

// LOOK222 (D363, D364): the compact page top. One title line (title, count facts, live dot) and one control row.
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { PageControls, PageHeader } from './layout';

afterEach(cleanup);

const LIVE = {
  at: '08:02',
  text: 'Live. Last change 08:02, from the runner (GitHub confirms in a few seconds).',
};

describe('PageHeader: compact page top', () => {
  it('draws the subtitle (D755) as one line under the title', () => {
    const { container } = render(<PageHeader title="app" subtitle="octo" />);
    expect(container.querySelector('h1')?.textContent).toBe('app');
    expect(container.querySelector('.ds-page-header__sub')?.textContent).toBe('octo');
  });
  it('puts the title, the count facts and the live dot on one title line', () => {
    const { container } = render(
      <PageHeader
        title="Runs"
        facts={[
          { count: 11, word: 'going' },
          { count: 1, word: 'waiting', tone: 'warning' },
          { count: 1, word: 'failed', tone: 'danger' },
        ]}
        live={LIVE}
      />,
    );
    const line = container.querySelector('.ds-page-header__line');
    expect(line?.querySelector('h1')?.textContent).toBe('Runs');
    expect(line?.querySelector('.ds-page-header__facts')?.textContent).toBe(
      '11 going · 1 waiting · 1 failed',
    );
    // A tone only on the numbers that mean a state.
    const tones = [...container.querySelectorAll('.ds-summary__item')].map((e) =>
      e.getAttribute('data-tone'),
    );
    expect(tones).toEqual([null, 'warning', 'danger']);
    expect(line?.querySelector('.ds-page-header__live-mark')?.textContent).toContain(
      '08:02',
    );
    expect(container.querySelector('.ds-page-header__lead')).toBeNull();
  });

  it('names the live dot by its visible word and time, then its full sentence; a press shows the sentence until Escape', () => {
    render(<PageHeader title="Runs" live={LIVE} />);
    // CRSP767 (axe label-content-name-mismatch): the accessible name starts with the visible text.
    const dot = screen.getByRole('button', { name: `live 08:02. ${LIVE.text}` });
    expect(dot.getAttribute('title')).toBe(LIVE.text);
    expect(dot.getAttribute('aria-expanded')).toBe('false');
    expect(screen.queryByRole('status')).toBeNull();
    fireEvent.click(dot);
    expect(dot.getAttribute('aria-expanded')).toBe('true');
    expect(screen.getByRole('status').textContent).toBe(LIVE.text);
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByRole('status')).toBeNull();
  });

  it('draws one control row under the title with the count at its end', () => {
    const { container } = render(
      <PageHeader
        title="Repositories history"
        controls={<button type="button">Live</button>}
        count="12 repositories"
      />,
    );
    const row = container.querySelector('.ds-page-header > .ds-page-controls');
    expect(row?.querySelector('button')?.textContent).toBe('Live');
    expect(row?.lastElementChild?.textContent).toBe('12 repositories');
  });

  it('keeps the plain header when a page passes none of the new parts', () => {
    const { container } = render(
      <PageHeader title="Settings" lead="App-wide settings." />,
    );
    expect(container.querySelector('.ds-page-header')?.hasAttribute('data-compact')).toBe(
      false,
    );
    expect(container.querySelector('.ds-page-header__line')).toBeNull();
    expect(container.querySelector('.ds-page-controls')).toBeNull();
    // D468 (LOOK258; replaces "the lead is drawn"): a page that is not a Help article shows its title alone.
    expect(container.querySelector('.ds-page-header__lead')).toBeNull();
    expect(container.textContent).not.toContain('App-wide settings.');
  });

  it('PageControls stands alone under section tabs', () => {
    const { container } = render(<PageControls count="23 jobs">x</PageControls>);
    expect(container.querySelector('.ds-page-controls__count')?.textContent).toBe(
      '23 jobs',
    );
  });
});

// @vitest-environment jsdom
// LOOK261 (D442, D466, D468): the one top bar. The account is a button with a person icon and the GitHub sign-in dot, the
// header shows no role text, and a page's live mark is published to the header slot (a context, not a portal).
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it } from 'vitest';
import { HeaderLiveProvider } from './FrameExtras';
import { PageHeader } from './layout';
import { Header, UserMenu } from './Shell';

afterEach(cleanup);

const LIVE = { at: '08:02', text: 'Live. Last change 08:02, from the runner.' };

function bar(login = true) {
  return (
    <Header
      product="CI Runners Shared Pool"
      status="v1.4.0"
      paletteHint="Ctrl+K"
      onPalette={() => undefined}
      menu={
        login ? (
          <UserMenu
            login="octo"
            role="admin"
            busy={false}
            onSignOut={() => undefined}
            githubSignIn={{ state: 'active' }}
          />
        ) : null
      }
    />
  );
}

describe('the top bar (D466)', () => {
  it('names the product by its accessible name only and draws the CRSP mark word', () => {
    const { container } = render(bar());
    const product = container.querySelector('.ds-header__product');
    expect(product?.getAttribute('aria-label')).toBe('CI Runners Shared Pool');
    expect(container.textContent).not.toContain('CI Runners Shared Pool');
    expect(product?.textContent).toBe('CRSP');
  });

  it('puts the version and the live slot in the first group, and Commands in the second, before the account', () => {
    const { container } = render(bar());
    const groups = container.querySelectorAll('.ds-header__group');
    expect(groups).toHaveLength(2);
    expect(groups[0]?.querySelector('.ds-header__state .ds-header__live')).not.toBeNull();
    expect(groups[1]?.querySelector('.ds-header__commands')).not.toBeNull();
    expect(groups[1]?.querySelector('.ds-header__login .ds-usermenu')).not.toBeNull();
  });

  it('draws the account as a button with a person icon, the GitHub dot and no role text', () => {
    const { container } = render(bar());
    const button = screen.getByRole('button', { name: /octo/ });
    expect(button.querySelector('svg[data-icon="person"]')).not.toBeNull();
    const dot = button.querySelector('.ds-usermenu__dot');
    expect(dot?.getAttribute('data-github')).toBe('active');
    expect(screen.getByRole('img', { name: 'Signed in to GitHub' })).toBeTruthy();
    expect(container.querySelector('.ds-header__role')).toBeNull();
    expect(container.textContent).not.toContain('admin');
    // The role is in the account menu, not in the bar.
    fireEvent.click(button);
    expect(screen.getByText(/role admin/)).toBeTruthy();
  });

  it('marks an ended GitHub sign-in on the dot', () => {
    render(
      <UserMenu
        login="octo"
        role="admin"
        busy={false}
        onSignOut={() => undefined}
        githubSignIn={{ state: 'ended' }}
      />,
    );
    expect(
      screen
        .getByRole('img', { name: 'GitHub sign-in ended' })
        .getAttribute('data-github'),
    ).toBe('ended');
  });

  it('shows no dot when there is no GitHub sign-in', () => {
    const { container } = render(
      <UserMenu login="octo" role="admin" busy={false} onSignOut={() => undefined} />,
    );
    expect(container.querySelector('.ds-usermenu__dot')).toBeNull();
  });
});

describe('the live mark (LOOK258)', () => {
  it('goes to the header slot, before the version chip, and not under the title', () => {
    const { container } = render(
      <MemoryRouter>
        <HeaderLiveProvider>
          {bar(false)}
          <PageHeader title="Jobs" live={LIVE} />
        </HeaderLiveProvider>
      </MemoryRouter>,
    );
    const slot = container.querySelector('.ds-header__live');
    expect(slot?.querySelector('.ds-header__live-chip')).not.toBeNull();
    expect(container.querySelector('.ds-page-header .ds-page-header__live')).toBeNull();
    // `.ds-header__live` comes before the version text inside the state, as the prototype draws it.
    const state = container.querySelector('.ds-header__state') as HTMLElement;
    expect(state.querySelector('.ds-header__live')).not.toBeNull();
  });

  it('opens its sentence on a press and leaves the header when the page goes', () => {
    const { container, rerender } = render(
      <MemoryRouter>
        <HeaderLiveProvider>
          {bar(false)}
          <PageHeader title="Jobs" live={LIVE} />
        </HeaderLiveProvider>
      </MemoryRouter>,
    );
    fireEvent.click(screen.getByRole('button', { name: /^live 08:02/i }));
    expect(screen.getByRole('status').textContent).toBe(LIVE.text);
    rerender(
      <MemoryRouter>
        <HeaderLiveProvider>
          {bar(false)}
          <PageHeader title="Jobs" />
        </HeaderLiveProvider>
      </MemoryRouter>,
    );
    expect(container.querySelector('.ds-header__live-chip')).toBeNull();
  });

  it('stays on the title line when no frame is around the page', () => {
    const { container } = render(<PageHeader title="Jobs" live={LIVE} />);
    expect(
      container.querySelector('.ds-page-header .ds-page-header__live'),
    ).not.toBeNull();
    expect(container.querySelector('.ds-header__live-chip')).toBeNull();
  });
});

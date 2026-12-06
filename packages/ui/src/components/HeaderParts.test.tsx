// @vitest-environment jsdom
// Component 120 (LOOK149): the frame's count, update line and service banner.
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { HeaderNeedsCount, HeaderUpdate, ServiceBanner } from './HeaderParts';

afterEach(cleanup);
const wrap = (ui: React.ReactNode) => <MemoryRouter>{ui}</MemoryRouter>;

describe('HeaderNeedsCount', () => {
  it('shows nothing at zero and a link to Doctor with the count above zero', () => {
    const { container, rerender } = render(wrap(<HeaderNeedsCount count={0} />));
    expect(container.textContent).toBe('');
    rerender(wrap(<HeaderNeedsCount count={3} />));
    const link = screen.getByRole('link');
    expect(link.textContent).toContain('Needs you 3');
    expect(link.getAttribute('href')).toBe('/doctor');
  });
});

describe('HeaderUpdate', () => {
  it('says when a ready update goes in, and links Updates', () => {
    render(wrap(<HeaderUpdate ready version="v0.1.29" installs="tonight 02:00" />));
    expect(screen.getByText(/v0\.1\.29 is ready, installs tonight 02:00\./)).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Updates' }).getAttribute('href')).toBe(
      '/settings/updates',
    );
  });
  it('says up to date when nothing waits', () => {
    const { container } = render(wrap(<HeaderUpdate ready={false} version="v0.1.28" />));
    expect(container.textContent).toBe('v0.1.28, up to date. Updates');
  });
});

describe('ServiceBanner', () => {
  it('draws nothing while the service runs', () => {
    const { container } = render(
      wrap(
        <ServiceBanner service="up" machine="Build box" runners={3} onStart={() => {}} />,
      ),
    );
    expect(container.querySelector('.ds-message')).toBeNull();
  });
  it('says what is down and starts it; busy while it starts', async () => {
    const onStart = vi.fn();
    const { rerender } = render(
      wrap(
        <ServiceBanner
          service="down"
          machine="Build box"
          runners={3}
          onStart={onStart}
        />,
      ),
    );
    expect(screen.getByRole('alert').textContent).toContain(
      'The runner service did not start on Build box. Its 3 runners take no jobs until it runs.',
    );
    await userEvent.click(screen.getByRole('button', { name: 'Start it' }));
    expect(onStart).toHaveBeenCalledTimes(1);
    rerender(
      wrap(
        <ServiceBanner
          service="starting"
          machine="Build box"
          runners={1}
          onStart={onStart}
        />,
      ),
    );
    expect(screen.getByRole('alert').textContent).toContain('Its 1 runner takes no jobs');
    expect(
      screen.getByRole('button', { name: /Starting/ }).hasAttribute('disabled') ||
        screen.getByRole('button', { name: /Starting/ }).getAttribute('aria-disabled') ===
          'true',
    ).toBe(true);
  });
});

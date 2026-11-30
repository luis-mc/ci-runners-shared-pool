// Component 99: the live mark and its provider.
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { LiveMark, LiveProvider, liveText, useLive } from './Live';

afterEach(cleanup);

describe('liveText', () => {
  it('says live, or paused with the held count, then the time', () => {
    expect(liveText({ paused: false, held: 0, asOf: undefined })).toBe('live');
    expect(liveText({ paused: true, held: 3, asOf: undefined })).toBe('paused · 3 held');
    expect(liveText({ paused: false, held: 0, asOf: '14:02' })).toBe(
      'live · as of 14:02',
    );
  });
});

describe('LiveMark', () => {
  it('toggles the one Pause control and keeps aria-pressed in step', async () => {
    render(
      <LiveProvider held={2}>
        <LiveMark />
      </LiveProvider>,
    );
    const btn = screen.getByRole('button', { name: 'Pause' });
    expect(btn.getAttribute('aria-pressed')).toBe('false');
    await userEvent.click(btn);
    const resume = screen.getByRole('button', { name: 'Resume' });
    expect(resume.getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByRole('status').textContent).toContain('paused · 2 held');
  });
  it('calls onPausedChange and lets a controlled page own the state', async () => {
    const seen = vi.fn();
    render(
      <LiveProvider paused={false} onPausedChange={seen}>
        <LiveMark />
      </LiveProvider>,
    );
    await userEvent.click(screen.getByRole('button', { name: 'Pause' }));
    expect(seen).toHaveBeenCalledWith(true);
    expect(screen.getByRole('button', { name: 'Pause' })).toBeTruthy();
  });
  it('leaves the control out when asked', () => {
    render(
      <LiveProvider>
        <LiveMark control={false} />
      </LiveProvider>,
    );
    expect(screen.queryByRole('button')).toBeNull();
  });
  it('takes its words from the page', () => {
    render(
      <LiveProvider>
        <LiveMark
          words={{
            live: 'en vivo',
            paused: 'en pausa',
            held: (n) => `${n}`,
            asOf: (t) => t,
            pause: 'Pausar',
            resume: 'Seguir',
          }}
        />
      </LiveProvider>,
    );
    expect(screen.getByRole('status').textContent).toContain('en vivo');
    expect(screen.getByRole('button', { name: 'Pausar' })).toBeTruthy();
  });
  it('is not drawn from a made-up clock outside a provider', () => {
    const err = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const Probe = () => (useLive(), null);
    expect(() => render(<Probe />)).toThrow('LiveProvider');
    err.mockRestore();
  });
});

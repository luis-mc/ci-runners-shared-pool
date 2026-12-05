// @vitest-environment jsdom
// Component 114 (LOOK127, UX-116): Fix it first, then the folded "I'll do it myself".
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ProblemRow } from './ProblemRow';

afterEach(cleanup);
const base = {
  kind: 'failed' as const,
  word: 'problem',
  title: 'Docker is stopped',
  detail: 'mac-1 cannot run jobs.',
};
const steps = <p>Open Docker Desktop.</p>;
const wrap = (ui: React.ReactElement) =>
  render(
    <MemoryRouter>
      <ul>{ui}</ul>
    </MemoryRouter>,
  );

describe('ProblemRow (component 114)', () => {
  it('crsp can fix: primary Fix it first, says what crsp will do, fold closed', async () => {
    const onPress = vi.fn();
    const { container } = wrap(
      <ProblemRow
        {...base}
        fix={{
          label: 'Fix it',
          busyLabel: 'Fixing',
          busy: false,
          says: 'Fix it: crsp will start the engine.',
          onPress,
        }}
        manual={{ summary: "I'll do it myself", steps }}
      />,
    );
    expect(container.querySelector('.ds-row__main')?.textContent).toContain(
      'Fix it: crsp will start the engine.',
    );
    expect(container.querySelector('details')?.open).toBe(false);
    const btn = screen.getByRole('button', { name: 'Fix it' });
    expect(btn.getAttribute('data-primary')).toBe('true');
    await userEvent.click(btn);
    expect(onPress).toHaveBeenCalledOnce();
  });
  it('busy fix: the button says it is working and cannot be pressed', () => {
    wrap(
      <ProblemRow
        {...base}
        fix={{
          label: 'Fix it',
          busyLabel: 'Starting the engine',
          busy: true,
          says: 's',
          onPress: () => {},
        }}
      />,
    );
    const b = screen.getByRole<HTMLButtonElement>('button', {
      name: 'Starting the engine',
    });
    expect(b.disabled).toBe(true);
  });
  it('crsp cannot fix: the fold is open and there is no Fix it', () => {
    const { container } = wrap(
      <ProblemRow {...base} manual={{ summary: "I'll do it myself", steps }} />,
    );
    expect(container.querySelector('details')?.open).toBe(true);
    expect(screen.queryByRole('button', { name: 'Fix it' })).toBeNull();
  });
  it('an action stays disabled while another confirmation is open; a link goes to its page', () => {
    wrap(
      <ProblemRow
        {...base}
        action={{ label: 'Remove the leftovers', disabled: true, onPress: () => {} }}
        link={{ to: '/pool', label: 'Open Pool' }}
      />,
    );
    expect(
      screen.getByRole<HTMLButtonElement>('button', { name: 'Remove the leftovers' })
        .disabled,
    ).toBe(true);
    expect(screen.getByRole('link', { name: 'Open Pool' }).getAttribute('href')).toBe(
      '/pool',
    );
  });
  it('the confirm button inside the fold runs a check and says it is busy', () => {
    wrap(
      <ProblemRow
        {...base}
        manual={{
          summary: "I'll do it myself",
          steps,
          done: {
            label: 'I did it',
            busyLabel: 'Checking',
            busy: true,
            onPress: () => {},
          },
        }}
      />,
    );
    expect(
      screen.getByRole<HTMLButtonElement>('button', { name: 'Checking' }).disabled,
    ).toBe(true);
  });
  it('says what crsp will do from the action alone (LOOK149)', () => {
    const { container } = wrap(
      <ProblemRow
        {...base}
        fix={{
          label: 'Fix it',
          busyLabel: 'Reconnecting',
          busy: false,
          does: 'reconnect its agent',
          onPress: () => {},
        }}
      />,
    );
    expect(container.querySelector('.ds-row__main')?.textContent).toContain(
      'Fix it: crsp will reconnect its agent.',
    );
  });
  it('a disabled fix cannot be pressed; an actions slot and a below slot draw their content (LOOK149)', () => {
    const { container } = wrap(
      <ProblemRow
        {...base}
        fix={{
          label: 'Fix it',
          busyLabel: 'Fixing',
          busy: false,
          disabled: true,
          does: 'x',
          onPress: () => {},
        }}
        actions={<button type="button">Get this machine ready</button>}
        below={<p>Really?</p>}
        manual={{ summary: "I'll do it myself", steps }}
      />,
    );
    expect(screen.getByRole('button', { name: 'Fix it' }).hasAttribute('disabled')).toBe(
      true,
    );
    expect(screen.getByRole('button', { name: 'Get this machine ready' })).toBeTruthy();
    expect(screen.getByText('Really?')).toBeTruthy();
    expect(container.querySelector('details')?.open).toBe(false);
  });
  it('the fold is open and first when only an actions slot or nothing else is offered (LOOK149)', () => {
    const { container } = wrap(
      <ProblemRow {...base} manual={{ summary: "I'll do it myself", steps }} />,
    );
    expect(container.querySelector('details')?.open).toBe(true);
  });
});

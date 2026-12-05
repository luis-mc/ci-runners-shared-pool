// @vitest-environment jsdom
// Component 124 (LOOK149): one choice of system, its steps in order, its line to copy; starts on the machine's system.
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';
import { ManualSteps } from './ManualSteps';

afterEach(cleanup);
const body = {
  windows: { steps: ['Open Docker Desktop.', 'Run the line.'], code: 'wsl --shutdown' },
  macos: { steps: ['Open Docker.'], code: 'open -a Docker' },
  linux: { steps: ['Start the service.'] },
};

describe('ManualSteps', () => {
  it('starts on Windows by default and shows its steps and line', () => {
    render(<ManualSteps title="Start Docker by hand" body={body} />);
    expect(
      screen.getByRole('button', { name: 'Windows' }).getAttribute('aria-pressed'),
    ).toBe('true');
    expect(
      screen.getByRole('list', { name: 'Start Docker by hand' }).textContent,
    ).toContain('Open Docker Desktop.');
    expect(screen.getByRole('group', { name: 'Command to copy' }).textContent).toContain(
      'wsl --shutdown',
    );
  });
  it('starts on the system of the machine', () => {
    render(<ManualSteps title="t" body={body} defaultOs="macos" />);
    expect(
      screen.getByRole('button', { name: 'macOS' }).getAttribute('aria-pressed'),
    ).toBe('true');
    expect(screen.getByText('Open Docker.')).toBeTruthy();
  });
  it('changes the steps with the choice, and drops the code block when the system has none', async () => {
    render(<ManualSteps title="t" body={body} />);
    await userEvent.click(screen.getByRole('button', { name: 'Linux' }));
    expect(screen.getByText('Start the service.')).toBeTruthy();
    expect(screen.queryByText('Open Docker Desktop.')).toBeNull();
    expect(screen.queryByRole('group', { name: 'Command to copy' })).toBeNull();
  });
  it('offers only the systems it has steps for, and a choice cannot be cleared', async () => {
    render(<ManualSteps title="t" body={{ linux: body.linux }} />);
    expect(screen.queryByRole('button', { name: 'Windows' })).toBeNull();
    await userEvent.click(screen.getByRole('button', { name: 'Linux' }));
    expect(
      screen.getByRole('button', { name: 'Linux' }).getAttribute('aria-pressed'),
    ).toBe('true');
  });
});

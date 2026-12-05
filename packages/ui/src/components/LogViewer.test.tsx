// @vitest-environment jsdom
// Component 123 (LOOK149): steps as folds, linked line numbers, search, failure first, marked lines, Show all, wrap.
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it } from 'vitest';
import { firstErrorTarget, LogViewer, type LogStep } from './LogViewer';

afterEach(cleanup);
const steps: LogStep[] = [
  {
    n: 1,
    name: 'Set up job',
    state: 'passed',
    secs: 2,
    quiet: true,
    lines: [{ text: 'Runner ready', kind: 'plain' }],
  },
  {
    n: 2,
    name: 'Install',
    state: 'passed',
    secs: 30,
    lines: [
      { text: 'npm ci', kind: 'group' },
      { text: 'download 10%', kind: 'noise' },
      { text: 'download 100%', kind: 'noise' },
      { text: 'warn deprecated left-pad', kind: 'warn' },
    ],
  },
  {
    n: 3,
    name: 'Test',
    state: 'failed',
    secs: 61,
    lines: [
      { text: 'running 4 tests', kind: 'plain' },
      { text: 'Error: expected 3 got 4', kind: 'error' },
    ],
  },
  { n: 4, name: 'Upload', state: 'pending', secs: 0, lines: [] },
];
const view = (target?: string) =>
  render(
    <MemoryRouter>
      <LogViewer steps={steps} target={target} />
    </MemoryRouter>,
  );
const isOpen = (name: string) =>
  screen.getByText(name).closest('details')?.hasAttribute('open');

describe('LogViewer', () => {
  it('opens the failed step first and shuts the others', () => {
    view();
    expect(isOpen('Test')).toBe(true);
    expect(isOpen('Install')).toBe(false);
    expect(firstErrorTarget(steps)).toBe('3:2');
    expect(document.querySelector('[data-target]')?.id).toBe('L3-2');
  });
  it('opens the step a line link names and marks the line', () => {
    view('2:4');
    expect(isOpen('Install')).toBe(true);
    expect(document.querySelector('[data-target]')?.id).toBe('L2-4');
  });
  it('numbers each line with a link to it', () => {
    view();
    const a = screen.getByRole('link', { name: 'Link to line 2 of step 3' });
    expect(a.getAttribute('href')).toBe('/?line=3:2');
  });
  it('marks error and warning lines with their kind', () => {
    view('2:1');
    expect(document.querySelector('[data-kind="error"]')?.textContent).toContain(
      'expected 3 got 4',
    );
    expect(document.querySelector('[data-kind="warn"]')).not.toBeNull();
  });
  it('folds download progress into one line and Show all brings it back', async () => {
    view('2:1');
    expect(screen.getByText(/2 lines hidden: download progress and runner/)).toBeTruthy();
    expect(screen.queryByText('download 10%')).toBeNull();
    await userEvent.click(screen.getByRole('button', { name: 'Show all' }));
    expect(screen.getByText('download 10%')).toBeTruthy();
    expect(screen.queryByText(/lines hidden/)).toBeNull();
  });
  it('searches every step, counts matches and opens the steps that match', async () => {
    view();
    await userEvent.type(
      screen.getByRole('textbox', { name: 'Search all steps' }),
      'expected',
    );
    expect(screen.getByText('1 match in 1 of 4 steps.')).toBeTruthy();
    expect(document.querySelector('[data-hit]')?.textContent).toContain(
      'expected 3 got 4',
    );
    expect(screen.getByText(/Test \(1 match\)/)).toBeTruthy();
  });
  it('shows only matching lines on ask, and says when nothing matches', async () => {
    view();
    await userEvent.type(
      screen.getByRole('textbox', { name: 'Search all steps' }),
      'running',
    );
    await userEvent.click(screen.getByRole('button', { name: 'Only matching lines' }));
    expect(screen.queryByText('Install')).toBeNull();
    expect(screen.queryByText('Error: expected 3 got 4')).toBeNull();
    await userEvent.type(
      screen.getByRole('textbox', { name: 'Search all steps' }),
      'zzz',
    );
    expect(screen.getByText('No match in any step.')).toBeTruthy();
  });
  it('wraps long lines, and scrolls them when wrapping is turned off', async () => {
    view();
    const log = () => document.querySelector('pre.ds-log');
    expect(log()?.getAttribute('data-wrap')).toBe('on');
    await userEvent.click(screen.getByRole('checkbox', { name: 'Wrap long lines' }));
    expect(log()?.getAttribute('data-wrap')).toBe('off');
  });
  it('folds set-up and clean-up steps under one line with their time', () => {
    view();
    expect(screen.getByText('Set up and clean-up (1 steps, 2 s)')).toBeTruthy();
  });
  it('says a step that has not started wrote nothing yet', () => {
    view();
    expect(screen.getByText('Has not started.')).toBeTruthy();
  });
});

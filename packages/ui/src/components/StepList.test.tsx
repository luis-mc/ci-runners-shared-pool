// @vitest-environment jsdom
// Component 121 (LOOK149): passed steps fold, the running or failed step is open, the next three show, the rest count.
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { StepList, type StepData, type StepState } from './StepList';

afterEach(cleanup);
const mk = (n: number, state: StepState, secs = 10, log?: string[]): StepData => ({
  n,
  name: `Step ${n}`,
  state,
  secs,
  ...(log ? { log } : {}),
});

describe('StepList', () => {
  it('folds every passed step into one line when the job passed', () => {
    const { container } = render(
      <StepList steps={[mk(1, 'passed', 30), mk(2, 'passed', 40)]} />,
    );
    expect(container.querySelector('summary')?.textContent).toBe(
      'All 2 steps passed (1 min 10 s)',
    );
    expect(container.querySelector('details')?.hasAttribute('open')).toBe(false);
  });
  it('folds the steps before the failed one and shows the failed step open with its lines', () => {
    const { container } = render(
      <StepList
        steps={[
          mk(1, 'passed', 5),
          mk(2, 'passed', 5),
          mk(3, 'failed', 12, ['ok', 'Error: boom']),
          mk(4, 'skipped'),
          mk(5, 'pending'),
          mk(6, 'pending'),
          mk(7, 'pending'),
          mk(8, 'pending'),
        ]}
      />,
    );
    expect(container.querySelector('summary')?.textContent).toBe('2 steps passed (10 s)');
    const log = screen.getByLabelText('Last lines of Step 3');
    expect(log.textContent).toContain('Error: boom');
    expect(log.querySelector('[data-error]')?.textContent).toContain('Error: boom');
    // the failed step and its next three show; two more are counted
    expect(screen.getByText('2 more steps after these.')).toBeTruthy();
    expect(screen.queryByText('Step 7')).toBeNull();
  });
  it('writes skipped and pending times, hides glyphs from a screen reader', () => {
    const { container } = render(
      <StepList
        steps={[mk(1, 'running', 3, ['x']), mk(2, 'skipped'), mk(3, 'pending')]}
      />,
    );
    const secs = [...container.querySelectorAll('.ds-step__secs')].map(
      (e) => e.textContent,
    );
    expect(secs).toEqual(['3 s', 'skipped', '']);
    expect(container.querySelector('.ds-step__glyph')?.getAttribute('aria-hidden')).toBe(
      'true',
    );
  });
});

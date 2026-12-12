// LOOK309 (D540): the legend swatch of a timeline state.
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { StateSwatch, SWATCH_WORDS } from './StateSwatch';

afterEach(cleanup);

describe('StateSwatch', () => {
  it('draws the mark of a state with its word', () => {
    const { container } = render(<StateSwatch state="running" />);
    expect(screen.getByText(SWATCH_WORDS.running)).toBeTruthy();
    expect(container.querySelector('.ds-state-swatch')?.getAttribute('data-status')).toBe(
      'running',
    );
    expect(
      container.querySelector('.ds-state-swatch__mark')?.getAttribute('aria-hidden'),
    ).toBe('true');
  });
  it('marks a forecast by its own attribute, not a status', () => {
    const { container } = render(<StateSwatch state="forecast" word="Later" />);
    const el = container.querySelector('.ds-state-swatch') as HTMLElement;
    expect(el.hasAttribute('data-forecast')).toBe(true);
    expect(el.hasAttribute('data-status')).toBe(false);
    expect(screen.getByText('Later')).toBeTruthy();
  });
});

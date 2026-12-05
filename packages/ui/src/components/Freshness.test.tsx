// @vitest-environment jsdom
// Component 118 (LOOK149): the live line says the time and who told crsp; the dot is never read out.
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { Freshness } from './Freshness';

afterEach(cleanup);

describe('Freshness (component 118)', () => {
  it('says the runner told crsp and GitHub confirms in a few seconds', () => {
    render(<Freshness at="14:05:03" by="runner" />);
    expect(screen.getByText(/Live\. Last change 14:05:03,/).textContent).toBe(
      '● Live. Last change 14:05:03, from the runner (GitHub confirms in a few seconds).',
    );
  });
  it('says confirmed by GitHub', () => {
    render(<Freshness at="14:05:09" by="github" />);
    expect(screen.getByText(/Live\./).textContent).toContain(
      'Last change 14:05:09, confirmed by GitHub.',
    );
  });
  it('is a polite live region and hides the dot', () => {
    const { container } = render(<Freshness at="14:05" by="github" />);
    expect(container.querySelector('p')?.getAttribute('aria-live')).toBe('polite');
    expect(container.querySelector('.ds-fresh__dot')?.getAttribute('aria-hidden')).toBe(
      'true',
    );
  });
});

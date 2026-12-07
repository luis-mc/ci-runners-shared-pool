import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { MoreSection } from './MoreSection';

describe('MoreSection', () => {
  it('is one closed section with a summary and its content', () => {
    render(
      <MoreSection>
        <p>Old feature</p>
      </MoreSection>,
    );
    const summary = screen.getByText('More');
    expect(summary.closest('details')?.open).toBe(false);
    expect(screen.getByRole('region', { name: 'More' })).toBeTruthy();
  });
});

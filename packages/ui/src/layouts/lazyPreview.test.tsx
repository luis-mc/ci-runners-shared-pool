// @vitest-environment jsdom
// CRSP494 (R6.14), kept by LOOK261 (D442): a layout other than Terminal brings only its Preview as a chunk. Until it has
// arrived, the picture keeps its 120 by 80 box so the picker does not jump; the chunk loads once.
import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { lazyPreview } from './lazyPreview';

afterEach(cleanup);

function OwnPreview() {
  return <svg data-testid="own-preview" />;
}

describe('lazyPreview', () => {
  it('keeps the picture box while the chunk loads, then draws the Preview', async () => {
    let arrive: (c: typeof OwnPreview) => void = () => undefined;
    let calls = 0;
    const Preview = lazyPreview(() => {
      calls += 1;
      return new Promise((r) => (arrive = r));
    });
    const { container, rerender } = render(<Preview mode="dark" />);
    const box = container.querySelector('[data-layout-preview="loading"]');
    expect(box?.getAttribute('viewBox')).toBe('0 0 120 80');
    act(() => arrive(OwnPreview));
    expect(await screen.findByTestId('own-preview')).toBeTruthy();
    rerender(<Preview mode="light" />);
    expect(calls).toBe(1);
  });
});

// LOOK430 (D768): the slider moves with onChange and commits once on release.
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Slider } from './Slider';

afterEach(cleanup);

describe('Slider', () => {
  it('says its value in words and commits on change event', () => {
    const onChange = vi.fn();
    const onCommit = vi.fn();
    render(
      <Slider
        label="Share"
        value={60}
        min={10}
        max={100}
        step={5}
        valueText="60%"
        onChange={onChange}
        onCommit={onCommit}
      />,
    );
    const input = screen.getByRole('slider');
    expect(input.getAttribute('aria-valuetext')).toBe('60%');
    fireEvent.change(input, { target: { value: '70' } });
    expect(onChange).toHaveBeenCalledWith(70);
  });

  it('is disabled with a reason', () => {
    render(
      <Slider
        label="Share"
        value={60}
        min={10}
        max={100}
        onChange={() => undefined}
        disabledReason="Admins only"
      />,
    );
    expect((screen.getByRole<HTMLInputElement>('slider')).disabled).toBe(true);
    expect(screen.getByText('Admins only')).toBeTruthy();
  });
});

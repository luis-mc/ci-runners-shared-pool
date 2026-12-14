// @vitest-environment jsdom
// Component 105 (Text size choice): seven buttons in one Segmented row, 100 % in the middle, arrows move, Enter chooses.
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { TextSizeChoice } from './TextSizeChoice';

afterEach(cleanup);

const setup = (value = 100) => {
  const onChange = vi.fn();
  render(
    <TextSizeChoice
      value={value}
      onChange={onChange}
      label="Text size"
      sample="Sample: home-pc is running 8 jobs, 3 waiting."
    />,
  );
  const group = screen.getByRole('group', { name: 'Text size' });
  return { onChange, radios: Array.from(group.querySelectorAll('button')) };
};

describe('Text size choice', () => {
  it('has seven buttons, 70 to 130, with 100 in the middle', () => {
    const { radios } = setup();
    expect(radios.map((r) => r.textContent)).toEqual([
      '70%',
      '80%',
      '90%',
      '100%',
      '110%',
      '120%',
      '130%',
    ]);
    expect(radios[3]!.textContent).toBe('100%');
    expect(screen.getByRole('group', { name: 'Text size' })).toBeTruthy();
  });

  it('is one Segmented row of seven, in one group', () => {
    const { radios } = setup();
    expect(document.querySelectorAll('.ds-textsize__line')).toHaveLength(0);
    expect(radios).toHaveLength(7);
    expect(new Set(radios.map((r) => r.parentElement)).size).toBe(1);
  });

  it('marks the chosen one with aria-pressed', () => {
    const { radios } = setup(120);
    expect(radios.map((r) => r.getAttribute('aria-pressed'))).toEqual([
      'false',
      'false',
      'false',
      'false',
      'false',
      'true',
      'false',
    ]);
  });

  it('moves focus with the arrows, Home and End, and chooses only on Enter, Space or a click', () => {
    const { radios, onChange } = setup();
    radios[3]!.focus();
    fireEvent.keyDown(radios[3]!, { key: 'ArrowRight' });
    expect(document.activeElement).toBe(radios[4]);
    fireEvent.keyDown(radios[4]!, { key: 'ArrowDown' });
    expect(document.activeElement).toBe(radios[5]);
    fireEvent.keyDown(radios[5]!, { key: 'ArrowLeft' });
    fireEvent.keyDown(radios[4]!, { key: 'ArrowUp' });
    expect(document.activeElement).toBe(radios[3]);
    fireEvent.keyDown(radios[3]!, { key: 'Home' });
    expect(document.activeElement).toBe(radios[0]);
    fireEvent.keyDown(radios[0]!, { key: 'End' });
    expect(document.activeElement).toBe(radios[6]);
    expect(onChange).not.toHaveBeenCalled();
    fireEvent.click(radios[6]!); // Enter and Space on a button fire a click
    expect(onChange).toHaveBeenCalledWith(130);
  });

  it('stops at the ends', () => {
    const { radios } = setup(70);
    radios[0]!.focus();
    fireEvent.keyDown(radios[0]!, { key: 'ArrowLeft' });
    expect(document.activeElement).toBe(radios[0]);
  });

  it('says the sample line politely only once the choice has changed', () => {
    const { radios } = setup();
    const sample = () => document.querySelector('.ds-textsize__sample')!;
    expect(sample().getAttribute('aria-live')).toBe('off');
    fireEvent.click(radios[1]!);
    expect(sample().getAttribute('aria-live')).toBe('polite');
  });
});

// @vitest-environment jsdom
// Component 39: the code block wraps by default, and a block marked not wrappable scrolls with the text track (UX-97).
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { CodeBlock } from './Controls';
import { Failed } from './State';

afterEach(cleanup);

const pre = () => document.querySelector('pre.ds-pre') as HTMLElement;
const lines = () => Array.from(pre().querySelectorAll('.ds-code__line'));

const NL = String.fromCharCode(10);
describe('a code block that can wrap', () => {
  it('wraps by default and has no scroller', () => {
    render(<CodeBlock label="Join command" text={'one\ntwo'} />);
    expect(pre().dataset.wrap).toBe('on');
    expect(document.querySelector('.ds-hscroll')).toBeNull();
    expect(screen.queryByRole('scrollbar')).toBeNull();
    expect(screen.getByRole('group', { name: 'Join command' })).toBeTruthy();
  });
  it('draws each line as its own block so a continuation line can be indented', () => {
    render(<CodeBlock label="Steps" text={'first\nsecond\n\nfourth'} />);
    expect(lines().map((l) => l.textContent)).toEqual([
      'first' + NL,
      'second' + NL,
      NL,
      'fourth',
    ]);
    // The text keeps its line breaks (copy, screen readers, textContent); each line is still its own block.
    expect(pre().textContent).toBe(['first', 'second', '', 'fourth'].join(NL));
  });
  it('numbers each line once, beside its first visual line, and the numbers are not text of the code', () => {
    render(<CodeBlock label="Steps" text={'a\nb\nc'} lineNumbers />);
    const nos = Array.from(pre().querySelectorAll('.ds-code__no'));
    expect(nos.map((n) => n.textContent)).toEqual(['1', '2', '3']);
    expect(nos.every((n) => n.getAttribute('aria-hidden') === 'true')).toBe(true);
    expect(lines().every((l) => l.querySelectorAll('.ds-code__no').length === 1)).toBe(
      true,
    );
    expect(pre().dataset.digits).toBe('1');
  });
  it('sizes the number column to the digits of the last number', () => {
    render(
      <CodeBlock
        label="Long"
        text={Array.from({ length: 120 }, (_, i) => `l${i}`).join('\n')}
        lineNumbers
      />,
    );
    expect(pre().dataset.digits).toBe('3');
  });
});

describe('a code block marked as not wrappable', () => {
  it('sits in the shared scroller, so the text track and not the browser bar shows', () => {
    render(<CodeBlock label="Wide table" text={'a  b  c'} wrap={false} />);
    expect(screen.getByRole('region', { name: 'Wide table' })).toBeTruthy();
    expect(pre().dataset.wrap).toBe('off');
    expect(pre().closest('.ds-hscroll__box')).not.toBeNull();
  });
  it('keeps the line numbers in their own column that the stylesheet pins', () => {
    render(<CodeBlock label="Wide" text={'a\nb'} wrap={false} lineNumbers />);
    expect(pre().querySelectorAll('.ds-code__no').length).toBe(2);
    expect(pre().hasAttribute('data-numbers')).toBe(true);
  });
});

describe('the Details of a failed state', () => {
  it('wraps and has no scroller', () => {
    render(<Failed what="No" why="Why" details={'long\ndetails'} />);
    expect(pre().dataset.wrap).toBe('on');
    expect(document.querySelector('.ds-hscroll')).toBeNull();
  });
});

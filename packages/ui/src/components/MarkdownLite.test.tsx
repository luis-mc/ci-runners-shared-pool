// @vitest-environment jsdom
// Component 122 (LOOK149): headings, list items and plain lines; never markup from the text.
import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { MarkdownLite } from './MarkdownLite';

afterEach(cleanup);

describe('MarkdownLite', () => {
  it('draws ### as a heading, runs of - as one list, other lines as paragraphs', () => {
    const { container } = render(
      <MarkdownLite text={'### Result\n- 12 passed\n- 1 failed\nSee the log.\n'} />,
    );
    expect(container.querySelector('h4')?.textContent).toBe('Result');
    expect(container.querySelectorAll('ul')).toHaveLength(1);
    expect(container.querySelectorAll('li')).toHaveLength(2);
    expect(container.querySelector('p')?.textContent).toBe('See the log.');
  });
  it('never turns text into markup', () => {
    const { container } = render(
      <MarkdownLite text={'<img src=x onerror=alert(1)> **bold** [a](http://x)'} />,
    );
    expect(container.querySelector('img')).toBeNull();
    expect(container.querySelector('a')).toBeNull();
    expect(container.querySelector('b,strong')).toBeNull();
    expect(container.textContent).toContain('<img src=x');
  });
});

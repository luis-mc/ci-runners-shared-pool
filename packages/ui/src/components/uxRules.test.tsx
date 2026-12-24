// @vitest-environment jsdom
// LOOK504: one guard for the form, message, state and search rules that the shared parts draw. A page uses these parts
// (raw-controls.test.ts and no-app-css.test.ts keep it from drawing its own), so the part proves the rule for every page.
//   UX-20 name above the box, help between, "(optional)" only on an optional field
//   UX-21 a mistake is drawn above its box
//   UX-22 rows for up to 6 answers, a drop-down for 7 or more
//   UX-23 three text box widths
//   UX-26 four tones, each with a word and a glyph (never colour alone)
//   UX-28 "This page hit a fault." with the real error under Details
//   UX-6  empty and failed states draw the next step they are given
//   UX-31 one small x inside the search field, never a separate Clear button
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { SearchBar } from './Controls';
import { ChoiceField, TextField } from './Fields';
import { Message, type Tone } from './Message';
import { Empty, Failed } from './State';

afterEach(cleanup);

const after = (a: Element, b: Element): boolean =>
  Boolean(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);

describe('a field (UX-20, UX-21, UX-23)', () => {
  const field = (
    extra: { optional?: boolean; error?: string; width?: 'short' | 'full' } = {},
  ) =>
    render(
      <TextField
        label="Pool name"
        help="Shown on every page."
        value=""
        onChange={() => {}}
        {...extra}
      />,
    );

  it('puts the name, then the help, then the mistake, then the box', () => {
    const { container } = field({ error: 'Name it.' });
    const label = container.querySelector('label')!;
    const help = container.querySelector('.ds-field__help')!;
    const error = container.querySelector('.ds-field__error')!;
    const box = container.querySelector('input')!;
    expect(after(label, help)).toBe(true);
    expect(after(help, error)).toBe(true);
    expect(after(error, box)).toBe(true);
  });

  it('marks only an optional field', () => {
    const { container, unmount } = field();
    expect(container.querySelector('label')!.textContent).toBe('Pool name');
    unmount();
    const again = field({ optional: true });
    expect(again.container.querySelector('label')!.textContent).toBe(
      'Pool name (optional)',
    );
  });

  it('has three widths, medium by default', () => {
    const widths = (['short', 'full'] as const).map((w) =>
      field({ width: w })
        .container.querySelector('.ds-field')!
        .getAttribute('data-width'),
    );
    expect(widths).toEqual(['short', 'full']);
    cleanup();
    expect(field().container.querySelector('.ds-field')!.getAttribute('data-width')).toBe(
      'medium',
    );
  });
});

describe('a one-choice list (UX-22)', () => {
  const choices = (n: number) =>
    Array.from({ length: n }, (_, i) => ({
      value: `v${i}`,
      label: `Choice number ${i}`,
    }));
  const list = (n: number) =>
    render(
      <ChoiceField label="Pick" value="v0" choices={choices(n)} onChange={() => {}} />,
    );

  it('uses rows for up to 6 answers', () => {
    const { container } = list(6);
    expect(container.querySelectorAll('input[type=radio]')).toHaveLength(6);
    expect(container.querySelector('select')).toBeNull();
  });

  it('uses a drop-down for 7 or more', () => {
    const { container } = list(7);
    expect(container.querySelector('select')).not.toBeNull();
    expect(container.querySelector('input[type=radio]')).toBeNull();
  });
});

describe('a message (UX-26)', () => {
  it('has four tones, each said in a word and a glyph', () => {
    const words: Record<Tone, string> = {
      done: 'Done',
      note: 'Note',
      'needs-you': 'Needs you',
      problem: 'Problem',
    };
    for (const tone of Object.keys(words) as Tone[]) {
      const { container, unmount } = render(<Message tone={tone}>Text.</Message>);
      const label = container.querySelector('.ds-message__label')!;
      expect(label.textContent).toContain(words[tone]);
      expect(label.querySelector('[aria-hidden=true]')!.textContent!.trim()).not.toBe('');
      unmount();
    }
  });
});

describe('empty and failed states (UX-6, UX-28)', () => {
  it('draw the next step they are given', () => {
    render(
      <>
        <Empty
          title="No runs yet."
          action={<button type="button">Add a machine</button>}
        />
        <Failed
          what="Could not load runs"
          why="The controller did not answer."
          action={<button type="button">Try again</button>}
        />
      </>,
    );
    expect(screen.getByRole('button', { name: 'Add a machine' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Try again' })).toBeTruthy();
  });

  it('says what and why for a lost answer', () => {
    render(<Failed what="Could not load runs" why="The controller did not answer." />);
    expect(screen.getByRole('alert').textContent).toContain('Could not load runs');
    expect(screen.getByRole('alert').textContent).toContain(
      'The controller did not answer.',
    );
  });

  it('says a fault in the page is a fault, with the real error under Details', () => {
    const { container } = render(
      <Failed
        what="Could not load runs"
        why="x"
        fault
        details="TypeError: x is undefined"
      />,
    );
    const alert = screen.getByRole('alert');
    expect(alert.textContent).toContain('This page hit a fault.');
    expect(alert.textContent).not.toContain('Could not load runs');
    expect(container.querySelector('details summary')!.textContent).toBe('Details');
    expect(container.querySelector('details')!.textContent).toContain(
      'TypeError: x is undefined',
    );
  });
});

describe('the search bar (UX-31)', () => {
  it('shows one x inside the field only when there is text, and keeps focus on the field', () => {
    let value = 'abc';
    const { container, rerender } = render(
      <SearchBar value={value} onChange={(v) => (value = v)} />,
    );
    const buttons = container.querySelectorAll('.ds-search button');
    expect(buttons).toHaveLength(1);
    fireEvent.click(buttons[0]!);
    expect(value).toBe('');
    expect(document.activeElement).toBe(container.querySelector('.ds-search input'));
    rerender(<SearchBar value="" onChange={() => {}} />);
    expect(container.querySelectorAll('.ds-search button')).toHaveLength(0);
  });
});

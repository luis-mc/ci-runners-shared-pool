// UX-57: Down, Up, j and k move focus through the page in page order; the radio group, the multi-line box and
// typing keep their own keys.
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { ArrowNavigation } from './Navigation';

afterEach(cleanup);

function Page() {
  const [v, setV] = useState('');
  return (
    <ArrowNavigation>
      <button type="button">First</button>
      <input aria-label="Name" value={v} onChange={(e) => setV(e.target.value)} />
      <fieldset>
        <legend>Size</legend>
        <label>
          <input type="radio" name="size" value="s" defaultChecked /> Small
        </label>
        <label>
          <input type="radio" name="size" value="m" /> Medium
        </label>
        <label>
          <input type="radio" name="size" value="l" /> Large
        </label>
      </fieldset>
      <textarea aria-label="Notes" defaultValue={'one\ntwo\nthree'} />
      <table>
        <tbody>
          <tr data-list-row tabIndex={0} aria-label="row a">
            <td>a</td>
          </tr>
          <tr data-list-row tabIndex={0} aria-label="row b">
            <td>b</td>
          </tr>
        </tbody>
      </table>
      <button type="button" disabled>
        Off
      </button>
      <button type="button">Last</button>
    </ArrowNavigation>
  );
}

const at = () => document.activeElement;

describe('arrow navigation (UX-57)', () => {
  it('moves through every control and list item in page order with Down, first to last', async () => {
    const user = userEvent.setup();
    render(<Page />);
    screen.getByRole('button', { name: 'First' }).focus();
    await user.keyboard('{ArrowDown}');
    expect(at()).toBe(screen.getByRole('textbox', { name: 'Name' }));
    await user.keyboard('{ArrowDown}');
    expect(at()).toBe(screen.getByRole('radio', { name: 'Small' }));
    await user.keyboard('{ArrowDown}');
    expect(at()).toBe(screen.getByRole('textbox', { name: 'Notes' }));
    await user.keyboard('{Tab}');
    expect(at()).toBe(screen.getByRole('row', { name: 'row a' }));
  });

  it('hands over from the last list item to the next control and back from the first', async () => {
    const user = userEvent.setup();
    render(<Page />);
    const a = screen.getByRole('row', { name: 'row a' });
    const b = screen.getByRole('row', { name: 'row b' });
    a.focus();
    await user.keyboard('{ArrowDown}');
    expect(at()).toBe(b);
    await user.keyboard('{ArrowDown}');
    expect(at()).toBe(screen.getByRole('button', { name: 'Last' })); // the disabled one is skipped
    await user.keyboard('{ArrowUp}{ArrowUp}');
    expect(at()).toBe(a);
    await user.keyboard('{ArrowUp}');
    expect(at()).toBe(screen.getByRole('textbox', { name: 'Notes' })); // the previous control
  });

  it('j and k do the same as Down and Up', async () => {
    const user = userEvent.setup();
    render(<Page />);
    const a = screen.getByRole('row', { name: 'row a' });
    a.focus();
    await user.keyboard('j');
    expect(at()).toBe(screen.getByRole('row', { name: 'row b' }));
    await user.keyboard('k');
    expect(at()).toBe(a);
  });

  it('stays on the first and last stop', async () => {
    const user = userEvent.setup();
    render(<Page />);
    const first = screen.getByRole('button', { name: 'First' });
    first.focus();
    await user.keyboard('{ArrowUp}k');
    expect(at()).toBe(first);
    const last = screen.getByRole('button', { name: 'Last' });
    last.focus();
    await user.keyboard('{ArrowDown}j');
    expect(at()).toBe(last);
  });

  it('with nothing focused Down goes to the first stop and Up to the last', async () => {
    const user = userEvent.setup();
    render(<Page />);
    await user.keyboard('j');
    expect(at()).toBe(screen.getByRole('button', { name: 'First' }));
    (at() as HTMLElement).blur();
    await user.keyboard('k');
    expect(at()).toBe(screen.getByRole('button', { name: 'Last' }));
  });

  it('typing j or k in a text box types; Down and Up still leave the box', async () => {
    const user = userEvent.setup();
    render(<Page />);
    const name = screen.getByRole<HTMLInputElement>('textbox', { name: 'Name' });
    await user.click(name);
    await user.keyboard('jak');
    expect(name.value).toBe('jak');
    expect(at()).toBe(name);
    await user.keyboard('{ArrowDown}');
    expect(at()).toBe(screen.getByRole('radio', { name: 'Small' }));
  });

  it('in a radio group Up and Down leave the group; Left, Right and Space change the choice', async () => {
    const user = userEvent.setup();
    render(<Page />);
    const small = screen.getByRole<HTMLInputElement>('radio', { name: 'Small' });
    const medium = screen.getByRole<HTMLInputElement>('radio', { name: 'Medium' });
    small.focus();
    await user.keyboard('{ArrowRight}');
    expect(medium.checked).toBe(true);
    expect(at()).toBe(medium);
    await user.keyboard('{ArrowDown}');
    expect(at()).toBe(screen.getByRole('textbox', { name: 'Notes' }));
    expect(medium.checked).toBe(true);
    medium.focus();
    await user.keyboard('{ArrowUp}'); // the group is one stop, so Up goes to the control before it

    expect(at()).toBe(screen.getByRole('textbox', { name: 'Name' }));
    await user.keyboard('{ArrowDown}{ArrowLeft}');
    expect(at()).toBe(small);
    expect(small.checked).toBe(true);
    await user.keyboard('{ArrowRight}{ArrowRight}');
    expect(screen.getByRole('radio', { name: 'Large' })).toHaveProperty('checked', true);
    await user.keyboard('{ArrowLeft} ');
    expect(medium.checked).toBe(true);
  });

  it('in a multi-line box Up and Down move the text cursor and focus stays', async () => {
    const user = userEvent.setup();
    render(<Page />);
    const notes = screen.getByRole<HTMLTextAreaElement>('textbox', { name: 'Notes' });
    await user.click(notes);
    await user.keyboard('{ArrowDown}{ArrowUp}jk');
    expect(at()).toBe(notes);
    expect(notes.value).toContain('jk');
  });

  it('does nothing with a modifier key held', async () => {
    const user = userEvent.setup();
    render(<Page />);
    const first = screen.getByRole('button', { name: 'First' });
    first.focus();
    await user.keyboard('{Control>}j{/Control}');
    expect(at()).toBe(first);
  });

  it('skips what is inert or hidden', async () => {
    const user = userEvent.setup();
    render(
      <ArrowNavigation>
        <button type="button">A</button>
        <div inert>
          <button type="button">B</button>
        </div>
        <div hidden>
          <button type="button">C</button>
        </div>
        <button type="button">D</button>
      </ArrowNavigation>,
    );
    screen.getByRole('button', { name: 'A' }).focus();
    await user.keyboard('{ArrowDown}');
    expect(at()).toBe(screen.getByRole('button', { name: 'D' }));
  });
});

describe('roving members and zero-size controls', () => {
  it('skips tabindex -1 buttons (inactive tabs, stepper buttons) and keeps list rows', async () => {
    const user = userEvent.setup();
    render(
      <ArrowNavigation>
        <button type="button">A</button>
        <button type="button" tabIndex={-1}>
          Inactive tab
        </button>
        <button type="button">B</button>
      </ArrowNavigation>,
    );
    screen.getByRole('button', { name: 'A' }).focus();
    await user.keyboard('{ArrowDown}');
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'B' }));
    await user.keyboard('{ArrowUp}');
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'A' }));
  });
});

describe('content of a closed details', () => {
  it('is not a stop: Down passes over a button the closed fold keeps laid out', async () => {
    const user = userEvent.setup();
    // jsdom has no checkVisibility: a closed details answers false for what it holds, as a browser does.
    const proto = HTMLElement.prototype as unknown as {
      checkVisibility?: () => boolean;
    };
    const had = proto.checkVisibility;
    proto.checkVisibility = function (this: HTMLElement) {
      const fold = this.closest('details');
      return !(fold && !fold.open && !this.matches('summary'));
    };
    try {
      render(
        <ArrowNavigation>
          <button type="button">A</button>
          <details>
            <summary>Details</summary>
            <button type="button">Copy</button>
          </details>
          <button type="button">B</button>
        </ArrowNavigation>,
      );
      screen.getByRole('button', { name: 'A' }).focus();
      await user.keyboard('{ArrowDown}');
      expect(document.activeElement?.tagName).toBe('SUMMARY');
      await user.keyboard('{ArrowDown}');
      expect(document.activeElement).toBe(screen.getByRole('button', { name: 'B' }));
    } finally {
      if (had) proto.checkVisibility = had;
      else delete proto.checkVisibility;
    }
  });
});

describe("a list's search box (D370)", () => {
  function ListPage() {
    return (
      <ArrowNavigation>
        <div role="search">
          <input type="search" aria-label="Search machines" />
        </div>
        <select aria-label="System">
          <option>Any</option>
          <option>Windows</option>
        </select>
        <button type="button">Clear</button>
        <table>
          <tbody>
            <tr data-list-row tabIndex={0} aria-label="row a">
              <td>a</td>
            </tr>
          </tbody>
        </table>
      </ArrowNavigation>
    );
  }

  it('Down goes straight to the first row, past the drop-down; Tab still reaches every filter', async () => {
    const user = userEvent.setup();
    render(<ListPage />);
    const search = screen.getByRole('searchbox', { name: 'Search machines' });
    search.focus();
    await user.keyboard('{ArrowDown}');
    expect(document.activeElement).toBe(screen.getByRole('row', { name: 'row a' }));
    expect(screen.getByRole('combobox', { name: 'System' })).toHaveProperty(
      'value',
      'Any',
    );
    search.focus();
    await user.tab();
    expect(document.activeElement).toBe(screen.getByRole('combobox', { name: 'System' }));
    await user.tab();
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Clear' }));
  });

  it('with no row after it, Down goes to the next control as before', async () => {
    const user = userEvent.setup();
    render(
      <ArrowNavigation>
        <div role="search">
          <input type="search" aria-label="Search" />
        </div>
        <button type="button">Next</button>
      </ArrowNavigation>,
    );
    screen.getByRole('searchbox', { name: 'Search' }).focus();
    await user.keyboard('{ArrowDown}');
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Next' }));
  });
});

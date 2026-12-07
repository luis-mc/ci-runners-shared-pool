// @vitest-environment jsdom
// PickerSheet and TimeSheet (UX-100): one sheet for every picker; the value is applied only on Done.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { PickerSheet } from '../components/PickerSheet';
import { TimeSheet } from './TimeSheet';
import { TimePicker } from './TimePicker';
import { byLabel, click, key, mount, type Mounted } from './test-dom';

let m: Mounted | null = null;
afterEach(() => {
  m?.unmount();
  m = null;
});
const sheet = () => document.body.querySelector<HTMLElement>('[role="dialog"]')!;
const btn = (text: string) =>
  Array.from(sheet().querySelectorAll<HTMLButtonElement>('button')).find(
    (b) => b.textContent === text,
  )!;
const shown = () => sheet().querySelector('.ds-picker-sheet__value')!.textContent;

describe('PickerSheet', () => {
  it('shows the title, the big value, Cancel, Done and the close x; Escape closes', () => {
    const onCancel = vi.fn();
    m = mount(
      <PickerSheet
        title="From"
        value="04:00"
        onCancel={onCancel}
        onDone={() => undefined}
      >
        <p>body</p>
      </PickerSheet>,
    );
    expect(sheet().querySelector('h2')!.textContent).toBe('From');
    expect(shown()).toBe('04:00');
    expect(btn('Cancel')).toBeTruthy();
    expect(btn('Done')).toBeTruthy();
    expect(byLabel(sheet(), 'Hide')).toBeTruthy();
    key(sheet(), 'Escape');
    expect(onCancel).toHaveBeenCalledOnce();
  });
});

describe('TimeSheet', () => {
  it('changes the draft by arrows and the list; Done applies it, Cancel does not', () => {
    const onDone = vi.fn();
    const onCancel = vi.fn();
    m = mount(
      <TimeSheet title="Until" value="08:00" onDone={onDone} onCancel={onCancel} />,
    );
    expect(shown()).toBe('08:00');
    click(byLabel(sheet(), 'Minute up'));
    expect(shown()).toBe('08:05');
    click(byLabel(sheet(), 'Hour down'));
    expect(shown()).toBe('07:05');
    const hours = sheet().querySelector('[role="listbox"][aria-label="Hours"]')!;
    click(
      Array.from(hours.querySelectorAll('button')).find((b) => b.textContent === '22')!,
    );
    expect(shown()).toBe('22:05');
    expect(onDone).not.toHaveBeenCalled();
    click(btn('Done'));
    expect(onDone).toHaveBeenCalledWith('22:05');
    click(btn('Cancel'));
    expect(onCancel).toHaveBeenCalledOnce();
  });
  it('minutes wrap at the ends of the step grid', () => {
    m = mount(
      <TimeSheet
        title="From"
        value="04:55"
        onDone={() => undefined}
        onCancel={() => undefined}
      />,
    );
    click(byLabel(sheet(), 'Minute up'));
    expect(shown()).toBe('04:00');
    click(byLabel(sheet(), 'Minute down'));
    expect(shown()).toBe('04:55');
  });
  it('arrow keys on a list step the value', () => {
    m = mount(
      <TimeSheet
        title="From"
        value="04:00"
        onDone={() => undefined}
        onCancel={() => undefined}
      />,
    );
    const hours = sheet().querySelector('[role="listbox"][aria-label="Hours"]')!;
    key(hours, 'ArrowDown');
    expect(shown()).toBe('05:00');
    key(hours, 'End');
    expect(shown()).toBe('23:00');
  });
});

describe('TimePicker at phone width', () => {
  it('opens the sheet from one button and applies the value only on Done', () => {
    vi.stubGlobal('matchMedia', (q: string) => ({
      matches: true,
      media: q,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
    }));
    const onChange = vi.fn();
    try {
      m = mount(<TimePicker label="From" value="04:00" onChange={onChange} />);
      const trigger = m.container.querySelector<HTMLButtonElement>(
        '.ds-picker-sheet__trigger',
      )!;
      expect(trigger.textContent).toBe('04:00');
      click(trigger);
      click(byLabel(sheet(), 'Hour up'));
      expect(onChange).not.toHaveBeenCalled();
      click(btn('Done'));
      expect(onChange).toHaveBeenCalledWith('05:00');
    } finally {
      vi.unstubAllGlobals();
    }
  });
});

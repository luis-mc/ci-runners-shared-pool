// @vitest-environment jsdom
// TimeOfDayPicker: two columns (Hours, Minutes), arrows, typing, a list per column, a sheet at phone width.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act } from 'react';
import {
  TimeOfDayPicker,
  formatHm,
  parseHm,
  stepUnit,
  typeUnit,
  unitChoices,
} from './TimeOfDayPicker';
import { byLabel, click, focus, key, mount, type Mounted } from './test-dom';

let m: Mounted | null = null;
const arrow = (name: string) =>
  Array.from(m!.container.querySelectorAll<HTMLButtonElement>('button')).find((b) =>
    b.textContent?.includes(name),
  )!;
afterEach(() => {
  m?.unmount();
  m = null;
  vi.unstubAllGlobals();
});

describe('helpers', () => {
  it('parseHm reads HH:MM and falls back to 00:00', () => {
    expect(parseHm('07:45')).toEqual({ h: 7, m: 45 });
    expect(parseHm('7:05')).toEqual({ h: 7, m: 5 });
    expect(parseHm('99:99')).toEqual({ h: 0, m: 0 });
    expect(parseHm('nope')).toEqual({ h: 0, m: 0 });
  });
  it('formatHm pads both numbers', () => {
    expect(formatHm(4, 5)).toBe('04:05');
    expect(formatHm(23, 55)).toBe('23:55');
  });
  it('stepUnit steps and wraps', () => {
    expect(stepUnit('hours', 23, 1)).toBe(0);
    expect(stepUnit('hours', 0, -1)).toBe(23);
    expect(stepUnit('minutes', 55, 1)).toBe(0);
    expect(stepUnit('minutes', 0, -1)).toBe(55);
    expect(stepUnit('minutes', 7, 1)).toBe(10);
    expect(stepUnit('minutes', 7, -1)).toBe(5);
    expect(stepUnit('minutes', 45, 1, 15)).toBe(0);
    expect(stepUnit('minutes', 0, -1, 15)).toBe(45);
  });
  it('unitChoices lists the column values', () => {
    expect(unitChoices('hours')).toHaveLength(24);
    expect(unitChoices('minutes')).toEqual([
      0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55,
    ]);
    expect(unitChoices('minutes', 15)).toEqual([0, 15, 30, 45]);
  });
  it('typeUnit takes two digits, or one that cannot start a pair', () => {
    expect(typeUnit('hours', '', '2')).toEqual({ value: 2, pending: '2' });
    expect(typeUnit('hours', '2', '3')).toEqual({ value: 23, pending: '' });
    expect(typeUnit('hours', '', '7')).toEqual({ value: 7, pending: '' });
    expect(typeUnit('hours', '2', '5')).toEqual({ value: 5, pending: '' });
    expect(typeUnit('minutes', '', '4')).toEqual({ value: 4, pending: '4' });
    expect(typeUnit('minutes', '4', '5')).toEqual({ value: 45, pending: '' });
    expect(typeUnit('minutes', '', '8')).toEqual({ value: 8, pending: '' });
  });
});

const spin = (name: string) =>
  m!.container.querySelector<HTMLElement>(
    `[role="spinbutton"][aria-label="From, ${name}"]`,
  )!;

describe('TimeOfDayPicker', () => {
  it('renders the label, both columns and the grouped name', () => {
    m = mount(<TimeOfDayPicker label="From" value="04:30" onChange={() => undefined} />);
    expect(m.container.querySelector('[role="group"]')!.getAttribute('aria-label')).toBe(
      'From, hours and minutes',
    );
    expect(spin('hours').textContent).toBe('04');
    expect(spin('minutes').textContent).toBe('30');
    expect(arrow('Hour up')).toBeTruthy();
    expect(m.container.textContent).toContain('Hours');
    expect(m.container.textContent).toContain('Minutes');
  });
  it('uses given labels', () => {
    m = mount(
      <TimeOfDayPicker
        label="Von"
        value="04:30"
        onChange={() => undefined}
        labels={{ hours: 'Stunden', groupTail: 'Stunden und Minuten' }}
      />,
    );
    expect(m.container.querySelector('[role="group"]')!.getAttribute('aria-label')).toBe(
      'Von, Stunden und Minuten',
    );
    expect(m.container.textContent).toContain('Stunden');
  });
  it('arrow keys and buttons step and wrap', () => {
    const onChange = vi.fn();
    m = mount(<TimeOfDayPicker label="From" value="23:55" onChange={onChange} />);
    key(spin('hours'), 'ArrowUp');
    expect(onChange).toHaveBeenLastCalledWith('00:55');
    key(spin('minutes'), 'ArrowUp');
    expect(onChange).toHaveBeenLastCalledWith('23:00');
    key(spin('minutes'), 'ArrowDown');
    expect(onChange).toHaveBeenLastCalledWith('23:50');
    click(arrow('Hour down'));
    expect(onChange).toHaveBeenLastCalledWith('22:55');
    click(arrow('Minute up'));
    expect(onChange).toHaveBeenLastCalledWith('23:00');
  });
  it('typing digits sets the value', () => {
    const onChange = vi.fn();
    m = mount(<TimeOfDayPicker label="From" value="04:00" onChange={onChange} />);
    key(spin('hours'), '1');
    key(spin('hours'), '8');
    expect(onChange).toHaveBeenLastCalledWith('18:00');
    key(spin('minutes'), '4');
    key(spin('minutes'), '5');
    expect(onChange).toHaveBeenLastCalledWith('04:45');
  });
  it('opens a list on focus, picks a value, and Escape closes it', () => {
    const onChange = vi.fn();
    m = mount(<TimeOfDayPicker label="From" value="04:00" onChange={onChange} />);
    focus(spin('minutes'));
    const list = m.container.querySelector('[role="listbox"]')!;
    expect(list.querySelectorAll('[role="option"]')).toHaveLength(12);
    expect(list.querySelector('[aria-selected="true"]')!.textContent).toBe('00');
    const opt = Array.from(list.querySelectorAll<HTMLElement>('[role="option"]')).find(
      (o) => o.textContent === '35',
    )!;
    click(opt);
    expect(onChange).toHaveBeenCalledWith('04:35');
    expect(m.container.querySelector('[role="listbox"]')).toBeNull();
    focus(spin('hours'));
    expect(m.container.querySelector('[role="listbox"]')).not.toBeNull();
    key(spin('hours'), 'Escape');
    expect(m.container.querySelector('[role="listbox"]')).toBeNull();
  });
  it('disabled changes nothing', () => {
    const onChange = vi.fn();
    m = mount(
      <TimeOfDayPicker label="From" value="04:00" onChange={onChange} disabled />,
    );
    key(spin('hours'), 'ArrowUp');
    act(() => undefined);
    expect(onChange).not.toHaveBeenCalled();
  });
  it('at phone width one button opens the sheet; Done applies the value', () => {
    vi.stubGlobal('matchMedia', (q: string) => ({
      matches: true,
      media: q,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
    }));
    const onChange = vi.fn();
    m = mount(<TimeOfDayPicker label="From" value="04:00" onChange={onChange} />);
    expect(m.container.querySelector('[role="spinbutton"]')).toBeNull();
    const trigger = Array.from(m.container.querySelectorAll('button')).find(
      (b) => b.textContent === '04:00',
    )!;
    click(trigger);
    const sheet = document.body.querySelector<HTMLElement>('[role="dialog"]')!;
    click(byLabel(sheet, 'Hour up'));
    expect(onChange).not.toHaveBeenCalled();
    click(
      Array.from(sheet.querySelectorAll('button')).find((b) => b.textContent === 'Done')!,
    );
    expect(onChange).toHaveBeenCalledWith('05:00');
  });
});

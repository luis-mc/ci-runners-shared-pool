// TimeSheet: the time of day in the one PickerSheet (UX-100). Two columns, Hours and Minutes; each has an up arrow,
// a tappable list of its values and a down arrow. The value is "HH:MM" (24-hour, UX-18). Nothing is applied until Done.
// Keyboard on a list: Up/Down step and wrap, Home/End go to the first or last value.
import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { PickerSheet } from '../components/PickerSheet';

export interface TimeSheetLabels {
  hours: string;
  minutes: string;
  hourUp: string;
  hourDown: string;
  minuteUp: string;
  minuteDown: string;
}

export const DEFAULT_TIME_SHEET_LABELS: TimeSheetLabels = {
  hours: 'Hours',
  minutes: 'Minutes',
  hourUp: 'Hour up',
  hourDown: 'Hour down',
  minuteUp: 'Minute up',
  minuteDown: 'Minute down',
};

const pad = (n: number) => String(n).padStart(2, '0');

export function splitTime(value: string): { h: number; m: number } {
  const x = /^(\d{1,2}):(\d{2})$/.exec(value.trim());
  const h = x ? Number(x[1]) : 0;
  const m = x ? Number(x[2]) : 0;
  return { h: h >= 0 && h < 24 ? h : 0, m: m >= 0 && m < 60 ? m : 0 };
}

function choicesOf(count: number, step: number): number[] {
  return Array.from({ length: Math.ceil(count / step) }, (_, i) => i * step);
}

/** The next value in a column's choices, wrapping; a value off the grid snaps to its neighbour. */
function stepIn(choices: number[], now: number, dir: 1 | -1): number {
  if (dir === 1) return choices.find((c) => c > now) ?? choices[0] ?? 0;
  const before = choices.filter((c) => c < now);
  return before[before.length - 1] ?? choices[choices.length - 1] ?? 0;
}

function Column({
  name,
  value,
  choices,
  up,
  down,
  onChange,
}: {
  name: string;
  value: number;
  choices: number[];
  up: string;
  down: string;
  onChange: (n: number) => void;
}) {
  const list = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const on = list.current?.querySelector<HTMLElement>('[aria-selected="true"]');
    if (on && typeof on.scrollIntoView === 'function')
      on.scrollIntoView({ block: 'nearest' });
  }, [value]);
  const move = (e: KeyboardEvent<HTMLElement>) => {
    const k = e.key;
    if (k !== 'ArrowUp' && k !== 'ArrowDown' && k !== 'Home' && k !== 'End') return;
    e.preventDefault();
    const next =
      k === 'Home'
        ? (choices[0] ?? 0)
        : k === 'End'
          ? (choices[choices.length - 1] ?? 0)
          : stepIn(choices, value, k === 'ArrowUp' ? -1 : 1);
    onChange(next);
    window.setTimeout(
      () => list.current?.querySelector<HTMLElement>('[aria-selected="true"]')?.focus(),
      0,
    );
  };
  return (
    <div className="ds-time-sheet__col">
      <span className="ds-time-sheet__name">{name}</span>
      <button
        type="button"
        className="ds-button ds-time-sheet__arrow"
        aria-label={up}
        onClick={() => onChange(stepIn(choices, value, 1))}
      >
        <span aria-hidden="true">▲</span>
      </button>
      <div
        ref={list}
        className="ds-time-sheet__list"
        role="listbox"
        aria-label={name}
        onKeyDown={move}
      >
        {choices.map((n) => (
          <button
            key={n}
            type="button"
            role="option"
            aria-selected={n === value}
            tabIndex={n === value ? 0 : -1}
            className="ds-time-sheet__option"
            onClick={() => onChange(n)}
          >
            {pad(n)}
          </button>
        ))}
      </div>
      <button
        type="button"
        className="ds-button ds-time-sheet__arrow"
        aria-label={down}
        onClick={() => onChange(stepIn(choices, value, -1))}
      >
        <span aria-hidden="true">▼</span>
      </button>
    </div>
  );
}

export function TimeSheet({
  title,
  value,
  step = 5,
  onDone,
  onCancel,
  labels,
}: {
  /** The setting's name (From, Until). */
  title: string;
  /** "HH:MM". */
  value: string;
  /** The minute jump (default 5). */
  step?: number;
  onDone: (value: string) => void;
  onCancel: () => void;
  labels?: Partial<TimeSheetLabels>;
}) {
  const words = { ...DEFAULT_TIME_SHEET_LABELS, ...labels };
  const start = splitTime(value);
  const [h, setH] = useState(start.h);
  const [m, setM] = useState(start.m);
  const s = step > 0 && step < 60 ? step : 5;
  const shown = `${pad(h)}:${pad(m)}`;
  return (
    <PickerSheet
      title={title}
      value={shown}
      onCancel={onCancel}
      onDone={() => onDone(shown)}
    >
      <div className="ds-time-sheet">
        <Column
          name={words.hours}
          value={h}
          choices={choicesOf(24, 1)}
          up={words.hourUp}
          down={words.hourDown}
          onChange={setH}
        />
        <Column
          name={words.minutes}
          value={m}
          choices={choicesOf(60, s)}
          up={words.minuteUp}
          down={words.minuteDown}
          onChange={setM}
        />
      </div>
    </PickerSheet>
  );
}

// LOOK218 (owner decision D349, 07 Dec): the ONE time-of-day picker of the review prototype, replacing the one-box
// "HH : MM" with a single - and + (component 36 today). Two labelled columns, Hours and Minutes; each is a value with an
// up arrow above and a down arrow below. Hours step 00-23 and wrap; Minutes step in jumps of `step` (5: 00, 05 ... 55)
// and wrap. Pressing or focusing a value opens a short list to pick from. Keyboard on a value: Up/Down change it,
// digits type it, Enter or Escape close the list (Enter opens it again), Home/End go to the first or last value. The arrows are the shared
// Button with a spoken name (Hour up, Minute down); the group is named `<label>, hours and minutes`. The value is
// "HH:MM" (24-hour, UX-18). Styles are tokens only (time-of-day.css `.ds-timeofday`); proposed as component 36 in next-version.
import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react';
import { Button } from '../components/Button';
import { usePickerSheet } from '../components/PickerSheet';
import { TimeSheet } from './TimeSheet';

type Unit = 'hours' | 'minutes';

export interface TimeOfDayLabels {
  hours: string;
  minutes: string;
  hour: string;
  minute: string;
  up: string;
  down: string;
  /** The tail of the group's spoken name: "<label>, hours and minutes". */
  groupTail: string;
}

export const DEFAULT_TIME_OF_DAY_LABELS: TimeOfDayLabels = {
  hours: 'Hours',
  minutes: 'Minutes',
  hour: 'Hour',
  minute: 'Minute',
  up: 'up',
  down: 'down',
  groupTail: 'hours and minutes',
};

const pad = (n: number) => String(n).padStart(2, '0');

/** "HH:MM" to its two numbers; a value that does not parse is 00:00. */
export function parseHm(value: string): { h: number; m: number } {
  const m = /^(\d{1,2}):(\d{2})$/.exec(value.trim());
  const h = m ? Number(m[1]) : 0;
  const min = m ? Number(m[2]) : 0;
  return { h: h >= 0 && h < 24 ? h : 0, m: min >= 0 && min < 60 ? min : 0 };
}

export const formatHm = (h: number, m: number) => `${pad(h)}:${pad(m)}`;

/** The next value of a column: hours by 1 in 0-23, minutes to the next multiple of `step` in 0-59; both wrap. */
export function stepUnit(unit: Unit, now: number, dir: 1 | -1, step = 5): number {
  if (unit === 'hours') return (now + dir + 24) % 24;
  const s = step > 0 && step < 60 ? step : 5;
  const last = 60 - (60 % s || s);
  if (dir === 1) {
    const next = Math.floor(now / s) * s + s;
    return next > last ? 0 : next;
  }
  const prev = now % s ? Math.floor(now / s) * s : now - s;
  return prev < 0 ? last : prev;
}

/** The choices of a column's list: 00-23, or 00 to 55 in jumps of `step`. */
export function unitChoices(unit: Unit, step = 5): number[] {
  if (unit === 'hours') return Array.from({ length: 24 }, (_, i) => i);
  const s = step > 0 && step < 60 ? step : 5;
  return Array.from({ length: Math.ceil(60 / s) }, (_, i) => i * s);
}

/**
 * Two typed digits make the value; one digit that cannot start a two-digit value (3-9 for hours, 6-9 for minutes)
 * is the value at once. Returns the new value and the digits still waiting for a second one.
 */
export function typeUnit(
  unit: Unit,
  pending: string,
  digit: string,
): { value: number | null; pending: string } {
  const max = unit === 'hours' ? 23 : 59;
  const both = `${pending}${digit}`;
  if (pending && Number(both) <= max) return { value: Number(both), pending: '' };
  const n = Number(digit);
  const waits = unit === 'hours' ? n <= 2 : n <= 5;
  return { value: n, pending: waits ? digit : '' };
}

function Column({
  unit,
  value,
  step,
  group,
  disabled,
  words: W,
  onChange,
}: {
  unit: Unit;
  value: number;
  step: number;
  group: string;
  disabled: boolean;
  words: TimeOfDayLabels;
  onChange: (n: number) => void;
}) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const pending = useRef('');
  const boxRef = useRef<HTMLDivElement | null>(null);
  const valueRef = useRef<HTMLSpanElement | null>(null);
  const listRef = useRef<HTMLUListElement | null>(null);
  const choices = unitChoices(unit, step);
  const name = unit === 'hours' ? W.hours : W.minutes;
  const one = unit === 'hours' ? W.hour : W.minute;
  // A press outside the column closes its list.
  useEffect(() => {
    if (!open) return undefined;
    const outside = (e: Event) => {
      if (!boxRef.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', outside, true);
    return () => document.removeEventListener('pointerdown', outside, true);
  }, [open]);
  // The open list shows the current value.
  useEffect(() => {
    if (!open) return;
    listRef.current
      ?.querySelector('[aria-selected="true"]')
      ?.scrollIntoView?.({ block: 'nearest' });
  }, [open, value]);
  const step1 = (dir: 1 | -1) => onChange(stepUnit(unit, value, dir, step));
  const onKey = (e: KeyboardEvent<HTMLSpanElement>) => {
    if (disabled) return;
    const k = e.key;
    if (k === 'ArrowUp' || k === 'ArrowDown') {
      e.preventDefault();
      pending.current = '';
      step1(k === 'ArrowUp' ? 1 : -1);
    } else if (k === 'Home' || k === 'End') {
      e.preventDefault();
      onChange(k === 'Home' ? 0 : (choices[choices.length - 1] ?? 0));
    } else if (/^\d$/.test(k)) {
      e.preventDefault();
      const r = typeUnit(unit, pending.current, k);
      pending.current = r.pending;
      if (r.value !== null) onChange(r.value);
    } else if (k === 'Enter' || k === ' ') {
      e.preventDefault();
      setOpen((o) => !o);
    } else if (k === 'Escape') {
      if (open) {
        e.preventDefault();
        e.stopPropagation();
        setOpen(false);
      }
    } else if (k === 'Tab') {
      setOpen(false);
    }
  };
  return (
    <div className="ds-timeofday__col" ref={boxRef}>
      <span className="ds-timeofday__name" aria-hidden="true">
        {name}
      </span>
      <Button disabled={disabled} onPress={() => step1(1)}>
        <span aria-hidden="true">▲</span>
        <span className="ds-visually-hidden">{`${one} ${W.up}`}</span>
      </Button>
      <span
        ref={valueRef}
        className="ds-timeofday__value"
        role="spinbutton"
        tabIndex={disabled ? -1 : 0}
        aria-label={`${group}, ${name.toLowerCase()}`}
        aria-valuenow={value}
        aria-valuemin={0}
        aria-valuemax={unit === 'hours' ? 23 : 59}
        aria-valuetext={pad(value)}
        aria-disabled={disabled || undefined}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        onClick={() => !disabled && setOpen(true)}
        onFocus={() => {
          pending.current = '';
          if (!disabled) setOpen(true);
        }}
        onKeyDown={onKey}
      >
        {pad(value)}
      </span>
      <Button disabled={disabled} onPress={() => step1(-1)}>
        <span aria-hidden="true">▼</span>
        <span className="ds-visually-hidden">{`${one} ${W.down}`}</span>
      </Button>
      {open ? (
        <ul
          id={id}
          ref={listRef}
          className="ds-timeofday__list"
          role="listbox"
          aria-label={`${group}, ${name.toLowerCase()}`}
        >
          {choices.map((n) => (
            <li
              key={n}
              role="option"
              aria-selected={n === value}
              className="ds-timeofday__option"
              onPointerDown={(e) => e.preventDefault()}
              onClick={() => {
                onChange(n);
                setOpen(false);
                valueRef.current?.focus({ preventScroll: true });
              }}
            >
              {pad(n)}
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

/** One time of day, "HH:MM". `label` names it (From, Until, Cleanup time); `step` is the minute jump (default 5). */
export interface TimeOfDayPickerProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  step?: number;
  disabled?: boolean;
  /** The row around it already shows the name (a SettingRow): the label is spoken, not drawn. */
  hideLabel?: boolean;
  /** The words, English by default. */
  labels?: Partial<TimeOfDayLabels>;
}

export function TimeOfDayPicker({
  label,
  value,
  onChange,
  step = 5,
  disabled = false,
  hideLabel = false,
  labels,
}: TimeOfDayPickerProps) {
  const W = { ...DEFAULT_TIME_OF_DAY_LABELS, ...labels };
  const { h, m } = parseHm(value);
  const phone = usePickerSheet();
  const [sheet, setSheet] = useState(false);
  // D358: at phone width the picker is one button with the value; it opens the shared PickerSheet (Hours and Minutes).
  if (phone) {
    return (
      <div className="ds-timeofday" role="group" aria-label={`${label}, ${W.groupTail}`}>
        <span className={hideLabel ? 'ds-visually-hidden' : 'ds-timeofday__label'}>
          {label}
        </span>
        <Button disabled={disabled} onPress={() => setSheet(true)}>
          {formatHm(h, m)}
        </Button>
        {sheet ? (
          <TimeSheet
            title={label}
            value={formatHm(h, m)}
            step={step}
            labels={{
              hours: W.hours,
              minutes: W.minutes,
              hourUp: `${W.hour} ${W.up}`,
              hourDown: `${W.hour} ${W.down}`,
              minuteUp: `${W.minute} ${W.up}`,
              minuteDown: `${W.minute} ${W.down}`,
            }}
            onCancel={() => setSheet(false)}
            onDone={(v) => {
              setSheet(false);
              onChange(v);
            }}
          />
        ) : null}
      </div>
    );
  }
  return (
    <div className="ds-timeofday" role="group" aria-label={`${label}, ${W.groupTail}`}>
      <span className={hideLabel ? 'ds-visually-hidden' : 'ds-timeofday__label'}>
        {label}
      </span>
      <Column
        unit="hours"
        value={h}
        step={step}
        group={label}
        disabled={disabled}
        words={W}
        onChange={(n) => onChange(formatHm(n, m))}
      />
      <span className="ds-timeofday__sep" aria-hidden="true">
        :
      </span>
      <Column
        unit="minutes"
        value={m}
        step={step}
        group={label}
        disabled={disabled}
        words={W}
        onChange={(n) => onChange(formatHm(h, n))}
      />
    </div>
  );
}

// TimePicker: one line, label then value, in the terminal look (UX-56, UX-16, UX-17, UX-22).
// One spin segment per unit (HH, MM, SS) inside one box, and a pair of - and + keys for touch that step the
// segment last used. 24-hour by default (UX-18); hourCycle="h12" adds an AM/PM switch.
// Built from design tokens only: the classes are styled in time-picker.css with var(--ds-*).
// Keyboard (WAI-ARIA APG spinbutton): Up/Down step and wrap, Page Up/Down take a bigger step, Home/End go to the
// lowest or highest value, digits type the number and move on, ":" or Right/Left move between segments,
// Backspace starts a segment over, Enter is Done, Escape cancels.
// At phone width (hours and minutes) the line shows the value on one button that opens the one PickerSheet with
// Hours and Minutes columns (UX-100); the value is applied only on Done.
import { useId, useRef, useState, type KeyboardEvent } from 'react';
import { usePickerSheet } from '../components/PickerSheet';
import { TimeSheet } from './TimeSheet';
import {
  dayPeriods,
  formatTime,
  from12,
  parseTime,
  spinKey,
  to12,
  typeDigit,
  UNIT_BIG,
  UNIT_MAX,
  unitsOf,
  type HourCycle,
  type TimeParts,
  type TimeUnits,
  type Unit,
} from './time-picker-logic';

export interface TimePickerLabels {
  hours: string;
  minutes: string;
  seconds: string;
  increase: string; // "{unit}" is the unit name
  decrease: string;
  period: string;
  quickPicks: string;
  /** aria-valuetext per unit; "{n}" is the number. */
  hoursText: string;
  minutesText: string;
  secondsText: string;
}

export const DEFAULT_TIME_PICKER_LABELS: TimePickerLabels = {
  hours: 'Hours',
  minutes: 'Minutes',
  seconds: 'Seconds',
  increase: 'More {unit}',
  decrease: 'Fewer {unit}',
  period: 'Morning or afternoon',
  quickPicks: 'Quick picks',
  hoursText: '{n} hours',
  minutesText: '{n} minutes',
  secondsText: '{n} seconds',
};

export interface QuickPick {
  /** The value it sets, in the picker's format ("07:00"). */
  value: string;
  /** The words on the chip. Default: the value. */
  label?: string;
}

export interface TimePickerProps {
  label: string;
  /** "HH", "HH:MM" or "HH:MM:SS" (24-hour) by units, or null (shown as 00). */
  value: string | null;
  onChange: (value: string) => void;
  units?: TimeUnits;
  /** The minute and second step, such as 5. Hours always step by 1. */
  step?: number;
  /** Override the locale's clock. */
  hourCycle?: HourCycle;
  locale?: string;
  quick?: QuickPick[];
  /** The words shown in place of the time while no time is chosen (value null), such as "Any time". */
  unset?: string;
  /** Enter. */
  onDone?: (value: string) => void;
  /** Escape. */
  onCancel?: () => void;
  labels?: Partial<TimePickerLabels>;
}

export function TimePicker({
  label,
  value,
  onChange,
  units = 'hm',
  step = 1,
  hourCycle,
  locale,
  quick,
  unset,
  onDone,
  onCancel,
  labels,
}: TimePickerProps) {
  const words = { ...DEFAULT_TIME_PICKER_LABELS, ...labels };
  const id = useId();
  // 24-hour unless the caller asks for 12-hour: the locale never decides (UX-18).
  const cycle: HourCycle = hourCycle ?? 'h23';
  const parts: TimeParts = parseTime(value, units) ?? { h: 0, m: 0, s: 0 };
  const current = formatTime(parts, units);
  const cols = unitsOf(units);
  const refs = useRef<(HTMLDivElement | null)[]>([]);
  const typed = useRef<{ unit: Unit; text: string } | null>(null);
  const [active, setActive] = useState(0);
  const [am, pm] = dayPeriods(locale);
  const isPm = parts.h >= 12;
  const labelId = `${id}-label`;
  const phone = usePickerSheet() && units === 'hm';
  const [sheet, setSheet] = useState(false);

  const set = (next: TimeParts) => {
    const v = formatTime(next, units);
    if (v !== current) onChange(v);
  };

  const unitName = (u: Unit) =>
    ({ h: words.hours, m: words.minutes, s: words.seconds })[u];
  const unitStep = (u: Unit) => (u === 'h' ? 1 : step);
  const twelve = (u: Unit) => u === 'h' && cycle === 'h12';

  // The hour segment on a 12-hour clock spins 1..12 within the chosen period.
  const spin = (u: Unit, k: string): number | null => {
    if (twelve(u)) {
      const r = spinKey(to12(parts.h).h - 1, k, { max: 11, step: 1, big: UNIT_BIG.h });
      return r === null ? null : from12((r + 1) % 12, isPm);
    }
    return spinKey(parts[u], k, {
      max: UNIT_MAX[u],
      step: unitStep(u),
      big: UNIT_BIG[u],
    });
  };

  const focusSegment = (j: number) => {
    if (j < 0 || j >= cols.length) return false;
    refs.current[j]?.focus();
    return true;
  };

  const onSegmentKey = (u: Unit, i: number) => (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      if (focusSegment(i + (e.key === 'ArrowLeft' ? -1 : 1))) e.preventDefault();
      return;
    }
    if (e.key === ':' || e.key === '.' || e.key === ',') {
      e.preventDefault();
      typed.current = null;
      focusSegment(i + 1);
      return;
    }
    if (e.key === 'Backspace' || e.key === 'Delete') {
      e.preventDefault();
      typed.current = null;
      return;
    }
    if (/^[0-9]$/.test(e.key)) {
      e.preventDefault();
      const before = typed.current?.unit === u ? typed.current.text : '';
      const max = twelve(u) ? 12 : UNIT_MAX[u];
      const r = typeDigit(before, e.key, max);
      typed.current = r.done ? null : { unit: u, text: r.buffer };
      set({ ...parts, [u]: twelve(u) ? from12(r.value % 12, isPm) : r.value });
      if (r.done) focusSegment(i + 1);
      return;
    }
    typed.current = null;
    const n = spin(u, e.key);
    if (n === null) return;
    e.preventDefault();
    set({ ...parts, [u]: n });
  };

  const onRootKey = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'Escape' && onCancel) {
      e.preventDefault();
      onCancel();
    } else if (
      e.key === 'Enter' &&
      onDone &&
      (e.target as HTMLElement).getAttribute('role') === 'spinbutton'
    ) {
      e.preventDefault();
      onDone(current);
    }
  };

  const shown = (u: Unit) => (twelve(u) ? to12(parts.h).h : parts[u]);
  const valueText = (u: Unit) =>
    ({ h: words.hoursText, m: words.minutesText, s: words.secondsText })[u].replace(
      '{n}',
      String(shown(u)),
    );
  const stepper = (dir: 'up' | 'down') => {
    const u = cols[active] ?? cols[0]!;
    return {
      label: (dir === 'up' ? words.increase : words.decrease).replace(
        '{unit}',
        unitName(u).toLowerCase(),
      ),
      press: () => {
        typed.current = null;
        const n = spin(u, dir === 'up' ? 'ArrowUp' : 'ArrowDown');
        if (n !== null) set({ ...parts, [u]: n });
      },
    };
  };
  const less = stepper('down');
  const more = stepper('up');

  if (phone) {
    return (
      <div className="ds-timepicker">
        <div className="ds-timepicker__line" role="group" aria-labelledby={labelId}>
          <span id={labelId} className="ds-timepicker__label">
            {label}
          </span>
          <button
            type="button"
            className="ds-button ds-picker-sheet__trigger"
            aria-haspopup="dialog"
            onClick={() => setSheet(true)}
          >
            {value === null && unset !== undefined ? unset : current}
          </button>
        </div>
        {sheet ? (
          <TimeSheet
            title={label}
            value={current}
            step={step}
            onCancel={() => setSheet(false)}
            onDone={(v) => {
              setSheet(false);
              if (v !== current) onChange(v);
              onDone?.(v);
            }}
          />
        ) : null}
      </div>
    );
  }

  return (
    <div className="ds-timepicker" onKeyDown={onRootKey}>
      <div className="ds-timepicker__line" role="group" aria-labelledby={labelId}>
        <span id={labelId} className="ds-timepicker__label">
          {label}
        </span>
        {value === null && unset !== undefined ? (
          <span className="ds-timepicker__box" data-unset>
            <span className="ds-timepicker__unset">{unset}</span>
          </span>
        ) : (
          <span className="ds-timepicker__box">
            {cols.map((u, i) => (
              <span key={u} className="ds-timepicker__unit">
                {i > 0 && (
                  <span className="ds-timepicker__sep" aria-hidden="true">
                    :
                  </span>
                )}
                <div
                  ref={(el) => {
                    refs.current[i] = el;
                  }}
                  role="spinbutton"
                  tabIndex={0}
                  className="ds-timepicker__number"
                  aria-label={unitName(u)}
                  aria-valuenow={shown(u)}
                  aria-valuemin={twelve(u) ? 1 : 0}
                  aria-valuemax={twelve(u) ? 12 : UNIT_MAX[u]}
                  aria-valuetext={valueText(u)}
                  onKeyDown={onSegmentKey(u, i)}
                  onFocus={() => setActive(i)}
                  onBlur={() => {
                    typed.current = null;
                  }}
                >
                  {pad2(shown(u))}
                </div>
              </span>
            ))}
            {cycle === 'h12' && (
              <span
                className="ds-timepicker__period"
                role="group"
                aria-label={words.period}
              >
                {[false, true].map((p) => (
                  <button
                    key={String(p)}
                    type="button"
                    className="ds-timepicker__period-option"
                    aria-pressed={isPm === p}
                    onClick={() => set({ ...parts, h: from12(to12(parts.h).h % 12, p) })}
                  >
                    {p ? pm : am}
                  </button>
                ))}
              </span>
            )}
            <button
              type="button"
              tabIndex={-1}
              className="ds-timepicker__key"
              aria-label={less.label}
              onClick={less.press}
            >
              −
            </button>
            <button
              type="button"
              tabIndex={-1}
              className="ds-timepicker__key"
              aria-label={more.label}
              onClick={more.press}
            >
              +
            </button>
          </span>
        )}
      </div>

      {quick && quick.length > 0 && (
        <div className="ds-timepicker__quick" role="group" aria-label={words.quickPicks}>
          {quick.map((q) => {
            const qp = parseTime(q.value, units);
            return (
              <button
                key={q.value}
                type="button"
                className="ds-timepicker__chip"
                disabled={!qp}
                aria-pressed={q.value === current}
                onClick={() => qp && set(qp)}
              >
                {q.label ?? q.value}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

function pad2(n: number) {
  return String(n).padStart(2, '0');
}

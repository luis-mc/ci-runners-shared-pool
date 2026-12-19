// Component 112: slider (LOOK413, D768). One number chosen by dragging, with its value said in words beside the name. It
// replaces a pile of number fields where one choice (the share of a PC for CI) fixes the rest. `onChange` runs while the
// handle moves (the page shows the numbers that follow); `onCommit` runs once when the person lets go or presses an arrow
// key, and that is the moment a page saves. Arrow keys move one step, Page Up and Down ten.
import { useEffect, useId, useRef } from 'react';

export function Slider({
  label,
  help,
  value,
  min,
  max,
  step = 1,
  valueText,
  onChange,
  onCommit,
  disabledReason,
}: {
  label: string;
  help?: string | undefined;
  value: number;
  min: number;
  max: number;
  step?: number | undefined;
  /** The value in words ("60%"); read out by a screen reader too. */
  valueText?: string | undefined;
  onChange: (value: number) => void;
  /** Once, when the person lets go. */
  onCommit?: ((value: number) => void) | undefined;
  disabledReason?: string | undefined;
}) {
  const id = useId();
  const helpId = `${id}-h`;
  const reasonId = `${id}-r`;
  const ref = useRef<HTMLInputElement>(null);
  const commit = useRef(onCommit);
  commit.current = onCommit;
  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const on = () => commit.current?.(Number(el.value));
    // The native `change` event fires on release and on a key press, not while the handle moves.
    el.addEventListener('change', on);
    return () => el.removeEventListener('change', on);
  }, []);
  const text = valueText ?? String(value);
  return (
    <div className="ds-field ds-slider" data-width="full">
      <div className="ds-field__head">
        <label className="ds-field__label" htmlFor={id}>
          {label}
        </label>
        <output className="ds-slider__value" htmlFor={id}>
          {text}
        </output>
      </div>
      {help ? (
        <p className="ds-field__help" id={helpId}>
          {help}
        </p>
      ) : null}
      <input
        ref={ref}
        id={id}
        type="range"
        className="ds-slider__input"
        min={min}
        max={max}
        step={step}
        value={value}
        disabled={Boolean(disabledReason)}
        aria-valuetext={text}
        aria-describedby={
          [help ? helpId : '', disabledReason ? reasonId : '']
            .filter(Boolean)
            .join(' ') || undefined
        }
        onChange={(e) => onChange(Number(e.target.value))}
      />
      {disabledReason ? (
        <span id={reasonId} className="ds-button-reason">
          {disabledReason}
        </span>
      ) : null}
    </div>
  );
}

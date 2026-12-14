// Component 106: choice chips (CRSP518). A short one-choice list drawn as a column of bordered chips, one option per
// line and never side by side (LOOK369), a radio dot in each, the chosen chip outlined in the accent colour, bold and its dot filled (never colour alone, UX-17), a
// small-caps label above. A real radio group: native radios share one name, so Tab reaches the group once, the
// arrow keys move and choose, Space chooses (UX-57). A chip's words wrap inside the chip on a narrow screen, never the chips into a row (UX-16, UX-107).
import { useId } from 'react';
import { ChangedMark, type FieldShellProps } from './Fields';

export interface ChipChoice {
  value: string;
  label: string;
  /** Why the chip cannot be chosen (UX-38): it is drawn disabled and the reason is said. */
  disabledReason?: string | undefined;
}

export function ChoiceChips(
  props: Omit<FieldShellProps, 'width'> & {
    value: string;
    choices: readonly ChipChoice[];
    onChange: (value: string) => void;
  },
) {
  const id = useId();
  const helpId = `${id}-h`;
  const errorId = `${id}-e`;
  const reasons = props.choices.filter((c) => c.disabledReason);
  const describedBy =
    [props.help ? helpId : '', props.error ? errorId : ''].join(' ').trim() || undefined;
  return (
    <div
      className="ds-field"
      data-width="full"
      data-invalid={Boolean(props.error) || undefined}
      data-changed={props.changed || undefined}
    >
      <fieldset
        className="ds-chips"
        aria-describedby={describedBy}
        aria-invalid={props.error ? true : undefined}
      >
        <legend className="ds-chips__label">
          {props.label}
          {props.optional ? ' (optional)' : ''}
          {props.changed ? <ChangedMark /> : null}
        </legend>
        {props.help ? (
          <p className="ds-field__help" id={helpId}>
            {props.help}
          </p>
        ) : null}
        <div className="ds-chips__row">
          {props.choices.map((c) => {
            const selected = props.value === c.value;
            return (
              <label
                className="ds-chip"
                key={c.value}
                data-selected={selected || undefined}
                data-disabled={Boolean(c.disabledReason) || undefined}
              >
                <input
                  type="radio"
                  className="ds-radio"
                  name={id}
                  value={c.value}
                  checked={selected}
                  disabled={Boolean(c.disabledReason)}
                  onChange={() => props.onChange(c.value)}
                />
                <span className="ds-chip__text">{c.label}</span>
              </label>
            );
          })}
        </div>
        {reasons.map((c) => (
          <p className="ds-field__help" key={c.value}>
            {c.label}: {c.disabledReason}
          </p>
        ))}
        {props.error ? (
          <p className="ds-field__error" id={errorId}>
            {props.error}
          </p>
        ) : null}
      </fieldset>
    </div>
  );
}

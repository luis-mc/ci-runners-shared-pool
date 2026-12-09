// Component 105 (Text size choice, CRSP470): seven buttons of equal size, 70 to 130 percent, each label drawn at the
// size the text will become, 100 in the middle (3 + 1 + 3 on a phone). A radio group with one tab stop on the chosen
// button; arrows move focus only, Enter, Space or a click chooses. The page passes the words and the value.
import { useRef, useState, type KeyboardEvent } from 'react';
import { TEXT_SIZE_STEPS } from '../themes';

export interface TextSizeChoiceProps {
  /** One of `TEXT_SIZE_STEPS` (70 to 130). */
  value: number;
  onChange: (value: number) => void;
  /** The name of the group (content words: Text size). */
  label: string;
  /** The sample line, with the machine name filled in. */
  sample: string;
}

/** The three lines of the row: the sizes below the middle, the middle, the sizes above it (3 + 1 + 3). */
const LINES: readonly (readonly number[])[] = [
  TEXT_SIZE_STEPS.slice(0, 3),
  TEXT_SIZE_STEPS.slice(3, 4),
  TEXT_SIZE_STEPS.slice(4),
];

export function TextSizeChoice({ value, onChange, label, sample }: TextSizeChoiceProps) {
  const buttons = useRef(new Map<number, HTMLButtonElement>());
  const [changed, setChanged] = useState(false);
  const chosen = (TEXT_SIZE_STEPS as readonly number[]).includes(value) ? value : 100;
  const focusStep = (step: number | undefined) => {
    if (step !== undefined) buttons.current.get(step)?.focus();
  };
  const onKey = (e: KeyboardEvent<HTMLButtonElement>, step: number) => {
    const at = TEXT_SIZE_STEPS.indexOf(step as (typeof TEXT_SIZE_STEPS)[number]);
    const last = TEXT_SIZE_STEPS.length - 1;
    let to: number | undefined;
    if (e.key === 'ArrowLeft' || e.key === 'ArrowUp')
      to = TEXT_SIZE_STEPS[Math.max(0, at - 1)];
    else if (e.key === 'ArrowRight' || e.key === 'ArrowDown')
      to = TEXT_SIZE_STEPS[Math.min(last, at + 1)];
    else if (e.key === 'Home') to = TEXT_SIZE_STEPS[0];
    else if (e.key === 'End') to = TEXT_SIZE_STEPS[last];
    else return;
    e.preventDefault();
    focusStep(to);
  };
  return (
    <div className="ds-textsize">
      <div className="ds-textsize__row" role="radiogroup" aria-label={label}>
        {LINES.map((line) => (
          <span className="ds-textsize__line" key={line[0]}>
            {line.map((step) => (
              <button
                type="button"
                role="radio"
                key={step}
                ref={(el) => {
                  if (el) buttons.current.set(step, el);
                  else buttons.current.delete(step);
                }}
                className="ds-textsize__button"
                data-step={step}
                aria-checked={step === chosen}
                tabIndex={step === chosen ? 0 : -1}
                onKeyDown={(e) => onKey(e, step)}
                onClick={() => {
                  if (step !== chosen) setChanged(true);
                  onChange(step);
                }}
              >
                {step}%
              </button>
            ))}
          </span>
        ))}
      </div>
      <p className="ds-textsize__sample" aria-live={changed ? 'polite' : 'off'}>
        {sample}
      </p>
    </div>
  );
}

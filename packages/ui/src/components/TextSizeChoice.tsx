// Component 105 (Text size choice, CRSP470, LOOK360): the seven sizes, 70 to 130 percent, as one compact segmented row
// (the shared Segmented part, each label at normal size), and the small sample line under it. Arrow keys, Home and End
// move focus along the row; Enter, Space or a click chooses. The page passes the words and the value.
import { useRef, useState, type KeyboardEvent } from 'react';
import { TEXT_SIZE_STEPS } from '../themes';
import { Segmented } from './Controls';

export interface TextSizeChoiceProps {
  /** One of `TEXT_SIZE_STEPS` (70 to 130). */
  value: number;
  onChange: (value: number) => void;
  /** The name of the group (content words: Text size). */
  label: string;
  /** The sample line, with the machine name filled in. */
  sample: string;
}

export function TextSizeChoice({ value, onChange, label, sample }: TextSizeChoiceProps) {
  const box = useRef<HTMLDivElement>(null);
  const [changed, setChanged] = useState(false);
  const chosen = (TEXT_SIZE_STEPS as readonly number[]).includes(value) ? value : 100;
  // Arrows move focus only; the choice is made by Enter, Space or a click (the keys the old radio row had).
  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const buttons = Array.from(box.current?.querySelectorAll<HTMLButtonElement>('button') ?? []);
    const at = buttons.indexOf(document.activeElement as HTMLButtonElement);
    if (at < 0) return;
    const last = buttons.length - 1;
    let to: number;
    if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') to = Math.max(0, at - 1);
    else if (e.key === 'ArrowRight' || e.key === 'ArrowDown') to = Math.min(last, at + 1);
    else if (e.key === 'Home') to = 0;
    else if (e.key === 'End') to = last;
    else return;
    e.preventDefault();
    buttons[to]?.focus();
  };
  return (
    // eslint-disable-next-line jsx-a11y/no-static-element-interactions -- the keys belong to the buttons inside
    <div className="ds-textsize" ref={box} onKeyDown={onKey}>
      <Segmented<string>
        label={label}
        allLabel={null}
        options={TEXT_SIZE_STEPS.map((step) => ({ value: String(step), label: `${step}%` }))}
        value={String(chosen)}
        onChange={(v) => {
          const step = Number(v);
          if (!v || step === chosen) return;
          setChanged(true);
          onChange(step);
        }}
      />
      <p className="ds-textsize__sample" aria-live={changed ? 'polite' : 'off'}>
        {sample}
      </p>
    </div>
  );
}

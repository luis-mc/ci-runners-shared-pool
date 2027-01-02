// Component 105 (Text size choice, CRSP470, LOOK360): the seven sizes, 70 to 130 percent, as one compact segmented row
// (the shared Segmented part, each label at normal size), and the small sample line under it. The page passes the
// words and the value.
import { useState } from 'react';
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
  const [changed, setChanged] = useState(false);
  const chosen = (TEXT_SIZE_STEPS as readonly number[]).includes(value) ? value : 100;
  return (
    <div className="ds-textsize">
      <Segmented<string>
        label={label}
        allLabel={null}
        options={TEXT_SIZE_STEPS.map((step) => ({
          value: String(step),
          label: `${step}%`,
        }))}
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

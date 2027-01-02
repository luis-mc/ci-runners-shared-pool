// Component 128: meter row (LOOK149, prototype `p-meters`). Up to three meters side by side, one above the other on a
// phone: Memory, CPU and Runners of a machine; the outcomes of the jobs of a window. Each is the meter of component 79,
// said in words (CORE-5). Data in: the page writes the words of each meter.
import { Meter } from './Meter';

export interface MeterRowItem {
  key: string;
  label: string;
  value: number;
  max?: number | undefined;
  /** The words after the bar: `Memory 61% of the 80% budget`. */
  text: string;
  /** The budget level, in the unit of `value` and `max`. */
  budget?: number | undefined;
  /** 101 turns the colour levels off (a count, not a load). */
  noLevels?: boolean | undefined;
}

export function MeterRow({ meters }: { meters: readonly MeterRowItem[] }) {
  return (
    <div className="ds-meter-row" data-layout-group>
      {meters.map((m) => (
        <Meter
          key={m.key}
          label={m.label}
          value={m.value}
          max={m.max}
          text={m.text}
          budget={m.budget}
          warnAt={m.noLevels ? 101 : undefined}
          badAt={m.noLevels ? 101 : undefined}
        />
      ))}
    </div>
  );
}

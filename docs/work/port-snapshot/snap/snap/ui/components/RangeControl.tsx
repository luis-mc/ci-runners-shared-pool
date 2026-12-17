// Component 111: range control (LOOK127, UX-113). One range for an area (Analytics and every page under it): 1, 7, 14,
// 30 or 90 days, 14 by default. It sits under the page title, one segmented choice and one quiet note that says the
// range moves every number and chart of the area. The page keeps the value and passes it to every part it draws.
import { Segmented } from './Controls';

export type RangeId = '24h' | '7d' | '14d' | '30d' | '90d';
export const DEFAULT_RANGE: RangeId = '14d';

export interface RangeOption<T extends string = RangeId> {
  value: T;
  /** The short word on the button. */
  label: string;
}

export const RANGE_OPTIONS: readonly RangeOption[] = [
  { value: '24h', label: '24 h' },
  { value: '7d', label: '7 days' },
  { value: '14d', label: '14 days' },
  { value: '30d', label: '30 days' },
  { value: '90d', label: '90 days' },
];

/** The number of days a range covers: 24 h is 1 day. */
export function rangeDays(id: RangeId): number {
  return id === '24h' ? 1 : Number.parseInt(id, 10);
}

export function RangeControl<T extends string = RangeId>({
  label,
  note,
  value,
  onChange,
  options = RANGE_OPTIONS as unknown as readonly RangeOption<T>[],
}: {
  /** The name of the group, read out: `Range for all of Analytics`. */
  label: string;
  /** The quiet line beside it. */
  note: string;
  value: T;
  onChange: (value: T) => void;
  options?: readonly RangeOption<T>[] | undefined;
}) {
  return (
    <div className="ds-range" data-layout-group>
      <Segmented<T>
        label={label}
        allLabel={null}
        value={value}
        onChange={(v) => {
          // A range always has a value: choosing the chosen button again keeps it.
          if (v) onChange(v);
        }}
        options={options.map((o) => ({ value: o.value, label: o.label }))}
      />
      <span className="ds-sub">{note}</span>
    </div>
  );
}

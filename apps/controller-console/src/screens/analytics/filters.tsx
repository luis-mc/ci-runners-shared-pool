// CRSP746 (prototype LOOK215 `AnalyticsFilters`): the FilterBar of an Analytics page. The range is its first filter,
// one value for every Analytics page (`range.ts`), then the page's own filters.
import { FilterBar, Message, type FilterDef } from '@crsp/ui';
import type { ReactNode } from 'react';
import { ANALYTICS_WORDS as W } from './analyticsWords';
import { ANALYTICS_RANGE_OPTIONS, parseDays, useAnalyticsRange } from './range';

/** The Range filter: the first filter of every Analytics page. */
export function rangeFilter(days: number): FilterDef {
  return {
    id: 'range',
    label: W.range,
    value: String(days),
    options: ANALYTICS_RANGE_OPTIONS,
  };
}

export function AnalyticsFilters({
  label,
  filters = [],
  onChange,
  count,
  extra,
}: {
  label: string;
  filters?: readonly FilterDef[] | undefined;
  onChange?: ((id: string, v: string) => void) | undefined;
  count?: string | undefined;
  extra?: ReactNode;
}) {
  const { days, setDays } = useAnalyticsRange();
  return (
    <FilterBar
      label={label}
      filters={[rangeFilter(days), ...filters]}
      onChange={(id, v) => {
        if (id !== 'range') {
          onChange?.(id, v);
          return;
        }
        const d = parseDays(v);
        if (d !== undefined) setDays(d);
      }}
      count={count}
      extra={extra}
      openKey="analytics"
    />
  );
}

/** A pool with no finished job yet: every Analytics page says so instead of empty numbers. */
export function EmptyHistory() {
  return <Message tone="note">{W.noHistory}</Message>;
}

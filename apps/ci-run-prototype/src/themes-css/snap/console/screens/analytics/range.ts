// The one range of Analytics (LOOK173, Q-A3; CRSP746: the words of LOOK215, "24 h" first): 1, 7, 14, 30 or 90 days,
// 14 by default. It lives in the address
// (`?days=7`, left out when it is 14) so a reload and a shared link keep it, and is remembered for this viewer. Every
// Analytics page and sub-page reads it here and sends it as the API's `days`.
import { useCallback, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import type { RangeOption } from '@snap/ui';

export const RANGE_DAYS = [1, 7, 14, 30, 90] as const;
export type RangeDays = (typeof RANGE_DAYS)[number];
export const DEFAULT_DAYS: RangeDays = 14;
export const RANGE_PARAM = 'days';
const REMEMBER_AS = 'crsp.analytics.days';

/** The choices of the Range filter, as the prototype says them (LOOK215 `RANGES`). */
export const ANALYTICS_RANGE_OPTIONS: readonly RangeOption<string>[] = [
  { value: '1', label: '24 h' },
  { value: '7', label: '7 days' },
  { value: '14', label: '14 days' },
  { value: '30', label: '30 days' },
  { value: '90', label: '90 days' },
];

/** A day count from an address or a store: only the five allowed values pass, so a bad one never reaches the API. */
export function parseDays(raw: string | null | undefined): RangeDays | undefined {
  if (raw == null || !/^\d+$/.test(raw)) return undefined;
  return RANGE_DAYS.find((d) => String(d) === raw);
}

/** The range in words, for a sentence: "the last 14 days", "the last 24 hours". */
export function rangeWords(days: number): string {
  return days === 1 ? 'the last 24 hours' : `the last ${days} days`;
}

function readStored(): RangeDays | undefined {
  try {
    return parseDays(window.localStorage.getItem(REMEMBER_AS));
  } catch {
    return undefined;
  }
}

function writeStored(days: RangeDays): void {
  try {
    window.localStorage.setItem(REMEMBER_AS, String(days));
  } catch {
    // Storage can be blocked; the address still holds the range.
  }
}

/** Keeps the other search parameters; 14 days is the default and is left out of the address. */
function withDays(prev: URLSearchParams, days: RangeDays): URLSearchParams {
  const next = new URLSearchParams(prev);
  if (days === DEFAULT_DAYS) next.delete(RANGE_PARAM);
  else next.set(RANGE_PARAM, String(days));
  return next;
}

/**
 * The range of Analytics: the address wins, then the one this viewer chose last, then 14 days.
 * `days` is what an API call sends; `setDays` changes it for the area and every page under it.
 */
export function useAnalyticsRange(): {
  days: RangeDays;
  setDays: (days: RangeDays) => void;
} {
  const [params, setParams] = useSearchParams();
  const fromAddress = parseDays(params.get(RANGE_PARAM));
  const hasParam = params.has(RANGE_PARAM);
  // An address with no range opens on the one remembered; a bad value is dropped to the default.
  const stored = hasParam ? undefined : readStored();
  const days = fromAddress ?? stored ?? DEFAULT_DAYS;

  useEffect(() => {
    if (hasParam && fromAddress === undefined)
      setParams((p) => withDays(p, DEFAULT_DAYS), { replace: true });
    else if (!hasParam && stored !== undefined && stored !== DEFAULT_DAYS)
      setParams((p) => withDays(p, stored), { replace: true });
  }, [hasParam, fromAddress, stored, setParams]);

  const setDays = useCallback(
    (next: RangeDays) => {
      writeStored(next);
      setParams((p) => withDays(p, next));
    },
    [setParams],
  );
  return { days, setDays };
}

// Analytics (LOOK173): the frame every Analytics page sits in. A title, a crumb line on a sub-page, and the one range
// bar; no tab row. The pages are reached from the landing's rows, not from tabs. Something that is wrong now is in
// Doctor, not here.
import { Breadcrumbs, Page, PageHeader, RangeControl } from '@crsp/ui';
import { Outlet, useLocation } from 'react-router-dom';
import {
  ANALYTICS_RANGE_OPTIONS,
  parseDays,
  rangeWords,
  useAnalyticsRange,
} from './range';

/** The name of a sub-page in the crumb line, by the first part of its address under `/analytics`. */
const SUB_PAGES: Readonly<Record<string, string>> = {
  suggestions: 'Suggestions',
  insights: 'Insights',
  savings: 'Savings',
  compare: 'Compare',
  charts: 'Charts',
  elsewhere: 'Run elsewhere',
  failures: 'Run failures',
  tests: 'Tests',
  guardrails: 'Guardrails',
  finding: 'Findings',
};

/** Pages that draw their own title (the Suggestions list and a suggestion): the frame leaves its title out, so a page has one h1. */
const OWN_TITLE = new Set(['suggestions']);

export function AnalyticsLayout() {
  const { pathname } = useLocation();
  const { days, setDays } = useAnalyticsRange();
  const segment = pathname.split('/')[2] ?? '';
  const sub = segment === '' ? undefined : (SUB_PAGES[segment] ?? segment);
  return (
    <Page>
      {sub ? (
        <Breadcrumbs
          trail={[{ to: '/analytics', label: 'Analytics' }, { label: sub }]}
          back="← Back to {name}"
        />
      ) : null}
      {OWN_TITLE.has(segment) ? null : (
        <PageHeader
          title="Analytics"
          lead={
            sub
              ? `From ${rangeWords(days)}.`
              : `What would make the pool faster, from ${rangeWords(days)}.`
          }
        />
      )}
      <RangeControl<string>
        label="Range for all of Analytics"
        note="Every number and chart on Analytics and its pages follows this range."
        value={String(days)}
        options={ANALYTICS_RANGE_OPTIONS}
        onChange={(v) => {
          const d = parseDays(v);
          if (d !== undefined) setDays(d);
        }}
      />
      <Outlet />
    </Page>
  );
}

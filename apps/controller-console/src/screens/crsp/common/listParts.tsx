// CRSP732 (WP-A), CRSP770: the parts the six list screens share (prototype `reporting11.tsx` small bits): the Live/History tabs,
// the filters of Runs and Jobs in the address, and the one wrapper that draws a list's loading, failed and empty states.
// Everything is a shared part from `@crsp/ui`; the pages pass data and words.
import { Message, useQueryFilters, type FilterDef } from '@crsp/ui';
import { Fragment, useState, type ReactNode } from 'react';
import { usePageCrumbs, type Crumb } from '../../../shell/pageCrumbs';
import { repoShort } from './format';
import { useWhereChoices, type Choice } from './model/lists';
import { PageTabs, type PageTab } from './pageTabs';
import { usePageCrumbs, type Crumb } from '../../../shell/pageCrumbs';
import { TAB_WORDS, WORDS } from './words';

export type { FilterDef };

/** CRSP770 (prototype LOOK227 `HistorySwitch`): Live and History are the page's underlined tab row (the shared
 * `PageTabs`); each tab keeps its own address. Jobs adds its Issues tab (`more`). */
export function HistorySwitch({
  live,
  history,
  label,
  more = [],
}: {
  live: string;
  history: string;
  label: string;
  more?: readonly PageTab[] | undefined;
}) {
  return (
    <PageTabs
      label={label}
      tabs={[
        { id: 'live', label: TAB_WORDS.live, to: live },
        { id: 'history', label: TAB_WORDS.history, to: history },
        ...more,
      ]}
    />
  );
}

/** CRSP770: the top pages of Pool (Repositories, Runs, Jobs) carry no breadcrumb, as the prototype: the title says
 * where you are. The frame's trail is emptied while the page is open. */
export function useNoCrumbs(): void {
  usePageCrumbs(NO_CRUMBS);
}

const NO_CRUMBS: readonly Crumb[] = [];

/** The filters of Runs and Jobs in the address; choosing another machine drops a runner that is not on it. */
export function useListFilters(): [
  Record<string, string>,
  (id: string, v: string) => void,
] {
  return useQueryFilters(
    ['repo', 'machine', 'runner', 'result', 'state', 'q'],
    (n, id, v) => {
      const runner = n.get('runner');
      if (id === 'machine' && v && runner && !n.get('machine')) n.delete('runner');
    },
  );
}

export const repoDef = (repo: string, repos: readonly string[]): FilterDef => ({
  id: 'repo',
  label: WORDS.repo,
  value: repo,
  allLabel: 'Every repository',
  options: repos.map((r) => ({ value: r, label: repoShort(r) })),
});

export const resultDef = (result: string, jobs: boolean): FilterDef => ({
  id: 'result',
  label: WORDS.result,
  kind: 'chips',
  value: result,
  allLabel: 'All',
  options: [
    { value: 'passed', label: 'Passed' },
    { value: 'failed', label: 'Failed' },
    ...(jobs ? [{ value: 'timed out', label: 'Timed out' }] : []),
    { value: 'cancelled', label: 'Cancelled' },
  ],
});

/** The machine and runner boxes (Jobs lists). Runs lists have none: the runs API cannot filter by where a job ran. */
export function useWhereDefs(machine: string, runner: string): FilterDef[] {
  const w = useWhereChoices();
  const runners: Choice[] = w.runners.filter((r) => !machine || r.machine === machine);
  return [
    {
      id: 'machine',
      label: WORDS.machine,
      value: machine,
      allLabel: 'Every machine',
      options: w.machines,
    },
    {
      id: 'runner',
      label: WORDS.runner,
      value: runner,
      allLabel: 'Every runner',
      options: runners,
    },
  ];
}

/** A list that has a state of its own to say (nothing matches, could not load). */
export function Note({ children }: { children: ReactNode }) {
  return <Message tone="note">{children}</Message>;
}

/**
 * Gives a screen its "Try again": the screen is drawn again from the start, so every list it reads is asked again. The
 * list hooks keep their own refresh on events and on a timer; this is only the person's press.
 */
export function Reloadable({
  children,
}: {
  children: (reload: () => void) => ReactNode;
}) {
  const [n, setN] = useState(0);
  return <Fragment key={n}>{children(() => setN((x) => x + 1))}</Fragment>;
}

/** LOOK281 (D521): the ONE State filter of Runs and Jobs, as buttons with counts. A live list passes the counts of
 * Running, Waiting and Failed, a finished list the counts of each result (`history`). `all` is the count with no
 * state chosen. Pages never build their own State buttons. */
export function stateDef(
  value: string,
  all: number,
  counts: readonly { value: string; label: string; count: number }[],
): FilterDef {
  return {
    id: 'state',
    label: WORDS.stateLabel,
    kind: 'chips',
    value,
    allLabel: `${WORDS.stateAll} ${all}`,
    options: counts.map((c) => ({ value: c.value, label: c.label, count: c.count })),
  };
}

export const liveStateDef = (
  value: string,
  n: { all: number; running: number; waiting: number; failed: number },
): FilterDef =>
  stateDef(value, n.all, [
    { value: 'running', label: WORDS.stateRunning, count: n.running },
    { value: 'waiting', label: WORDS.stateWaiting, count: n.waiting },
    { value: 'failed', label: WORDS.stateFailed, count: n.failed },
  ]);

/** The finished lists: the same buttons, by how each one ended. Jobs add Timed out. */
export function doneStateDef(
  value: string,
  rows: readonly { state: string }[],
  jobs: boolean,
): FilterDef {
  const n = (s: string) => rows.filter((r) => r.state === s).length;
  return stateDef(value, rows.length, [
    { value: 'passed', label: WORDS.statePassed, count: n('passed') },
    { value: 'failed', label: WORDS.stateFailed, count: n('failed') },
    ...(jobs
      ? [{ value: 'timed out', label: WORDS.stateTimedOut, count: n('timed out') }]
      : []),
    { value: 'cancelled', label: WORDS.stateCancelled, count: n('cancelled') },
  ]);
}

/** The words of the Full screen button of every live view (LOOK283). */
export const FRAME_WORDS = {
  enter: WORDS.fullScreen,
  exit: WORDS.exitFullScreen,
  filters: WORDS.fullScreenFilters,
};

/** CRSP770: the top pages of Pool (Timeline, Board, History) carry no breadcrumb, as the prototype: the title says
 * where you are. The frame's trail is emptied while the page is open. */
export function useNoCrumbs(): void {
  usePageCrumbs(NO_CRUMBS);
}
const NO_CRUMBS: readonly Crumb[] = [];

/** LOOK314 (D549): a Board has no State chips: one Failed toggle with the count of the red cards (a run or job still going with
 * a failed job, in Running, and one that ended failed, in Done). On shows only the red cards. */
export const boardStateDef = (value: string, red: number): FilterDef => ({
  id: 'state',
  label: WORDS.stateLabel,
  kind: 'toggle',
  // Any other `?state=` on a Board is ignored: everything shows.
  value: value === 'failed' ? 'failed' : '',
  options: [{ value: 'failed', label: WORDS.stateFailed, count: red }],
});

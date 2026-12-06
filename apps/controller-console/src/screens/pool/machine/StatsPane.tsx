// LOOK177: "Job stats", open: the jobs that finished on this machine in 24 hours or 7 days, by result, with the
// averages, the last failure, the top failing jobs and one line for each runner.
import {
  Empty,
  MeterRow,
  Pane,
  Stack,
  Table,
  Text,
  formatPercent,
  type Column,
} from '@crsp/ui';
import { useState } from 'react';
import type { Schemas } from '../../../api/api';
import { Load } from '../../common';
import { StatsSummary, WindowSwitch, useMachineStats } from '../MachineStats';
import {
  WINDOW_WORDS,
  averageWords,
  runnerRowsOf,
  type RunnerStatRow,
  type StatsWindow,
} from '../machineHealth';

const OUTCOMES = [
  ['succeeded', 'Succeeded'],
  ['failed', 'Failed'],
  ['cancelled', 'Cancelled'],
  ['timed_out', 'Timed out'],
  ['over_memory', 'Over memory'],
  ['stopped', 'Stopped by crsp'],
] as const;

const columns: Column<RunnerStatRow>[] = [
  { id: 'runner', header: 'Runner', cell: (r) => r.name },
  { id: 'jobs', header: 'Jobs', cell: (r) => String(r.stats?.counts.total ?? 0) },
  { id: 'ok', header: 'Succeeded', cell: (r) => String(r.stats?.counts.succeeded ?? 0) },
  {
    id: 'bad',
    header: 'Failed or cut short',
    cell: (r) =>
      String(
        (r.stats?.counts.failed ?? 0) +
          (r.stats?.counts.timed_out ?? 0) +
          (r.stats?.counts.over_memory ?? 0),
      ),
  },
  {
    id: 'run',
    header: 'Average run time',
    cell: (r) => averageWords(r.stats?.avg_run_seconds),
  },
  {
    id: 'busy',
    header: 'Busy',
    cell: (r) =>
      r.stats?.busy_pct === undefined ? 'no jobs yet' : formatPercent(r.stats.busy_pct),
  },
];

/** "12 jobs in the last 24 hours, 2 failed, busy 31%". */
export function statsSummary(d: Schemas['MachineJobStats'], window: StatsWindow): string {
  const c = d.machine.counts;
  const busy =
    d.machine.busy_pct === undefined ? '' : `, busy ${formatPercent(d.machine.busy_pct)}`;
  return `${c.total} ${c.total === 1 ? 'job' : 'jobs'} in ${WINDOW_WORDS[window]}, ${c.failed} failed${busy}`;
}

function Body({
  m,
  runners,
  d,
  window,
  setWindow,
}: {
  m: Schemas['Machine'];
  runners: readonly Schemas['Runner'][];
  d: Schemas['MachineJobStats'];
  window: StatsWindow;
  setWindow: (w: StatsWindow) => void;
}) {
  const rows = runnerRowsOf(runners, d);
  return (
    <Stack gap="tight">
      <WindowSwitch value={window} onChange={setWindow} />
      <Text tone="muted">Jobs that finished in {WINDOW_WORDS[window]}.</Text>
      <MeterRow
        meters={OUTCOMES.map(([key, label]) => ({
          key,
          label,
          value: d.machine.counts[key],
          max: Math.max(1, d.machine.counts.total),
          text: `${label} ${d.machine.counts[key]} of ${d.machine.counts.total} jobs`,
          noLevels: true,
        }))}
      />
      <StatsSummary stats={d.machine} machineId={m.id} window={window} />
      {rows.length === 0 ? (
        <Empty title="No runner is on this machine." />
      ) : (
        <Table
          caption="Runners of this machine"
          columns={columns}
          rows={rows}
          rowKey={(r) => r.id}
        />
      )}
    </Stack>
  );
}

export function StatsPane({
  m,
  runners,
}: {
  m: Schemas['Machine'];
  runners: readonly Schemas['Runner'][];
}) {
  const [window, setWindow] = useState<StatsWindow>('24h');
  const stats = useMachineStats(m.id, window);
  const summary =
    stats.result.state === 'ready'
      ? statsSummary(stats.result.data, window)
      : 'Job stats';
  return (
    <Pane title="Job stats" fold={{ summary, open: true }}>
      <Load result={stats.result} what="the job stats" reload={stats.reload}>
        {(d) => (
          <Body m={m} runners={runners} d={d} window={window} setWindow={setWindow} />
        )}
      </Load>
    </Pane>
  );
}

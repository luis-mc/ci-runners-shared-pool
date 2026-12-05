// LOOK140 (D217): Now > Machines is one pool-wide table of every machine, problems first. A row opens the machine page.
import { useNavigate } from 'react-router-dom';
import {
  Page,
  PageHeader,
  Pane,
  Status,
  Table,
  type Column,
  type StatusKind,
} from '@crsp/ui';
import {
  JOBS,
  MACHINES,
  clock,
  jobAt,
  machineLoadAt,
  machineStateAt,
  machineWindowAt,
  type MachineDef,
} from './data';
import { driveRows, problemsOf } from './machine7';
import { Live, MACHINE_KIND } from './pages5';
import { machinePath } from './pool';
import { useSim } from './sim';
import { machineHealthAt, useStore } from './store';

interface MachineRow {
  m: MachineDef;
  state: string;
  kind: StatusKind;
  /** Why it needs a look, or nothing when it is fine. */
  problem: string | undefined;
  busy: number;
  total: number;
  cpu: number | undefined;
  mem: number | undefined;
  diskUsed: number | undefined;
  version: string;
  seen: string;
}

const pctOf = (n: number | undefined) => (n === undefined ? 'no data' : `${n}%`);

/** One row per machine: what the table shows, from the clock and what the machine reports. */
export function machineRows(t: number, s: ReturnType<typeof useStore>): MachineRow[] {
  const rows = MACHINES.map((m): MachineRow => {
    const state = machineStateAt(m, t);
    const h = machineHealthAt(m.id, t, s);
    const load = machineLoadAt(m, t);
    const win = machineWindowAt(m, t);
    const drives = driveRows(h);
    const worst = drives.length
      ? Math.max(
          ...drives.map((d) => Math.round(((d.sizeGb - d.freeGb) / d.sizeGb) * 100)),
        )
      : undefined;
    const issues = problemsOf(m, h);
    const problem =
      state === 'offline'
        ? `Offline since ${clock(win?.from ?? t)}: ${win?.why ?? 'no heartbeat'}.`
        : state === 'draining'
          ? `Draining: ${win?.why ?? 'finishing its jobs'}.`
          : issues[0]?.reason;
    return {
      m,
      state,
      kind: state === 'online' && !problem ? 'ok' : (MACHINE_KIND[state] ?? 'off'),
      problem,
      busy: load.busy,
      total: m.runners.length,
      cpu: state === 'offline' ? undefined : load.cpu,
      mem: state === 'offline' ? undefined : load.memory,
      diskUsed: worst,
      version: h.agent ?? 'unknown',
      seen:
        state === 'offline' || h.reportAge
          ? (h.reportAge ?? clock(win?.from ?? t))
          : 'just now',
    };
  });
  const rank = (r: MachineRow) =>
    r.state === 'offline' ? 0 : r.problem ? 1 : r.state === 'draining' ? 2 : 3;
  return rows.sort((a, b) => rank(a) - rank(b));
}

export function MachinesScreen() {
  const { t } = useSim();
  const s = useStore();
  const nav = useNavigate();
  const rows = machineRows(t, s);
  const needs = rows.filter((r) => r.kind !== 'ok').length;
  const cols: Column<MachineRow>[] = [
    {
      id: 'status',
      header: 'Status',
      cell: (r) => (
        <Status
          kind={r.kind}
          word={r.problem && r.state === 'online' ? 'needs a look' : r.state}
        />
      ),
      sort: (r) => (r.kind === 'ok' ? 1 : 0),
    },
    {
      id: 'name',
      header: 'Machine',
      cell: (r) => <b>{r.m.name}</b>,
      sort: (r) => r.m.name,
      grow: 2,
    },
    {
      id: 'runners',
      header: 'Runners busy',
      cell: (r) => `${r.busy} of ${r.total}`,
      sort: (r) => r.busy,
    },
    {
      id: 'cpu',
      header: 'CPU',
      cell: (r) => pctOf(r.cpu),
      sort: (r) => r.cpu ?? -1,
      secondary: true,
    },
    {
      id: 'mem',
      header: 'Memory',
      cell: (r) => pctOf(r.mem),
      sort: (r) => r.mem ?? -1,
      secondary: true,
    },
    {
      id: 'disk',
      header: 'Disk used',
      cell: (r) => pctOf(r.diskUsed),
      sort: (r) => r.diskUsed ?? -1,
      secondary: true,
    },
    { id: 'version', header: 'Version', cell: (r) => r.version, secondary: true },
    { id: 'seen', header: 'Last seen', cell: (r) => r.seen, secondary: true },
  ];
  const running = JOBS.filter((j) => jobAt(j, t).state === 'running').length;
  return (
    <Page>
      <PageHeader
        title="Machines"
        lead={`${MACHINES.length} machines${needs ? `, ${needs} ${needs === 1 ? 'needs' : 'need'} a look` : ', all taking jobs'}. ${running} jobs run across them now. A row opens the machine.`}
      />
      <Live text={`Live. Load and state update as the machines report (${clock(t)}).`} />
      {rows
        .filter((r) => r.problem)
        .map((r) => (
          <p key={r.m.id} className="p-prob">
            <Status
              kind={r.kind}
              word={r.state === 'online' ? 'needs a look' : r.state}
            />{' '}
            <b>{r.m.name}</b>: {r.problem}
          </p>
        ))}
      <Pane title="All machines" count={rows.length}>
        <Table<MachineRow>
          caption="Every machine of the pool, problems first"
          columns={cols}
          rows={rows}
          rowKey={(r) => r.m.id}
          rowLabel={(r) => `Open ${r.m.name}`}
          onOpen={(r) => void nav(machinePath(r.m.id))}
        />
      </Pane>
    </Page>
  );
}

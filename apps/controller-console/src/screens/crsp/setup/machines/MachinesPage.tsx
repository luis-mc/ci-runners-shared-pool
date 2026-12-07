// CRSP735 (prototype `pool11.MachinesScreen`): Setup > Machines. The numbers of the pool as tiles, then one table of
// every machine, problems first: its state, name, slots busy, the load bars (CPU, Memory, Disk used; only here, D327),
// system, version and when it was last seen. A row opens its runners. The console's list stays: search and filters,
// the ticks with Pause, Resume and Remove (CRSP712), Add a machine, and the pool size of each machine.
import {
  Button,
  Empty,
  FilterBar,
  Message,
  Meter,
  Page,
  PageHeader,
  Pane,
  StatGrid,
  StatTile,
  Table,
  TextLink,
  formatAgo,
  useNow,
  useQueryFilters,
  type Column,
} from '@crsp/ui';
import { useNavigate } from 'react-router-dom';
import { unwrap, useClient, type Schemas } from '../../../../api/api';
import { useLoad } from '../../../../api/hooks';
import { useMachines } from '../../../../api/machines';
import { useSession } from '../../../../auth/session';
import { useVersion } from '../../../../live/LiveProvider';
import { Load } from '../../../common';
import { useMachineBulk } from '../../../machines/MachineBulk';
import { poolText } from '../../../machines/Machines';
import { machinesLead } from '../../../pool/machineProblems';
import {
  LoadCell,
  MachineStatusCell,
  OS_WORD,
  average,
  machineRows,
  systemText,
  type MachineRow,
} from '../../common/machines';
import { MACHINE_ADD_PATH, machinePath, runnerPath } from '../../common/links';
import { WORDS } from '../../common/words';

type Runner = Schemas['Runner'];

const STATES = [
  { value: 'active', label: 'Online' },
  { value: 'draining', label: 'Finishing jobs' },
  { value: 'drained', label: 'Paused' },
] as const;

/** A machine is under Online when it is connected and takes part in the pool; an offline one is under no state chip. */
const inState = (m: Schemas['Machine'], state: string): boolean =>
  state === 'active' ? m.state === 'active' && m.online : m.state === state;

/** The runners of one machine, in the row that opens. */
function RunnerLines({ row }: { row: MachineRow }) {
  const cols: Column<Runner>[] = [
    {
      id: 'name',
      header: WORDS.runner,
      cell: (r) => <TextLink to={runnerPath(r.id)}>{r.name}</TextLink>,
      sort: (r) => r.name,
    },
    { id: 'state', header: 'State', cell: (r) => r.state, sort: (r) => r.state },
    {
      id: 'job',
      header: 'Running',
      cell: (r) => r.current_job?.job_name ?? 'nothing',
    },
  ];
  return row.runners.length === 0 ? (
    <Message tone="note">{`No runner is on ${row.m.name}.`}</Message>
  ) : (
    <Table
      caption={`Runners of ${row.m.name}`}
      columns={cols}
      rows={row.runners}
      rowKey={(r) => r.id}
      rowLabel={(r) => r.name}
    />
  );
}

export function MachinesPage() {
  const session = useSession();
  const client = useClient();
  const now = useNow();
  const v = useVersion('machines');
  const { result, reload } = useMachines();
  const runners = useLoad(() => unwrap(client.GET('/api/v1/runners')), [client, v]);
  const items = result.state === 'ready' ? result.data.items : [];
  const bulk = useMachineBulk(items, reload);
  const [fv, setFv] = useQueryFilters(['q', 'state', 'os'], (next, id) => {
    // Clear search and filter: one change drops all three (each change reads the address as it was).
    if (id === 'clear') for (const k of ['q', 'state', 'os']) next.delete(k);
  });
  const q = (fv.q ?? '').trim().toLowerCase();
  const state = fv.state ?? '';
  const os = fv.os ?? '';
  const admin = session.can('admin');
  const navigate = useNavigate();
  const add = (
    <Button
      kind="primary"
      disabled={!admin}
      reason={admin ? undefined : session.whyNot('admin')}
      onPress={() => void navigate(MACHINE_ADD_PATH)}
    >
      Add a machine
    </Button>
  );
  return (
    <Page>
      {result.state === 'ready' ? null : <PageHeader title="Machines" />}
      <Load result={result} what="machines" reload={reload}>
        {(data) => {
          const all = machineRows(
            data.items,
            runners.result.state === 'ready' ? runners.result.data.items : [],
          );
          const rows = all.filter(
            (r) =>
              (!state || inState(r.m, state)) &&
              (!os || r.m.os === os) &&
              r.m.name.toLowerCase().includes(q),
          );
          const online = all.filter((r) => r.m.online).length;
          const busy = all.reduce((n, r) => n + r.m.slots_used, 0);
          const slots = all.reduce((n, r) => n + r.m.settings.job_slots, 0);
          const columns: Column<MachineRow>[] = [
            {
              id: 'status',
              header: WORDS.status,
              cell: (r) => <MachineStatusCell m={r.m} />,
              sort: (r) => (r.kind === 'ok' ? 1 : 0),
              line: 1,
            },
            {
              id: 'name',
              header: WORDS.machine,
              grow: 2,
              cell: (r) => <TextLink to={machinePath(r.m.id)}>{r.m.name}</TextLink>,
              sort: (r) => r.m.name,
              line: 1,
            },
            {
              id: 'slots',
              header: 'Slots busy',
              cell: (r) => (
                <Meter
                  label={`Slots busy on ${r.m.name}`}
                  value={r.m.slots_used}
                  max={r.m.settings.job_slots}
                  cells={Math.min(6, r.m.settings.job_slots)}
                  text={`${r.m.slots_used} of ${r.m.settings.job_slots}`}
                  warnAt={101}
                />
              ),
              sort: (r) => r.m.slots_used,
              line: 1,
            },
            {
              id: 'cpu',
              header: 'CPU',
              cell: (r) => <LoadCell label={`CPU of ${r.m.name}`} value={r.cpu} />,
              sort: (r) => r.cpu ?? -1,
              secondary: true,
            },
            {
              id: 'mem',
              header: 'Memory',
              cell: (r) => <LoadCell label={`Memory of ${r.m.name}`} value={r.mem} />,
              sort: (r) => r.mem ?? -1,
              secondary: true,
            },
            {
              id: 'disk',
              header: 'Disk used',
              cell: (r) => (
                <LoadCell label={`Disk used on ${r.m.name}`} value={r.disk} warnAt={80} />
              ),
              sort: (r) => r.disk ?? -1,
              secondary: true,
            },
            {
              id: 'system',
              header: 'System',
              cell: (r) => systemText(r.m),
              sort: (r) => r.m.os,
              secondary: true,
            },
            {
              id: 'pool',
              header: 'Pool size',
              cell: (r) => poolText(r.m),
              secondary: true,
            },
            {
              id: 'version',
              header: 'Version',
              cell: (r) => r.m.agent_version ?? 'unknown',
              secondary: true,
            },
            {
              id: 'seen',
              header: 'Last seen',
              cell: (r) => formatAgo(r.m.last_seen_at, now),
              sort: (r) => new Date(r.m.last_seen_at).getTime(),
              line: 2,
            },
          ];
          return (
            <>
              <PageHeader
                title="Machines"
                lead={`${machinesLead(data.items.length ? all.map((r) => r.m) : [])} A name opens the machine; a row opens its runners.`}
                cli="crsp machine list"
              />
              {data.items.length === 0 ? null : (
                <StatGrid>
                  <StatTile
                    label="Machines online"
                    value={`${online} of ${all.length}`}
                    tone={online === all.length ? 'ok' : 'warn'}
                  />
                  <StatTile
                    label="Slots busy"
                    value={`${busy} of ${slots}`}
                    tone="info"
                  />
                  <StatTile
                    label="CPU on average"
                    value={String(average(all.map((r) => r.cpu)))}
                    unit="%"
                  />
                  <StatTile
                    label="Memory on average"
                    value={String(average(all.map((r) => r.mem)))}
                    unit="%"
                  />
                  <StatTile
                    label="Disk used, the fullest"
                    value={String(Math.max(0, ...all.map((r) => r.disk ?? 0)))}
                    unit="%"
                  />
                </StatGrid>
              )}
              {bulk.notices}
              {data.items.length === 0 ? (
                <Pane title="Machines">
                  <Empty title="No machines yet. Use Add a machine below to start." />
                </Pane>
              ) : (
                <>
                  <FilterBar
                    label="All machines"
                    search={{
                      value: fv.q ?? '',
                      onChange: (x) => setFv('q', x),
                      label: 'Search machines',
                    }}
                    filters={[
                      {
                        id: 'state',
                        label: 'State',
                        kind: 'chips',
                        allLabel: 'All',
                        value: state,
                        options: STATES,
                      },
                      {
                        id: 'os',
                        label: 'System',
                        allLabel: 'Every system',
                        value: os,
                        options: (['windows', 'macos', 'linux'] as const).map((o) => ({
                          value: o,
                          label: OS_WORD[o] ?? o,
                        })),
                      },
                    ]}
                    onChange={setFv}
                    count={`${rows.length} ${rows.length === 1 ? 'machine' : 'machines'}`}
                    extra={
                      <>
                        <Button onPress={() => bulk.pick(rows.map((r) => r.m.id))}>
                          {`Select all ${rows.length}`}
                        </Button>
                        <Button
                          onPress={() => bulk.pick([])}
                          disabled={bulk.picked.size === 0}
                          title="Nothing is selected."
                        >
                          Clear
                        </Button>
                      </>
                    }
                  />
                  <Pane title="All machines" count={all.length}>
                    {rows.length === 0 ? (
                      <Message
                        tone="note"
                        action={
                          <Button
                            onPress={() => {
                              setFv('clear', '');
                            }}
                          >
                            Clear search and filter
                          </Button>
                        }
                      >
                        {`${all.length} machines are hidden by the search and the filters. Clear them to see all.`}
                      </Message>
                    ) : (
                      <Table<MachineRow>
                        caption="Every machine of the pool, problems first"
                        columns={columns}
                        rows={rows}
                        rowKey={(r) => r.m.id}
                        rowLabel={(r) => r.m.name}
                        fold="lines"
                        selected={bulk.picked}
                        onToggle={bulk.toggle}
                        toggleLabel={(r) => `Select ${r.m.name}`}
                        detail={{
                          label: 'Runners',
                          rowOpen: true,
                          render: (r) => <RunnerLines row={r} />,
                        }}
                      />
                    )}
                  </Pane>
                  {all.some((r) => r.problem) ? (
                    <Pane
                      title="Machine setup issues"
                      count={all.filter((r) => r.problem).length}
                    >
                      <ul className="ds-plain-list">
                        {all
                          .filter((r) => r.problem)
                          .map((r) => (
                            <li key={r.m.id}>
                              <TextLink to={machinePath(r.m.id)}>{r.m.name}</TextLink>
                              {`: ${r.problem}`}
                            </li>
                          ))}
                      </ul>
                    </Pane>
                  ) : null}
                </>
              )}
              {bulk.dialogs}
              {bulk.bar(add)}
            </>
          );
        }}
      </Load>
    </Page>
  );
}

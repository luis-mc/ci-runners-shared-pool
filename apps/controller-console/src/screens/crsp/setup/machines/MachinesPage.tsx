// CRSP767 (prototype `pool11.MachinesScreen`): Setup > Machines. One title line (`Machines  5 machines · 0 need a look
// ● live`), three tabs each at its own address (List, Default settings, Issues N) and no stat cards. The List tab is the
// filter row (System chips, Size, Type, count) and one table of every machine, problems first: Status, Machine, System,
// Slots busy, CPU, Memory, Disk used (whole percents), Version, Last seen. A row opens its runners. The bottom bar holds
// Agent installers and Add a machine. Pause, Resume and Remove are on the machine's own page (the row ticks are gone).
import {
  ActionBar,
  Button,
  FilterBar,
  Message,
  Meter,
  Page,
  PageHeader,
  Pane,
  Table,
  Tag,
  TextLink,
  formatAgo,
  formatTime,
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
import {
  LoadCell,
  MachineStatusCell,
  OS_WORD,
  machineRows,
  type MachineRow,
} from '../../common/machines';
import {
  MACHINES_DEFAULTS_PATH,
  MACHINES_ISSUES_PATH,
  MACHINES_PATH,
  MACHINE_ADD_PATH,
  machinePath,
  runnerPath,
} from '../../common/links';
import { PageTabs, usePageTab, type PageTab } from '../../common/PageTabs';
import { WORDS } from '../../common/words';
import { MachineDefaults } from './MachineDefaults';
import { MachineIssues, machineIssues } from './MachineIssues';

type Runner = Schemas['Runner'];
type Machine = Schemas['Machine'];

/** Where the agent installers are (Settings keeps the page). */
const INSTALLERS_PATH = '/settings/agent-installers';

const GIB = 2 ** 30;
type Size = 'small' | 'medium' | 'large';
/** The memory classes of a machine, as the prototype's Size filter (small under 16 GB, large from 64 GB). */
export const SIZE_WORD: Record<Size, string> = {
  small: 'Small (under 16 GB)',
  medium: 'Medium (16 to 63 GB)',
  large: 'Large (64 GB and more)',
};
export const sizeOf = (m: Machine): Size | undefined => {
  const bytes = m.facts?.memory_bytes;
  if (!bytes) return undefined;
  const gb = bytes / GIB;
  return gb < 16 ? 'small' : gb < 64 ? 'medium' : 'large';
};

type Kind = 'docker' | 'tart' | 'host' | 'vm';
/** What a runner runs in, as the prototype's Type filter. */
export const KIND_WORD: Record<Kind, string> = {
  docker: 'Docker containers',
  tart: 'Tart VMs',
  host: 'Host runners',
  vm: 'Other virtual machines',
};
export const kindOf = (backend: Runner['backend']): Kind =>
  backend === 'docker' || backend === 'podman' || backend === 'nerdctl'
    ? 'docker'
    : backend === 'tart'
      ? 'tart'
      : backend === 'persistent'
        ? 'host'
        : 'vm';

/** The System tag: the system, with the containers' system when Docker Desktop runs another one. */
const systemTag = (m: Machine): string =>
  m.container_os && m.container_os !== m.os
    ? `${OS_WORD[m.os] ?? m.os}, ${OS_WORD[m.container_os] ?? m.container_os} containers`
    : (OS_WORD[m.os] ?? m.os);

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
  const client = useClient();
  const now = useNow();
  const session = useSession();
  const v = useVersion('machines');
  const dv = useVersion('doctor');
  const { result, reload } = useMachines();
  const runners = useLoad(() => unwrap(client.GET('/api/v1/runners')), [client, v]);
  // The Doctor's findings feed the Issues tab; a viewer or a failed read leaves the controller's own flags.
  const findings = useLoad(
    () => unwrap(client.GET('/api/v1/doctor/findings', { params: { query: {} } })),
    [client, dv],
  );
  const [fv, setFv] = useQueryFilters(['os', 'size', 'type']);
  const os = fv.os ?? '';
  const size = fv.size ?? '';
  const type = fv.type ?? '';
  const navigate = useNavigate();
  const items = result.state === 'ready' ? result.data.items : [];
  const issues = machineIssues(
    findings.result.state === 'ready' ? findings.result.data.items : undefined,
    items,
  );
  const tabs: PageTab[] = [
    { id: 'list', label: 'List', to: MACHINES_PATH },
    { id: 'defaults', label: 'Default settings', to: MACHINES_DEFAULTS_PATH },
    {
      id: 'issues',
      label: issues.count > 0 ? `Issues ${issues.count}` : 'Issues',
      to: MACHINES_ISSUES_PATH,
      tone: issues.count > 0 ? 'problem' : undefined,
    },
  ];
  const tab = usePageTab(tabs);
  const at = formatTime(now);
  return (
    <Page>
      <PageHeader
        title="Machines"
        {...(result.state === 'ready'
          ? {
              facts: [
                { count: items.length, word: 'machine', plural: 'machines' },
                {
                  count: items.filter(
                    (m) => !m.online || m.state === 'draining' || m.problem !== undefined,
                  ).length,
                  word: 'needs a look',
                  plural: 'need a look',
                  tone: 'warning' as const,
                },
              ],
            }
          : {})}
        live={{
          at,
          text: `Live. Load and state update as the machines report (${at}).`,
        }}
      />
      <PageTabs label="Machines sections" tabs={tabs} />
      <Load result={result} what="machines" reload={reload}>
        {(data) => {
          if (tab === 'defaults')
            return <MachineDefaults machines={data.items} reloadMachines={reload} />;
          if (tab === 'issues')
            return (
              <MachineIssues
                issues={issues}
                admin={session.can('admin')}
                reload={() => {
                  findings.reload();
                  reload();
                }}
              />
            );
          const all = machineRows(
            data.items,
            runners.result.state === 'ready' ? runners.result.data.items : [],
          );
          const rows = all.filter(
            (r) =>
              (!os || r.m.os === os) &&
              (!size || sizeOf(r.m) === size) &&
              (!type || r.runners.some((x) => kindOf(x.backend) === type)),
          );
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
              id: 'system',
              header: 'System',
              cell: (r) => <Tag>{systemTag(r.m)}</Tag>,
              sort: (r) => r.m.os,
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
              <FilterBar
                label="All machines"
                filters={[
                  {
                    id: 'os',
                    label: 'System',
                    kind: 'chips',
                    allLabel: 'Every system',
                    value: os,
                    options: (['windows', 'macos', 'linux'] as const).map((o) => ({
                      value: o,
                      label: OS_WORD[o] ?? o,
                    })),
                  },
                  {
                    id: 'size',
                    label: 'Size',
                    allLabel: 'Every size',
                    value: size,
                    options: (['small', 'medium', 'large'] as const).map((o) => ({
                      value: o,
                      label: SIZE_WORD[o],
                    })),
                  },
                  {
                    id: 'type',
                    label: 'Type',
                    allLabel: 'Every type',
                    value: type,
                    options: (['docker', 'tart', 'host', 'vm'] as const).map((o) => ({
                      value: o,
                      label: KIND_WORD[o],
                    })),
                  },
                ]}
                onChange={setFv}
                count={`${rows.length} ${rows.length === 1 ? 'machine' : 'machines'}`}
              />
              <Pane title="All machines" count={rows.length}>
                {rows.length === 0 ? (
                  <Message tone="note">
                    {all.length === 0
                      ? 'No machines yet. Use Add a machine below to start.'
                      : 'No machine matches. Choose Every system, size or type.'}
                  </Message>
                ) : (
                  <Table<MachineRow>
                    caption="Every machine of the pool, problems first"
                    columns={columns}
                    rows={rows}
                    rowKey={(r) => r.m.id}
                    rowLabel={(r) => r.m.name}
                    fold="lines"
                    detail={{
                      label: 'Runners',
                      rowOpen: true,
                      render: (r) => <RunnerLines row={r} />,
                    }}
                  />
                )}
              </Pane>
              <ActionBar
                label="Machines"
                primary={
                  <Button
                    kind="primary"
                    disabled={!session.can('admin')}
                    reason={session.whyNot('admin')}
                    onPress={() => void navigate(MACHINE_ADD_PATH)}
                  >
                    Add a machine
                  </Button>
                }
                secondary={
                  <Button onPress={() => void navigate(INSTALLERS_PATH)}>
                    Agent installers
                  </Button>
                }
              />
            </>
          );
        }}
      </Load>
    </Page>
  );
}

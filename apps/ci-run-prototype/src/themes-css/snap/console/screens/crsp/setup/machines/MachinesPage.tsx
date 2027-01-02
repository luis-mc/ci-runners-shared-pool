// CRSP767 (prototype `pool11.MachinesScreen`): Setup > Machines. One title line (`Machines  5 machines · 0 need a look`),
// three tabs each at its own address (List, Default settings, Issues N) and no stat cards. The List tab is the
// filter row (System chips, Size, Type, count) and one table of every machine, problems first: Status, Machine, System,
// Version, Last seen and its runners (LOOK336, LOOK339: no Disk used). LOOK331: the filters sit in the Pool views' frame (ViewFrame). LOOK327 (owner): no live line, no Slots busy,
// CPU or Memory column, no busy or idle word; Setup is the pool's management, the Pool section shows what runs. The bottom bar holds
// Add a machine, and Add this PC to the pool when the controller's own PC is out of the pool (D681); the agent installers
// show only as a notice when one is missing (D682). Pause, Resume and Remove are on the machine's own page (the row ticks are gone).
import {
  ActionBar,
  Button,
  FilterBar,
  Message,
  Page,
  PageHeader,
  ViewFrame,
  type FilterDef,
  Table,
  Stack,
  Text,
  Tag,
  TextLink,
  formatAgo,
  useNow,
  useQueryFilters,
  type Column,
} from '@snap/ui';
import { useNavigate } from 'react-router-dom';
import { unwrap, useClient, type Schemas } from '../../../../api/api';
import { useLoad } from '../../../../api/hooks';
import { useMachines } from '../../../../api/machines';
import { useSession } from '../../../../auth/session';
import { useVersion } from '../../../../live/LiveProvider';
import { Load } from '../../../common';
import { MODEL_WORDS, type System } from '../../../runnermodel/words';
import {
  MachineStatusCell,
  OS_WORD,
  budgetCell,
  machineRows,
  type MachineRow,
} from '../../common/machines';
import {
  MACHINES_DEFAULTS_PATH,
  MACHINES_ISSUES_PATH,
  MACHINES_PATH,
  MACHINE_ADD_PATH,
  machinePath,
} from '../../common/links';
import { FRAME_WORDS } from '../../common/listParts';
import { PageTabs, issuesLabel, usePageTab, type PageTab } from '../../common/pageTabs';
import { WORDS } from '../../common/words';
import { AgentInstallersNotice } from '../../../settings/installerStatus';
import { MachineDefaults } from './MachineDefaults';
import { useMachineRules } from './MachineComponents';
import { MachineIssues, machineIssues } from './MachineIssues';

type Machine = Schemas['Machine'];

const GIB = 2 ** 30;
type Size = 'small' | 'medium' | 'large';
/** The memory classes of a machine, as the Memory filter (D661: under 16 GB to 64 GB and more). */
export const SIZE_WORD: Record<Size, string> = {
  small: 'Under 16 GB',
  medium: '16 to 63 GB',
  large: '64 GB and more',
};
export const sizeOf = (m: Machine): Size | undefined => {
  const bytes = m.facts?.memory_bytes;
  if (!bytes) return undefined;
  const gb = bytes / GIB;
  return gb < 16 ? 'small' : gb < 64 ? 'medium' : 'large';
};

/** The System tag: the system, with the containers' system when Docker Desktop runs another one. */
const systemTag = (m: Machine): string =>
  m.container_os && m.container_os !== m.os
    ? `${OS_WORD[m.os] ?? m.os}, ${OS_WORD[m.container_os] ?? m.container_os} containers`
    : (OS_WORD[m.os] ?? m.os);

/** LOOK372 (D651): one short line per system the machine runs: Linux in fresh containers, the rest on persistent runners. */
function JobsLines({ row }: { row: MachineRow }) {
  const m = row.m;
  const docker = m.backends.some((b) => b.name === 'docker' && b.usable && b.allowed);
  const systems: System[] =
    m.os === 'linux'
      ? ['linux']
      : m.container_os === 'linux' && docker
        ? ['linux', m.os]
        : [m.os];
  return (
    <Stack gap="tight">
      <Text>
        {systems.map((os, i) => {
          const kept = row.runners.filter((r) => r.os === os);
          const fresh = os === 'linux' && docker;
          return (
            <span key={os}>
              {i > 0 ? '; ' : ''}
              {fresh
                ? MODEL_WORDS.listFresh(os)
                : kept.length === 0
                  ? MODEL_WORDS.listNoKept(os)
                  : kept.every((r) => r.backend === 'tart')
                    ? MODEL_WORDS.listFreshVms(os, kept.length)
                    : MODEL_WORDS.listKept(os, kept.length)}
            </span>
          );
        })}
      </Text>
    </Stack>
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
  const [fv, setFv] = useQueryFilters(['os', 'memory']);
  const os = fv.os ?? '';
  const size = fv.memory ?? '';
  const navigate = useNavigate();
  // D681: when the controller's own PC left the pool, the bar offers it back (an older controller has no answer: no button).
  const thisPcLoad = useLoad(
    () => unwrap(client.GET('/api/v1/this-pc')).catch(() => undefined),
    [client, v],
  );
  const thisPc = thisPcLoad.result.state === 'ready' ? thisPcLoad.result.data : undefined;
  const items = result.state === 'ready' ? result.data.items : [];
  // CRSP839 (D827): the same rules the machine page reads, so the list and the page count the same components.
  const rules = useMachineRules(
    items,
    runners.result.state === 'ready' ? runners.result.data.items : [],
  );
  const issues = machineIssues(
    findings.result.state === 'ready' ? findings.result.data.items : undefined,
    items,
    runners.result.state === 'ready' ? runners.result.data.items : [],
    rules,
  );
  const tabs: PageTab[] = [
    { id: 'list', label: 'List', to: MACHINES_PATH },
    { id: 'defaults', label: 'Default settings', to: MACHINES_DEFAULTS_PATH },
    {
      id: 'issues',
      label: issuesLabel(issues.count),
      to: MACHINES_ISSUES_PATH,
      tone: issues.count > 0 ? 'problem' : undefined,
    },
  ];
  const tab = usePageTab(tabs);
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
            (r) => (!os || r.m.os === os) && (!size || sizeOf(r.m) === size),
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
            {
              id: 'jobs',
              header: MODEL_WORDS.colJobsRun,
              grow: 3,
              cell: (r) => <JobsLines row={r} />,
              line: 3,
            },
            {
              id: 'budget',
              header: MODEL_WORDS.colBudget,
              cell: (r) => budgetCell(r.m),
              line: 2,
            },
          ];
          const defs: FilterDef[] = [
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
              id: 'memory',
              label: 'Memory',
              allLabel: 'Every memory',
              value: size,
              options: (['small', 'medium', 'large'] as const).map((o) => ({
                value: o,
                label: SIZE_WORD[o],
              })),
            },
          ];
          return (
            <>
              <AgentInstallersNotice />
              <ViewFrame
                fullScreen={false}
                title="All machines"
                count={rows.length}
                filters={defs}
                words={FRAME_WORDS}
                controls={
                  <FilterBar
                    label="All machines"
                    filters={defs}
                    onChange={setFv}
                    fold={false}
                    count={`${rows.length} ${rows.length === 1 ? 'machine' : 'machines'}`}
                  />
                }
              >
                {rows.length === 0 ? (
                  <Message tone="note">
                    {all.length === 0
                      ? 'No machines yet. Use Add a machine below to start.'
                      : 'No machine matches. Choose Every system or memory.'}
                  </Message>
                ) : (
                  <Table<MachineRow>
                    caption="Every machine of the pool, problems first"
                    columns={columns}
                    rows={rows}
                    rowKey={(r) => r.m.id}
                    rowLabel={(r) => r.m.name}
                    fold="lines"
                  />
                )}
              </ViewFrame>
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
                  thisPc && !thisPc.in_pool && thisPc.can_add ? (
                    <Button
                      disabled={!session.can('admin')}
                      reason={session.whyNot('admin')}
                      onPress={() => void navigate(MACHINE_ADD_PATH)}
                    >
                      Add this PC to the pool
                    </Button>
                  ) : undefined
                }
              />
            </>
          );
        }}
      </Load>
    </Page>
  );
}

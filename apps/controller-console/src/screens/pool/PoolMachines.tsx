// Pool > Machines (LOOK168, port P17): one sortable table of every machine, problems first. A machine with a problem
// has its "needs a look" line above the table; a row opens the machine page. It only shows: machines change in Setup.
import {
  Empty,
  LiveText,
  Pane,
  Stack,
  Status,
  Strong,
  Table,
  Text,
  TextLink,
  formatAgo,
  useNow,
  type Column,
} from '@crsp/ui';
import { useNavigate } from 'react-router-dom';
import type { Schemas } from '../../api/api';
import { useMachines } from '../../api/machines';
import { useLiveState } from '../../live/LiveProvider';
import { Load } from '../common';
import { withLiveLoad } from '../overview/Overview';
import {
  machineKind,
  machineProblem,
  machinesLead,
  machineWord,
  percentWords,
  slotsWords,
  sortMachines,
} from './machineProblems';

type Machine = Schemas['Machine'];

const columns = (now: number): Column<Machine>[] => [
  {
    id: 'status',
    header: 'Status',
    cell: (m) => <Status kind={machineKind(m)} word={machineWord(m)} />,
    sort: (m) => (machineKind(m) === 'ok' ? 1 : 0),
  },
  {
    id: 'name',
    header: 'Machine',
    cell: (m) => (
      <TextLink to={`/pool/machines/${m.id}`}>
        <Strong>{m.name}</Strong>
      </TextLink>
    ),
    sort: (m) => m.name,
    grow: 2,
  },
  {
    id: 'slots',
    header: 'Slots busy',
    cell: (m) => slotsWords(m),
    sort: (m) => m.slots_used,
  },
  {
    id: 'cpu',
    header: 'CPU',
    cell: (m) =>
      percentWords(m.online ? m.load?.cpu_pct : undefined, m.load?.cpu_known ?? false),
    sort: (m) => (m.online ? (m.load?.cpu_pct ?? -1) : -1),
    secondary: true,
  },
  {
    id: 'memory',
    header: 'Memory',
    cell: (m) =>
      percentWords(
        m.online ? m.load?.memory_pct : undefined,
        m.load?.memory_known ?? false,
      ),
    sort: (m) => (m.online ? (m.load?.memory_pct ?? -1) : -1),
    secondary: true,
  },
  {
    id: 'disk',
    header: 'Disk used',
    cell: (m) => percentWords(m.worst_disk_used_pct),
    sort: (m) => m.worst_disk_used_pct ?? -1,
    secondary: true,
  },
  {
    id: 'version',
    header: 'Version',
    cell: (m) => m.agent_version ?? 'unknown',
    secondary: true,
  },
  {
    id: 'seen',
    header: 'Last seen',
    cell: (m) => formatAgo(m.last_seen_at, now),
    sort: (m) => new Date(m.last_seen_at).getTime(),
    secondary: true,
  },
];

export function PoolMachines() {
  const machines = useMachines();
  const live = useLiveState();
  const navigate = useNavigate();
  const now = useNow();
  return (
    <Load result={machines.result} what="machines" reload={machines.reload}>
      {(d) => {
        if (d.items.length === 0) return <Empty title="No machine is in the pool yet." />;
        const rows = sortMachines(d.items.map((m) => withLiveLoad(m, live.overview)));
        const running = live.overview?.running.length;
        const problems = rows.flatMap((m) => {
          const p = machineProblem(m);
          return p ? [{ m, p }] : [];
        });
        return (
          <Stack gap="section">
            <LiveText
              text={`${machinesLead(rows)}${running === undefined ? '' : ` ${running} ${running === 1 ? 'job runs' : 'jobs run'} across them now.`} A row opens the machine.`}
            />
            {problems.length > 0 ? (
              <Stack gap="tight">
                {problems.map(({ m, p }) => (
                  <Text key={m.id}>
                    <Status kind={machineKind(m)} word={machineWord(m)} />{' '}
                    <Strong>{m.name}</Strong>: {p.reason}
                  </Text>
                ))}
              </Stack>
            ) : null}
            <Pane title="All machines" count={rows.length}>
              <Table
                caption="Every machine of the pool, problems first"
                columns={columns(now)}
                rows={rows}
                rowKey={(m) => m.id}
                rowLabel={(m) => `Open ${m.name}`}
                onOpen={(m) => void navigate(`/pool/machines/${m.id}`)}
              />
            </Pane>
          </Stack>
        );
      }}
    </Load>
  );
}

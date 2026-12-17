// Machines (web-console 4.4, R5.22): list, detail, budget, slots, drain, resume, remove.
import { BUDGET_WORDS } from '../budgetWords';
import { budgetCell } from '../crsp/common/machines';
import { HelpTerm } from '../help/HelpTerm';
import {
  Button,
  Card,
  CardGrid,
  LevelBar,
  MeterList,
  LinkButton,
  Chips,
  Empty,
  Facts,
  Message,
  Page,
  PageHeader,
  Pane,
  ListToolbar,
  SearchBar,
  Section,
  Stack,
  Status,
  Table,
  Text,
  TextLink,
  type Column,
  useMachineCardForm,
  useMachineListForm,
} from '@snap/ui';
import { useEffect, useState, type ReactNode } from 'react';
import {
  Navigate,
  useLocation,
  useNavigate,
  useParams,
  useSearchParams,
} from 'react-router-dom';
import { unwrap, useClient, type Schemas } from '../../api/api';
import { useCommand, useLoad } from '../../api/hooks';
import { useMachines } from '../../api/machines';
import { type System } from '../runnermodel/words';
import { useSession } from '../../auth/session';
import { useVersion } from '../../live/LiveProvider';
import { Load } from '../common';
import { machineStatus } from '../pool/poolShared';
import { unitStatus } from '../pool/poolPanes';
import {
  MACHINE_ADD_PATH,
  machinePath,
  machineReadyPath,
  machineSpotPath,
} from '../crsp/common/paths';
import { useMachineBulk } from './MachineBulk';
import { MachineUptimeSection } from './MachineUptime';

import { MachineRunners } from '../runners/MachineRunners';
import { MachineReady } from './MachineReady';
import { PolicyStatus } from './MachinePolicy';
import { RecoverySection } from './Recovery';

type Machine = Schemas['Machine'];

const STATES = [
  { value: 'active', label: 'Online' },
  { value: 'draining', label: 'Finishing jobs' },
  { value: 'drained', label: 'Paused' },
] as const;

/** The pool of a machine in one cell: "6 CPU / 9 GiB", or "not set" until the owner sizes it (machines R5.58). */
export function poolText(m: Machine): string {
  const cpus = m.settings.pool_cpus ?? 0;
  const gib = m.settings.pool_memory_gib ?? 0;
  return cpus > 0 && gib > 0 ? `${cpus} CPU / ${Number(gib.toFixed(1))} GiB` : 'not set';
}

/** One "pool size" card per machine (LOOK64): CPU and memory in the pool against what the machine has. */
/** The CPU and memory bars of a machine's pool, and the plain words when a bar cannot be drawn. */
function poolMeters(m: Machine) {
  const cpus = m.settings.pool_cpus ?? 0;
  const gib = m.settings.pool_memory_gib ?? 0;
  const cores = m.facts?.cores;
  const total = m.facts?.memory_bytes ? m.facts.memory_bytes / 2 ** 30 : undefined;
  const cpuBar =
    cpus > 0 && cores ? (
      <LevelBar
        label="CPU in the pool"
        value={cpus}
        max={cores}
        text={`${cpus} of ${cores} CPU`}
      />
    ) : null;
  const memBar =
    gib > 0 && total ? (
      <LevelBar
        label="Memory in the pool"
        value={gib}
        max={Number(total.toFixed(1))}
        text={`${Number(gib.toFixed(1))} of ${Number(total.toFixed(1))} GiB`}
      />
    ) : null;
  return (
    <>
      {cpuBar || memBar ? (
        <MeterList>
          {cpuBar}
          {memBar}
        </MeterList>
      ) : null}
      {cpuBar ? null : (
        <Text>{`CPU in the pool: ${cpus > 0 ? `${cpus} CPU` : 'not set'}`}</Text>
      )}
      {memBar ? null : (
        <Text>{`Memory in the pool: ${gib > 0 ? `${Number(gib.toFixed(1))} GiB` : 'not set'}`}</Text>
      )}
    </>
  );
}

export function PoolSizeCard({ m }: { m: Machine }) {
  return (
    <Card title={`${m.name}: pool size`}>
      <Stack>
        {poolMeters(m)}
        <LinkButton to={machineSpotPath(m.id, 'share')}>Change the pool size</LinkButton>
      </Stack>
    </Card>
  );
}

export { canPauseMachine, canRemoveMachine, canResumeMachine } from './MachineBulk';

const capital = (w: string) => w.charAt(0).toUpperCase() + w.slice(1);

/** A machine is under Online when it is connected and takes part in the pool; an offline one is under no state chip. */
function inState(m: Machine, state: string): boolean {
  return state === 'active' ? m.state === 'active' && m.online : m.state === state;
}

/** `more` is a pane the page adds right under the list (Setup > Pool: the ways in to runners and sizes). */
export function MachinesList({ more }: { more?: ReactNode } = {}) {
  const navigate = useNavigate();
  const { result, reload } = useMachines();
  const [q, setQ] = useState('');
  const [state, setState] = useState<'' | 'active' | 'draining' | 'drained'>('');
  const bulk = useMachineBulk(result.state === 'ready' ? result.data.items : [], reload);
  // Mission Control (CRSP534): the list draws every machine as a unit row: its state with the second line, the action
  // in a column of its own and no pool size cards under the list.
  const unit = useMachineCardForm() === 'unit';
  // Gate Board (CRSP576): the pool size is a column of the table with its Change button on the row; no card grid.
  const rowActions = useMachineListForm() === 'actions';
  const items = result.state === 'ready' ? result.data.items : [];
  const stateOptions = STATES.map((o) => ({
    ...o,
    ...(unit
      ? {
          count: items.filter(
            (m) => m.state === o.value && (o.value !== 'active' || m.online),
          ).length,
        }
      : {}),
  }));

  const columns: Column<Machine>[] = [
    {
      id: 'name',
      header: 'Machine',
      cell: (m) => <TextLink to={machinePath(m.id)}>{m.name}</TextLink>,
      sort: (m) => m.name,
    },
    { id: 'os', header: 'System', cell: (m) => systemText(m), sort: (m) => m.os },
    { id: 'pool', header: 'Pool', cell: (m) => poolText(m) },
    {
      id: 'budget',
      header: BUDGET_WORDS.name,
      cell: (m) => budgetCell(m),
    },
    {
      id: 'state',
      header: 'State',
      // One word: offline and the like first, else whether it takes jobs (UX-58).
      cell: (m) => {
        if (unit) {
          const u = unitStatus(m);
          const cpu = m.load?.cpu_known ? m.load.cpu_pct : undefined;
          const over = m.online && cpu !== undefined && cpu > m.settings.budget_cpu_pct;
          return (
            <Stack gap="tight">
              <Status kind={u.kind} word={capital(u.word)} />
              {over ? <Status kind="failed" word="over its CI budget" /> : null}
            </Stack>
          );
        }
        const s = machineStatus(m);
        return s.kind === 'ok' ? (
          <PolicyStatus m={m} />
        ) : (
          <Status kind={s.kind} word={s.word.charAt(0).toUpperCase() + s.word.slice(1)} />
        );
      },
      sort: (m) => machineStatus(m).word,
    },
    // CRSP541: a layout that folds the pool size cards into the list gets their link as a column (the prototype's Action).
    ...(unit || rowActions
      ? [
          {
            id: 'action',
            header: 'Action',
            cell: (m: Machine) =>
              rowActions ? (
                <LinkButton to={machineSpotPath(m.id, 'share')}>Change the pool size</LinkButton>
              ) : (
                <TextLink to={machineSpotPath(m.id, 'share')}>Change the pool size</TextLink>
              ),
          } satisfies Column<Machine>,
        ]
      : []),
  ];
  // The Action column and the counts on the filters are for a layout that shows them (slot `listWithActions`).
  const actionColumn: Column<Machine> = {
    id: 'action',
    header: 'Action',
    cell: (m) => <LinkButton to={machineSpotPath(m.id, 'share')}>Change the pool size</LinkButton>,
  };
  const listOf = (extras: boolean) => {
    const toolbarOf = (data: { items: Machine[] }, rows: Machine[]) => (
      <ListToolbar
        label="Machines"
        search={<SearchBar value={q} onChange={setQ} label="Search machines" />}
        filters={
          <Chips
            label="State"
            options={
              extras
                ? STATES.map((o) => ({
                    ...o,
                    label: `${o.label} ${data.items.filter((m) => !!o.value && inState(m, o.value)).length}`,
                  }))
                : stateOptions
            }
            value={state}
            onChange={setState}
          />
        }
        selection={
          rows.length > 0 ? (
            <>
              <Button onPress={() => bulk.pick(rows.map((m) => m.id))}>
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
          ) : undefined
        }
        count={`${rows.length} ${rows.length === 1 ? 'machine' : 'machines'}`}
      />
    );
    return (
      <Load result={result} what="machines" reload={reload}>
        {(data) => {
          const rows = data.items.filter(
            (m) =>
              (!state || inState(m, state)) &&
              m.name.toLowerCase().includes(q.trim().toLowerCase()),
          );
          if (data.items.length === 0)
            return <Empty title="No machines yet. Use Add a machine above to start." />;
          const pane = (
            <Pane
              title="Machines"
              count={data.items.length}
              cli={extras ? 'crsp machine list' : undefined}
            >
              {toolbarOf(data, rows)}
              {rows.length === 0 ? (
                <Message
                  tone="note"
                  action={
                    <Button
                      onPress={() => {
                        setQ('');
                        setState('');
                      }}
                    >
                      Clear search and filter
                    </Button>
                  }
                >
                  {data.items.length} machines are hidden by the search and the filter.
                  Clear them to see all.
                </Message>
              ) : (
                <Table
                  caption="Machines"
                  columns={
                    extras
                      ? [...columns.filter((c) => c.id !== 'action'), actionColumn]
                      : columns
                  }
                  rows={rows}
                  rowKey={(m) => m.id}
                  rowLabel={(m) => m.name}
                  selected={bulk.picked}
                  onToggle={bulk.toggle}
                  toggleLabel={(m) => `Select ${m.name}`}
                />
              )}
            </Pane>
          );
          return pane;
        }}
      </Load>
    );
  };
  const list = listOf(false);
  const sizes =
    !unit && !rowActions && result.state === 'ready' && result.data.items.length > 0 ? (
      <CardGrid>
        {result.data.items.map((m) => (
          <PoolSizeCard key={m.id} m={m} />
        ))}
      </CardGrid>
    ) : null;
  const page = (
    <Page>
      {bulk.notices}
      {list}
      {bulk.dialogs}
      {more}
      {sizes}
      {bulk.bar(() => void navigate(MACHINE_ADD_PATH))}
    </Page>
  );
  return page;
}

/** The query a door put on the address (os, kind, return) goes on to the wizard. */
function carry(query: URLSearchParams, keys: string[]): string {
  const next = new URLSearchParams();
  for (const k of keys) {
    const v = query.get(k);
    if (v) next.set(k, v);
  }
  const text = next.toString();
  return text ? `?${text}` : '';
}

export function MachineDetail({
  compose,
}: {
  compose: (parts: MachineParts) => ReactNode;
}) {
  const { id = '' } = useParams();
  const [query] = useSearchParams();
  const client = useClient();
  const v = useVersion('machines');
  const { result, reload } = useLoad(
    () =>
      unwrap(
        client.GET('/api/v1/machines/{machineId}', {
          params: { path: { machineId: id } },
        }),
      ),
    [id, v],
  );
  // The doctor's link "Get this machine ready" (DEP14) opens the dependency wizard of this machine.
  if (query.get('setup') === 'deps')
    return (
      <Navigate
        to={`${machineReadyPath(id)}${carry(query, ['os', 'kind', 'return'])}`}
        replace
      />
    );
  return (
    <Page>
      {result.state === 'ready' ||
      (result.state === 'failed' && result.data !== undefined) ? null : (
        <PageHeader title="Machine" />
      )}
      <Load result={result} what="the machine" reload={reload}>
        {(m) => <MachineBody m={m} onChanged={reload} compose={compose} />}
      </Load>
    </Page>
  );
}

/** The parts of the machine page of Setup (LOOK413: the share, the pause, the disk and Advanced are their own parts of the page; only what is shared stays here). */
export interface MachineParts {
  m: Machine;
  reload: () => void;
  notices: ReactNode;
  recovery: ReactNode;
  runners: ReactNode;
  uptime: ReactNode;
}

export function MachineBody({
  m,
  onChanged,
  compose,
}: {
  m: Machine;
  onChanged: () => void;
  compose: (parts: MachineParts) => ReactNode;
}) {
  const session = useSession();
  const admin = session.can('admin');
  const why = session.whyNot('admin');
  // Doctor fixes open this page at a place (#share, #gate-max-wait): scroll to it once the page is drawn.
  const { hash } = useLocation();
  useEffect(() => {
    if (!hash) return;
    // The old Doctor link to the hook wait lands on Advanced, where the row now is.
    const target = document.getElementById(hash === '#gate-max-wait' ? 'advanced' : hash.slice(1));
    // The place may sit in a folded pane (Advanced): open the folds around it first, so the link lands on something you can see.
    for (let e = target?.parentElement; e; e = e.parentElement)
      if (e instanceof HTMLDetailsElement) e.open = true;
    // The place is a pane with a fold (Advanced): open its fold too.
    target?.querySelectorAll('details').forEach((d) => (d.open = true));
    target?.scrollIntoView?.({ block: 'center' });
  }, [hash]);
  const notices = (
    <>
      <MachineReady m={m} />
      {m.pending_change ? (
        <DrainHolder
          machineId={m.id}
          change={m.pending_change}
          minutes={m.settings.drain_timeout_minutes}
          admin={admin}
          why={why}
          onChanged={onChanged}
        />
      ) : null}
    </>
  );
  return compose({
    m,
    reload: onChanged,
    notices,
    recovery: <RecoverySection m={m} onChanged={onChanged} />,
    runners: <MachineRunners m={m} />,
    uptime: <MachineUptimeSection machineId={m.id} />,
  });
}

function minutes(seconds: number): string {
  return `${Math.max(1, Math.round(seconds / 60))} min`;
}

/** The job that holds a drain, how long it runs and its usual time (machines R5.55, R5.56). */
function DrainHolder({
  machineId,
  change,
  minutes: timeout,
  admin,
  why,
  onChanged,
}: {
  machineId: string;
  change: Schemas['MachineChange'];
  /** The machine's own drain timeout: the wait that Wait longer adds. */
  minutes: number | undefined;
  admin: boolean;
  why: string | undefined;
  onChanged: () => void;
}) {
  const client = useClient();
  const more = Math.min(1440, Math.max(5, timeout ?? 60));
  const waitLonger = useCommand(async () => {
    await unwrap(
      client.POST('/api/v1/machines/{machineId}/changes/{changeId}', {
        params: { path: { machineId, changeId: change.id } },
        body: { decision: 'wait_longer', wait_minutes: more },
      }),
    );
    onChanged();
  });
  const h = change.holder;
  const waiting = change.waiting_for ?? [];
  if (waiting.length === 0) return null;
  const j = h?.job ?? waiting[0]!;
  const runner = j.runner_name ? ` on ${j.runner_name}` : '';
  return (
    <Section title="Waiting for jobs to finish">
      <Stack gap="tight">
        <Facts
          items={[
            { name: 'Holding it', value: `${j.repository} ${j.job_name}${runner}` },
            ...(h ? [{ name: 'Running for', value: minutes(h.running_seconds) }] : []),
            ...(h?.usual_seconds
              ? [{ name: 'Usually', value: minutes(h.usual_seconds) }]
              : []),
            { name: 'Jobs it waits for', value: String(waiting.length) },
          ]}
        />
        {h?.over_usual ? (
          <Message tone="problem">
            This job runs far past its usual time. crsp never stops a job. Wait longer, or
            cancel the change with Resume.
          </Message>
        ) : null}
        {change.choices?.includes('wait_longer') ? (
          <Stack gap="tight">
            <Text>{`Wait longer waits ${more} more minutes. Running jobs are never stopped.`}</Text>
            <Button
              onPress={() => void waitLonger.run()}
              busy={waitLonger.busy}
              busyLabel="Waiting longer"
              disabled={!admin}
              reason={why}
            >
              Wait longer
            </Button>
            {waitLonger.error ? (
              <Message tone="problem">Could not wait longer. {waitLonger.error}</Message>
            ) : null}
          </Stack>
        ) : null}
        {change.choices?.length && !h?.over_usual ? (
          <Message tone="note">
            The time to finish running jobs passed. crsp never stops a job. Wait longer,
            or cancel the change with Resume.
          </Message>
        ) : null}
      </Stack>
    </Section>
  );
}

const OS_WORD: Record<string, string> = {
  linux: 'Linux',
  windows: 'Windows',
  macos: 'macOS',
};

/** The System column: the system and arch, or, when the engine runs another
 * system's containers (Docker Desktop on WSL2), "Windows, Linux containers". */
export function systemText(m: Schemas['Machine']): string {
  if (m.container_os && m.container_os !== m.os) {
    return `${OS_WORD[m.os] ?? m.os}, ${OS_WORD[m.container_os] ?? m.container_os} containers`;
  }
  return `${m.os} ${m.arch}`;
}

// Machines (web-console 4.4, R5.22): list, detail, budget, slots, drain, resume, remove.
import { BUDGET_WORDS } from '../budgetWords';
import { HelpTerm } from '../help/HelpTerm';
import {
  Button,
  Card,
  CardGrid,
  LevelBar,
  MeterList,
  SegMeter,
  LinkButton,
  Chips,
  CheckRow,
  Cluster,
  Empty,
  ErrorSummary,
  Facts,
  FactGrid,
  FieldGrid,
  Message,
  NumberField,
  Page,
  PageHeader,
  Pane,
  ListToolbar,
  SearchBar,
  Section,
  Stack,
  Status,
  Table,
  Breadcrumbs,
  useLayout,
  Text,
  TextLink,
  formatPast,
  formatPercent,
  formatSize,
  type Column,
  useMachineCardForm,
  useMachineListForm,
  ActionBar,
  EditBar,
} from '@crsp/ui';
import { useEffect, useMemo, useState } from 'react';
import {
  Navigate,
  useLocation,
  useNavigate,
  useParams,
  useSearchParams,
} from 'react-router-dom';
import { unwrap, useClient, type Schemas } from '../../api/api';
import { useCommand, useLoad, useQuestion } from '../../api/hooks';
import { useMachines } from '../../api/machines';
import { useSession } from '../../auth/session';
import { useVersion } from '../../live/LiveProvider';
import { Ask, Load } from '../common';
import { machineStatus } from '../overview/Overview';
import { unitStatus } from '../overview/OverviewPanes';
import { MachineDockerDiskSection } from './MachineDockerDisk';
import MachineLeavePool from './MachineLeavePool';
import { MachineUptimeSection } from './MachineUptime';
import { MachinePolicySection, PolicyStatus, takingState } from './MachinePolicy';
import { usePoolMap } from './poolMap';
import { usePoolSize } from './PoolSize';
import { RecoverySection } from './Recovery';

type Machine = Schemas['Machine'];

/** The longest the job-started hook holds a job: the cap of scheduling R5.75. The saved value is 1 or 2. */
const GATE_WAIT_MAX = 2;
/** The address part the Doctor fix opens the page at (apps/controller/internal/doctor/checks GateMaxWaitAnchor). */
const GATE_WAIT_ANCHOR = 'gate-max-wait';

const STATES = [
  { value: 'active', label: 'Online' },
  { value: 'draining', label: 'Finishing jobs' },
  { value: 'drained', label: 'Not taking jobs' },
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

/** The pool as two one-line meters (CPU, memory), the way the Terminal prototype draws it in the list. */
function poolRows(m: Machine) {
  const cpus = m.settings.pool_cpus ?? 0;
  const gib = Number((m.settings.pool_memory_gib ?? 0).toFixed(1));
  const cores = m.facts?.cores;
  const total = m.facts?.memory_bytes
    ? Number((m.facts.memory_bytes / 2 ** 30).toFixed(1))
    : undefined;
  return (
    <>
      {cpus > 0 && cores ? (
        <SegMeter
          label="CPU in the pool"
          value={(cpus / cores) * 100}
          text={`CPU in the pool ${cpus} of ${cores} CPU`}
        />
      ) : (
        <Text>{`CPU in the pool ${cpus > 0 ? `${cpus} CPU` : 'not set'}`}</Text>
      )}
      {gib > 0 && total ? (
        <SegMeter
          label="Memory in the pool"
          value={(gib / total) * 100}
          text={`Memory in the pool ${gib} of ${total} GiB`}
        />
      ) : (
        <Text>{`Memory in the pool ${gib > 0 ? `${gib} GiB` : 'not set'}`}</Text>
      )}
    </>
  );
}

export function PoolSizeCard({ m }: { m: Machine }) {
  return (
    <Card title={`${m.name}: pool size`}>
      <Stack>
        {poolMeters(m)}
        <LinkButton to={`/setup/machines/${m.id}`}>Change the pool size</LinkButton>
      </Stack>
    </Card>
  );
}

const capital = (w: string) => w.charAt(0).toUpperCase() + w.slice(1);

/** A machine is under Online when it is connected and takes part in the pool; an offline one is under no state chip. */
function inState(m: Machine, state: string): boolean {
  return state === 'active' ? m.state === 'active' && m.online : m.state === state;
}

export function MachinesList() {
  const session = useSession();
  const navigate = useNavigate();
  const { result, reload } = useMachines();
  const [q, setQ] = useState('');
  const [state, setState] = useState<'' | 'active' | 'draining' | 'drained'>('');
  // CRSP508: a layout may arrange the list its own way, over the same parts.
  const Template = useLayout().screens?.machines;
  const pool = usePoolMap(
    result.state === 'ready' || (result.state === 'failed' && result.data)
      ? result.data?.items
      : undefined,
  );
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
      cell: (m) => <TextLink to={`/setup/machines/${m.id}`}>{m.name}</TextLink>,
      sort: (m) => m.name,
    },
    { id: 'os', header: 'System', cell: (m) => systemText(m), sort: (m) => m.os },
    { id: 'pool', header: 'Pool', cell: (m) => poolText(m) },
    {
      id: 'budget',
      header: 'Load budget',
      cell: (m) =>
        `${m.settings.budget_memory_pct}% memory, ${m.settings.budget_cpu_pct}% CPU`,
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
              {over ? <Status kind="failed" word="over its load budget" /> : null}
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
    ...(Template || unit || rowActions
      ? [
          {
            id: 'action',
            header: 'Action',
            cell: (m: Machine) =>
              rowActions ? (
                <LinkButton to={`/setup/machines/${m.id}`}>
                  Change the pool size
                </LinkButton>
              ) : (
                <TextLink to={`/setup/machines/${m.id}`}>Change the pool size</TextLink>
              ),
          } satisfies Column<Machine>,
        ]
      : []),
  ];
  // CRSP575: the list outside its pane draws the pool as the two bars, like its prototype.
  const outsideColumns = columns.map((c) =>
    c.id === 'pool' ? { ...c, cell: (m: Machine) => poolRows(m) } : c,
  );

  // The Action column and the counts on the filters are for a layout that shows them (slot `listWithActions`).
  const actionColumn: Column<Machine> = {
    id: 'action',
    header: 'Action',
    cell: (m) => (
      <LinkButton to={`/setup/machines/${m.id}`}>Change the pool size</LinkButton>
    ),
  };
  const listOf = (extras: boolean, toolbarOutside = false) => {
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
              {toolbarOutside ? null : toolbarOf(data, rows)}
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
                />
              )}
            </Pane>
          );
          // Classic (LOOK91): the prototype puts the search and the filters above the box, not inside it.
          return toolbarOutside ? (
            <>
              {toolbarOf(data, rows)}
              {pane}
            </>
          ) : (
            pane
          );
        }}
      </Load>
    );
  };
  // CRSP575: a layout that draws the list outside its pane shows the action as a link, like its prototype.
  const actionLink: Column<Machine> = {
    id: 'action',
    header: 'Action',
    cell: (m) => <TextLink to={`/setup/machines/${m.id}`}>Change the pool size</TextLink>,
  };
  const listOfOutside = (extras: boolean, outside = false) => (
    <Load result={result} what="machines" reload={reload}>
      {(data) => {
        const rows = data.items.filter(
          (m) =>
            (!state || inState(m, state)) &&
            m.name.toLowerCase().includes(q.trim().toLowerCase()),
        );
        if (data.items.length === 0)
          return <Empty title="No machines yet. Use Add a machine above to start." />;
        const head = (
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
            count={`${rows.length} ${rows.length === 1 ? 'machine' : 'machines'}`}
          />
        );
        const body =
          rows.length === 0 ? (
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
              {data.items.length} machines are hidden by the search and the filter. Clear
              them to see all.
            </Message>
          ) : (
            <Table
              caption="Machines"
              title={outside ? 'Machines' : undefined}
              columns={
                extras
                  ? [
                      ...(outside ? outsideColumns : columns).filter(
                        (c) => c.id !== 'action',
                      ),
                      outside ? actionLink : actionColumn,
                    ]
                  : columns
              }
              rows={rows}
              rowKey={(m) => m.id}
            />
          );
        // CRSP575: a layout that draws the list outside its pane puts the search and the filter above the table.
        if (outside)
          return (
            <>
              {head}
              {body}
            </>
          );
        return (
          <Pane
            title="Machines"
            count={data.items.length}
            cli={extras ? 'crsp machine list' : undefined}
          >
            {head}
            {body}
          </Pane>
        );
      }}
    </Load>
  );
  const list = listOf(false);
  const sizes =
    !unit && !rowActions && result.state === 'ready' && result.data.items.length > 0 ? (
      <CardGrid>
        {result.data.items.map((m) => (
          <PoolSizeCard key={m.id} m={m} />
        ))}
      </CardGrid>
    ) : null;
  const actions = (
    <ActionBar
      primary={
        <Button
          kind="primary"
          disabled={!session.can('admin')}
          reason={session.can('admin') ? undefined : session.whyNot('admin')}
          onPress={() => void navigate('/setup/machines/add')}
        >
          Add a machine
        </Button>
      }
    />
  );
  const page = (
    <Page>
      {list}
      {sizes}
      {actions}
    </Page>
  );
  if (!Template) return page;
  return (
    <Template
      title="Machines"
      lead=""
      data={{ pool }}
      slots={{
        list,
        listWithActions: listOf(true),
        listToolbarOutside: listOf(true, true),
        listOutside: listOfOutside(true, true),
        sizes,
        actions,
      }}
    >
      {page}
    </Template>
  );
}

export function MachineDetail() {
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
    return <Navigate to={`/setup/machines/${id}/ready`} replace />;
  return (
    <Page>
      <Breadcrumbs
        trail={[
          { to: '/setup/machines', label: 'Machines' },
          { label: result.state === 'ready' ? result.data.name : 'Machine' },
        ]}
      />
      {result.state === 'ready' ||
      (result.state === 'failed' && result.data !== undefined) ? null : (
        <PageHeader title="Machine" />
      )}
      <Load result={result} what="the machine" reload={reload}>
        {(m) => <MachineBody m={m} onChanged={reload} />}
      </Load>
    </Page>
  );
}

function MachineBody({ m, onChanged }: { m: Machine; onChanged: () => void }) {
  const client = useClient();
  const session = useSession();
  const navigate = useNavigate();
  const admin = session.can('admin');
  const why = session.whyNot('admin');
  const s = machineStatus(m);
  const finishing = m.pending_change?.waiting_for?.length ?? m.running_jobs?.length ?? 0;
  // One state (OPS29): the State fact, the Now line, its note and the header button all read `taking`.
  const t = takingState(m);
  const stopped = t.reason === 'stopped';
  const special = m.recovery?.state === 'needs_recovery' || m.state === 'removing';
  const state = special
    ? { kind: s.kind, word: s.word }
    : stopped && m.state === 'draining'
      ? {
          kind: 'waiting' as const,
          word: `Finishing ${finishing} ${finishing === 1 ? 'job' : 'jobs'} (up to ${m.settings.drain_timeout_minutes} min)`,
        }
      : { kind: t.kind, word: t.word };
  // CRSP508: a layout may arrange the machine its own way, over the same parts.
  const Template = useLayout().screens?.machine;
  const pool = usePoolMap();
  const jobs = (m.running_jobs ?? []).map((j) => `${j.repository} ${j.job_name}`);

  // Doctor fixes open this page at a field (#gate-max-wait): scroll to it once the page is drawn.
  const { hash } = useLocation();
  useEffect(() => {
    if (hash)
      document.getElementById(hash.slice(1))?.scrollIntoView?.({ block: 'center' });
  }, [hash]);

  const [mem, setMem] = useState(m.settings.budget_memory_pct);
  const [cpu, setCpu] = useState(m.settings.budget_cpu_pct);
  const [slots, setSlots] = useState(m.settings.job_slots);
  const [drain, setDrain] = useState(m.settings.drain_timeout_minutes);
  const gateSaved = m.settings.gate_max_wait_minutes ?? GATE_WAIT_MAX;
  const [gate, setGate] = useState(gateSaved);
  const [allowed, setAllowed] = useState<string[]>(m.settings.allowed_backends);
  // The floor in force: the console value, else what the agent started with (runners R5.83, OPS86).
  const floorOff = m.policy?.disk_floor_off === true;
  const floorSaved = m.settings.disk_floor_gib || m.policy?.disk_floor_gib || 10;
  const [floor, setFloor] = useState(floorSaved);
  const [errors, setErrors] = useState<string[]>([]);
  const [saved, setSaved] = useState(false);

  const poolSize = usePoolSize(m, onChanged);
  const settingsChanges =
    (mem !== m.settings.budget_memory_pct ? 1 : 0) +
    (cpu !== m.settings.budget_cpu_pct ? 1 : 0) +
    (slots !== m.settings.job_slots ? 1 : 0) +
    (drain !== m.settings.drain_timeout_minutes ? 1 : 0) +
    (gate !== gateSaved ? 1 : 0) +
    (!floorOff && floor !== floorSaved ? 1 : 0) +
    (allowed.slice().sort().join() !== m.settings.allowed_backends.slice().sort().join()
      ? 1
      : 0);
  const changeCount = settingsChanges + poolSize.changes;
  const body = useMemo(
    () => ({
      budget_memory_pct: mem,
      budget_cpu_pct: cpu,
      job_slots: slots,
      drain_timeout_minutes: drain,
      // Sent only when changed: a stored longer value must not block saving the other fields.
      ...(gate !== gateSaved ? { gate_max_wait_minutes: gate } : {}),
      allowed_backends: allowed as Schemas['BackendName'][],
      // Sent only when changed: saving other fields must not pin the value of the start.
      ...(!floorOff && floor !== floorSaved ? { disk_floor_gib: floor } : {}),
    }),
    [mem, cpu, slots, drain, gate, gateSaved, allowed, floor, floorOff, floorSaved],
  );

  const saveAsk = useQuestion(
    () =>
      unwrap(
        client.PATCH('/api/v1/machines/{machineId}', {
          params: { path: { machineId: m.id } },
          body: { ...body, confirm: true },
        }),
      ),
    () => {
      setSaved(true);
      onChanged();
    },
  );
  const save = useCommand(async () => {
    const problems: string[] = [];
    if (mem < 1 || mem > 100)
      problems.push(`${BUDGET_WORDS.memory.label} must be from 1% to 100%.`);
    if (cpu < 1 || cpu > 100)
      problems.push(`${BUDGET_WORDS.cpu.label} must be from 1% to 100%.`);
    if (slots < 1) problems.push(`${BUDGET_WORDS.slots.label} must be at least 1.`);
    if (gate !== gateSaved && (gate < 1 || gate > GATE_WAIT_MAX))
      problems.push(
        `${BUDGET_WORDS.gate.label} must be from 1 to ${GATE_WAIT_MAX} minutes.`,
      );
    if (!floorOff && (floor < 1 || floor > 2000))
      problems.push('Free disk to keep must be from 1 GB to 2000 GB.');
    setErrors(problems);
    if (problems.length) return;
    if (!(await poolSize.save())) return;
    if (settingsChanges === 0) {
      setSaved(true);
      onChanged();
      return;
    }
    try {
      await unwrap(
        client.PATCH('/api/v1/machines/{machineId}', {
          params: { path: { machineId: m.id } },
          body,
        }),
      );
      setSaved(true);
      onChanged();
    } catch (e) {
      if (
        e instanceof Error &&
        'code' in e &&
        (e as { code: string }).code === 'needs_confirmation'
      ) {
        saveAsk.ask(
          [`Settings of ${m.name} change and its runners restart.`],
          ((e as { details?: { text?: string }[] }).details ?? []).map(
            (d) => d.text ?? '',
          ),
        );
        return;
      }
      throw e;
    }
  });

  const drainQ = useQuestion(
    () =>
      unwrap(
        client.POST('/api/v1/machines/{machineId}/drain', {
          params: { path: { machineId: m.id } },
          body: {},
        }),
      ),
    onChanged,
  );
  const resume = useCommand(async () => {
    await unwrap(
      client.POST('/api/v1/machines/{machineId}/resume', {
        params: { path: { machineId: m.id }, query: { confirm: true } },
      }),
    );
    onChanged();
  });
  const untickedUsable = m.backends.filter((b) => b.usable && !allowed.includes(b.name));
  const f = m.facts;
  const hint = stopped
    ? 'New jobs are stopped. Resume takes jobs again.'
    : 'Running jobs finish first. Resume takes jobs again.';
  const action = stopped ? (
    <Button
      onPress={() => void resume.run()}
      busy={resume.busy}
      busyLabel="Resuming"
      disabled={!admin}
      reason={why}
    >
      Resume
    </Button>
  ) : (
    <Button
      onPress={() =>
        drainQ.ask(
          [
            'Running jobs finish first, for up to ' +
              `${m.settings.drain_timeout_minutes} min.`,
            'Nothing is removed. Resume undoes it.',
          ],
          jobs,
        )
      }
      disabled={!admin}
      reason={why}
    >
      Stop new jobs
    </Button>
  );
  const notices = (
    <>
      {resume.error ? (
        <Message tone="problem">Could not resume. {resume.error}</Message>
      ) : null}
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
  const sections = (
    <>
      <Section title="Facts">
        <FactGrid
          items={[
            { name: 'State', value: <Status kind={state.kind} word={state.word} /> },
            { name: 'Last seen', value: formatPast(m.last_seen_at) },
            {
              name: 'Slots in use',
              value: `${m.slots_used} of ${m.settings.job_slots}`,
              help: <HelpTerm term="slot" label="Slots in use" />,
            },
            {
              name: 'Load budget',
              value: `memory ${formatPercent(m.settings.budget_memory_pct)}, CPU ${formatPercent(m.settings.budget_cpu_pct)}`,
              help: <HelpTerm term="budget" label="Load budget" />,
            },
            ...(f?.cpu_model
              ? [{ name: 'CPU', value: `${f.cpu_model}, ${f.cores ?? '?'} cores` }]
              : []),
            ...(f?.memory_bytes
              ? [{ name: 'Memory', value: formatSize(f.memory_bytes) }]
              : []),
            ...(f?.agent_version ? [{ name: 'Agent', value: f.agent_version }] : []),
          ]}
        />
      </Section>
      <MachineUptimeSection machineId={m.id} />
      <RecoverySection m={m} onChanged={onChanged} />
      <Section title="Service">
        <Stack gap="tight">
          <Text>
            Stop and start the service after the running jobs end. No running job is
            stopped.
          </Text>
          <Cluster>
            <Button
              onPress={() =>
                void navigate(
                  m.is_controller
                    ? '/settings/updates/review?kind=restart'
                    : `/setup/machines/${m.id}/restart`,
                )
              }
              disabled={!admin || (!m.online && !m.is_controller)}
              reason={
                !admin
                  ? why
                  : !m.online && !m.is_controller
                    ? 'The machine is offline.'
                    : undefined
              }
            >
              Restart the service
            </Button>
          </Cluster>
        </Stack>
      </Section>
      <MachinePolicySection m={m} onChanged={onChanged} />
      <MachineDockerDiskSection m={m} onChanged={onChanged} />
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void save.run();
        }}
      >
        <Stack>
          <ErrorSummary errors={errors} />
          <Section title="Backends">
            <Stack gap="tight">
              {untickedUsable.length > 0 ? (
                <Message
                  tone="needs-you"
                  action={
                    <Button
                      onPress={() =>
                        setAllowed((a) => [...a, ...untickedUsable.map((b) => b.name)])
                      }
                    >
                      {`Tick ${untickedUsable.map((b) => b.name).join(', ')}`}
                    </Button>
                  }
                >
                  {`${untickedUsable.map((b) => b.name).join(', ')} ${untickedUsable.length === 1 ? 'is' : 'are'} installed and works on this machine, but is not turned on. Tick it and press Save so this machine can run its runners.`}
                </Message>
              ) : null}
              {m.backends.map((b) => (
                <CheckRow
                  key={b.name}
                  label={b.name}
                  checked={allowed.includes(b.name)}
                  changed={
                    allowed.includes(b.name) !==
                    m.settings.allowed_backends.includes(b.name)
                  }
                  onChange={(c) =>
                    setAllowed((a) =>
                      c ? [...a, b.name] : a.filter((x) => x !== b.name),
                    )
                  }
                  // The reason is written once (UX-1): the lock text, or for a viewer the admin-only one.
                  help={b.usable ? (b.version ?? '') : ''}
                  {...(!admin || !b.usable
                    ? { disabledReason: !admin ? why : (b.reason ?? 'Not usable here.') }
                    : {})}
                />
              ))}
            </Stack>
          </Section>
          <Section title="Budget and slots">
            <FieldGrid>
              <NumberField
                label={BUDGET_WORDS.memory.label}
                help={BUDGET_WORDS.memory.help}
                value={mem}
                unit="%"
                min={1}
                max={100}
                changed={mem !== m.settings.budget_memory_pct}
                onChange={setMem}
              />
              <NumberField
                label={BUDGET_WORDS.cpu.label}
                help={BUDGET_WORDS.cpu.help}
                value={cpu}
                unit="%"
                min={1}
                max={100}
                changed={cpu !== m.settings.budget_cpu_pct}
                onChange={setCpu}
              />
              <NumberField
                label={BUDGET_WORDS.slots.label}
                help={BUDGET_WORDS.slots.help}
                value={slots}
                min={1}
                max={64}
                changed={slots !== m.settings.job_slots}
                onChange={setSlots}
              />
              <NumberField
                label="Time to finish running jobs"
                help="How long running jobs may take to finish when new jobs are stopped. crsp never cuts a job."
                value={drain}
                unit=" min"
                min={1}
                max={1440}
                changed={drain !== m.settings.drain_timeout_minutes}
                onChange={setDrain}
              />
              <NumberField
                anchorId={GATE_WAIT_ANCHOR}
                label={BUDGET_WORDS.gate.label}
                help={BUDGET_WORDS.gate.help}
                value={gate}
                unit={BUDGET_WORDS.gate.unit}
                min={1}
                max={GATE_WAIT_MAX}
                changed={gate !== gateSaved}
                error={
                  gateSaved > GATE_WAIT_MAX && gate === gateSaved
                    ? `Saved as ${gateSaved} minutes. The hook cuts the wait to ${GATE_WAIT_MAX}. Set ${GATE_WAIT_MAX} or less and press Save.`
                    : undefined
                }
                onChange={setGate}
              />
            </FieldGrid>
          </Section>
          <Section title="Disk">
            <Stack>
              {floorOff ? (
                <Facts
                  items={[
                    {
                      name: 'Free disk to keep',
                      value: 'Off',
                    },
                  ]}
                />
              ) : (
                <NumberField
                  label="Free disk to keep"
                  help="Under this much free space new jobs wait (disk_low). Running jobs finish."
                  value={floor}
                  unit=" GB"
                  min={1}
                  max={2000}
                  changed={floor !== floorSaved}
                  onChange={setFloor}
                />
              )}
              {floorOff ? (
                <Text>
                  The floor is off in config.toml on this machine. It cannot be changed
                  here.
                </Text>
              ) : null}
              {f?.disk_free_bytes !== undefined ? (
                <Text>{`${Math.round((f.disk_free_bytes / 2 ** 30) * 10) / 10} GB free now.`}</Text>
              ) : null}
            </Stack>
          </Section>
          {poolSize.section}
        </Stack>
      </form>
      {/* A machine leaves the pool here; crsp is never uninstalled from this page (CRSP496). */}
      <MachineLeavePool
        machineId={m.id}
        name={m.name}
        online={m.online}
        isController={m.is_controller}
        disabled={!admin}
        onRemoved={() => void navigate('/setup/machines')}
      />
      {saved ? <Message tone="done">Settings saved.</Message> : null}
      {save.error ? (
        <Message tone="problem">Could not save. {save.error} Try again.</Message>
      ) : null}
    </>
  );
  const edit = (
    <EditBar
      changes={changeCount}
      onSave={() => void save.run()}
      onCancel={() => {
        setMem(m.settings.budget_memory_pct);
        setCpu(m.settings.budget_cpu_pct);
        setSlots(m.settings.job_slots);
        setDrain(m.settings.drain_timeout_minutes);
        setGate(gateSaved);
        setFloor(floorSaved);
        setAllowed(m.settings.allowed_backends);
        setErrors([]);
        poolSize.reset();
      }}
      submit={false}
      busy={save.busy}
      blocked={!admin}
      why={why}
      holdReason={poolSize.hold}
      confirm={poolSize.confirm}
    />
  );
  const dialogs = (
    <>
      <Ask
        title={`Stop new jobs on ${m.name}?`}
        action="Stop new jobs"
        busyLabel="Stopping new jobs"
        q={drainQ.question}
        busy={drainQ.busy}
        error={drainQ.error}
        onCancel={drainQ.cancel}
        onConfirm={() => void drainQ.confirm()}
      />
      <Ask
        title="Save these settings?"
        action="Save"
        busyLabel="Saving"
        q={saveAsk.question}
        busy={saveAsk.busy}
        error={saveAsk.error}
        onCancel={saveAsk.cancel}
        onConfirm={() => void saveAsk.confirm()}
      />
    </>
  );
  const page = (
    <>
      <PageHeader title={m.name} lead={`${m.os} ${m.arch}`} hint={hint} action={action} />
      {notices}
      {sections}
      {edit}
      {dialogs}
    </>
  );
  if (!Template) return page;
  return (
    <Template
      title={m.name}
      lead={`${m.os} ${m.arch}`}
      data={{ machineId: m.id, name: m.name, hint, pool }}
      slots={{ action, notices, sections, edit, dialogs }}
    >
      {page}
    </Template>
  );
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
 * system's containers (Docker Desktop on WSL2), "Windows, runs Linux containers". */
export function systemText(m: Schemas['Machine']): string {
  if (m.container_os && m.container_os !== m.os) {
    return `${OS_WORD[m.os] ?? m.os}, runs ${OS_WORD[m.container_os] ?? m.container_os} containers`;
  }
  return `${m.os} ${m.arch}`;
}

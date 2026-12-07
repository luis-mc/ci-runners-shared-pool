// Machines (web-console 4.4, R5.22): list, detail, budget, slots, drain, resume, remove.
import { BUDGET_WORDS } from '../budgetWords';
import { HelpTerm } from '../help/HelpTerm';
import {
  Button,
  Card,
  CardGrid,
  LevelBar,
  MeterList,
  LinkButton,
  Chips,
  CheckRow,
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
  selectedStatus,
} from '@crsp/ui';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import {
  Navigate,
  useLocation,
  useNavigate,
  useParams,
  useSearchParams,
} from 'react-router-dom';
import { ApiError, unwrap, useClient, type Schemas } from '../../api/api';
import { useCommand, useLoad, useQuestion } from '../../api/hooks';
import { useMachines } from '../../api/machines';
import { useSession } from '../../auth/session';
import { useVersion } from '../../live/LiveProvider';
import { Ask, Load } from '../common';
import { machineStatus } from '../pool/poolShared';
import { unitStatus } from '../pool/poolPanes';
import { MachineDockerDiskSection } from './MachineDockerDisk';
import { MachineUptimeSection } from './MachineUptime';
import { MachineActionsPane } from './MachineActions';
import { MachineLimitsPane } from './MachineLimits';
import { MachineRunners } from '../runners/MachineRunners';
import { MachineReady } from './MachineReady';
import { MachinePolicySection, PolicyStatus, takingState } from './MachinePolicy';
import { usePoolSize } from './PoolSize';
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
        <LinkButton to={`/setup/pool/machines/${m.id}`}>Change the pool size</LinkButton>
      </Stack>
    </Card>
  );
}

/** CRSP712: the controller machine is the PC the console runs on; it is never paused or removed from here. */
export function canPauseMachine(m: Machine): boolean {
  return !m.is_controller && m.state === 'active';
}
export function canResumeMachine(m: Machine): boolean {
  return !m.is_controller && m.state === 'drained';
}
export function canRemoveMachine(m: Machine): boolean {
  return !m.is_controller && m.state !== 'removing';
}

const capital = (w: string) => w.charAt(0).toUpperCase() + w.slice(1);

/** A machine is under Online when it is connected and takes part in the pool; an offline one is under no state chip. */
function inState(m: Machine, state: string): boolean {
  return state === 'active' ? m.state === 'active' && m.online : m.state === state;
}

/** `more` is a pane the page adds right under the list (Setup > Pool: the ways in to runners and sizes). */
export function MachinesList({ more }: { more?: ReactNode } = {}) {
  const session = useSession();
  const navigate = useNavigate();
  const { result, reload } = useMachines();
  const client = useClient();
  const [q, setQ] = useState('');
  const [state, setState] = useState<'' | 'active' | 'draining' | 'drained'>('');
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const admin = session.can('admin');
  const why = session.whyNot('admin');
  // CRSP712: Pause keeps the machine in the pool and takes no new job (running jobs finish); Resume undoes it.
  const [bulkWord, setBulkWord] = useState<'Pausing' | 'Resuming' | undefined>(undefined);
  const bulk = useCommand(async (ms: readonly Machine[], what: 'pause' | 'resume') => {
    setBulkWord(what === 'pause' ? 'Pausing' : 'Resuming');
    try {
      for (const m of ms) {
        try {
          if (what === 'pause')
            await unwrap(
              client.POST('/api/v1/machines/{machineId}/drain', {
                params: { path: { machineId: m.id } },
                body: {},
              }),
            );
          else
            await unwrap(
              client.POST('/api/v1/machines/{machineId}/resume', {
                params: { path: { machineId: m.id }, query: { confirm: true } },
              }),
            );
        } catch (e) {
          if (e instanceof ApiError && e.code === 'not_found') continue;
          throw e;
        }
      }
      setPicked(new Set());
      reload();
    } finally {
      setBulkWord(undefined);
    }
  });
  const [removeIds, setRemoveIds] = useState<string[]>([]);
  const removeAsk = useQuestion(
    async () => {
      for (const id of removeIds) {
        try {
          await unwrap(
            client.DELETE('/api/v1/machines/{machineId}', {
              params: { path: { machineId: id }, query: { confirm: true } },
            }),
          );
        } catch (e) {
          // A machine that is already gone is what the person asked for.
          if (e instanceof ApiError && e.code === 'not_found') continue;
          throw e;
        }
      }
    },
    () => {
      setPicked(new Set());
      setRemoveIds([]);
      reload();
    },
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
      cell: (m) => <TextLink to={`/setup/pool/machines/${m.id}`}>{m.name}</TextLink>,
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
    ...(unit || rowActions
      ? [
          {
            id: 'action',
            header: 'Action',
            cell: (m: Machine) =>
              rowActions ? (
                <LinkButton to={`/setup/pool/machines/${m.id}`}>
                  Change the pool size
                </LinkButton>
              ) : (
                <TextLink to={`/setup/pool/machines/${m.id}`}>
                  Change the pool size
                </TextLink>
              ),
          } satisfies Column<Machine>,
        ]
      : []),
  ];
  // The Action column and the counts on the filters are for a layout that shows them (slot `listWithActions`).
  const actionColumn: Column<Machine> = {
    id: 'action',
    header: 'Action',
    cell: (m) => (
      <LinkButton to={`/setup/pool/machines/${m.id}`}>Change the pool size</LinkButton>
    ),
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
          <>
            <Button onPress={() => setPicked(new Set(rows.map((m) => m.id)))}>
              {`Select all ${rows.length}`}
            </Button>
            <Button
              onPress={() => setPicked(new Set())}
              disabled={picked.size === 0}
              title="Nothing is selected."
            >
              Clear
            </Button>
          </>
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
                  selected={picked}
                  onToggle={(k) =>
                    setPicked((p) => {
                      const n = new Set(p);
                      if (n.has(k)) n.delete(k);
                      else n.add(k);
                      return n;
                    })
                  }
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
  const chosen = items.filter((m) => picked.has(m.id));
  const toPause = chosen.filter(canPauseMachine);
  const toResume = chosen.filter(canResumeMachine);
  const toRemove = chosen.filter(canRemoveMachine);
  const controller = chosen.filter((m) => m.is_controller);
  const noTick = 'Tick one or more machines in the list first.';
  const count = (n: number) => `${n} ${n === 1 ? 'machine' : 'machines'}`;
  const refusal = (n: number, none: string) =>
    !admin
      ? why
      : chosen.length === 0
        ? noTick
        : n === 0
          ? controller.length === chosen.length
            ? 'The controller machine is not paused or removed from here.'
            : none
          : undefined;
  const actions = (
    <ActionBar
      status={
        chosen.length > 0
          ? selectedStatus(chosen.length)
          : 'Tick machines to pause, resume or remove them.'
      }
      secondary={
        <>
          <Button
            disabled={!admin || toPause.length === 0 || bulk.busy}
            reasonQuiet
            reason={refusal(toPause.length, 'None of the ticked machines can be paused.')}
            busy={bulk.busy && bulkWord === 'Pausing'}
            busyLabel="Pausing"
            onPress={() => void bulk.run(toPause, 'pause')}
          >
            {toPause.length > 0 ? `Pause ${count(toPause.length)}` : 'Pause'}
          </Button>
          <Button
            disabled={!admin || toResume.length === 0 || bulk.busy}
            reasonQuiet
            reason={refusal(toResume.length, 'None of the ticked machines is paused.')}
            busy={bulk.busy && bulkWord === 'Resuming'}
            busyLabel="Resuming"
            onPress={() => void bulk.run(toResume, 'resume')}
          >
            {toResume.length > 0 ? `Resume ${count(toResume.length)}` : 'Resume'}
          </Button>
          <Button
            kind="danger"
            disabled={!admin || toRemove.length === 0}
            reasonQuiet
            reason={refusal(toRemove.length, 'The ticked machines are already going.')}
            onPress={() => {
              setRemoveIds(toRemove.map((m) => m.id));
              removeAsk.ask(
                toRemove.map((m) => `Machine ${m.name}`),
                toRemove.flatMap((m) =>
                  (m.running_jobs ?? []).map((j) => `${j.repository} ${j.job_name}`),
                ),
              );
            }}
          >
            {toRemove.length > 0 ? `Remove ${count(toRemove.length)}` : 'Remove'}
          </Button>
        </>
      }
      primary={
        <Button
          kind="primary"
          disabled={!session.can('admin')}
          reason={session.can('admin') ? undefined : session.whyNot('admin')}
          onPress={() => void navigate('/setup/pool/machines/add')}
        >
          Add a machine
        </Button>
      }
    />
  );
  const page = (
    <Page>
      {bulk.error ? (
        <Message tone="problem">{`Could not pause or resume. ${bulk.error}`}</Message>
      ) : null}
      {controller.length > 0 ? (
        <Message tone="note">
          {`${controller.map((m) => m.name).join(', ')} ${controller.length === 1 ? 'is' : 'are'} the controller machine. It is not paused or removed from here.`}
        </Message>
      ) : null}
      {list}
      <Ask
        title="Remove these machines from the pool?"
        intro="A machine with a job running waits for it: the job is never cut. Its row says finishing jobs, then removing, until it is gone. Then its runners, images, caches, settings and key go."
        action="Remove"
        busyLabel="Removing"
        q={removeAsk.question}
        busy={removeAsk.busy}
        error={removeAsk.error}
        onCancel={() => {
          removeAsk.cancel();
          setRemoveIds([]);
        }}
        onConfirm={() => void removeAsk.confirm()}
      />
      {more}
      {sizes}
      {actions}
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
    return (
      <Navigate
        to={`/setup/pool/machines/${id}/ready${carry(query, ['os', 'kind', 'return'])}`}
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
  // Doctor fixes open this page at a field (#gate-max-wait): scroll to it once the page is drawn.
  const { hash } = useLocation();
  useEffect(() => {
    if (!hash) return;
    const target = document.getElementById(hash.slice(1));
    // The field may sit in a folded pane: open the folds around it first, so the link lands on something you can see.
    for (let e = target?.parentElement; e; e = e.parentElement)
      if (e instanceof HTMLDetailsElement) e.open = true;
    target?.scrollIntoView?.({ block: 'center' });
  }, [hash]);

  const [mem, setMem] = useState(m.settings.budget_memory_pct);
  const [cpu, setCpu] = useState(m.settings.budget_cpu_pct);
  const [slots, setSlots] = useState(m.settings.job_slots);
  const [drain, setDrain] = useState(m.settings.drain_timeout_minutes);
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
      allowed_backends: allowed as Schemas['BackendName'][],
      // Sent only when changed: saving other fields must not pin the value of the start.
      ...(!floorOff && floor !== floorSaved ? { disk_floor_gib: floor } : {}),
    }),
    [mem, cpu, slots, drain, allowed, floor, floorOff, floorSaved],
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

  const untickedUsable = m.backends.filter((b) => b.usable && !allowed.includes(b.name));
  const f = m.facts;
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
      <RecoverySection m={m} onChanged={onChanged} />
      <MachineRunners m={m} />
      <MachineActionsPane
        m={m}
        onChanged={onChanged}
        onRemoved={() => void navigate('/setup/pool')}
      />
      <MachineLimitsPane m={m} onChanged={onChanged} />
      <MachineUptimeSection machineId={m.id} />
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
  return (
    <>
      <PageHeader title={m.name} lead={`${m.os} ${m.arch}`} />
      {notices}
      {sections}
      {edit}
      {dialogs}
    </>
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

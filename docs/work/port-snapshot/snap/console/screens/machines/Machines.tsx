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
  ChoiceField,
  Switch,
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
  EditBar,
} from '@snap/ui';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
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
import { machineStatus } from '../pool/poolShared';
import { unitStatus } from '../pool/poolPanes';
import {
  MACHINES_PATH,
  MACHINE_ADD_PATH,
  machinePath,
  machineReadyPath,
} from '../crsp/common/paths';
import { useMachineBulk } from './MachineBulk';
import { MachineUptimeSection } from './MachineUptime';
import { MachineActionsPane } from './MachineActions';
import { CAPS, HOOK_WAIT_MAX, PauseControls } from './MachineLimits';
import { MachineRunners } from '../runners/MachineRunners';
import { MachineReady } from './MachineReady';
import { PolicyStatus, takingState } from './MachinePolicy';
import { MIN_CPUS, MIN_GIB, gib, cpuWord } from './PoolSize';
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
        <LinkButton to={machinePath(m.id)}>Change the pool size</LinkButton>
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
                <LinkButton to={machinePath(m.id)}>Change the pool size</LinkButton>
              ) : (
                <TextLink to={machinePath(m.id)}>Change the pool size</TextLink>
              ),
          } satisfies Column<Machine>,
        ]
      : []),
  ];
  // The Action column and the counts on the filters are for a layout that shows them (slot `listWithActions`).
  const actionColumn: Column<Machine> = {
    id: 'action',
    header: 'Action',
    cell: (m) => <LinkButton to={machinePath(m.id)}>Change the pool size</LinkButton>,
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
  compose?: ((parts: MachineParts) => ReactNode) | undefined;
} = {}) {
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

/** The parts of the setup side of a machine page; a page that draws its own layout (Setup > Machines) places them. */
export interface MachineParts {
  m: Machine;
  reload: () => void;
  notices: ReactNode;
  facts: ReactNode;
  recovery: ReactNode;
  runners: ReactNode;
  actions: ReactNode;
  uptime: ReactNode;
  settings: ReactNode;
  status: ReactNode;
  edit: ReactNode;
  dialogs: ReactNode;
}

export function MachineBody({
  m,
  onChanged,
  compose,
}: {
  m: Machine;
  onChanged: () => void;
  compose?: ((parts: MachineParts) => ReactNode) | undefined;
}) {
  // The composed page (Setup) never folds a pane (LOOK334).
  const flat = compose !== undefined;
  const client = useClient();
  const session = useSession();
  const navigate = useNavigate();
  const admin = session.can('admin');
  const why = session.whyNot('admin');
  const s = machineStatus(m);
  // One state (OPS29): the State fact, the Now line, its note and the header button all read `taking`.
  const t = takingState(m);
  const stopped = t.reason === 'stopped';
  const special = m.recovery?.state === 'needs_recovery' || m.state === 'removing';
  const state = special
    ? { kind: s.kind, word: s.word }
    : stopped && m.state === 'draining'
      ? {
          kind: 'waiting' as const,
          word: `Draining (up to ${m.settings.drain_timeout_minutes} min)`,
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
  // LOOK334: when it works and the limits are fields of the page's one Save bar.
  const modeSaved = m.settings.mode ?? 'automatic';
  const [mode, setMode] = useState<Schemas['MachineMode']>(modeSaved);
  const batterySaved = m.settings.pause_on_battery ?? true;
  const [battery, setBattery] = useState(batterySaved);
  const hookSaved = m.settings.gate_max_wait_minutes ?? HOOK_WAIT_MAX;
  const [hook, setHook] = useState(hookSaved);
  const capSaved = m.settings.cpu_cap_pct ?? m.limits?.cpu_cap_in_use ?? 100;
  const [cap, setCap] = useState<number>(capSaved);
  const capUnsupported = m.os === 'macos' || m.policy?.cpu_cap_state === 'not_supported';
  const applying = m.policy?.cpu_cap_state === 'applying';
  useEffect(() => {
    if (!applying) return;
    const timer = setInterval(onChanged, 2000);
    return () => clearInterval(timer);
  }, [applying, onChanged]);
  const [errors, setErrors] = useState<string[]>([]);
  const [saved, setSaved] = useState(false);
  const hint = useBudgetHint(m);
  const settingsChanges =
    (mem !== m.settings.budget_memory_pct ? 1 : 0) +
    (cpu !== m.settings.budget_cpu_pct ? 1 : 0) +
    (slots !== m.settings.job_slots ? 1 : 0) +
    (drain !== m.settings.drain_timeout_minutes ? 1 : 0) +
    (!floorOff && floor !== floorSaved ? 1 : 0) +
    (allowed.slice().sort().join() !== m.settings.allowed_backends.slice().sort().join()
      ? 1
      : 0) +
    (mode !== modeSaved ? 1 : 0) +
    (battery !== batterySaved ? 1 : 0) +
    (hook !== hookSaved ? 1 : 0) +
    (!capUnsupported && cap !== capSaved ? 1 : 0);
  const changeCount = settingsChanges;
  const body = useMemo(
    () => ({
      budget_memory_pct: mem,
      budget_cpu_pct: cpu,
      job_slots: slots,
      drain_timeout_minutes: drain,
      allowed_backends: allowed as Schemas['BackendName'][],
      // Sent only when changed: saving other fields must not pin the value of the start.
      ...(!floorOff && floor !== floorSaved ? { disk_floor_gib: floor } : {}),
      // Sent only when changed: the hook wait and the CPU cap keep what the agent reports otherwise.
      ...(mode !== modeSaved ? { mode } : {}),
      ...(battery !== batterySaved ? { pause_on_battery: battery } : {}),
      ...(hook !== hookSaved ? { gate_max_wait_minutes: hook } : {}),
      ...(!capUnsupported && cap !== capSaved
        ? { cpu_cap_pct: cap as Schemas['CpuCapPct'] }
        : {}),
    }),
    [mem, cpu, slots, drain, allowed, floor, floorOff, floorSaved, mode, modeSaved, battery, batterySaved, hook, hookSaved, cap, capSaved, capUnsupported],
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
    if (hook < 1 || hook > HOOK_WAIT_MAX)
      problems.push(
        `${BUDGET_WORDS.gate.label} must be from 1 to ${HOOK_WAIT_MAX} minutes.`,
      );
    setErrors(problems);
    if (problems.length) return;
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
  const factsSection = (
    <>
      <Section title="Facts">
        <FactGrid
          items={[
            { name: 'State', value: <Status kind={state.kind} word={state.word} /> },
            { name: 'Last seen', value: formatPast(m.last_seen_at) },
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
    </>
  );
  const recoverySection = (
    <>
      <RecoverySection m={m} onChanged={onChanged} />
    </>
  );
  const runnersSection = (
    <>
      <MachineRunners m={m} flat={flat} />
    </>
  );
  const actionsSection = (
    <>
      <MachineActionsPane
        m={m}
        onChanged={onChanged}
        onRemoved={() => void navigate(MACHINES_PATH)}
        flat={flat}
      />
    </>
  );
  const uptimeSection = (
    <>
      <MachineUptimeSection machineId={m.id} />
    </>
  );
  const settingsSection = (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        void save.run();
      }}
    >
      <Stack>
        <ErrorSummary errors={errors} />
        <Section title="When it works">
          <Stack>
            <ChoiceField
              label="Mode"
              help={MODE_HELP[mode]}
              value={mode}
              choices={MODES.map((c) => ({
                ...c,
                ...(!admin ? { disabledReason: why } : {}),
              }))}
              onChange={(v) => setMode(v as Schemas['MachineMode'])}
            />
            <Switch
              label="Pause on battery"
              on={mode === 'always' ? false : battery}
              disabledReason={mode === 'always' ? 'Always ignores the battery.' : why}
              onChange={setBattery}
            />
            <PauseControls m={m} onChanged={onChanged} />
          </Stack>
        </Section>
        <Section title="Budget and slots">
          <Stack>
            <FieldGrid>
              <NumberField
                label={BUDGET_WORDS.memory.label}
                help={withHint(BUDGET_WORDS.memory.help, hint.memory)}
                value={mem}
                unit="%"
                min={1}
                max={100}
                changed={mem !== m.settings.budget_memory_pct}
                onChange={setMem}
              />
              <NumberField
                label={BUDGET_WORDS.cpu.label}
                help={withHint(BUDGET_WORDS.cpu.help, hint.cpu)}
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
              {floorOff ? (
                <Facts items={[{ name: 'Free disk to keep', value: 'Off' }]} />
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
              <NumberField
                anchorId="gate-max-wait"
                label="Wait for the job-started hook"
                help={BUDGET_WORDS.gate.help}
                value={hook}
                unit={BUDGET_WORDS.gate.unit}
                min={1}
                max={HOOK_WAIT_MAX}
                changed={hook !== hookSaved}
                error={
                  hookSaved > HOOK_WAIT_MAX && hook === hookSaved
                    ? `Saved as ${hookSaved} minutes. The hook cuts the wait to ${HOOK_WAIT_MAX}. Set ${HOOK_WAIT_MAX} or less and save.`
                    : undefined
                }
                onChange={setHook}
              />
            </FieldGrid>
            <ChoiceField
              label="CPU cap while someone uses the computer"
              help={
                capUnsupported
                  ? 'Not supported on macOS yet. The runners use all the CPU.'
                  : 'The most CPU the runner processes may use. The load budget stays as it is.'
              }
              value={String(cap)}
              choices={CAPS.map((c) => ({
                value: String(c),
                label: `${c}%`,
                ...(capUnsupported
                  ? { disabledReason: 'Not supported on macOS yet.' }
                  : {}),
              }))}
              onChange={(v) => setCap(Number(v))}
            />
            {floorOff ? (
              <Text>
                The floor is off in config.toml on this machine. It cannot be changed here.
              </Text>
            ) : null}
            {m.backends.length > 0 ? (
              <Stack gap="tight">
                <Text>
                  <b>Runners live as</b>
                </Text>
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
                    help={b.usable ? (b.version ?? '') : ''}
                    {...(!admin || !b.usable
                      ? { disabledReason: !admin ? why : (b.reason ?? 'Not usable here.') }
                      : {})}
                  />
                ))}
              </Stack>
            ) : null}
          </Stack>
        </Section>
      </Stack>
    </form>
  );
  const statusMessages = (
    <>
      {saved ? <Message tone="done">Settings saved.</Message> : null}
      {save.error ? (
        <Message tone="problem">Could not save. {save.error} Try again.</Message>
      ) : null}
    </>
  );
  const sections = (
    <>
      {factsSection}
      {recoverySection}
      {runnersSection}
      {actionsSection}
      {uptimeSection}
      {settingsSection}
      {statusMessages}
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
        setMode(modeSaved);
        setBattery(batterySaved);
        setHook(hookSaved);
        setCap(capSaved);
        setErrors([]);
      }}
      submit={false}
      busy={save.busy}
      blocked={!admin}
      why={why}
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
  if (compose)
    return compose({
      m,
      reload: onChanged,
      notices,
      facts: factsSection,
      recovery: recoverySection,
      runners: runnersSection,
      actions: actionsSection,
      uptime: uptimeSection,
      settings: settingsSection,
      status: statusMessages,
      edit,
      dialogs,
    });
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

const MODES = [
  { value: 'automatic', label: 'Automatic' },
  { value: 'always', label: 'Always' },
  { value: 'paused', label: 'Paused' },
] as const;

const MODE_HELP: Record<string, string> = {
  automatic: 'Takes jobs. Pauses on battery and while you have paused it from the tray.',
  always: 'Takes jobs on battery too. A pause from the tray still holds.',
  paused: 'Takes no new job. The jobs that run finish.',
};

const withHint = (help: string, hint: string | undefined) =>
  hint ? `${help} ${hint}` : help;

/**
 * The recommendation of the former Pool size pane, as a hint on the budget fields (LOOK334, D563): the half of the free
 * room the controller computes, as a share of the memory and of the CPUs of the PC.
 */
function useBudgetHint(m: Machine): { memory?: string; cpu?: string } {
  const client = useClient();
  const [hint, setHint] = useState<{ memory?: string; cpu?: string }>({});
  useEffect(() => {
    let on = true;
    void unwrap(
      client.POST('/api/v1/machines/{machineId}/pool-size-check', {
        params: { path: { machineId: m.id } },
        body: {
          pool_memory_gib: MIN_GIB,
          pool_cpus: MIN_CPUS,
        },
      }),
    )
      .then((c) => {
        const r = c.known ? c.recommended_half : undefined;
        if (!on || !r) return;
        const pct = c.total_gib ? Math.round((r.memory_gib / c.total_gib) * 100) : undefined;
        const cores = m.facts?.cores;
        const cpct = cores ? Math.round((r.cpus / cores) * 100) : undefined;
        const next: { memory?: string; cpu?: string } = {
          memory: `Recommended: ${pct !== undefined ? `${pct}% ` : ''}(about ${gib(r.memory_gib)}, ${cpuWord(r.cpus)}).`,
        };
        if (cpct !== undefined)
          next.cpu = `Recommended: ${cpct}% (about ${cpuWord(r.cpus)}).`;
        setHint(next);
      })
      .catch(() => undefined);
    return () => {
      on = false;
    };
  }, [client, m.id, m.facts?.cores]);
  return hint;
}

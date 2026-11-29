// Concept 05: Table Is The Page. Menu on the left, then one title, one line of filters, a dense table and a
// bottom action bar. Words come from ConceptProps (data.ts); this file holds glyphs, numbers and structure.
import { useState } from 'react';
import type { CSSProperties, ReactElement, ReactNode } from 'react';
import { Link } from 'react-router-dom';
import './style.css';
import { fmt } from '../../data.ts';
import type {
  DoctorFinding,
  Job,
  JobState,
  Machine,
  MachineState,
  Repository,
  Severity,
} from '../../data.ts';
import type { ConceptProps, ScreenId } from '../../screens.ts';
import { ActionBar, Chips, DataTable, GLYPH, Strip } from './Table.tsx';
import type { Col, Tone } from './Table.tsx';

type P = ConceptProps;

const MACHINE_TONE: Record<MachineState, Tone> = {
  online: 'done',
  busy: 'note',
  drained: 'needs-you',
  offline: 'problem',
};
const JOB_TONE: Record<JobState, Tone> = {
  queued: 'muted',
  running: 'note',
  succeeded: 'done',
  failed: 'problem',
  cancelled: 'muted',
};
const SEVERITY_TONE: Record<Severity, Tone> = {
  problem: 'problem',
  'needs-you': 'needs-you',
  note: 'note',
};

const slotsText = (m: Machine) => `${m.slotsUsed} / ${m.slotsTotal}`;
const machineTone = (m: Machine): Tone =>
  m.overBudget ? 'problem' : MACHINE_TONE[m.state];

/** A tone word with its glyph, never colour alone. */
function Word({ tone, children }: { tone: Tone; children: ReactNode }) {
  return (
    <span className={`c05-word c05-tone-${tone}`}>
      <span aria-hidden="true">{GLYPH[tone]}</span> {children}
    </span>
  );
}

function Load({ m, p }: { m: Machine; p: P }) {
  const bar = { '--load': `${m.load}%`, '--budget': `${m.loadBudget}%` } as CSSProperties;
  return (
    <span className="c05-load">
      <span className="c05-loadbar" style={bar} aria-hidden="true" />
      <span>
        {fmt.percent(m.load)} / {fmt.percent(m.loadBudget)}
      </span>
      {m.overBudget ? <Word tone="problem">{p.ui.overBudget}</Word> : null}
    </span>
  );
}

function machineCols(p: P, compact = false): Col<Machine>[] {
  const c = p.ui.columns;
  const all: Col<Machine>[] = [
    { id: 'system', label: c.system, sort: (m) => m.os, cell: (m) => p.ui.os[m.os] },
    { id: 'cpu', wrap: true, label: c.cpu, sort: (m) => m.cpu, cell: (m) => m.cpu },
    {
      id: 'memory',
      label: c.memory,
      num: true,
      sort: (m) => m.memoryGb,
      cell: (m) => `${m.memoryGb} GB`,
    },
    {
      id: 'load',
      label: c.load,
      sort: (m) => m.load,
      cell: (m) => <Load m={m} p={p} />,
    },
    {
      id: 'slots',
      label: c.slots,
      num: true,
      sort: (m) => m.slotsUsed,
      cell: (m) => slotsText(m),
    },
    {
      id: 'state',
      label: c.state,
      sort: (m) => p.ui.machineState[m.state],
      cell: (m) => <Word tone={MACHINE_TONE[m.state]}>{p.ui.machineState[m.state]}</Word>,
    },
    {
      id: 'seen',
      label: c.lastSeen,
      num: true,
      sort: (m) => m.lastSeen,
      cell: (m) => m.lastSeen,
    },
  ];
  return compact ? all.filter((x) => ['load', 'slots', 'state'].includes(x.id)) : all;
}

function machineName(p: P): Col<Machine> {
  return {
    id: 'machine',
    label: p.ui.columns.machine,
    sort: (m) => m.name,
    cell: (m) => <Link to={p.href('machine')}>{m.name}</Link>,
  };
}

function jobName(p: P): Col<Job> {
  return {
    id: 'job',
    wrap: true,
    label: p.ui.columns.job,
    sort: (j) => `${j.workflow} / ${j.name}`,
    cell: (j) => `${j.workflow} / ${j.name}`,
  };
}

function jobCols(p: P, keep?: readonly string[]): Col<Job>[] {
  const c = p.ui.columns;
  const all: Col<Job>[] = [
    {
      id: 'repo',
      label: c.repository,
      sort: (j) => j.repository,
      cell: (j) => j.repository,
    },
    { id: 'branch', label: c.branch, sort: (j) => j.branch, cell: (j) => j.branch },
    {
      id: 'status',
      label: c.status,
      sort: (j) => p.ui.jobState[j.state],
      cell: (j) => (
        <Word tone={JOB_TONE[j.state]}>
          {p.ui.jobState[j.state]}
          {j.state === 'running' && j.progress !== null
            ? ` ${fmt.percent(j.progress)}`
            : ''}
        </Word>
      ),
    },
    {
      id: 'why',
      wrap: true,
      label: c.why,
      sort: (j) => (j.waitReason ? p.ui.waitShort[j.waitReason] : ''),
      cell: (j) => (j.waitReason ? p.ui.waitShort[j.waitReason] : ''),
    },
    {
      id: 'machine',
      label: c.machine,
      sort: (j) => j.machine ?? '',
      cell: (j) => j.machine ?? p.ui.noMachine,
    },
    {
      id: 'queued',
      label: c.queued,
      num: true,
      sort: (j) => j.queuedAt,
      cell: (j) => j.queuedAt,
    },
    {
      id: 'waited',
      label: c.waited,
      num: true,
      sort: (j) => j.waited,
      cell: (j) => fmt.duration(j.waited),
    },
    {
      id: 'ran',
      label: c.ran,
      num: true,
      sort: (j) => j.ran ?? -1,
      cell: (j) => (j.ran === null ? '' : fmt.duration(j.ran)),
    },
  ];
  return keep ? all.filter((x) => keep.includes(x.id)) : all;
}

function findingCols(p: P): Col<DoctorFinding>[] {
  return [
    {
      id: 'severity',
      label: p.ui.columns.state,
      sort: (f) => p.ui.severity[f.severity],
      cell: (f) => (
        <Word tone={SEVERITY_TONE[f.severity]}>{p.ui.severity[f.severity]}</Word>
      ),
    },
    { id: 'text', wrap: true, label: p.ui.columns.why, cell: (f) => f.text },
    {
      id: 'fix',
      label: p.ui.actions.open,
      cell: (f) => (
        <button type="button" className="c05-btn">
          {f.fix}
        </button>
      ),
    },
  ];
}

/** A section: heading, optional hint, then the table. */
function Section({
  id,
  title,
  hint,
  children,
}: {
  id: string;
  title: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <section className="c05-section" aria-labelledby={id}>
      <h2 id={id}>{title}</h2>
      {hint ? <p className="c05-hint">{hint}</p> : null}
      {children}
    </section>
  );
}

// ------------------------------------------------------------------------------------------------ screens

function Overview(p: P) {
  const { data, ui } = p;
  const s = data.summary;
  const t = ui.tiles;
  const next = data.jobs.filter((j) => j.state === 'queued');
  return (
    <>
      <Strip
        items={[
          [t.machinesOnline, `${s.machinesOnline} / ${s.machinesTotal}`],
          [t.slotsBusy, `${s.slotsBusy} / ${s.slotsTotal}`],
          [t.queue, String(s.queueLength), s.queueLength > 0 ? 'needs-you' : undefined],
          [t.jobsToday, fmt.num(s.jobsToday)],
          [t.minutesSaved, fmt.num(s.minutesSaved)],
          [t.moneySaved, fmt.money(s.savedCents)],
        ]}
      />
      <Section id="c05-needs" title={ui.sections.needsYou}>
        <DataTable
          labelledBy="c05-needs"
          ui={ui}
          rows={data.needsYou}
          rowKey={(n) => n.id}
          tone={() => 'needs-you'}
          empty={ui.empty.needsYou}
          name={{ id: 'text', wrap: true, label: ui.columns.why, cell: (n) => n.text }}
          cols={[
            {
              id: 'sev',
              label: ui.columns.state,
              cell: () => <Word tone="needs-you">{ui.severity['needs-you']}</Word>,
            },
            {
              id: 'act',
              label: ui.actions.open,
              cell: (n) => (
                <Link className="c05-btn" to={p.href(n.screen)}>
                  {n.action}
                </Link>
              ),
            },
          ]}
        />
      </Section>
      <Section id="c05-doctor" title={ui.sections.doctor}>
        <DataTable
          labelledBy="c05-doctor"
          ui={ui}
          rows={data.findings}
          rowKey={(f) => f.id}
          tone={(f) => SEVERITY_TONE[f.severity]}
          empty={ui.empty.findings}
          name={{ id: 'title', label: ui.columns.job, cell: (f) => f.title }}
          cols={findingCols(p)}
        />
      </Section>
      <Section id="c05-machines" title={ui.sections.machines}>
        <DataTable
          labelledBy="c05-machines"
          ui={ui}
          rows={data.machines}
          rowKey={(m) => m.id}
          tone={machineTone}
          empty={ui.empty.machines}
          name={machineName(p)}
          cols={machineCols(p, true)}
        />
      </Section>
      <Section id="c05-next" title={ui.sections.nextToStart} hint={ui.hints.nextToStart}>
        <DataTable
          labelledBy="c05-next"
          ui={ui}
          rows={next}
          rowKey={(j) => j.id}
          tone={(j) => JOB_TONE[j.state]}
          empty={ui.empty.queue}
          name={jobName(p)}
          cols={jobCols(p, ['repo', 'why', 'waited'])}
          defaultSort={{ id: 'waited', dir: -1 }}
        />
      </Section>
      <ActionBar count={`${data.needsYou.length} ${GLYPH['needs-you']}`}>
        <Link className="c05-btn c05-primary" to={p.href('add-machine')}>
          {ui.actions.addMachine}
        </Link>
      </ActionBar>
    </>
  );
}

function Machines(p: P) {
  const { data, ui } = p;
  const [state, setState] = useState('all');
  const [sel, setSel] = useState<string | null>(null);
  const [stopped, setStopped] = useState<readonly string[]>([]);
  const rows = data.machines.filter((m) => state === 'all' || m.state === state);
  const chosen = data.machines.find((m) => m.id === sel);
  const isStopped = chosen
    ? stopped.includes(chosen.id) || chosen.state === 'drained'
    : false;
  const chips = [
    { id: 'all', label: ui.filters.all },
    ...(Object.keys(ui.machineState) as MachineState[]).map((k) => ({
      id: k,
      label: ui.machineState[k],
    })),
  ];
  return (
    <>
      <p className="c05-hint">{ui.hints.machinesIntro}</p>
      <Filters
        id="c05-fm"
        label={ui.filters.state}
        active={state !== 'all'}
        total={data.machines.length}
        shown={rows.length}
        clearLabel={ui.actions.clear}
        onClear={() => setState('all')}
      >
        <Chips chips={chips} value={state} onChange={setState} labelledBy="c05-fm" />
      </Filters>
      <DataTable
        labelledBy="c05-h1"
        ui={ui}
        rows={rows}
        rowKey={(m) => m.id}
        tone={machineTone}
        empty={ui.empty.machines}
        name={machineName(p)}
        cols={machineCols(p)}
        chooser
        hidden={['cpu', 'seen']}
        selected={sel}
        onSelect={setSel}
      />
      <ActionBar count={`${rows.length} / ${data.machines.length}`}>
        {chosen ? (
          <>
            <button
              type="button"
              className="c05-btn"
              onClick={() =>
                setStopped(
                  isStopped
                    ? stopped.filter((x) => x !== chosen.id)
                    : [...stopped, chosen.id],
                )
              }
            >
              {isStopped ? ui.actions.resume : ui.actions.stopNewJobs}
            </button>
            <Link className="c05-btn" to={p.href('machine')}>
              {ui.actions.open}
            </Link>
          </>
        ) : null}
        <Link className="c05-btn c05-primary" to={p.href('add-machine')}>
          {ui.actions.addMachine}
        </Link>
      </ActionBar>
    </>
  );
}

/** The filter line: chips on the left; on the right a mark that says a filter is on, and a way to clear it. */
function Filters({
  id,
  label,
  active,
  shown,
  total,
  clearLabel,
  onClear,
  children,
}: {
  id: string;
  label: string;
  active: boolean;
  shown: number;
  total: number;
  clearLabel: string;
  onClear: () => void;
  children: ReactNode;
}) {
  return (
    <div className="c05-filters" data-active={active || undefined}>
      <span id={id} className="c05-filterlabel">
        <span aria-hidden="true">{active ? '▼' : '▽'}</span> {label}
      </span>
      {children}
      <span className="c05-filtercount" aria-live="polite">
        {shown} / {total}
      </span>
      <button type="button" className="c05-btn" onClick={onClear} disabled={!active}>
        {clearLabel}
      </button>
    </div>
  );
}

function MachineScreen(p: P) {
  const { data, ui } = p;
  const d = data.machineDetail;
  const m = d.machine;
  const f = ui.facts;
  const c = ui.columns;
  const [stopped, setStopped] = useState(false);
  const facts: [string, ReactNode][] = [
    [f.os, `${ui.os[m.os]}, ${d.osVersion}`],
    [f.cpu, m.cpu],
    [f.cores, String(m.cores)],
    [f.memory, `${m.memoryGb} GB`],
    [f.disk, `${d.diskGb} GB`],
    [f.diskFree, `${d.diskFreeGb} GB`],
    [f.agent, d.agentVersion],
    [f.uptime, d.uptime],
    [f.lastSeen, m.lastSeen],
    [f.load, <Load key="l" m={m} p={p} />],
    [f.loadBudget, fmt.percent(m.loadBudget)],
    [f.slots, slotsText(m)],
  ];
  const jobOf = (id: string | null) => data.jobs.find((j) => j.id === id);
  const stateWord = stopped ? ui.machineState.drained : ui.machineState[m.state];
  return (
    <>
      <Strip
        items={[
          [c.machine, m.name],
          [c.state, stateWord, stopped ? 'needs-you' : MACHINE_TONE[m.state]],
          [
            c.load,
            `${fmt.percent(m.load)} / ${fmt.percent(m.loadBudget)}`,
            m.overBudget ? 'problem' : undefined,
          ],
          [c.slots, slotsText(m)],
        ]}
      />
      <Section id="c05-doctor" title={ui.sections.doctor}>
        <DataTable
          labelledBy="c05-doctor"
          ui={ui}
          rows={d.findings}
          rowKey={(x) => x.id}
          tone={(x) => SEVERITY_TONE[x.severity]}
          empty={ui.empty.findings}
          name={{ id: 'title', label: c.job, cell: (x) => x.title }}
          cols={findingCols(p)}
        />
      </Section>
      <Section id="c05-specs" title={ui.sections.specs}>
        <table className="c05-table c05-facts" aria-labelledby="c05-specs">
          <thead>
            <tr>
              <th scope="col">
                <span className="kit-sr">{ui.sections.specs}</span>
              </th>
              <th scope="col">
                <span className="kit-sr">{c.status}</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {facts.map(([k, v]) => (
              <tr key={k} className="c05-row">
                <th scope="row">{k}</th>
                <td data-label="">{v}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Section>
      <Section id="c05-runners" title={ui.sections.runners}>
        <DataTable
          labelledBy="c05-runners"
          ui={ui}
          rows={d.runners}
          rowKey={(r) => r.id}
          tone={(r) => (r.online ? (r.jobId ? 'note' : 'done') : 'problem')}
          empty={ui.empty.runners}
          name={{
            id: 'runner',
            label: c.runner,
            sort: (r) => r.name,
            cell: (r) => r.name,
          }}
          cols={[
            {
              id: 'backend',
              label: c.backend,
              sort: (r) => r.backend,
              cell: (r) => ui.backend[r.backend],
            },
            {
              id: 'kind',
              label: c.kind,
              sort: (r) => r.persistence,
              cell: (r) => ui.persistence[r.persistence],
            },
            {
              id: 'labels',
              wrap: true,
              label: c.labels,
              cell: (r) => r.labels.join(', '),
            },
            {
              id: 'job',
              wrap: true,
              label: c.currentJob,
              cell: (r) => {
                const j = jobOf(r.jobId);
                return j ? `${j.workflow} / ${j.name}` : ui.idle;
              },
            },
            {
              id: 'age',
              label: c.age,
              num: true,
              sort: (r) => r.ageSeconds,
              cell: (r) => fmt.duration(r.ageSeconds),
            },
          ]}
        />
      </Section>
      <Section id="c05-recent" title={ui.sections.recentJobs}>
        <DataTable
          labelledBy="c05-recent"
          ui={ui}
          rows={d.recentJobs}
          rowKey={(j) => j.id}
          tone={(j) => JOB_TONE[j.state]}
          empty={ui.empty.jobs}
          name={jobName(p)}
          cols={jobCols(p, ['repo', 'status', 'waited', 'ran'])}
        />
      </Section>
      <Section id="c05-caches" title={ui.sections.caches}>
        <DataTable
          labelledBy="c05-caches"
          ui={ui}
          rows={d.caches}
          rowKey={(k) => k.id}
          tone={(k) => (k.capGb !== null && k.sizeGb / k.capGb > 0.9 ? 'note' : 'done')}
          empty={ui.empty.caches}
          name={{ id: 'cache', label: c.cache, sort: (k) => k.name, cell: (k) => k.name }}
          cols={[
            {
              id: 'size',
              label: c.size,
              num: true,
              sort: (k) => k.sizeGb,
              cell: (k) =>
                `${fmt.gb(k.sizeGb)}${k.capGb === null ? `, ${ui.noCap}` : ` / ${fmt.gb(k.capGb)}`}`,
            },
            {
              id: 'wiped',
              label: c.lastWiped,
              num: true,
              cell: (k) => k.lastWiped ?? ui.never,
            },
            {
              id: 'wipe',
              label: ui.actions.wipe,
              cell: () => (
                <button type="button" className="c05-btn">
                  {ui.actions.wipe}
                </button>
              ),
            },
          ]}
        />
      </Section>
      <ActionBar count={slotsText(m)}>
        <span className="c05-hint">{ui.hints.stopNewJobs}</span>
        <button
          type="button"
          className="c05-btn c05-primary"
          aria-pressed={stopped}
          onClick={() => setStopped(!stopped)}
        >
          {stopped ? ui.actions.resume : ui.actions.stopNewJobs}
        </button>
      </ActionBar>
    </>
  );
}

function Jobs(p: P) {
  const { data, ui } = p;
  const [state, setState] = useState('all');
  const [repo, setRepo] = useState('');
  const [q, setQ] = useState('');
  const [sel, setSel] = useState<string | null>(null);
  const needle = q.trim().toLowerCase();
  const rows = data.jobs.filter(
    (j) =>
      (state === 'all' || j.state === state) &&
      (!repo || j.repository === repo) &&
      (!needle ||
        `${j.workflow} ${j.name} ${j.repository}`.toLowerCase().includes(needle)),
  );
  const active = state !== 'all' || repo !== '' || needle !== '';
  const chosen = data.jobs.find((j) => j.id === sel);
  const chips = [
    { id: 'all', label: ui.filters.all },
    ...(Object.keys(ui.jobState) as JobState[]).map((k) => ({
      id: k,
      label: ui.jobState[k],
    })),
  ];
  const repos = [...new Set(data.jobs.map((j) => j.repository))].sort();
  return (
    <>
      <p className="c05-hint">{ui.hints.jobsIntro}</p>
      <Filters
        id="c05-fj"
        label={ui.filters.state}
        active={active}
        total={data.jobs.length}
        shown={rows.length}
        clearLabel={ui.actions.clear}
        onClear={() => {
          setState('all');
          setRepo('');
          setQ('');
        }}
      >
        <Chips chips={chips} value={state} onChange={setState} labelledBy="c05-fj" />
        <label className="c05-field">
          <span className="kit-sr">{ui.filters.repository}</span>
          <select value={repo} onChange={(e) => setRepo(e.target.value)}>
            <option value="">{ui.filters.repository}</option>
            {repos.map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </select>
        </label>
        <label className="c05-field">
          <span className="kit-sr">{ui.filters.searchLabel}</span>
          <input
            type="search"
            value={q}
            placeholder={ui.filters.searchPlaceholder}
            onChange={(e) => setQ(e.target.value)}
          />
        </label>
      </Filters>
      <DataTable
        labelledBy="c05-h1"
        ui={ui}
        rows={rows}
        rowKey={(j) => j.id}
        tone={(j) => JOB_TONE[j.state]}
        empty={ui.empty.jobs}
        name={jobName(p)}
        cols={jobCols(p)}
        chooser
        hidden={['branch', 'queued']}
        selected={sel}
        onSelect={setSel}
      />
      <ActionBar count={`${rows.length} / ${data.jobs.length}`}>
        {chosen?.waitReason ? (
          <span className="c05-hint">{ui.waitReason[chosen.waitReason]}</span>
        ) : null}
        <button type="button" className="c05-btn c05-primary">
          {ui.actions.refresh}
        </button>
      </ActionBar>
    </>
  );
}

function Repositories(p: P) {
  const { data, ui } = p;
  const c = ui.columns;
  const [pool, setPool] = useState('all');
  const [off, setOff] = useState<readonly string[]>(
    data.repositories.filter((r) => !r.poolOn).map((r) => r.id),
  );
  const [sel, setSel] = useState<string | null>(null);
  const on = (r: Repository) => !off.includes(r.id);
  const rows = data.repositories.filter(
    (r) => pool === 'all' || (pool === 'on') === on(r),
  );
  const chosen = data.repositories.find((r) => r.id === sel);
  const toggle = (r: Repository) =>
    setOff(on(r) ? [...off, r.id] : off.filter((x) => x !== r.id));
  const VAR_TONE = { set: 'done', missing: 'needs-you', differs: 'note' } as const;
  return (
    <>
      <p className="c05-hint">{ui.hints.repositoriesIntro}</p>
      <Filters
        id="c05-fr"
        label={c.pool}
        active={pool !== 'all'}
        total={data.repositories.length}
        shown={rows.length}
        clearLabel={ui.actions.clear}
        onClear={() => setPool('all')}
      >
        <Chips
          chips={[
            { id: 'all', label: ui.filters.all },
            { id: 'on', label: ui.poolOn },
            { id: 'off', label: ui.poolOff },
          ]}
          value={pool}
          onChange={setPool}
          labelledBy="c05-fr"
        />
      </Filters>
      <DataTable
        labelledBy="c05-h1"
        ui={ui}
        rows={rows}
        rowKey={(r) => r.id}
        tone={(r) => (on(r) ? 'done' : 'muted')}
        empty={ui.empty.repositories}
        name={{
          id: 'repo',
          label: c.repository,
          sort: (r) => r.fullName,
          cell: (r) => r.fullName,
        }}
        cols={[
          {
            id: 'pool',
            label: c.pool,
            sort: (r) => (on(r) ? 0 : 1),
            cell: (r) => (
              <Word tone={on(r) ? 'done' : 'muted'}>
                {on(r) ? ui.poolOn : ui.poolOff}
              </Word>
            ),
          },
          { id: 'labels', wrap: true, label: c.labels, cell: (r) => r.labels.join(', ') },
          {
            id: 'limit',
            label: c.parallelLimit,
            num: true,
            sort: (r) => r.parallelLimit ?? 999,
            cell: (r) => (r.parallelLimit === null ? ui.noLimit : r.parallelLimit),
          },
          {
            id: 'priority',
            label: c.priority,
            sort: (r) => r.priority,
            cell: (r) => ui.priority[r.priority],
          },
          {
            id: 'vars',
            label: c.variables,
            sort: (r) => r.variables,
            cell: (r) => (
              <Word tone={VAR_TONE[r.variables]}>{ui.variables[r.variables]}</Word>
            ),
          },
          {
            id: 'jobs',
            label: c.jobsToday,
            num: true,
            sort: (r) => r.jobsToday,
            cell: (r) => r.jobsToday,
          },
          {
            id: 'wait',
            label: c.medianWait,
            num: true,
            sort: (r) => r.medianWait,
            cell: (r) => fmt.duration(r.medianWait),
          },
          {
            id: 'run',
            label: c.medianRun,
            num: true,
            sort: (r) => r.medianRun,
            cell: (r) => fmt.duration(r.medianRun),
          },
        ]}
        chooser
        hidden={['labels']}
        selected={sel}
        onSelect={setSel}
      />
      <ActionBar count={`${rows.length} / ${data.repositories.length}`}>
        {chosen ? (
          <button
            type="button"
            className="c05-btn c05-primary"
            onClick={() => toggle(chosen)}
          >
            {on(chosen) ? ui.actions.turnOff : ui.actions.turnOn}
          </button>
        ) : null}
      </ActionBar>
    </>
  );
}

function AddMachine(p: P) {
  const { data, ui, wizardState, wizardHref } = p;
  const w = data.wizard;
  const w2 = ui.wizardWords;
  const st = w.states[wizardState];
  const [system, setSystem] = useState<string>(w.systems[0]!.id);
  const [how, setHow] = useState<string>(w.methods[0]!.id);
  // The step words are the progress words of the data.
  const word = {
    done: w.states.done.progress[0]!.status,
    active: w.states.running.progress[1]!.status,
    later: w.states.running.progress[2]!.status,
    failed: w.states.failed.progress[0]!.status,
  };
  const stepKind = (i: number): keyof typeof word =>
    i < st.current
      ? 'done'
      : i === st.current
        ? st.id === 'failed'
          ? 'failed'
          : st.id === 'done'
            ? 'done'
            : 'active'
        : 'later';
  const KIND_TONE: Record<keyof typeof word, Tone> = {
    done: 'done',
    active: 'note',
    later: 'muted',
    failed: 'problem',
  };
  const showForm = st.current <= 1 || st.current === 3;
  const running = st.id === 'running';
  const states = Object.keys(w.states) as (keyof typeof w.states)[];
  const command = w.joinCommand[system as keyof typeof w.joinCommand];
  return (
    <>
      <nav className="c05-filters" aria-label={w2.stateLabel}>
        <span className="c05-filterlabel">
          <span aria-hidden="true">▽</span> {w2.stateLabel}
        </span>
        <div className="c05-chips">
          {states.map((k) => (
            <Link
              key={k}
              className="c05-chip"
              to={wizardHref(k)}
              aria-current={k === wizardState ? 'true' : undefined}
            >
              <span aria-hidden="true">{k === wizardState ? '◉' : '○'}</span>{' '}
              {w.states[k].label}
            </Link>
          ))}
        </div>
      </nav>
      <Section id="c05-steps" title={w2.steps}>
        <table className="c05-table c05-steps" aria-labelledby="c05-steps">
          <thead>
            <tr>
              <th scope="col" className="c05-tonecol">
                <span className="kit-sr">{ui.columns.status}</span>
              </th>
              <th scope="col">{w2.steps}</th>
              <th scope="col">{ui.columns.state}</th>
            </tr>
          </thead>
          <tbody>
            {w.steps.map((s, i) => {
              const k = stepKind(i);
              return (
                <tr
                  key={s.id}
                  className={`c05-row c05-tone-${KIND_TONE[k]}`}
                  data-selected={i === st.current || undefined}
                  aria-current={i === st.current ? 'step' : undefined}
                >
                  <td className="c05-tonecol" data-label="">
                    <span aria-hidden="true" className="c05-glyph">
                      {GLYPH[KIND_TONE[k]]}
                    </span>
                  </td>
                  <th scope="row">
                    <span className="c05-num-i">{i + 1}</span> {s.name}
                    <span className="c05-sub"> {s.line}</span>
                  </th>
                  <td data-label={ui.columns.state}>
                    <Word tone={KIND_TONE[k]}>{word[k]}</Word>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </Section>
      <p
        className={`c05-line c05-tone-${st.id === 'failed' ? 'problem' : st.id === 'done' ? 'done' : 'muted'}`}
        role="status"
      >
        <span aria-hidden="true">
          {GLYPH[st.id === 'failed' ? 'problem' : st.id === 'done' ? 'done' : 'note']}
        </span>{' '}
        {st.line}
      </p>
      {showForm ? (
        <>
          <Section id="c05-system" title={w2.system}>
            <Options
              labelledBy="c05-system"
              name="c05-system"
              value={system}
              onChange={setSystem}
              options={w.systems}
            />
          </Section>
          <Section id="c05-how" title={w2.how}>
            <Options
              labelledBy="c05-how"
              name="c05-how"
              value={how}
              onChange={setHow}
              options={w.methods}
            />
          </Section>
          <Section id="c05-command" title={w2.command}>
            <pre className="c05-pre">{command}</pre>
            <p className="c05-code">
              <span>{w2.oneTimeCode}</span> <code>{w.oneTimeCode}</code>{' '}
              <span className="c05-hint">{w.codeLine}</span>
            </p>
          </Section>
        </>
      ) : null}
      <Section id="c05-live" title={w2.live}>
        <table className="c05-table c05-steps" aria-labelledby="c05-live">
          <thead>
            <tr>
              <th scope="col" className="c05-tonecol">
                <span className="kit-sr">{ui.columns.status}</span>
              </th>
              <th scope="col">{ui.columns.job}</th>
              <th scope="col">{ui.columns.state}</th>
            </tr>
          </thead>
          <tbody>
            {st.progress.map((x) => (
              <tr key={x.name} className="c05-row">
                <td className="c05-tonecol" data-label="">
                  <span aria-hidden="true" className="c05-glyph">
                    {GLYPH[KIND_TONE[x.status]]}
                  </span>
                </td>
                <th scope="row">{x.name}</th>
                <td data-label={ui.columns.state}>
                  <Word tone={KIND_TONE[x.status]}>{x.status}</Word>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Section>
      <ActionBar
        count={`${Math.min(st.current + 1, w.steps.length)} / ${w.steps.length}`}
      >
        {st.stop ? (
          <Link className="c05-btn" to={wizardHref('first-run')}>
            {st.stop}
          </Link>
        ) : null}
        {running ? (
          <button type="button" className="c05-btn c05-primary" disabled aria-busy="true">
            <span aria-hidden="true" className="c05-spin">
              ◐
            </span>{' '}
            {st.primary}
          </button>
        ) : (
          <Link
            className="c05-btn c05-primary"
            to={
              st.id === 'first-run'
                ? wizardHref('running')
                : st.id === 'failed'
                  ? wizardHref('first-run')
                  : p.href('machines')
            }
          >
            {st.primary}
          </Link>
        )}
      </ActionBar>
    </>
  );
}

/** Radio choices as table rows: the radio first, the name after it. */
function Options({
  name,
  value,
  onChange,
  options,
  labelledBy,
}: {
  labelledBy: string;
  name: string;
  value: string;
  onChange: (v: string) => void;
  options: readonly { id: string; label: string }[];
}) {
  return (
    <div role="radiogroup" className="c05-options" aria-labelledby={labelledBy}>
      {options.map((o) => (
        <label key={o.id} className="c05-option" data-on={value === o.id || undefined}>
          <input
            type="radio"
            name={name}
            checked={value === o.id}
            onChange={() => onChange(o.id)}
          />
          <span aria-hidden="true">{value === o.id ? '◉' : '○'}</span> {o.label}
        </label>
      ))}
    </div>
  );
}

// ------------------------------------------------------------------------------------------------ frame

export default function Concept(p: P): ReactElement {
  const { ui, screen, screens, href, data } = p;
  const body: Record<ScreenId, ReactElement> = {
    overview: <Overview {...p} />,
    machines: <Machines {...p} />,
    machine: <MachineScreen {...p} />,
    jobs: <Jobs {...p} />,
    repositories: <Repositories {...p} />,
    'add-machine': <AddMachine {...p} />,
  };
  const [tall, setTall] = useState(false);
  return (
    <div className="c05-app" data-density={tall ? '40' : '32'}>
      <aside className="c05-side">
        <p className="c05-brand">
          <span aria-hidden="true">▌</span>
          {ui.product}
        </p>
        <nav aria-label={ui.product}>
          <ul>
            {screens.map((s, i) => (
              <li key={s.id}>
                <Link to={href(s.id)} aria-current={s.id === screen ? 'page' : undefined}>
                  <span aria-hidden="true" className="c05-navkey">
                    {i + 1}
                  </span>
                  {ui.screens[s.id]}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </aside>
      <main id="screen" tabIndex={-1} className="c05-main">
        <header className="c05-head">
          <h1 id="c05-h1">
            <span aria-hidden="true" className="c05-prompt">
              ›
            </span>{' '}
            {ui.headings[screen]}
          </h1>
          <div className="c05-density" role="group" aria-labelledby="c05-h1">
            {[false, true].map((t) => (
              <button
                key={String(t)}
                type="button"
                className="c05-chip"
                aria-pressed={tall === t}
                onClick={() => setTall(t)}
              >
                {t ? 40 : 32}
              </button>
            ))}
          </div>
        </header>
        {body[screen]}
        <footer className="c05-foot">
          {ui.asOfLabel} {data.asOf}
        </footer>
      </main>
    </div>
  );
}

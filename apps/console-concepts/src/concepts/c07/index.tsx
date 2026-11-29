// Concept 07: Split Panes. List on the left, detail on the right, like lazygit panels. Selecting a row never
// leaves the page; on a phone the detail is a full-screen sheet with Back. All words come from data.ts.
import { useEffect, useId, useRef, useState } from 'react';
import type { CSSProperties, KeyboardEvent, ReactNode } from 'react';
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
  Runner,
  Severity,
  Ui,
  WizardState,
} from '../../data.ts';
import type { ConceptProps } from '../../screens.ts';

type Tone = 'done' | 'note' | 'needs' | 'problem' | 'quiet';
type P = ConceptProps;

const MACHINE_TONE: Record<MachineState, [Tone, string]> = {
  online: ['done', '●'],
  busy: ['note', '◐'],
  drained: ['needs', '▲'],
  offline: ['problem', '✕'],
};
const JOB_TONE: Record<JobState, [Tone, string]> = {
  queued: ['quiet', '◌'],
  running: ['note', '▶'],
  succeeded: ['done', '●'],
  failed: ['problem', '✕'],
  cancelled: ['quiet', '–'],
};
const SEVERITY_TONE: Record<Severity, [Tone, string]> = {
  problem: ['problem', '✕'],
  'needs-you': ['needs', '▲'],
  note: ['note', '◆'],
};
const STEP_TONE: Record<string, [Tone, string]> = {
  done: ['done', '●'],
  active: ['note', '›'],
  later: ['quiet', '◌'],
  failed: ['problem', '✕'],
};

/** A state: glyph and word together, never colour alone. */
function Tag({
  tone,
  glyph,
  children,
}: {
  tone: Tone;
  glyph: string;
  children: ReactNode;
}) {
  return (
    <span className={`c07-tag c07-tone-${tone}`}>
      <span aria-hidden="true">{glyph}</span>
      {children}
    </span>
  );
}

function Load({ m, ui }: { m: Machine; ui: Ui }) {
  const v = { '--load': `${m.load}%`, '--budget': `${m.loadBudget}%` } as CSSProperties;
  return (
    <span className="c07-load" style={v} data-over={m.overBudget ? 'true' : undefined}>
      <span className="c07-load-bar" aria-hidden="true" />
      <span className="c07-load-num">
        {fmt.percent(m.load)} / {fmt.percent(m.loadBudget)}
      </span>
      {m.overBudget ? (
        <Tag tone="needs" glyph="▲">
          {ui.overBudget}
        </Tag>
      ) : null}
    </span>
  );
}

function Facts({ rows }: { rows: readonly (readonly [string, ReactNode])[] }) {
  return (
    <dl className="c07-facts">
      {rows.map(([k, v]) => (
        <div key={k}>
          <dt>{k}</dt>
          <dd>{v}</dd>
        </div>
      ))}
    </dl>
  );
}

function Findings({ list, ui }: { list: readonly DoctorFinding[]; ui: Ui }) {
  if (list.length === 0) return null;
  return (
    <section className="c07-block" aria-labelledby={`c07-doc-${list[0]!.id}`}>
      <h3 id={`c07-doc-${list[0]!.id}`}>{ui.sections.doctor}</h3>
      <ul className="c07-findings">
        {list.map((f) => {
          const [tone, glyph] = SEVERITY_TONE[f.severity];
          return (
            <li key={f.id} className={`c07-find c07-edge-${tone}`}>
              <Tag tone={tone} glyph={glyph}>
                {ui.severity[f.severity]}
              </Tag>
              <strong>{f.title}</strong>
              <span className="c07-muted">{f.text}</span>
              <button type="button" className="c07-btn">
                {f.fix}
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

// ------------------------------------------------------------------------------------------------ the split

interface SplitProps {
  ui: Ui;
  listTitle: string;
  list: ReactNode;
  detailTitle: string;
  detail: ReactNode;
  /** Detail as a sheet on a phone. Wizard and other stacked splits pass false. */
  sheet: boolean;
  open: boolean;
  onBack: () => void;
  /** Changes with the selection so the detail slides in again. */
  detailKey: string;
}

function Split(p: SplitProps) {
  const [focus, setFocus] = useState<'list' | 'detail'>('list');
  const head = useRef<HTMLHeadingElement>(null);
  const listId = useId();
  const detailId = useId();
  const was = useRef(false);

  useEffect(() => {
    if (p.open && !was.current && window.matchMedia('(max-width: 800px)').matches) {
      head.current?.focus();
    }
    was.current = p.open;
  }, [p.open]);

  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'Escape' && p.open) p.onBack();
  };
  const onListKey = (e: KeyboardEvent<HTMLElement>) => {
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    const rows = Array.from(e.currentTarget.querySelectorAll<HTMLElement>('[data-row]'));
    const at = rows.indexOf(document.activeElement as HTMLElement);
    if (at < 0) return;
    const to = rows[at + (e.key === 'ArrowDown' ? 1 : -1)];
    if (to) {
      e.preventDefault();
      to.focus();
    }
  };

  return (
    <div
      className="c07-split"
      data-focus={focus}
      data-sheet={p.sheet ? 'true' : undefined}
      data-open={p.open ? 'true' : 'false'}
      onKeyDown={onKey}
    >
      <section
        className="c07-pane c07-pane-list"
        aria-labelledby={listId}
        onFocus={() => setFocus('list')}
        onPointerDown={() => setFocus('list')}
        onKeyDown={onListKey}
      >
        <h2 id={listId} className="c07-pane-title">
          {p.listTitle}
        </h2>
        {p.list}
      </section>
      <section
        className="c07-pane c07-pane-detail"
        aria-labelledby={detailId}
        onFocus={() => setFocus('detail')}
        onPointerDown={() => setFocus('detail')}
      >
        <div className="c07-sheetbar">
          <button type="button" className="c07-btn c07-back" onClick={p.onBack}>
            <span aria-hidden="true">‹</span> {p.ui.actions.back}
          </button>
        </div>
        <div className="c07-slide" key={p.detailKey}>
          <h2 id={detailId} className="c07-pane-title" tabIndex={-1} ref={head}>
            {p.detailTitle}
          </h2>
          {p.detail}
        </div>
      </section>
    </div>
  );
}

/** Selection state for one split: the chosen id, and whether the phone sheet is open. */
function useSelect(first: string | undefined) {
  const [id, setId] = useState<string | undefined>(first);
  const [open, setOpen] = useState(false);
  return {
    id,
    open,
    pick: (v: string) => setId(v),
    openRow: (v: string) => {
      setId(v);
      setOpen(true);
    },
    close: () => setOpen(false),
  };
}

function RowButton({
  id,
  selected,
  onFocus,
  onOpen,
  children,
}: {
  id: string;
  selected: boolean;
  onFocus: (id: string) => void;
  onOpen: (id: string) => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      className="c07-rowbtn"
      data-row
      aria-current={selected ? 'true' : undefined}
      onFocus={() => onFocus(id)}
      onClick={() => onOpen(id)}
    >
      <span className="c07-caret" aria-hidden="true">
        {selected ? '›' : ''}
      </span>
      {children}
    </button>
  );
}

// ------------------------------------------------------------------------------------------------ machines

function MachineList({ p, sel }: { p: P; sel: ReturnType<typeof useSelect> }) {
  const { data, ui } = p;
  const c = ui.columns;
  if (data.machines.length === 0) return <p className="c07-empty">{ui.empty.machines}</p>;
  return (
    <table className="c07-table c07-list">
      <thead>
        <tr>
          <th scope="col">{c.machine}</th>
          <th scope="col">{c.load}</th>
          <th scope="col">{c.state}</th>
        </tr>
      </thead>
      <tbody>
        {data.machines.map((m) => {
          const [tone, glyph] = MACHINE_TONE[m.state];
          return (
            <tr key={m.id} data-selected={sel.id === m.id ? 'true' : undefined}>
              <th scope="row">
                <RowButton
                  id={m.id}
                  selected={sel.id === m.id}
                  onFocus={sel.pick}
                  onOpen={sel.openRow}
                >
                  {m.name}
                </RowButton>
              </th>
              <td className="c07-num">
                {fmt.percent(m.load)}
                {m.overBudget ? (
                  <span className="c07-tone-needs" aria-hidden="true">
                    {' '}
                    ▲
                  </span>
                ) : null}
              </td>
              <td>
                <Tag tone={tone} glyph={glyph}>
                  {ui.machineState[m.state]}
                </Tag>
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

function MachinePane({ m, p, full }: { m: Machine; p: P; full?: boolean }) {
  const { data, ui, href } = p;
  const f = ui.facts;
  const [tone, glyph] = MACHINE_TONE[m.state];
  const runners = data.runners.filter((r) => r.machineId === m.id);
  const found = data.findings.filter((x) => x.scope === m.id);
  return (
    <>
      <p className="c07-sub">
        <Tag tone={tone} glyph={glyph}>
          {ui.machineState[m.state]}
        </Tag>
      </p>
      <Facts
        rows={[
          [f.os, ui.os[m.os]],
          [f.cpu, m.cpu],
          [f.memory, `${m.memoryGb} GB`],
          [f.load, <Load key="l" m={m} ui={ui} />],
          [f.slots, `${m.slotsUsed} / ${m.slotsTotal}`],
          [f.lastSeen, m.lastSeen],
        ]}
      />
      <Findings list={found} ui={ui} />
      <section className="c07-block" aria-labelledby={`c07-run-${m.id}`}>
        <h3 id={`c07-run-${m.id}`}>{ui.sections.runners}</h3>
        {runners.length === 0 ? (
          <p className="c07-empty">{ui.empty.runners}</p>
        ) : (
          <ul className="c07-plain">
            {runners.map((r) => (
              <li key={r.id}>
                <span aria-hidden="true">{r.jobId ? '▶' : '◌'}</span> {r.name}{' '}
                <span className="c07-muted">
                  {r.jobId
                    ? (data.jobs.find((j) => j.id === r.jobId)?.name ?? '')
                    : ui.idle}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
      <div className="c07-actions">
        {full ? null : (
          <Link className="c07-btn c07-primary" to={href('machine')}>
            {ui.actions.open}
          </Link>
        )}
        <button type="button" className="c07-btn">
          {m.state === 'drained' ? ui.actions.resume : ui.actions.stopNewJobs}
        </button>
      </div>
    </>
  );
}

function MachinesSplit({ p }: { p: P }) {
  const sel = useSelect(p.data.machines[0]?.id);
  const m = p.data.machines.find((x) => x.id === sel.id) ?? p.data.machines[0];
  return (
    <Split
      ui={p.ui}
      listTitle={p.ui.sections.machines}
      list={<MachineList p={p} sel={sel} />}
      detailTitle={m?.name ?? p.ui.sections.machines}
      detail={m ? <MachinePane m={m} p={p} /> : null}
      sheet
      open={sel.open}
      onBack={sel.close}
      detailKey={m?.id ?? ''}
    />
  );
}

// ------------------------------------------------------------------------------------------------ jobs

function JobPane({ j, ui }: { j: Job; ui: Ui }) {
  const [tone, glyph] = JOB_TONE[j.state];
  const c = ui.columns;
  const bar = { '--p': `${j.progress ?? 0}%` } as CSSProperties;
  return (
    <>
      <p className="c07-sub">
        <Tag tone={tone} glyph={glyph}>
          {ui.jobState[j.state]}
          {j.state === 'running' && j.progress !== null
            ? ` ${fmt.percent(j.progress)}`
            : ''}
        </Tag>
      </p>
      {j.state === 'running' && j.progress !== null ? (
        <span className="c07-prog" style={bar} aria-hidden="true" />
      ) : null}
      {j.waitReason ? (
        <p className="c07-callout c07-edge-needs">
          <Tag tone="needs" glyph="▲">
            {c.why}
          </Tag>{' '}
          {ui.waitReason[j.waitReason]}
        </p>
      ) : null}
      <Facts
        rows={[
          [c.repository, j.repository],
          [c.workflow, j.workflow],
          [c.machine, j.machine ?? ui.noMachine],
          [c.branch, j.branch],
          [c.queued, j.queuedAt],
          [c.waited, fmt.duration(j.waited)],
          [c.ran, j.ran === null ? '–' : fmt.duration(j.ran)],
        ]}
      />
    </>
  );
}

function JobTable({
  jobs,
  sel,
  ui,
}: {
  jobs: readonly Job[];
  sel: ReturnType<typeof useSelect>;
  ui: Ui;
}) {
  const c = ui.columns;
  return (
    <table className="c07-table c07-list">
      <thead>
        <tr>
          <th scope="col">{c.job}</th>
          <th scope="col">{c.status}</th>
          <th scope="col">{c.waited}</th>
        </tr>
      </thead>
      <tbody>
        {jobs.map((j) => {
          const [tone, glyph] = JOB_TONE[j.state];
          return (
            <tr key={j.id} data-selected={sel.id === j.id ? 'true' : undefined}>
              <th scope="row">
                <RowButton
                  id={j.id}
                  selected={sel.id === j.id}
                  onFocus={sel.pick}
                  onOpen={sel.openRow}
                >
                  <span className="c07-stack">
                    <span>{j.name}</span>
                    <span className="c07-muted">{j.repository}</span>
                  </span>
                </RowButton>
              </th>
              <td>
                <Tag tone={tone} glyph={glyph}>
                  {ui.jobState[j.state]}
                </Tag>
              </td>
              <td className="c07-num">{fmt.duration(j.waited)}</td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

const JOB_STATES: readonly JobState[] = [
  'running',
  'queued',
  'failed',
  'succeeded',
  'cancelled',
];

function JobsSplit({ p }: { p: P }) {
  const { data, ui } = p;
  const [filter, setFilter] = useState<JobState | 'all'>('all');
  const [q, setQ] = useState('');
  const sel = useSelect(data.jobs[0]?.id);
  const needle = q.trim().toLowerCase();
  const shown = data.jobs.filter(
    (j) =>
      (filter === 'all' || j.state === filter) &&
      (needle === '' ||
        `${j.name} ${j.workflow} ${j.repository}`.toLowerCase().includes(needle)),
  );
  const j = shown.find((x) => x.id === sel.id) ?? shown[0];
  const countOf = (s: JobState) => data.jobs.filter((x) => x.state === s).length;
  return (
    <>
      <div className="c07-filters">
        <label className="c07-search">
          <span className="c07-sr">{ui.filters.searchLabel}</span>
          <span aria-hidden="true">/</span>
          <input
            type="search"
            value={q}
            placeholder={ui.filters.searchPlaceholder}
            onChange={(e) => setQ(e.target.value)}
          />
        </label>
        <div className="c07-chips" role="group" aria-label={ui.filters.state}>
          <button
            type="button"
            className="c07-chip"
            aria-pressed={filter === 'all'}
            onClick={() => setFilter('all')}
          >
            {ui.filters.all} {data.jobs.length}
          </button>
          {JOB_STATES.map((s) => (
            <button
              key={s}
              type="button"
              className="c07-chip"
              aria-pressed={filter === s}
              onClick={() => setFilter(s)}
            >
              <span className={`c07-tone-${JOB_TONE[s][0]}`} aria-hidden="true">
                {JOB_TONE[s][1]}
              </span>{' '}
              {ui.jobState[s]} {countOf(s)}
            </button>
          ))}
        </div>
      </div>
      <Split
        ui={ui}
        listTitle={ui.sections.recentJobs}
        list={
          shown.length === 0 ? (
            <p className="c07-empty">{ui.empty.jobs}</p>
          ) : (
            <JobTable jobs={shown} sel={sel} ui={ui} />
          )
        }
        detailTitle={j ? `${j.workflow} / ${j.name}` : ui.sections.recentJobs}
        detail={j ? <JobPane j={j} ui={ui} /> : null}
        sheet
        open={sel.open}
        onBack={sel.close}
        detailKey={j?.id ?? ''}
      />
    </>
  );
}

// ------------------------------------------------------------------------------------------------ repositories

function RepoPane({ r, p }: { r: Repository; p: P }) {
  const { ui, data } = p;
  const c = ui.columns;
  const found = data.findings.filter((x) => x.scope === r.id);
  return (
    <>
      <p className="c07-sub">
        {r.poolOn ? (
          <Tag tone="done" glyph="●">
            {ui.poolOn}
          </Tag>
        ) : (
          <Tag tone="needs" glyph="○">
            {ui.poolOff}
          </Tag>
        )}
      </p>
      <Facts
        rows={[
          [c.labels, r.labels.join(', ')],
          [c.parallelLimit, r.parallelLimit === null ? ui.noLimit : r.parallelLimit],
          [c.priority, ui.priority[r.priority]],
          [
            c.variables,
            r.variables === 'set' ? (
              ui.variables.set
            ) : (
              <Tag tone="needs" glyph="▲">
                {ui.variables[r.variables]}
              </Tag>
            ),
          ],
          [c.jobsToday, r.jobsToday],
          [c.medianWait, fmt.duration(r.medianWait)],
          [c.medianRun, fmt.duration(r.medianRun)],
        ]}
      />
      <Findings list={found} ui={ui} />
      <div className="c07-actions">
        <button type="button" className="c07-btn c07-primary">
          {r.poolOn ? ui.actions.turnOff : ui.actions.turnOn}
        </button>
      </div>
    </>
  );
}

function RepositoriesSplit({ p }: { p: P }) {
  const { data, ui } = p;
  const c = ui.columns;
  const sel = useSelect(data.repositories[0]?.id);
  const r = data.repositories.find((x) => x.id === sel.id) ?? data.repositories[0];
  return (
    <Split
      ui={ui}
      listTitle={ui.screens.repositories}
      list={
        data.repositories.length === 0 ? (
          <p className="c07-empty">{ui.empty.repositories}</p>
        ) : (
          <table className="c07-table c07-list">
            <thead>
              <tr>
                <th scope="col">{c.repository}</th>
                <th scope="col">{c.pool}</th>
                <th scope="col">{c.jobsToday}</th>
              </tr>
            </thead>
            <tbody>
              {data.repositories.map((x) => (
                <tr key={x.id} data-selected={sel.id === x.id ? 'true' : undefined}>
                  <th scope="row">
                    <RowButton
                      id={x.id}
                      selected={sel.id === x.id}
                      onFocus={sel.pick}
                      onOpen={sel.openRow}
                    >
                      {x.fullName}
                    </RowButton>
                  </th>
                  <td>
                    {x.poolOn ? (
                      <Tag tone="done" glyph="●">
                        {ui.poolOn}
                      </Tag>
                    ) : (
                      <Tag tone="needs" glyph="○">
                        {ui.poolOff}
                      </Tag>
                    )}
                  </td>
                  <td className="c07-num">{x.jobsToday}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )
      }
      detailTitle={r?.fullName ?? ui.screens.repositories}
      detail={r ? <RepoPane r={r} p={p} /> : null}
      sheet
      open={sel.open}
      onBack={sel.close}
      detailKey={r?.id ?? ''}
    />
  );
}

// ------------------------------------------------------------------------------------------------ overview

function Overview(p: P) {
  const { data, ui, href } = p;
  const s = data.summary;
  const t = ui.tiles;
  const tiles: [string, string][] = [
    [t.machinesOnline, `${s.machinesOnline} / ${s.machinesTotal}`],
    [t.slotsBusy, `${s.slotsBusy} / ${s.slotsTotal}`],
    [t.queue, String(s.queueLength)],
    [t.jobsToday, fmt.num(s.jobsToday)],
    [t.minutesSaved, fmt.num(s.minutesSaved)],
    [t.moneySaved, fmt.money(s.savedCents)],
  ];
  const next = data.jobs.filter((j) => j.state === 'queued');
  return (
    <>
      <section aria-labelledby="c07-pool" className="c07-block">
        <h2 id="c07-pool" className="c07-pane-title">
          {ui.sections.pool}
        </h2>
        <dl className="c07-tiles">
          {tiles.map(([k, v]) => (
            <div key={k}>
              <dt>{k}</dt>
              <dd>{v}</dd>
            </div>
          ))}
        </dl>
      </section>
      <section aria-labelledby="c07-needs" className="c07-block">
        <h2 id="c07-needs" className="c07-pane-title">
          {ui.sections.needsYou}
        </h2>
        {data.needsYou.length === 0 ? (
          <p className="c07-empty">{ui.empty.needsYou}</p>
        ) : (
          <ul className="c07-needs">
            {data.needsYou.map((n) => (
              <li key={n.id} className="c07-edge-needs">
                <Tag tone="needs" glyph="▲">
                  {ui.severity['needs-you']}
                </Tag>
                <span>{n.text}</span>
                <Link className="c07-btn c07-primary" to={href(n.screen)}>
                  {n.action}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
      <MachinesSplit p={p} />
      <section aria-labelledby="c07-next" className="c07-block">
        <h2 id="c07-next" className="c07-pane-title">
          {ui.sections.nextToStart}
        </h2>
        <p className="c07-muted">{ui.hints.nextToStart}</p>
        {next.length === 0 ? (
          <p className="c07-empty">{ui.empty.queue}</p>
        ) : (
          <ul className="c07-queue">
            {next.map((j, i) => (
              <li key={j.id}>
                <span className="c07-num">{i + 1}</span>
                <span className="c07-stack">
                  <span>
                    {j.workflow} / {j.name}
                  </span>
                  <span className="c07-muted">{j.repository}</span>
                </span>
                <span className="c07-muted">
                  {j.waitReason ? ui.waitShort[j.waitReason] : ''}
                </span>
                <span className="c07-num">{fmt.duration(j.waited)}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}

// ------------------------------------------------------------------------------------------------ machine

function RunnersSplit({ p, list }: { p: P; list: readonly Runner[] }) {
  const { data, ui } = p;
  const c = ui.columns;
  const sel = useSelect(list[0]?.id);
  const r = list.find((x) => x.id === sel.id) ?? list[0];
  const job = r ? data.jobs.find((j) => j.id === r.jobId) : undefined;
  return (
    <Split
      ui={ui}
      listTitle={ui.sections.runners}
      list={
        list.length === 0 ? (
          <p className="c07-empty">{ui.empty.runners}</p>
        ) : (
          <table className="c07-table c07-list">
            <thead>
              <tr>
                <th scope="col">{c.runner}</th>
                <th scope="col">{c.currentJob}</th>
              </tr>
            </thead>
            <tbody>
              {list.map((x) => (
                <tr key={x.id} data-selected={sel.id === x.id ? 'true' : undefined}>
                  <th scope="row">
                    <RowButton
                      id={x.id}
                      selected={sel.id === x.id}
                      onFocus={sel.pick}
                      onOpen={sel.openRow}
                    >
                      {x.name}
                    </RowButton>
                  </th>
                  <td>
                    {x.jobId ? (
                      <Tag tone="note" glyph="▶">
                        {ui.jobState.running}
                      </Tag>
                    ) : (
                      <span className="c07-muted">◌ {ui.idle}</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )
      }
      detailTitle={r?.name ?? ui.sections.runners}
      detail={
        r ? (
          <Facts
            rows={[
              [c.backend, ui.backend[r.backend]],
              [c.kind, ui.persistence[r.persistence]],
              [c.labels, r.labels.join(', ')],
              [c.currentJob, job ? `${job.workflow} / ${job.name}` : ui.idle],
              [c.age, fmt.duration(r.ageSeconds)],
            ]}
          />
        ) : null
      }
      sheet
      open={sel.open}
      onBack={sel.close}
      detailKey={r?.id ?? ''}
    />
  );
}

function MachineScreen(p: P) {
  const { data, ui } = p;
  const d = data.machineDetail;
  const m = d.machine;
  const f = ui.facts;
  const c = ui.columns;
  const [tone, glyph] = MACHINE_TONE[m.state];
  return (
    <>
      <section className="c07-block c07-bar" aria-labelledby="c07-specs">
        <h2 id="c07-specs" className="c07-pane-title">
          {m.name} <span className="c07-muted">{ui.sections.specs}</span>
        </h2>
        <p className="c07-sub">
          <Tag tone={tone} glyph={glyph}>
            {ui.machineState[m.state]}
          </Tag>
        </p>
        <Facts
          rows={[
            [f.os, `${ui.os[m.os]}, ${d.osVersion}`],
            [f.cpu, m.cpu],
            [f.cores, String(m.cores)],
            [f.memory, `${m.memoryGb} GB`],
            [f.disk, `${d.diskGb} GB`],
            [f.diskFree, `${d.diskFreeGb} GB`],
            [f.agent, d.agentVersion],
            [f.uptime, d.uptime],
            [f.lastSeen, m.lastSeen],
            [f.load, <Load key="l" m={m} ui={ui} />],
            [f.slots, `${m.slotsUsed} / ${m.slotsTotal}`],
          ]}
        />
        <div className="c07-actions">
          <button type="button" className="c07-btn c07-primary">
            {ui.actions.stopNewJobs}
          </button>
          <span className="c07-muted">{ui.hints.stopNewJobs}</span>
        </div>
      </section>
      <Findings list={d.findings} ui={ui} />
      <RunnersSplit p={p} list={d.runners} />
      <section className="c07-block" aria-labelledby="c07-recent">
        <h2 id="c07-recent" className="c07-pane-title">
          {ui.sections.recentJobs}
        </h2>
        {d.recentJobs.length === 0 ? (
          <p className="c07-empty">{ui.empty.jobs}</p>
        ) : (
          <table className="c07-table c07-wide">
            <thead>
              <tr>
                <th scope="col">{c.job}</th>
                <th scope="col">{c.status}</th>
                <th scope="col">{c.waited}</th>
                <th scope="col">{c.ran}</th>
              </tr>
            </thead>
            <tbody>
              {d.recentJobs.map((j) => {
                const [t, g] = JOB_TONE[j.state];
                return (
                  <tr key={j.id}>
                    <th scope="row" data-label={c.job}>
                      {j.workflow} / {j.name}
                    </th>
                    <td data-label={c.status}>
                      <Tag tone={t} glyph={g}>
                        {ui.jobState[j.state]}
                      </Tag>
                    </td>
                    <td data-label={c.waited} className="c07-num">
                      {fmt.duration(j.waited)}
                    </td>
                    <td data-label={c.ran} className="c07-num">
                      {j.ran === null ? '' : fmt.duration(j.ran)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </section>
      <section className="c07-block" aria-labelledby="c07-caches">
        <h2 id="c07-caches" className="c07-pane-title">
          {ui.sections.caches}
        </h2>
        {d.caches.length === 0 ? (
          <p className="c07-empty">{ui.empty.caches}</p>
        ) : (
          <table className="c07-table c07-wide">
            <thead>
              <tr>
                <th scope="col">{c.cache}</th>
                <th scope="col">{c.size}</th>
                <th scope="col">{c.lastWiped}</th>
                <th scope="col">{ui.actions.wipe}</th>
              </tr>
            </thead>
            <tbody>
              {d.caches.map((k) => (
                <tr key={k.id}>
                  <th scope="row" data-label={c.cache}>
                    {k.name}
                  </th>
                  <td data-label={c.size} className="c07-num">
                    {fmt.gb(k.sizeGb)}
                    {k.capGb === null ? `, ${ui.noCap}` : ` / ${fmt.gb(k.capGb)}`}
                  </td>
                  <td data-label={c.lastWiped}>{k.lastWiped ?? ui.never}</td>
                  <td>
                    <button type="button" className="c07-btn">
                      {ui.actions.wipe}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </>
  );
}

// ------------------------------------------------------------------------------------------------ wizard

function AddMachine(p: P) {
  const { data, ui, wizardState, wizardHref, href } = p;
  const w = data.wizard;
  const st: WizardState = w.states[wizardState];
  const w2 = ui.wizardWords;
  const showForm = st.current <= 1 || st.current === 3;
  const [system, setSystem] = useState(w.systems[0]!.id);
  const failed = st.id === 'failed';
  const running = st.id === 'running';
  const stepTone = (i: number): [Tone, string] =>
    i < st.current
      ? ['done', '●']
      : i === st.current
        ? failed
          ? ['problem', '✕']
          : st.id === 'done'
            ? ['done', '●']
            : ['note', '›']
        : ['quiet', '◌'];
  return (
    <>
      <nav aria-label={w2.stateLabel} className="c07-chips c07-states">
        {(Object.keys(w.states) as (keyof typeof w.states)[]).map((k) => (
          <Link
            key={k}
            className="c07-chip"
            to={wizardHref(k)}
            aria-current={k === wizardState ? 'true' : undefined}
          >
            {w.states[k].label}
          </Link>
        ))}
      </nav>
      <Split
        ui={ui}
        listTitle={w2.steps}
        list={
          <ol className="c07-steps">
            {w.steps.map((s, i) => {
              const [tone, glyph] = stepTone(i);
              return (
                <li
                  key={s.id}
                  aria-current={i === st.current ? 'step' : undefined}
                  data-selected={i === st.current ? 'true' : undefined}
                >
                  <span className={`c07-tone-${tone}`} aria-hidden="true">
                    {glyph}
                  </span>
                  <span className="c07-stack">
                    <span>{s.name}</span>
                    <span className="c07-muted">{s.line}</span>
                  </span>
                </li>
              );
            })}
          </ol>
        }
        detailTitle={w.steps[st.current]!.name}
        detail={
          <>
            <p
              className={`c07-callout ${failed ? 'c07-edge-problem' : 'c07-edge-note'}`}
              role={failed ? 'alert' : undefined}
            >
              {st.line}
            </p>
            {showForm ? (
              <>
                <fieldset className="c07-fieldset" disabled={running}>
                  <legend>{w2.system}</legend>
                  {w.systems.map((s) => (
                    <label key={s.id} className="c07-radio">
                      <input
                        type="radio"
                        name="c07-system"
                        checked={system === s.id}
                        onChange={() => setSystem(s.id)}
                      />
                      <span>{s.label}</span>
                    </label>
                  ))}
                </fieldset>
                <fieldset className="c07-fieldset" disabled={running}>
                  <legend>{w2.how}</legend>
                  {w.methods.map((m, i) => (
                    <label key={m.id} className="c07-radio">
                      <input type="radio" name="c07-how" defaultChecked={i === 0} />
                      <span>{m.label}</span>
                    </label>
                  ))}
                </fieldset>
                <h3>{w2.command}</h3>
                <pre className="c07-code" tabIndex={0}>
                  <span aria-hidden="true">$ </span>
                  {w.joinCommand[system]}
                </pre>
                <p className="c07-muted">
                  {w2.oneTimeCode}: <code>{w.oneTimeCode}</code>. {w.codeLine}
                </p>
              </>
            ) : null}
            <h3>{w2.live}</h3>
            <ol className="c07-plain">
              {st.progress.map((x) => {
                const [tone, glyph] = STEP_TONE[x.status]!;
                return (
                  <li key={x.name} data-status={x.status}>
                    <Tag tone={tone} glyph={glyph}>
                      {x.name}
                    </Tag>
                    <span className="c07-muted"> {x.status}</span>
                  </li>
                );
              })}
            </ol>
            <div className="c07-actions">
              {st.id === 'done' ? (
                <Link className="c07-btn c07-primary" to={href('machines')}>
                  {st.primary}
                </Link>
              ) : failed ? (
                <Link className="c07-btn c07-primary" to={wizardHref('running')}>
                  {st.primary}
                </Link>
              ) : running ? (
                <button type="button" className="c07-btn c07-primary" disabled>
                  <span className="c07-spin" aria-hidden="true">
                    ◐
                  </span>{' '}
                  {st.primary}
                </button>
              ) : (
                <Link className="c07-btn c07-primary" to={wizardHref('running')}>
                  {st.primary}
                </Link>
              )}
              {st.stop ? (
                <button type="button" className="c07-btn">
                  {st.stop}
                </button>
              ) : null}
            </div>
          </>
        }
        sheet={false}
        open={false}
        onBack={() => undefined}
        detailKey={st.id}
      />
    </>
  );
}

// ------------------------------------------------------------------------------------------------ frame

export default function Concept(p: P) {
  const { data, ui, screen, screens, href } = p;
  const body = {
    overview: <Overview {...p} />,
    machines: (
      <>
        <p className="c07-muted">{ui.hints.machinesIntro}</p>
        <MachinesSplit p={p} />
      </>
    ),
    machine: <MachineScreen {...p} />,
    jobs: (
      <>
        <p className="c07-muted">{ui.hints.jobsIntro}</p>
        <JobsSplit p={p} />
      </>
    ),
    repositories: (
      <>
        <p className="c07-muted">{ui.hints.repositoriesIntro}</p>
        <RepositoriesSplit p={p} />
      </>
    ),
    'add-machine': <AddMachine {...p} />,
  }[screen];
  return (
    <div className="c07-frame">
      <aside className="c07-menu">
        <p className="c07-brand">
          <span aria-hidden="true">&gt;</span> {ui.product}
        </p>
        <nav aria-label={ui.product}>
          <ul>
            {screens.map((s) => (
              <li key={s.id}>
                <Link to={href(s.id)} aria-current={s.id === screen ? 'page' : undefined}>
                  <span className="c07-caret" aria-hidden="true">
                    {s.id === screen ? '›' : ''}
                  </span>
                  {ui.screens[s.id]}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <p className="c07-asof c07-muted">
          {ui.asOfLabel} {data.asOf}
        </p>
      </aside>
      <main id="screen" tabIndex={-1} className="c07-page">
        <h1>{ui.headings[screen]}</h1>
        {body}
      </main>
    </div>
  );
}

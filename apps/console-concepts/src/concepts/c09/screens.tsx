// Concept 09, Command Deck: the six screens as stacks of focus-able panels. Every word comes from ConceptProps.
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { fmt } from '../../data.ts';
import type { Job, JobState, Machine, Repository, Ui } from '../../data.ts';
import type { ConceptProps } from '../../screens.ts';
import {
  Facts,
  Filter,
  JOB_GLYPH,
  MACHINE_GLYPH,
  Meter,
  Panel,
  SEVERITY_GLYPH,
  State,
  Table,
  has,
  type Col,
  type Tone,
} from './parts.tsx';

export type SP = Pick<
  ConceptProps,
  'data' | 'ui' | 'href' | 'wizardHref' | 'wizardState'
> & { filter: string; setFilter: (v: string) => void };

const loadTone = (m: Machine): Tone =>
  m.overBudget ? 'problem' : m.load >= m.loadBudget - 10 ? 'needs-you' : 'quiet';

function JobStateCell({ j, ui }: { j: Job; ui: Ui }) {
  const [g, t] = JOB_GLYPH[j.state];
  return (
    <span className="c09-stack">
      <State glyph={g} tone={t} live={j.state === 'running'}>
        {ui.jobState[j.state]}
        {j.state === 'running' && j.progress !== null
          ? ` ${fmt.percent(j.progress)}`
          : ''}
      </State>
      {j.state === 'running' && j.progress !== null ? (
        <Meter pct={j.progress} tone="note" />
      ) : null}
      {j.waitReason ? (
        <span className="c09-muted">{ui.waitShort[j.waitReason]}</span>
      ) : null}
    </span>
  );
}

function jobCols(ui: Ui, withMachine = true): Col<Job>[] {
  const c = ui.columns;
  const cols: Col<Job>[] = [
    {
      key: 'job',
      label: c.job,
      head: true,
      cell: (j) => (
        <span className="c09-stack">
          <span className="c09-strong">
            {j.workflow} / {j.name}
          </span>
          <span className="c09-muted c09-mono">⎇ {j.branch}</span>
        </span>
      ),
    },
    { key: 'status', label: c.status, cell: (j) => <JobStateCell j={j} ui={ui} /> },
    {
      key: 'repo',
      label: c.repository,
      cell: (j) => <span className="c09-mono">{j.repository}</span>,
    },
  ];
  if (withMachine)
    cols.push({
      key: 'machine',
      label: c.machine,
      cell: (j) =>
        j.machine ? (
          <span className="c09-mono">{j.machine}</span>
        ) : (
          <span className="c09-muted">{ui.noMachine}</span>
        ),
    });
  cols.push(
    { key: 'waited', label: c.waited, num: true, cell: (j) => fmt.duration(j.waited) },
    {
      key: 'ran',
      label: c.ran,
      num: true,
      cell: (j) =>
        j.ran === null ? <span className="c09-muted">·</span> : fmt.duration(j.ran),
    },
    {
      key: 'queued',
      label: c.queued,
      num: true,
      wideOnly: true,
      cell: (j) => j.queuedAt,
    },
  );
  return cols;
}

const jobRowTone = (j: Job): Tone | undefined =>
  j.state === 'failed' ? 'problem' : undefined;

function machineCols(ui: Ui, href: SP['href']): Col<Machine>[] {
  const c = ui.columns;
  return [
    {
      key: 'name',
      label: c.machine,
      head: true,
      cell: (m) => (
        <Link className="c09-link" to={href('machine')}>
          {m.name}
        </Link>
      ),
    },
    {
      key: 'state',
      label: c.state,
      cell: (m) => {
        const [g, t] = MACHINE_GLYPH[m.state];
        return (
          <State glyph={g} tone={t}>
            {ui.machineState[m.state]}
          </State>
        );
      },
    },
    { key: 'os', label: c.system, cell: (m) => ui.os[m.os] },
    {
      key: 'cpu',
      label: c.cpu,
      wideOnly: true,
      cell: (m) => <span className="c09-muted">{m.cpu}</span>,
    },
    { key: 'mem', label: c.memory, num: true, cell: (m) => `${m.memoryGb} GB` },
    {
      key: 'load',
      label: c.load,
      cell: (m) => (
        <span className="c09-stack">
          <span className="c09-num-inline">
            {fmt.percent(m.load)}{' '}
            <span className="c09-muted">/ {fmt.percent(m.loadBudget)}</span>
          </span>
          <Meter pct={m.load} budget={m.loadBudget} tone={loadTone(m)} />
          {m.overBudget ? (
            <State glyph="✕" tone="problem">
              {ui.overBudget}
            </State>
          ) : null}
        </span>
      ),
    },
    {
      key: 'slots',
      label: c.slots,
      num: true,
      cell: (m) => `${m.slotsUsed} / ${m.slotsTotal}`,
    },
    {
      key: 'seen',
      label: c.lastSeen,
      num: true,
      cell: (m) => (
        <span className={m.state === 'offline' ? 'c09-tone-needs-you' : 'c09-muted'}>
          {m.lastSeen}
        </span>
      ),
    },
  ];
}

const machineRowTone = (m: Machine): Tone | undefined =>
  m.overBudget ? 'problem' : m.state === 'offline' ? 'needs-you' : undefined;

function Findings({ ui, list }: { ui: Ui; list: ConceptProps['data']['findings'] }) {
  if (list.length === 0) return <p className="c09-muted">{ui.empty.findings}</p>;
  return (
    <ul className="c09-findings">
      {list.map((f) => {
        const [g, t] = SEVERITY_GLYPH[f.severity];
        return (
          <li key={f.id} className={`c09-finding c09-finding--${t}`}>
            <State glyph={g} tone={t}>
              {ui.severity[f.severity]}
            </State>
            <p className="c09-finding__title">{f.title}</p>
            <p className="c09-muted">{f.text}</p>
            <button type="button" className="c09-btn">
              {f.fix}
            </button>
          </li>
        );
      })}
    </ul>
  );
}

// ---------------------------------------------------------------------------------------------- overview

export function Overview({ data, ui, href }: SP) {
  const s = data.summary;
  const t = ui.tiles;
  const running = data.jobs.filter((j) => j.state === 'running');
  const queued = data.jobs.filter((j) => j.state === 'queued');
  const pool: [string, string, string][] = [
    [t.machinesOnline, `${s.machinesOnline}`, `/ ${s.machinesTotal}`],
    [t.slotsBusy, `${s.slotsBusy}`, `/ ${s.slotsTotal}`],
    [t.queue, String(s.queueLength), ''],
    [t.jobsToday, fmt.num(s.jobsToday), ''],
    [t.minutesSaved, fmt.num(s.minutesSaved), ''],
    [t.moneySaved, fmt.money(s.savedCents), ''],
  ];
  const problems = data.findings.filter((f) => f.severity !== 'note').length;
  return (
    <div className="c09-deck c09-deck--overview">
      <div className="c09-deck__col">
        <Panel
          id="c09-needs"
          title={ui.sections.needsYou}
          glyph="▲"
          count={data.needsYou.length}
          tone={data.needsYou.length ? 'needs-you' : undefined}
        >
          {data.needsYou.length === 0 ? (
            <p className="c09-muted">{ui.empty.needsYou}</p>
          ) : (
            <ol className="c09-queue">
              {data.needsYou.map((n, i) => (
                <li key={n.id} className="c09-queue__item">
                  <kbd className="c09-queue__key" aria-hidden="true">
                    {i + 1}
                  </kbd>
                  <p>{n.text}</p>
                  <Link className="c09-btn c09-btn--primary" to={href(n.screen)}>
                    {n.action}
                  </Link>
                </li>
              ))}
            </ol>
          )}
        </Panel>
        <Panel id="c09-pool" title={ui.sections.pool} glyph="◉">
          <dl className="c09-numbers">
            {pool.map(([k, v, of]) => (
              <div key={k} className="c09-numbers__cell">
                <dt>{k}</dt>
                <dd>
                  <span className="c09-numbers__big">{v}</span>
                  {of ? <span className="c09-muted"> {of}</span> : null}
                </dd>
              </div>
            ))}
          </dl>
          <p className="c09-muted c09-small">{ui.sections.savings}</p>
        </Panel>
        <Panel
          id="c09-next"
          title={ui.sections.nextToStart}
          glyph="◌"
          count={queued.length}
        >
          <p className="c09-muted c09-lead">{ui.hints.nextToStart}</p>
          {queued.length === 0 ? (
            <p className="c09-muted">{ui.empty.queue}</p>
          ) : (
            <ol className="c09-next">
              {queued.map((j, i) => (
                <li key={j.id} className="c09-next__item">
                  <span className="c09-next__n c09-mono" aria-hidden="true">
                    {String(i + 1).padStart(2, '0')}
                  </span>
                  <span className="c09-stack">
                    <span className="c09-strong">
                      {j.workflow} / {j.name}
                    </span>
                    <span className="c09-muted c09-mono">{j.repository}</span>
                  </span>
                  <span className="c09-next__why">
                    <State
                      glyph="◌"
                      tone={j.waitReason === 'free_slot' ? 'quiet' : 'needs-you'}
                    >
                      {j.waitReason ? ui.waitReason[j.waitReason] : ui.jobState.queued}
                    </State>
                  </span>
                  <span className="c09-num c09-muted">{fmt.duration(j.waited)}</span>
                </li>
              ))}
            </ol>
          )}
        </Panel>
      </div>
      <div className="c09-deck__col">
        <Panel
          id="c09-doctor"
          title={ui.sections.doctor}
          glyph="✚"
          count={problems}
          tone={problems ? 'problem' : undefined}
        >
          <Findings ui={ui} list={data.findings} />
        </Panel>
        <Panel
          id="c09-machines"
          title={ui.sections.machines}
          glyph="▣"
          count={`${s.machinesOnline} / ${s.machinesTotal}`}
          aside={
            <Link className="c09-link" to={href('machines')}>
              {ui.actions.seeAll}
            </Link>
          }
        >
          <ul className="c09-mlist">
            {data.machines.map((m) => {
              const [g, tn] = MACHINE_GLYPH[m.state];
              return (
                <li key={m.id} className="c09-mlist__item">
                  <Link className="c09-link c09-mono" to={href('machine')}>
                    {m.name}
                  </Link>
                  <State
                    glyph={m.overBudget ? '✕' : g}
                    tone={m.overBudget ? 'problem' : tn}
                  >
                    {m.overBudget ? ui.overBudget : ui.machineState[m.state]}
                  </State>
                  <span className="c09-mlist__load">
                    <Meter pct={m.load} budget={m.loadBudget} tone={loadTone(m)} />
                    <span className="c09-num c09-muted">{fmt.percent(m.load)}</span>
                  </span>
                </li>
              );
            })}
          </ul>
        </Panel>
      </div>
      <Panel
        id="c09-running"
        title={ui.sections.running}
        glyph="▶"
        count={running.length}
        aside={
          <Link className="c09-link" to={href('jobs')}>
            {ui.actions.seeAll}
          </Link>
        }
        wide
      >
        <Table
          caption={ui.sections.running}
          cols={jobCols(ui).filter((c) => c.key !== 'queued' && c.key !== 'waited')}
          rows={running}
          rowKey={(j) => j.id}
        />
      </Panel>
    </div>
  );
}

// ---------------------------------------------------------------------------------------------- machines

export function Machines({ data, ui, href, filter, setFilter }: SP) {
  const rows = data.machines.filter((m) =>
    has(filter, m.name, m.cpu, ui.os[m.os], ui.machineState[m.state]),
  );
  return (
    <div className="c09-deck">
      <div className="c09-intro">
        <p className="c09-muted">{ui.hints.machinesIntro}</p>
        <Link className="c09-btn c09-btn--primary" to={href('add-machine')}>
          <span aria-hidden="true">+</span> {ui.actions.addMachine}
        </Link>
      </div>
      <Filter
        ui={ui}
        label={ui.actions.search}
        value={filter}
        onChange={setFilter}
        shown={rows.length}
        total={data.machines.length}
      />
      <Panel
        id="c09-mtable"
        title={ui.sections.machines}
        glyph="▣"
        count={rows.length}
        wide
      >
        {data.machines.length === 0 ? (
          <p className="c09-muted">{ui.empty.machines}</p>
        ) : (
          <Table
            caption={ui.sections.machines}
            cols={machineCols(ui, href)}
            rows={rows}
            rowKey={(m) => m.id}
            rowTone={machineRowTone}
          />
        )}
      </Panel>
    </div>
  );
}

// ---------------------------------------------------------------------------------------------- machine

export function MachineScreen({ data, ui }: SP) {
  const d = data.machineDetail;
  const m = d.machine;
  const f = ui.facts;
  const c = ui.columns;
  const [stopped, setStopped] = useState(false);
  const [g, t] = MACHINE_GLYPH[m.state];
  const jobOf = (id: string | null) => data.jobs.find((j) => j.id === id);
  return (
    <div className="c09-deck c09-deck--machine">
      <div className="c09-intro c09-intro--machine">
        <span className="c09-row-gap">
          <State glyph={g} tone={t}>
            {ui.machineState[m.state]}
          </State>
          {m.overBudget ? (
            <State glyph="✕" tone="problem">
              {ui.overBudget}
            </State>
          ) : null}
          {stopped ? (
            <State glyph="‖" tone="needs-you">
              {ui.machineState.drained}
            </State>
          ) : null}
        </span>
        <span className="c09-action">
          <button
            type="button"
            className={`c09-btn${stopped ? '' : ' c09-btn--primary'}`}
            onClick={() => setStopped((v) => !v)}
          >
            {stopped ? ui.actions.resume : ui.actions.stopNewJobs}
          </button>
          <span className="c09-muted c09-small">{ui.hints.stopNewJobs}</span>
        </span>
      </div>
      <Panel
        id="c09-load"
        title={ui.sections.load}
        glyph="◔"
        tone={m.overBudget ? 'problem' : undefined}
      >
        <p className="c09-bignum">
          <span className="c09-numbers__big c09-tone-problem">{fmt.percent(m.load)}</span>
          <span className="c09-muted">
            {' '}
            / {f.loadBudget} {fmt.percent(m.loadBudget)}
          </span>
        </p>
        <Meter pct={m.load} budget={m.loadBudget} tone={loadTone(m)} />
        <Facts
          rows={[
            [f.slots, `${m.slotsUsed} / ${m.slotsTotal}`],
            [f.lastSeen, m.lastSeen],
            [f.uptime, d.uptime],
          ]}
        />
      </Panel>
      <Panel
        id="c09-mdoctor"
        title={ui.sections.doctor}
        glyph="✚"
        count={d.findings.length}
        tone={d.findings.some((x) => x.severity === 'problem') ? 'problem' : undefined}
      >
        <Findings ui={ui} list={d.findings} />
      </Panel>
      <Panel id="c09-specs" title={ui.sections.specs} glyph="≡">
        <Facts
          rows={[
            [f.os, `${ui.os[m.os]}, ${d.osVersion}`],
            [f.cpu, m.cpu],
            [f.cores, String(m.cores)],
            [f.memory, `${m.memoryGb} GB`],
            [f.disk, `${d.diskGb} GB`],
            [f.diskFree, `${d.diskFreeGb} GB`],
            [f.agent, d.agentVersion],
          ]}
        />
      </Panel>
      <Panel
        id="c09-runners"
        title={ui.sections.runners}
        glyph="⚙"
        count={d.runners.length}
        wide
      >
        {d.runners.length === 0 ? (
          <p className="c09-muted">{ui.empty.runners}</p>
        ) : (
          <Table
            caption={ui.sections.runners}
            rows={d.runners}
            rowKey={(r) => r.id}
            cols={[
              {
                key: 'name',
                label: c.runner,
                head: true,
                cell: (r) => <span className="c09-mono">{r.name}</span>,
              },
              {
                key: 'job',
                label: c.currentJob,
                cell: (r) => {
                  const j = jobOf(r.jobId);
                  return j ? (
                    <State glyph="▶" tone="note" live>
                      {j.workflow} / {j.name}
                    </State>
                  ) : (
                    <State glyph="◌" tone="quiet">
                      {ui.idle}
                    </State>
                  );
                },
              },
              { key: 'backend', label: c.backend, cell: (r) => ui.backend[r.backend] },
              { key: 'kind', label: c.kind, cell: (r) => ui.persistence[r.persistence] },
              {
                key: 'labels',
                label: c.labels,
                wideOnly: true,
                cell: (r) => (
                  <span className="c09-tags">
                    {r.labels.map((l) => (
                      <code key={l}>{l}</code>
                    ))}
                  </span>
                ),
              },
              {
                key: 'age',
                label: c.age,
                num: true,
                cell: (r) => fmt.duration(r.ageSeconds),
              },
            ]}
          />
        )}
      </Panel>
      <Panel
        id="c09-recent"
        title={ui.sections.recentJobs}
        glyph="≡"
        count={d.recentJobs.length}
        wide
      >
        {d.recentJobs.length === 0 ? (
          <p className="c09-muted">{ui.empty.jobs}</p>
        ) : (
          <Table
            caption={ui.sections.recentJobs}
            cols={jobCols(ui, false)}
            rows={d.recentJobs}
            rowKey={(j) => j.id}
            rowTone={jobRowTone}
          />
        )}
      </Panel>
      <Panel
        id="c09-caches"
        title={ui.sections.caches}
        glyph="◫"
        count={d.caches.length}
        wide
      >
        {d.caches.length === 0 ? (
          <p className="c09-muted">{ui.empty.caches}</p>
        ) : (
          <Table
            caption={ui.sections.caches}
            rows={d.caches}
            rowKey={(k) => k.id}
            rowTone={(k) =>
              k.capGb !== null && k.sizeGb / k.capGb >= 0.9 ? 'note' : undefined
            }
            cols={[
              { key: 'name', label: c.cache, head: true, cell: (k) => k.name },
              {
                key: 'size',
                label: c.size,
                cell: (k) => (
                  <span className="c09-stack">
                    <span className="c09-num-inline">
                      {fmt.gb(k.sizeGb)}{' '}
                      <span className="c09-muted">
                        {k.capGb === null ? ui.noCap : `/ ${fmt.gb(k.capGb)}`}
                      </span>
                    </span>
                    {k.capGb === null ? null : (
                      <Meter
                        pct={(k.sizeGb / k.capGb) * 100}
                        tone={k.sizeGb / k.capGb >= 0.9 ? 'note' : 'quiet'}
                      />
                    )}
                  </span>
                ),
              },
              {
                key: 'wiped',
                label: c.lastWiped,
                num: true,
                cell: (k) =>
                  k.lastWiped === null ? (
                    <span className="c09-muted">{ui.never}</span>
                  ) : (
                    k.lastWiped
                  ),
              },
              {
                key: 'wipe',
                label: ui.actions.wipe,
                cell: (k) => (
                  <button
                    type="button"
                    className="c09-btn c09-btn--quiet"
                    aria-label={`${ui.actions.wipe}: ${k.name}`}
                  >
                    {ui.actions.wipe}
                  </button>
                ),
              },
            ]}
          />
        )}
      </Panel>
    </div>
  );
}

// ---------------------------------------------------------------------------------------------- jobs

const STATES: readonly JobState[] = [
  'queued',
  'running',
  'succeeded',
  'failed',
  'cancelled',
];

export function Jobs({ data, ui, filter, setFilter }: SP) {
  const [state, setState] = useState<JobState | null>(null);
  const rows = data.jobs.filter(
    (j) =>
      (state === null || j.state === state) &&
      has(filter, j.name, j.workflow, j.repository, j.branch, j.machine),
  );
  const n = (s: JobState) => data.jobs.filter((j) => j.state === s).length;
  return (
    <div className="c09-deck">
      <p className="c09-muted c09-intro">{ui.hints.jobsIntro}</p>
      <div className="c09-tools">
        <Filter
          ui={ui}
          label={ui.filters.searchLabel}
          placeholder={ui.filters.searchPlaceholder}
          value={filter}
          onChange={setFilter}
          shown={rows.length}
          total={data.jobs.length}
        />
        <div className="c09-seg" role="group" aria-label={ui.filters.state}>
          <button
            type="button"
            className="c09-seg__btn"
            aria-pressed={state === null}
            onClick={() => setState(null)}
          >
            {ui.filters.all} <span className="c09-seg__n">{data.jobs.length}</span>
          </button>
          {STATES.map((s) => {
            const [g, t] = JOB_GLYPH[s];
            return (
              <button
                key={s}
                type="button"
                className={`c09-seg__btn c09-seg__btn--${t}`}
                aria-pressed={state === s}
                onClick={() => setState(state === s ? null : s)}
              >
                <span aria-hidden="true">{g}</span> {ui.jobState[s]}{' '}
                <span className="c09-seg__n">{n(s)}</span>
              </button>
            );
          })}
        </div>
      </div>
      <Panel
        id="c09-jtable"
        title={state ? ui.jobState[state] : ui.screens.jobs}
        glyph={state ? JOB_GLYPH[state][0] : '≡'}
        count={rows.length}
        wide
      >
        {rows.length === 0 ? (
          <p className="c09-muted">{ui.empty.jobs}</p>
        ) : (
          <Table
            caption={ui.screens.jobs}
            cols={jobCols(ui)}
            rows={rows}
            rowKey={(j) => j.id}
            rowTone={jobRowTone}
          />
        )}
      </Panel>
    </div>
  );
}

// ---------------------------------------------------------------------------------------------- repositories

export function Repositories({ data, ui, filter, setFilter }: SP) {
  const [on, setOn] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(data.repositories.map((r) => [r.id, r.poolOn])),
  );
  const rows = data.repositories.filter((r) => has(filter, r.fullName, ...r.labels));
  const c = ui.columns;
  const varTone: Record<Repository['variables'], [string, Tone]> = {
    set: ['✓', 'done'],
    missing: ['▲', 'needs-you'],
    differs: ['◆', 'note'],
  };
  return (
    <div className="c09-deck">
      <p className="c09-muted c09-intro">{ui.hints.repositoriesIntro}</p>
      <Filter
        ui={ui}
        label={ui.actions.search}
        value={filter}
        onChange={setFilter}
        shown={rows.length}
        total={data.repositories.length}
      />
      <Panel
        id="c09-rtable"
        title={ui.screens.repositories}
        glyph="⎇"
        count={rows.length}
        wide
      >
        {data.repositories.length === 0 ? (
          <p className="c09-muted">{ui.empty.repositories}</p>
        ) : (
          <Table
            caption={ui.screens.repositories}
            rows={rows}
            rowKey={(r) => r.id}
            rowTone={(r) =>
              !on[r.id] ? 'quiet' : r.variables === 'missing' ? 'needs-you' : undefined
            }
            cols={[
              {
                key: 'name',
                label: c.repository,
                head: true,
                cell: (r) => <span className="c09-mono">{r.fullName}</span>,
              },
              {
                key: 'pool',
                label: c.pool,
                cell: (r) => (
                  <span className="c09-row-gap">
                    {on[r.id] ? (
                      <State glyph="●" tone="done">
                        {ui.poolOn}
                      </State>
                    ) : (
                      <State glyph="○" tone="quiet">
                        {ui.poolOff}
                      </State>
                    )}
                    <button
                      type="button"
                      className="c09-btn c09-btn--quiet"
                      aria-label={`${on[r.id] ? ui.actions.turnOff : ui.actions.turnOn}: ${r.fullName}`}
                      onClick={() => setOn((o) => ({ ...o, [r.id]: !o[r.id] }))}
                    >
                      {on[r.id] ? ui.actions.turnOff : ui.actions.turnOn}
                    </button>
                  </span>
                ),
              },
              {
                key: 'labels',
                label: c.labels,
                cell: (r) =>
                  r.labels.length ? (
                    <span className="c09-tags">
                      {r.labels.map((l) => (
                        <code key={l}>{l}</code>
                      ))}
                    </span>
                  ) : (
                    <span className="c09-muted">·</span>
                  ),
              },
              {
                key: 'limit',
                label: c.parallelLimit,
                num: true,
                cell: (r) =>
                  r.parallelLimit === null ? (
                    <span className="c09-muted">{ui.noLimit}</span>
                  ) : (
                    r.parallelLimit
                  ),
              },
              { key: 'prio', label: c.priority, cell: (r) => ui.priority[r.priority] },
              {
                key: 'vars',
                label: c.variables,
                cell: (r) => {
                  const [g, t] = varTone[r.variables];
                  return (
                    <State glyph={g} tone={r.variables === 'set' ? 'quiet' : t}>
                      {ui.variables[r.variables]}
                    </State>
                  );
                },
              },
              { key: 'today', label: c.jobsToday, num: true, cell: (r) => r.jobsToday },
              {
                key: 'wait',
                label: c.medianWait,
                num: true,
                cell: (r) => fmt.duration(r.medianWait),
              },
              {
                key: 'run',
                label: c.medianRun,
                num: true,
                cell: (r) => fmt.duration(r.medianRun),
              },
            ]}
          />
        )}
      </Panel>
    </div>
  );
}

// ---------------------------------------------------------------------------------------------- add a machine

const STEP_GLYPH = { done: '✓', active: '▶', later: '◌', failed: '✕' } as const;
const STEP_TONE: Record<keyof typeof STEP_GLYPH, Tone> = {
  done: 'done',
  active: 'note',
  later: 'quiet',
  failed: 'problem',
};

export function AddMachine({ data, ui, href, wizardState, wizardHref }: SP) {
  const w = data.wizard;
  const st = w.states[wizardState];
  const ww = ui.wizardWords;
  const [system, setSystem] = useState(w.systems[0]!.id);
  const [method, setMethod] = useState(w.methods[0]!.id);
  const ids = Object.keys(w.states) as (keyof typeof w.states)[];
  const failed = st.id === 'failed';
  const showChoices = st.id === 'first-run';
  const showCommand = st.id === 'first-run' || st.id === 'running' || failed;
  return (
    <div className="c09-deck c09-deck--wizard">
      <nav className="c09-states" aria-label={ww.stateLabel}>
        <span className="c09-muted c09-small" aria-hidden="true">
          {ww.stateLabel}
        </span>
        <ul className="c09-seg">
          {ids.map((k) => (
            <li key={k}>
              <Link
                className="c09-seg__btn"
                to={wizardHref(k)}
                aria-current={k === wizardState ? 'true' : undefined}
              >
                {w.states[k].label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
      <Panel id="c09-steps" title={ww.steps} glyph="›">
        <ol className="c09-steps">
          {w.steps.map((s, i) => {
            const status =
              i < st.current || st.id === 'done'
                ? 'done'
                : i === st.current
                  ? failed
                    ? 'failed'
                    : 'active'
                  : 'later';
            return (
              <li
                key={s.id}
                className={`c09-step c09-step--${status}`}
                aria-current={i === st.current ? 'step' : undefined}
              >
                <span className="c09-step__n c09-mono" aria-hidden="true">
                  [{i + 1}]
                </span>
                <span className="c09-stack">
                  <State
                    glyph={STEP_GLYPH[status]}
                    tone={STEP_TONE[status]}
                    live={status === 'active' && st.id === 'running'}
                  >
                    {s.name}
                  </State>
                  <span className="c09-muted c09-small">{s.line}</span>
                </span>
              </li>
            );
          })}
        </ol>
      </Panel>
      <Panel
        id="c09-wizard"
        title={w.steps[st.current]!.name}
        glyph={failed ? '✕' : st.id === 'done' ? '✓' : '▶'}
        tone={failed ? 'problem' : st.id === 'done' ? 'done' : undefined}
        wide
      >
        <p className={`c09-lead-line${failed ? ' c09-tone-problem' : ''}`}>{st.line}</p>
        {showChoices ? (
          <div className="c09-choices">
            <fieldset className="c09-choice">
              <legend>{ww.system}</legend>
              {w.systems.map((s) => (
                <label key={s.id} className="c09-radio">
                  <input
                    type="radio"
                    name="c09-system"
                    checked={system === s.id}
                    onChange={() => setSystem(s.id)}
                  />
                  <span>{s.label}</span>
                </label>
              ))}
            </fieldset>
            <fieldset className="c09-choice">
              <legend>{ww.how}</legend>
              {w.methods.map((m) => (
                <label key={m.id} className="c09-radio">
                  <input
                    type="radio"
                    name="c09-how"
                    checked={method === m.id}
                    onChange={() => setMethod(m.id)}
                  />
                  <span>{m.label}</span>
                </label>
              ))}
            </fieldset>
          </div>
        ) : null}
        {showCommand ? (
          <div className={`c09-cmd${failed ? ' c09-cmd--ended' : ''}`}>
            <div className="c09-cmd__head">
              <span className="c09-muted c09-small">{ww.command}</span>
              <button type="button" className="c09-btn c09-btn--quiet" disabled={failed}>
                {ui.actions.copy}
              </button>
            </div>
            <pre className="c09-cmd__pre">
              <span className="c09-prompt" aria-hidden="true">
                ${' '}
              </span>
              {w.joinCommand[system]}
            </pre>
            <p className="c09-small">
              <span className="c09-muted">{ww.oneTimeCode}:</span>{' '}
              <code>{w.oneTimeCode}</code>.{' '}
              <span className="c09-muted">{w.codeLine}</span>
            </p>
          </div>
        ) : null}
        {st.id !== 'first-run' ? (
          <div className="c09-live">
            <h3 className="c09-h3">{ww.live}</h3>
            <ol className="c09-progress">
              {st.progress.map((p) => (
                <li key={p.name}>
                  <State
                    glyph={STEP_GLYPH[p.status]}
                    tone={STEP_TONE[p.status]}
                    live={p.status === 'active'}
                  >
                    {p.name}
                  </State>
                </li>
              ))}
            </ol>
          </div>
        ) : (
          <p className="c09-muted c09-small">{ww.nothingChanged}</p>
        )}
        <div className="c09-actions">
          {st.id === 'done' ? (
            <Link className="c09-btn c09-btn--primary" to={href('machines')}>
              {st.primary}
            </Link>
          ) : st.id === 'running' ? (
            <button
              type="button"
              className="c09-btn c09-btn--primary c09-btn--busy"
              disabled
              aria-describedby="c09-busy"
            >
              <span className="c09-spin" aria-hidden="true">
                ◐
              </span>{' '}
              {st.primary}
            </button>
          ) : failed ? (
            <Link className="c09-btn c09-btn--primary" to={wizardHref('running')}>
              {st.primary}
            </Link>
          ) : (
            <Link className="c09-btn c09-btn--primary" to={wizardHref('running')}>
              {st.primary}
            </Link>
          )}
          {st.stop ? (
            <Link className="c09-btn" to={wizardHref('first-run')}>
              {st.stop}
            </Link>
          ) : null}
          {st.id === 'running' ? (
            <span id="c09-busy" className="c09-muted c09-small" aria-live="polite">
              {ui.busy.joining}
            </span>
          ) : null}
        </div>
      </Panel>
    </div>
  );
}

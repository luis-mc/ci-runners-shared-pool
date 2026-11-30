// Concept 08, Pulse Strip. Every page opens with a strip of big tabular numbers and block-glyph sparklines,
// then the lists. All words come from data.ts (ui); all series are counted from the demo jobs and machines.
import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { TEXT_SIZE_STEPS } from '@crsp/ui';
import type { CSSProperties, ReactElement, ReactNode } from 'react';
import { Link } from 'react-router-dom';
import './style.css';
import { fmt } from '../../data.ts';
import type {
  DemoData,
  DoctorFinding,
  Job,
  JobState,
  Machine,
  MachineState,
  Severity,
  Ui,
} from '../../data.ts';
import type { Meter as PageMeter } from '../../data.ts';
import type { AppScreenId, LayoutProps } from '../../screens.ts';
import { blocks, delta, perBucket } from './series.ts';
import { PartsLive, PoolTree, StepBoard } from '../../parts/index.ts';
import { useLive } from '../../parts/live.tsx';
import {
  countSteps,
  defaultRun,
  defaultRunner,
  jobViews,
  stepModel,
} from '../../steps.ts';
import { DEFAULT_THEME, usePrefs } from '../../kit/theme.tsx';
import { layoutBySlug } from '../registry.ts';
import { layoutPath } from '../../routes.ts';
import { THEMES, type ThemeVars } from '../../themes.ts';
import type { Tone as PageTone } from '../../data.ts';

type Tone = 'done' | 'needs-you' | 'problem' | 'note' | 'quiet';

const TONE_GLYPH: Record<Tone, string> = {
  done: '●',
  'needs-you': '▲',
  problem: '✕',
  note: '◆',
  quiet: '◌',
};
const JOB_TONE: Record<JobState, Tone> = {
  queued: 'quiet',
  reserved: 'quiet',
  starting: 'note',
  running: 'note',
  succeeded: 'done',
  failed: 'problem',
  timed_out: 'problem',
  lost: 'problem',
  cancelled: 'quiet',
};
const JOB_GLYPH: Record<JobState, string> = {
  queued: '◌',
  reserved: '◌',
  starting: '▶',
  running: '▶',
  succeeded: '●',
  failed: '✕',
  timed_out: '✕',
  lost: '✕',
  cancelled: '⊘',
};
const MACHINE_TONE: Record<MachineState, Tone> = {
  online: 'done',
  busy: 'done',
  drained: 'quiet',
  offline: 'needs-you',
};
const MACHINE_GLYPH: Record<MachineState, string> = {
  online: '●',
  busy: '●',
  drained: '◌',
  offline: '▲',
};

const cssVar = (name: string, v: number): CSSProperties =>
  ({ [name]: v }) as CSSProperties;

const jobTitle = (j: Job) => `${j.workflow} / ${j.name}`;
const slotsText = (m: Machine) => `${m.slotsUsed} / ${m.slotsTotal}`;

// ------------------------------------------------------------------------------------------ parts

function Spark({
  label,
  series,
  max,
  live,
}: {
  label: string;
  series: readonly number[];
  max?: number | undefined;
  live?: boolean | undefined;
}) {
  const bs = blocks(series, max);
  return (
    <span
      className={`c08-spark${live ? ' c08-spark-live' : ''}`}
      role="img"
      aria-label={`${label}: ${series.join(' ')}`}
    >
      {bs.map((b, i) => (
        <span key={i} className={b.zero ? 'z' : undefined} aria-hidden="true">
          {b.ch}
        </span>
      ))}
    </span>
  );
}

function Mark({ tone, glyph, word }: { tone: Tone; glyph: string; word: string }) {
  return (
    <span className={`c08-mark t-${tone}`}>
      <span aria-hidden="true">{glyph}</span> {word}
    </span>
  );
}

interface CellProps {
  label: string;
  value: ReactNode;
  sub?: ReactNode | undefined;
  series?: readonly number[] | undefined;
  max?: number | undefined;
  live?: boolean | undefined;
  step?: number | undefined;
  tone?: Tone | undefined;
  toneWord?: string | undefined;
  extra?: ReactNode | undefined;
}

function Cell(p: CellProps) {
  const tone = p.tone ?? 'quiet';
  const d = p.step ?? 0;
  return (
    <div className={`c08-cell t-${tone}`}>
      <dt>{p.label}</dt>
      <dd className="c08-num">{p.value}</dd>
      <dd className="c08-cell-line">
        {p.series ? (
          <Spark label={p.label} series={p.series} max={p.max} live={p.live} />
        ) : null}
        {p.step !== undefined && p.step !== 0 ? (
          <span className="c08-delta">
            <span aria-hidden="true">{d > 0 ? '↑' : '↓'}</span> {Math.abs(d)}
          </span>
        ) : null}
        {p.extra}
      </dd>
      {p.toneWord ? (
        <dd className="c08-cell-sub">
          <Mark tone={tone} glyph={TONE_GLYPH[tone]} word={p.toneWord} />
        </dd>
      ) : null}
      {p.sub ? <dd className="c08-cell-sub c08-muted">{p.sub}</dd> : null}
    </div>
  );
}

function Strip({ label, children }: { label: string; children: ReactNode }) {
  return (
    <section className="c08-strip" aria-label={label}>
      <dl>{children}</dl>
    </section>
  );
}

function Section({
  title,
  id,
  children,
}: {
  title: string;
  id: string;
  children: ReactNode;
}) {
  return (
    <section className="c08-section" aria-labelledby={id}>
      <h2 id={id}>{title}</h2>
      {children}
    </section>
  );
}

function Meter({ value, budget }: { value: number; budget?: number }) {
  const over = budget !== undefined && value > budget;
  return (
    <span
      className={`c08-meter${over ? ' over' : ''}`}
      style={{
        ...cssVar('--v', value),
        ...(budget !== undefined ? cssVar('--b', budget) : {}),
      }}
      aria-hidden="true"
    />
  );
}

function Empty({ text }: { text: string }) {
  return <p className="c08-empty">{text}</p>;
}

function PoolSize({ cpu, memory }: { cpu: PageMeter; memory: PageMeter }) {
  return (
    <span className="c08-poolsize">
      {[cpu, memory].map((m) => (
        <span key={m.label} className="c08-loadcell">
          <Meter value={m.percent ?? 0} />
          <span>
            {m.label} {m.text}
          </span>
        </span>
      ))}
    </span>
  );
}

function JobState_({ j, ui }: { j: Job; ui: Ui }) {
  return (
    <>
      <Mark
        tone={JOB_TONE[j.state]}
        glyph={JOB_GLYPH[j.state]}
        word={ui.jobState[j.state]}
      />
      {j.state === 'running' && j.progress !== null ? (
        <span className="c08-muted"> {fmt.percent(j.progress)}</span>
      ) : null}
      {j.waitReason ? (
        <span className="c08-muted"> {ui.waitShort[j.waitReason]}</span>
      ) : null}
    </>
  );
}

function JobTable({ jobs, ui }: { jobs: readonly Job[]; ui: Ui }) {
  const c = ui.columns;
  return (
    <table className="c08-table">
      <thead>
        <tr>
          <th scope="col">{c.job}</th>
          <th scope="col">{c.repository}</th>
          <th scope="col">{c.status}</th>
          <th scope="col">{c.machine}</th>
          <th scope="col" className="r">
            {c.waited}
          </th>
          <th scope="col" className="r">
            {c.ran}
          </th>
        </tr>
      </thead>
      <tbody>
        {jobs.map((j) => (
          <tr key={j.id}>
            <th scope="row" data-label={c.job}>
              {jobTitle(j)}
              <span className="c08-sub">{j.branch}</span>
            </th>
            <td data-label={c.repository}>{j.repository}</td>
            <td data-label={c.status}>
              <JobState_ j={j} ui={ui} />
            </td>
            <td data-label={c.machine}>{j.machine ?? ui.noMachine}</td>
            <td className="r" data-label={c.waited}>
              {fmt.duration(j.waited)}
            </td>
            <td className="r" data-label={c.ran}>
              {j.ran === null ? '' : fmt.duration(j.ran)}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function MachineTable({
  machines,
  ui,
  href,
}: {
  machines: readonly Machine[];
  ui: Ui;
  href: LayoutProps['href'];
}) {
  const c = ui.columns;
  return (
    <table className="c08-table">
      <thead>
        <tr>
          <th scope="col">{c.machine}</th>
          <th scope="col">{c.system}</th>
          <th scope="col">{c.cpu}</th>
          <th scope="col" className="r">
            {c.memory}
          </th>
          <th scope="col">{c.load}</th>
          <th scope="col" className="r">
            {c.slots}
          </th>
          <th scope="col">{c.state}</th>
        </tr>
      </thead>
      <tbody>
        {machines.map((m) => (
          <tr key={m.id}>
            <th scope="row" data-label={c.machine}>
              <Link to={href('machine')}>{m.name}</Link>
            </th>
            <td data-label={c.system}>{ui.os[m.os]}</td>
            <td data-label={c.cpu}>{m.cpu}</td>
            <td className="r" data-label={c.memory}>
              {m.memoryGb} GB
            </td>
            <td data-label={c.load}>
              <span className="c08-loadcell">
                <Meter value={m.load} budget={m.loadBudget} />
                <span>
                  {fmt.percent(m.load)} / {fmt.percent(m.loadBudget)}
                </span>
              </span>
              {m.overBudget ? (
                <Mark tone="problem" glyph={TONE_GLYPH.problem} word={ui.overBudget} />
              ) : null}
            </td>
            <td className="r" data-label={c.slots}>
              {slotsText(m)}
            </td>
            <td data-label={c.state}>
              <Mark
                tone={MACHINE_TONE[m.state]}
                glyph={MACHINE_GLYPH[m.state]}
                word={ui.machineState[m.state]}
              />
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

const SEVERITY_TONE: Record<Severity, Tone> = {
  problem: 'problem',
  'needs-you': 'needs-you',
  note: 'note',
};

function Findings({
  items,
  ui,
  href,
}: {
  items: readonly DoctorFinding[];
  ui: Ui;
  href: LayoutProps['href'];
}) {
  if (items.length === 0) return <Empty text={ui.empty.findings} />;
  return (
    <ul className="c08-list">
      {items.map((x) => (
        <li key={x.id} className={`c08-row t-${SEVERITY_TONE[x.severity]}`}>
          <div className="c08-row-main">
            <Mark
              tone={SEVERITY_TONE[x.severity]}
              glyph={TONE_GLYPH[SEVERITY_TONE[x.severity]]}
              word={ui.severity[x.severity]}
            />
            <strong>{x.title}</strong>
            <span className="c08-muted">{x.text}</span>
          </div>
          <Link
            className="c08-btn"
            to={href(x.scope?.startsWith('r-') ? 'repositories' : 'machine')}
          >
            {x.fix}
          </Link>
        </li>
      ))}
    </ul>
  );
}

// ------------------------------------------------------------------------------------------ screens

type P = LayoutProps;

function stateJobs(data: DemoData, s: JobState) {
  return data.jobs.filter((j) => j.state === s);
}

function Overview(props: P) {
  const { data, ui, href } = props;
  const s = data.summary;
  const t = ui.tiles;
  const running = stateJobs(data, 'running');
  const queued = stateJobs(data, 'queued');
  const failed = perBucket(data.jobs, ['failed']);
  const waits = queued.map((j) => j.waited).sort((a, b) => b - a);
  const longest = waits[0] ?? 0;
  const failedCount = stateJobs(data, 'failed').length;
  return (
    <>
      <Strip label={ui.sections.pool}>
        <Cell
          label={ui.jobState.running}
          value={running.length}
          series={running.map((j) => j.progress ?? 0)}
          max={100}
          live
          sub={`${ui.columns.progress} ${fmt.percent(
            Math.round(
              running.reduce((n, j) => n + (j.progress ?? 0), 0) /
                Math.max(1, running.length),
            ),
          )}`}
        />
        <Cell
          label={t.queue}
          value={queued.length}
          series={waits}
          tone={longest >= 60 ? 'needs-you' : 'quiet'}
          toneWord={longest >= 60 ? ui.severity['needs-you'] : undefined}
          sub={`${ui.columns.waited} ${fmt.duration(longest)}`}
        />
        <Cell
          label={ui.jobState.failed}
          value={failedCount}
          series={failed}
          step={delta(failed)}
          tone={failedCount > 0 ? 'problem' : 'quiet'}
          toneWord={failedCount > 0 ? ui.severity.problem : undefined}
        />
        <Cell
          label={t.jobsToday}
          value={fmt.num(s.jobsToday)}
          series={perBucket(data.jobs)}
          step={delta(perBucket(data.jobs))}
        />
        <Cell
          label={t.slotsBusy}
          value={`${s.slotsBusy} / ${s.slotsTotal}`}
          series={data.machines.map((m) => m.slotsUsed)}
          max={Math.max(...data.machines.map((m) => m.slotsTotal))}
          tone={s.machinesOnline < s.machinesTotal ? 'needs-you' : 'quiet'}
          toneWord={
            s.machinesOnline < s.machinesTotal ? ui.severity['needs-you'] : undefined
          }
          sub={`${t.machinesOnline} ${s.machinesOnline} / ${s.machinesTotal}`}
        />
        <Cell
          label={t.moneySaved}
          value={fmt.money(s.savedCents)}
          sub={`${fmt.num(s.minutesSaved)} ${t.minutesSaved}`}
          tone="done"
        />
      </Strip>
      <Section title={ui.sections.needsYou} id="c08-needs">
        {data.needsYou.length === 0 ? (
          <Empty text={ui.empty.needsYou} />
        ) : (
          <ul className="c08-list">
            {data.needsYou.map((n) => (
              <li key={n.id} className="c08-row t-needs-you">
                <div className="c08-row-main">
                  <Mark
                    tone="needs-you"
                    glyph={TONE_GLYPH['needs-you']}
                    word={ui.severity['needs-you']}
                  />
                  <span>{n.text}</span>
                </div>
                <Link className="c08-btn primary" to={href(n.screen)}>
                  {n.action}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Section>
      <Section title={ui.sections.doctor} id="c08-doctor">
        <Findings items={data.findings} ui={ui} href={href} />
      </Section>
      <Section title={ui.sections.machines} id="c08-machines">
        <MachineTable machines={data.machines} ui={ui} href={href} />
      </Section>
      <StepBoard env={props} scope="overview" id="pulse-board-overview" />
    </>
  );
}

function Machines({ data, ui, href }: P) {
  const s = data.summary;
  const m = data.machinesList;
  const c = ui.columns;
  const ms = data.machines;
  return (
    <>
      <Strip label={m.section.title}>
        <Cell
          label={ui.tiles.machinesOnline}
          value={`${s.machinesOnline} / ${s.machinesTotal}`}
          series={ms.map((x) => (x.state === 'offline' ? 0 : 1))}
          max={1}
          tone={s.machinesOnline < s.machinesTotal ? 'needs-you' : 'done'}
          toneWord={
            s.machinesOnline < s.machinesTotal ? ui.machineState.offline : undefined
          }
        />
        <Cell
          label={ui.facts.slots}
          value={String(s.slotsTotal)}
          series={ms.map((x) => x.slotsTotal)}
          max={Math.max(...ms.map((x) => x.slotsTotal))}
        />
        <Cell
          label={ui.facts.loadBudget}
          value={fmt.percent(Math.max(...ms.map((x) => x.loadBudget)))}
          series={ms.map((x) => x.loadBudget)}
          max={100}
        />
        <Cell
          label={ui.machineState.drained}
          value={ms.filter((x) => x.state === 'drained').length}
          tone="quiet"
        />
      </Strip>
      <p className="c08-muted">{m.countText}</p>
      <div className="c08-actions">
        <Link className="c08-btn primary" to={href(m.primary.screen ?? 'add-machine')}>
          {m.primary.label}
        </Link>
      </div>
      {m.rows.length === 0 ? (
        <Empty text={m.empty} />
      ) : (
        <table className="c08-table">
          <caption className="c08-sr">{m.caption}</caption>
          <thead>
            <tr>
              {m.columns.map((col) => (
                <th key={col.id} scope="col">
                  {col.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {m.rows.map((r) => (
              <tr key={r.id}>
                <th scope="row" data-label={m.columns[0]?.label}>
                  <Link to={href('machine')}>{r.name}</Link>
                </th>
                <td data-label={m.columns[1]?.label}>{r.system}</td>
                <td data-label={m.columns[2]?.label}>
                  <PoolSize cpu={r.poolCpu} memory={r.poolMemory} />
                </td>
                <td data-label={m.columns[3]?.label}>{r.budget}</td>
                <td data-label={m.columns[4]?.label}>{r.state}</td>
                <td data-label={m.columns[5]?.label}>
                  {r.action.screen ? (
                    <Link className="c08-btn" to={href(r.action.screen)}>
                      {r.action.label}
                    </Link>
                  ) : (
                    <span aria-disabled="true">{r.action.label}</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </>
  );
}

function MachineScreen({ data, ui, href }: P) {
  const d = data.machineDetail;
  const m = d.machine;
  const f = ui.facts;
  const c = ui.columns;
  const facts: [string, string][] = [
    [f.os, `${ui.os[m.os]}, ${d.osVersion}`],
    [f.cpu, m.cpu],
    [f.cores, String(m.cores)],
    [f.memory, `${m.memoryGb} GB`],
    [f.disk, `${d.diskGb} GB`],
    [f.agent, d.agentVersion],
    [f.uptime, d.uptime],
    [f.lastSeen, m.lastSeen],
  ];
  const diskUsed = Math.round(((d.diskGb - d.diskFreeGb) / d.diskGb) * 100);
  return (
    <>
      <div className="c08-head">
        <p className="c08-machine-name">
          <strong>{m.name}</strong>{' '}
          <Mark
            tone={MACHINE_TONE[m.state]}
            glyph={MACHINE_GLYPH[m.state]}
            word={ui.machineState[m.state]}
          />
        </p>
        <div className="c08-actions">
          <button type="button" className="c08-btn primary">
            {ui.actions.stopNewJobs}
          </button>
          <span className="c08-muted">{ui.hints.stopNewJobs}</span>
        </div>
      </div>
      <Strip label={m.name}>
        <Cell
          label={f.load}
          value={fmt.percent(m.load)}
          tone={m.overBudget ? 'problem' : 'done'}
          toneWord={m.overBudget ? ui.overBudget : undefined}
          sub={`${f.loadBudget} ${fmt.percent(m.loadBudget)}`}
          extra={<Meter value={m.load} budget={m.loadBudget} />}
        />
        <Cell label={f.slots} value={slotsText(m)} />
        <Cell
          label={f.diskFree}
          value={`${d.diskFreeGb} GB`}
          sub={`${f.disk} ${d.diskGb} GB`}
          extra={<Meter value={diskUsed} />}
        />
        <Cell
          label={ui.sections.caches}
          value={d.caches.length}
          series={d.caches.map((k) => k.sizeGb)}
          sub={fmt.gb(d.caches.reduce((n, k) => n + k.sizeGb, 0))}
        />
      </Strip>
      <Section title={ui.sections.doctor} id="c08-m-doctor">
        <Findings items={d.findings} ui={ui} href={href} />
      </Section>
      <Section title={ui.sections.specs} id="c08-specs">
        <dl className="c08-facts">
          {facts.map(([k, v]) => (
            <div key={k}>
              <dt>{k}</dt>
              <dd>{v}</dd>
            </div>
          ))}
        </dl>
      </Section>
      <Section title={ui.sections.runners} id="c08-runners">
        {d.runners.length === 0 ? (
          <Empty text={ui.empty.runners} />
        ) : (
          <table className="c08-table">
            <thead>
              <tr>
                <th scope="col">{c.runner}</th>
                <th scope="col">{c.backend}</th>
                <th scope="col">{c.kind}</th>
                <th scope="col">{c.labels}</th>
                <th scope="col" className="r">
                  {c.age}
                </th>
              </tr>
            </thead>
            <tbody>
              {d.runners.map((r) => {
                return (
                  <tr key={r.id}>
                    <th scope="row" data-label={c.runner}>
                      {r.name}
                    </th>
                    <td data-label={c.backend}>{ui.backend[r.backend]}</td>
                    <td data-label={c.kind}>{ui.persistence[r.persistence]}</td>
                    <td data-label={c.labels}>{r.labels.join(', ')}</td>
                    <td className="r" data-label={c.age}>
                      {fmt.duration(r.ageSeconds)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </Section>
      <Section title={ui.sections.caches} id="c08-caches">
        {d.caches.length === 0 ? (
          <Empty text={ui.empty.caches} />
        ) : (
          <table className="c08-table">
            <thead>
              <tr>
                <th scope="col">{c.cache}</th>
                <th scope="col">{c.size}</th>
                <th scope="col">{c.lastWiped}</th>
                <th scope="col">{ui.actions.wipe}</th>
              </tr>
            </thead>
            <tbody>
              {d.caches.map((k) => {
                const fill =
                  k.capGb === null ? null : Math.round((k.sizeGb / k.capGb) * 100);
                return (
                  <tr key={k.id}>
                    <th scope="row" data-label={c.cache}>
                      {k.name}
                    </th>
                    <td data-label={c.size}>
                      <span className="c08-loadcell">
                        {fill !== null ? <Meter value={fill} budget={90} /> : null}
                        <span>
                          {fmt.gb(k.sizeGb)}
                          {k.capGb === null ? `, ${ui.noCap}` : ` / ${fmt.gb(k.capGb)}`}
                        </span>
                      </span>
                      {fill !== null && fill > 90 ? (
                        <Mark
                          tone="note"
                          glyph={TONE_GLYPH.note}
                          word={ui.severity.note}
                        />
                      ) : null}
                    </td>
                    <td data-label={c.lastWiped}>{k.lastWiped ?? ui.never}</td>
                    <td data-label={ui.actions.wipe}>
                      <button type="button" className="c08-btn">
                        {ui.actions.wipe}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </Section>
    </>
  );
}

function Jobs({ data, ui }: P) {
  const [state, setState] = useState<JobState | 'all'>('all');
  const [q, setQ] = useState('');
  const kinds: JobState[] = ['running', 'queued', 'failed', 'succeeded', 'cancelled'];
  const needle = q.trim().toLowerCase();
  const shown = data.jobs.filter(
    (j) =>
      (state === 'all' || j.state === state) &&
      (needle === '' ||
        `${j.workflow} ${j.name} ${j.repository}`.toLowerCase().includes(needle)),
  );
  return (
    <>
      <Strip label={data.pages.jobs.title}>
        {kinds.map((k) => {
          const series = perBucket(data.jobs, [k]);
          return (
            <Cell
              key={k}
              label={ui.jobState[k]}
              value={stateJobs(data, k).length}
              series={series}
              step={delta(series)}
              live={k === 'running'}
              tone={k === 'failed' ? 'problem' : 'quiet'}
              toneWord={k === 'failed' ? ui.severity.problem : undefined}
            />
          );
        })}
      </Strip>
      <p className="c08-muted">{ui.hints.jobsIntro}</p>
      <div className="c08-filters">
        <div role="group" aria-label={ui.filters.state} className="c08-chips">
          <button
            type="button"
            className="c08-chip"
            aria-pressed={state === 'all'}
            onClick={() => setState('all')}
          >
            {ui.filters.all} {data.jobs.length}
          </button>
          {kinds.map((k) => (
            <button
              key={k}
              type="button"
              className="c08-chip"
              aria-pressed={state === k}
              onClick={() => setState(k)}
            >
              <span aria-hidden="true">{JOB_GLYPH[k]}</span> {ui.jobState[k]}{' '}
              {stateJobs(data, k).length}
            </button>
          ))}
        </div>
        <label className="c08-search">
          <span className="c08-label">{ui.filters.searchLabel}</span>
          <input
            type="search"
            value={q}
            placeholder={ui.filters.searchPlaceholder}
            onChange={(e) => setQ(e.target.value)}
          />
        </label>
        {state !== 'all' || q !== '' ? (
          <button
            type="button"
            className="c08-btn"
            onClick={() => {
              setState('all');
              setQ('');
            }}
          >
            {ui.actions.clear}
          </button>
        ) : null}
      </div>
      {shown.length === 0 ? (
        <Empty text={ui.empty.jobs} />
      ) : (
        <JobTable jobs={shown} ui={ui} />
      )}
    </>
  );
}

function Repositories({ data, ui }: P) {
  const c = ui.columns;
  const [on, setOn] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(data.repositories.map((r) => [r.id, r.poolOn])),
  );
  return (
    <>
      <Strip label={data.pages.repositories.title}>
        {data.repositories.map((r) => {
          const isOn = on[r.id] ?? r.poolOn;
          return (
            <Cell
              key={r.id}
              label={r.fullName}
              value={isOn ? ui.poolOn : ui.poolOff}
              tone={isOn ? 'done' : 'needs-you'}
              toneWord={isOn ? undefined : `${c.pool} ${ui.poolOff}`}
              sub={`${c.parallelLimit} ${r.parallelLimit === null ? ui.noLimit : r.parallelLimit}`}
            />
          );
        })}
      </Strip>
      <p className="c08-muted">{ui.hints.repositoriesIntro}</p>
      {data.repositories.length === 0 ? (
        <Empty text={ui.empty.repositories} />
      ) : (
        <table className="c08-table">
          <thead>
            <tr>
              <th scope="col">{c.repository}</th>
              <th scope="col">{c.pool}</th>
              <th scope="col">{c.labels}</th>
              <th scope="col" className="r">
                {c.parallelLimit}
              </th>
              <th scope="col">{c.priority}</th>
              <th scope="col">{c.variables}</th>
            </tr>
          </thead>
          <tbody>
            {data.repositories.map((r) => {
              const isOn = on[r.id] ?? r.poolOn;
              return (
                <tr key={r.id}>
                  <th scope="row" data-label={c.repository}>
                    {r.fullName}
                  </th>
                  <td data-label={c.pool}>
                    <span className="c08-poolcell">
                      <Mark
                        tone={isOn ? 'done' : 'needs-you'}
                        glyph={isOn ? TONE_GLYPH.done : TONE_GLYPH['needs-you']}
                        word={isOn ? ui.poolOn : ui.poolOff}
                      />
                      <button
                        type="button"
                        className="c08-btn"
                        onClick={() => setOn((s) => ({ ...s, [r.id]: !isOn }))}
                      >
                        {isOn ? ui.actions.turnOff : ui.actions.turnOn}
                      </button>
                    </span>
                  </td>
                  <td data-label={c.labels}>{r.labels.join(', ')}</td>
                  <td className="r" data-label={c.parallelLimit}>
                    {r.parallelLimit === null ? ui.noLimit : r.parallelLimit}
                  </td>
                  <td data-label={c.priority}>{ui.priority[r.priority]}</td>
                  <td data-label={c.variables}>
                    {r.variables === 'set' ? null : (
                      <span aria-hidden="true">{TONE_GLYPH['needs-you']} </span>
                    )}
                    {ui.variables[r.variables]}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
    </>
  );
}

const PROGRESS_TONE = {
  done: 'done',
  active: 'note',
  later: 'quiet',
  failed: 'problem',
} as const;
const PROGRESS_GLYPH = { done: '●', active: '◐', later: '◌', failed: '✕' } as const;
const PROGRESS_WORD = {
  done: 'succeeded',
  active: 'running',
  later: 'queued',
  failed: 'failed',
} as const;

function AddMachine({ data, ui, wizardState, wizardHref, href }: P) {
  const w = data.wizard;
  const st = w.states[wizardState];
  const w2 = ui.wizardWords;
  const [system, setSystem] = useState(w.systems[0]?.id ?? 'linux');
  const [how, setHow] = useState(w.methods[0]?.id ?? 'copy');
  const locked = st.current > 0;
  const showCommand = st.id !== 'done';
  const busy = st.id === 'running';
  return (
    <>
      <Strip label={w2.live}>
        <Cell
          label={w2.steps}
          value={`${st.current + 1} / ${w.steps.length}`}
          sub={w.steps[st.current]?.name}
        />
        {st.progress.map((p) => (
          <Cell
            key={p.name}
            label={p.name}
            value={<span aria-hidden="true">{PROGRESS_GLYPH[p.status]}</span>}
            tone={PROGRESS_TONE[p.status]}
            toneWord={ui.jobState[PROGRESS_WORD[p.status]]}
            live={p.status === 'active'}
          />
        ))}
      </Strip>
      <nav aria-label={w2.stateLabel} className="c08-chips">
        {(Object.keys(w.states) as (keyof typeof w.states)[]).map((k) => (
          <Link
            key={k}
            className="c08-chip"
            to={wizardHref(k)}
            aria-current={k === wizardState ? 'true' : undefined}
          >
            {w.states[k].label}
          </Link>
        ))}
      </nav>
      <Section title={w2.steps} id="c08-steps">
        <ol className="c08-steps">
          {w.steps.map((s, i) => {
            const status = i < st.current ? 'done' : i === st.current ? 'now' : 'later';
            return (
              <li
                key={s.id}
                className={`c08-step ${status}${
                  st.id === 'failed' && i === st.current ? ' failed' : ''
                }`}
                aria-current={i === st.current ? 'step' : undefined}
                aria-disabled={i > st.current ? 'true' : undefined}
              >
                <span aria-hidden="true" className="c08-step-glyph">
                  {i < st.current
                    ? '●'
                    : i === st.current
                      ? st.id === 'failed'
                        ? '✕'
                        : st.id === 'done'
                          ? '●'
                          : '◐'
                      : '◌'}
                </span>
                <span>
                  <strong>{s.name}</strong>
                  <span className="c08-sub">{s.line}</span>
                </span>
              </li>
            );
          })}
        </ol>
      </Section>
      <p
        className={`c08-result t-${
          st.id === 'failed' ? 'problem' : st.id === 'done' ? 'done' : 'note'
        }`}
      >
        <Mark
          tone={st.id === 'failed' ? 'problem' : st.id === 'done' ? 'done' : 'note'}
          glyph={st.id === 'failed' ? '✕' : st.id === 'done' ? '●' : '◐'}
          word={
            st.id === 'failed'
              ? ui.jobState.failed
              : st.id === 'done'
                ? ui.jobState.succeeded
                : ui.jobState.running
          }
        />{' '}
        {st.line}
      </p>
      {st.id !== 'done' ? (
        <div className="c08-form">
          <fieldset disabled={locked}>
            <legend>{w2.system}</legend>
            {w.systems.map((s) => (
              <label key={s.id} className="c08-radio">
                <input
                  type="radio"
                  name="c08-system"
                  checked={system === s.id}
                  onChange={() => setSystem(s.id)}
                />
                <span>{s.label}</span>
              </label>
            ))}
          </fieldset>
          <fieldset disabled={locked}>
            <legend>{w2.how}</legend>
            {w.methods.map((m) => (
              <label key={m.id} className="c08-radio">
                <input
                  type="radio"
                  name="c08-how"
                  checked={how === m.id}
                  onChange={() => setHow(m.id)}
                />
                <span>{m.label}</span>
              </label>
            ))}
          </fieldset>
        </div>
      ) : null}
      {showCommand ? (
        <Section title={w2.command} id="c08-command">
          <pre className="c08-pre">{w.joinCommand[system]}</pre>
          <p className="c08-muted">
            {w2.oneTimeCode}: <code>{w.oneTimeCode}</code>. {w.codeLine}
          </p>
        </Section>
      ) : null}
      <div className="c08-actions">
        {st.id === 'first-run' ? (
          <Link className="c08-btn primary" to={wizardHref('running')}>
            {st.primary}
          </Link>
        ) : st.id === 'done' ? (
          <Link className="c08-btn primary" to={href('machines')}>
            {st.primary}
          </Link>
        ) : st.id === 'failed' ? (
          <Link className="c08-btn primary" to={wizardHref('running')}>
            {st.primary}
          </Link>
        ) : (
          <button type="button" className="c08-btn primary" disabled aria-busy="true">
            {st.primary}
          </button>
        )}
        {busy ? <span className="c08-muted">{ui.busy.joining}</span> : null}
        {st.stop ? (
          <Link className="c08-btn" to={wizardHref('failed')}>
            {st.stop}
          </Link>
        ) : null}
      </div>
    </>
  );
}

// ------------------------------------------------------------------------------------------ pool

const PAGE_TONE: Record<PageTone, Tone> = {
  ok: 'done',
  info: 'note',
  warn: 'needs-you',
  problem: 'problem',
  off: 'quiet',
  time: 'quiet',
  money: 'done',
};
const TONE_WORD: Partial<Record<Tone, 'needs-you' | 'problem' | 'note'>> = {
  'needs-you': 'needs-you',
  problem: 'problem',
};

function Pool(props: P) {
  const { data, ui } = props;
  const o = data.pool;
  const s = ui.steps;
  const [view, setView] = useState<'tree' | 'board'>('tree');
  return (
    <>
      <Strip label={data.pages.pool.title}>
        {o.tiles.map((t) => {
          const tone = PAGE_TONE[t.tone];
          const word = TONE_WORD[tone];
          return (
            <Cell
              key={t.id}
              label={t.label}
              value={t.unit ? `${t.value} ${t.unit}` : t.value}
              tone={tone}
              toneWord={word ? ui.severity[word] : undefined}
              sub={t.note ?? undefined}
            />
          );
        })}
      </Strip>
      <PartsLive env={props}>
        <div role="group" aria-label={s.view.label} className="c08-chips">
          <button
            type="button"
            className="c08-chip"
            aria-pressed={view === 'tree'}
            onClick={() => setView('tree')}
          >
            {ui.graph.title}
          </button>
          <button
            type="button"
            className="c08-chip"
            aria-pressed={view === 'board'}
            onClick={() => setView('board')}
          >
            {s.title}
          </button>
        </div>
        {view === 'tree' ? (
          <PoolTree env={props} id="pulse-tree" />
        ) : (
          <StepBoard env={props} scope="overview" id="pulse-board-pool" />
        )}
      </PartsLive>
    </>
  );
}

// ------------------------------------------------------------------------------------------ suggestions

function Suggestions({ data, ui }: P) {
  const sg = data.suggestions;
  const minutes = sg.rows.map((r) => r.minutes);
  return (
    <>
      <Strip label={sg.section.title}>
        <Cell
          label={sg.section.title}
          value={sg.rows.length}
          series={minutes}
          tone={sg.rows.length > 0 ? 'needs-you' : 'quiet'}
          toneWord={sg.rows.length > 0 ? ui.severity['needs-you'] : undefined}
        />
        <Cell
          label={sg.columns[3]?.label ?? ''}
          value={fmt.duration(minutes.reduce((n, m) => n + m, 0) * 60)}
          tone="done"
        />
      </Strip>
      <div className="c08-filters">
        <div role="group" aria-label={sg.views.label} className="c08-chips">
          {sg.views.options.map((o) => (
            <button
              key={o.id}
              type="button"
              className="c08-chip"
              aria-pressed={o.current}
            >
              {o.label}
            </button>
          ))}
        </div>
        <div role="group" aria-label={sg.projects.label} className="c08-chips">
          {sg.projects.chips.map((x) => (
            <button
              key={x.id}
              type="button"
              className="c08-chip"
              aria-pressed={x.current}
            >
              {x.label}
              {x.count === null ? '' : ` ${x.count}`}
            </button>
          ))}
        </div>
      </div>
      <Section title={sg.section.title} id="c08-suggestions">
        {sg.section.hint ? <p className="c08-muted">{sg.section.hint}</p> : null}
        {sg.rows.length === 0 ? (
          <Empty text={sg.empty} />
        ) : (
          <ul className="c08-list">
            {sg.rows.map((r) => (
              <li key={r.id} className="c08-row">
                <div className="c08-row-main">
                  <strong>
                    {r.rank}. {r.title}
                  </strong>
                  <span className="c08-muted">
                    {r.fixLabel} {r.fix}
                  </span>
                  <span className="c08-muted">
                    {r.repository} · {r.who}
                  </span>
                </div>
                <span className="c08-num-sm">
                  <Mark tone="note" glyph={TONE_GLYPH.note} word={r.sure} /> {r.saves}
                </span>
              </li>
            ))}
          </ul>
        )}
      </Section>
      <div className="c08-actions">
        <button type="button" className="c08-btn primary">
          {sg.primary}
        </button>
      </div>
    </>
  );
}

// ------------------------------------------------------------------------------------------ settings > UX

function SwatchPair({ set, ui, word }: { set: ThemeVars; ui: Ui; word: string }) {
  void ui;
  const chips = [set['bg-1'], set.accent, set.ok, set.waiting, set.problem];
  return (
    <span className="c08-sw">
      <span className="c08-muted">{word}</span>
      <span
        className="c08-sw-chips"
        aria-hidden="true"
        style={{ '--sw-bg': set['bg-0'] } as CSSProperties}
      >
        {chips.map((col, i) => (
          <i key={i} style={{ '--sw': col } as CSSProperties} />
        ))}
      </span>
    </span>
  );
}

function Ux({ data, ui }: P) {
  const u = data.ux;
  const prefs = usePrefs();
  const go = useNavigate();
  const own = layoutBySlug(prefs.layout);
  const themes = [
    {
      id: DEFAULT_THEME,
      name: `${own?.name ?? ''} ${ui.review.themeDefaultSuffix}`,
      set: own!.theme,
    },
    ...THEMES,
  ];
  return (
    <>
      <Section title={u.layout.title} id="c08-ux-layout">
        <p className="c08-muted">{u.layout.help}</p>
        <ul className="c08-uxcards">
          {data.layouts.map((l) => {
            const current = l.slug === prefs.layout;
            return (
              <li key={l.slug}>
                <button
                  type="button"
                  className="c08-uxcard"
                  aria-pressed={current}
                  onClick={() => {
                    prefs.setLayout(l.slug);
                    go(layoutPath(l.slug, 'ux'));
                  }}
                >
                  <span className="c08-uxcard-pv" aria-hidden="true">
                    <span className="c08-spark">
                      {blocks([2, 4, 3, 6, 5, 8]).map((b, i) => (
                        <span key={i}>{b.ch}</span>
                      ))}
                    </span>
                    <span className="c08-meter" style={cssVar('--v', 62)} />
                  </span>
                  <strong>
                    {current ? '● ' : ''}
                    {l.name}
                    {current ? ` (${u.current})` : ''}
                  </strong>
                  <span className="c08-muted">{l.description}</span>
                </button>
              </li>
            );
          })}
        </ul>
      </Section>
      <Section title={u.theme.title} id="c08-ux-theme">
        <p className="c08-muted">{u.theme.help}</p>
        <ul className="c08-uxthemes">
          {themes.map((t) => (
            <li key={t.id}>
              <label className="c08-uxtheme">
                <input
                  type="radio"
                  name="pulse-ux-theme"
                  value={t.id}
                  checked={prefs.theme === t.id}
                  onChange={() => prefs.setTheme(t.id)}
                />
                <span className="c08-uxtheme-name">{t.name}</span>
                <SwatchPair set={t.set.dark} ui={ui} word={u.sides.dark} />
                <SwatchPair set={t.set.light} ui={ui} word={u.sides.light} />
              </label>
            </li>
          ))}
        </ul>
      </Section>
      <div className="c08-uxrow">
        <Section title={u.graphs.label} id="c08-ux-graphs">
          <p className="c08-muted">{u.graphs.help}</p>
          <div role="radiogroup" aria-labelledby="c08-ux-graphs" className="c08-chips">
            {u.graphs.choices.map((c) => (
              <label key={c.value} className="c08-radio">
                <input
                  type="radio"
                  name="pulse-ux-graphs"
                  checked={prefs.graphs === c.value}
                  onChange={() =>
                    prefs.setGraphs(c.value === 'dotted' ? 'dotted' : 'blocks')
                  }
                />
                <span>{c.label}</span>
              </label>
            ))}
          </div>
        </Section>
        <Section title={u.textSize.label} id="c08-ux-text">
          <p className="c08-muted">{u.textSize.help}</p>
          <div className="c08-chips">
            {TEXT_SIZE_STEPS.map((n) => (
              <label key={n} className="c08-radio">
                <input
                  type="radio"
                  name="pulse-ux-text"
                  checked={prefs.textSize === n}
                  onChange={() => prefs.setTextSize(n)}
                />
                <span>{n}%</span>
              </label>
            ))}
          </div>
        </Section>
        <Section title={u.mode.label} id="c08-ux-mode">
          <p className="c08-muted">{u.mode.help}</p>
          <div className="c08-chips">
            {u.mode.choices.map((c) => (
              <label key={c.value} className="c08-radio">
                <input
                  type="radio"
                  name="pulse-ux-mode"
                  checked={prefs.modeChoice === c.value}
                  onChange={() =>
                    prefs.setModeChoice(
                      c.value === 'light'
                        ? 'light'
                        : c.value === 'system'
                          ? 'system'
                          : 'dark',
                    )
                  }
                />
                <span>{c.label}</span>
              </label>
            ))}
          </div>
        </Section>
      </div>
    </>
  );
}

// ------------------------------------------------------------------------------------------ run and runner

/** The strip of a board: how many jobs wait, run and are finished, counted on the live clock. */
function BoardStrip({
  props,
  scope,
  subject,
}: {
  props: P;
  scope: 'run' | 'runner';
  subject: string | undefined;
}) {
  const { data, ui, graph } = props;
  const { live, t } = useLive();
  const views = jobViews(graph, data, ui, live, t).filter((v) =>
    scope === 'run' ? v.run.key === subject : v.runnerId === subject,
  );
  const c = countSteps(views);
  const names = ui.steps.names;
  const series = (f: (v: (typeof views)[number]) => boolean) =>
    views.map((v) => (f(v) ? 1 : 0));
  return (
    <Strip label={ui.steps.title}>
      <Cell
        label={names.queued}
        value={c.waiting}
        series={series(
          (v) => v.step !== 'running' && v.step !== 'starting' && v.step !== 'finished',
        )}
        max={1}
        tone={c.waiting > 0 ? 'needs-you' : 'quiet'}
      />
      <Cell
        label={names.running}
        value={c.running}
        series={series((v) => v.step === 'running' || v.step === 'starting')}
        max={1}
        live
        tone="quiet"
      />
      <Cell
        label={names.finished}
        value={c.finished}
        series={series((v) => v.step === 'finished')}
        max={1}
        tone="done"
      />
    </Strip>
  );
}

function RunScreen(props: P) {
  const { data, ui, graph, href } = props;
  const [q] = useSearchParams();
  const model = stepModel(graph, data);
  const asked = q.get('run');
  return (
    <PartsLive env={props}>
      <RunBody props={props} asked={asked} />
      {model.runs.length > 1 ? (
        <nav aria-label={ui.steps.columns.run} className="c08-chips">
          {model.runs.map((r) => (
            <Link
              key={r.key}
              className="c08-chip"
              to={`${href('run')}?run=${r.key}`}
              aria-current={r.key === asked ? 'true' : undefined}
            >
              {ui.steps.runTag(r.number)} {r.repo}
            </Link>
          ))}
        </nav>
      ) : null}
    </PartsLive>
  );
}

function RunBody({ props, asked }: { props: P; asked: string | null }) {
  const { data, ui, graph } = props;
  const { live, t } = useLive();
  const subject =
    asked ?? defaultRun(stepModel(graph, data), jobViews(graph, data, ui, live, t))?.key;
  return (
    <>
      <BoardStrip props={props} scope="run" subject={subject} />
      <StepBoard env={props} scope="run" subject={subject} id="pulse-board-run" bare />
    </>
  );
}

function RunnerScreen(props: P) {
  const [q] = useSearchParams();
  const runner = q.get('runner') ?? undefined;
  return (
    <PartsLive env={props}>
      <RunnerBody props={props} runner={runner} />
    </PartsLive>
  );
}

function RunnerBody({ props, runner }: { props: P; runner: string | undefined }) {
  const { data, graph } = props;
  const model = stepModel(graph, data);
  const subject = runner ?? defaultRunner(model, graph)?.id;
  return (
    <>
      <BoardStrip props={props} scope="runner" subject={subject} />
      <StepBoard
        env={props}
        scope="runner"
        subject={subject}
        id="pulse-board-runner"
        bare
      />
    </>
  );
}

// ------------------------------------------------------------------------------------------ frame

const AREA_GLYPH: Record<string, string> = {
  overview: '◉',
  setup: '▣',
  pool: '▷',
  doctor: '✚',
  analytics: '◈',
  settings: '◇',
  help: '?',
};

export default function Pulse(props: LayoutProps): ReactElement {
  const { data, ui, screen, nav } = props;
  const [open, setOpen] = useState(false);
  const sh = ui.shell;
  const body: Record<AppScreenId, ReactElement> = {
    overview: <Overview {...props} />,
    machines: <Machines {...props} />,
    machine: <MachineScreen {...props} />,
    pool: <Pool {...props} />,
    jobs: <Jobs {...props} />,
    repositories: <Repositories {...props} />,
    suggestions: <Suggestions {...props} />,
    'add-machine': <AddMachine {...props} />,
    ux: <Ux {...props} />,
    run: <RunScreen {...props} />,
    runner: <RunnerScreen {...props} />,
  };
  const Item = ({
    item,
    className,
    glyph,
  }: {
    item: { href: string | null; label: string; current: boolean };
    className?: string;
    glyph?: string;
  }) => {
    const inner = (
      <>
        {glyph ? (
          <span aria-hidden="true" className="c08-nav-glyph">
            {glyph}
          </span>
        ) : null}
        {item.label}
      </>
    );
    return item.href === null ? (
      <span className={className} aria-disabled="true">
        {inner}
      </span>
    ) : (
      <Link
        className={className}
        to={item.href}
        aria-current={item.current ? 'page' : undefined}
      >
        {inner}
      </Link>
    );
  };
  return (
    <div className="c08-app">
      <aside className="c08-rail">
        <p className="c08-brand">
          <span aria-hidden="true">▍</span>
          {ui.product}
        </p>
        <button
          type="button"
          className="c08-btn c08-menu"
          aria-expanded={open}
          aria-controls="pulse-areas"
          onClick={() => setOpen((o) => !o)}
        >
          {open ? sh.menuClose : `${sh.menuHere}: ${nav.area.label}`}
        </button>
        <nav id="pulse-areas" aria-label={sh.areas} data-open={open ? 'true' : 'false'}>
          <ul>
            {nav.areas.map((a) => (
              <li key={a.id}>
                <Item item={a} glyph={AREA_GLYPH[a.id] ?? '·'} />
              </li>
            ))}
          </ul>
        </nav>
      </aside>
      <div className="c08-page">
        <header className="c08-top">
          <h1>
            <span aria-hidden="true" className="c08-prompt">
              ›{' '}
            </span>
            {data.pages[screen].title}
          </h1>
          <p className="c08-asof">
            <span aria-hidden="true" className="c08-live">
              ●
            </span>{' '}
            {ui.asOfLabel} {data.asOf}
          </p>
        </header>
        {nav.sub.length > 0 || nav.trail.length > 0 ? (
          <div className="c08-where">
            {nav.trail.length > 0 ? (
              <nav aria-label={sh.youAreHere}>
                <ol className="c08-trail">
                  {nav.trail.map((c, i) => (
                    <li key={`${c.label}-${i}`}>
                      {c.href ? (
                        <Link to={c.href}>{c.label}</Link>
                      ) : (
                        <span
                          aria-current={i === nav.trail.length - 1 ? 'page' : undefined}
                        >
                          {c.label}
                        </span>
                      )}
                    </li>
                  ))}
                </ol>
              </nav>
            ) : null}
            {nav.sub.length > 0 ? (
              <nav aria-label={nav.subLabel}>
                <ul className="c08-chips">
                  {nav.sub.map((x) => (
                    <li key={x.id}>
                      <Item item={x} className="c08-chip" />
                    </li>
                  ))}
                </ul>
              </nav>
            ) : null}
          </div>
        ) : null}
        <main id="screen" tabIndex={-1}>
          {body[screen]}
        </main>
      </div>
    </div>
  );
}

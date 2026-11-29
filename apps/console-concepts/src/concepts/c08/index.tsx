// Concept 08, Pulse Strip. Every page opens with a strip of big tabular numbers and block-glyph sparklines,
// then the lists. All words come from data.ts (ui); all series are counted from the demo jobs and machines.
import { useState } from 'react';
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
import type { ConceptProps, ScreenId } from '../../screens.ts';
import { blocks, delta, perBucket } from './series.ts';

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
  running: 'note',
  succeeded: 'done',
  failed: 'problem',
  cancelled: 'quiet',
};
const JOB_GLYPH: Record<JobState, string> = {
  queued: '◌',
  running: '▶',
  succeeded: '●',
  failed: '✕',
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
const NAV_GLYPH: Record<ScreenId, string> = {
  overview: '◉',
  machines: '▣',
  machine: '▫',
  jobs: '▷',
  repositories: '◇',
  'add-machine': '+',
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
  href: ConceptProps['href'];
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
  href: ConceptProps['href'];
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

type P = Pick<ConceptProps, 'data' | 'ui' | 'href' | 'wizardHref' | 'wizardState'>;

function stateJobs(data: DemoData, s: JobState) {
  return data.jobs.filter((j) => j.state === s);
}

function Overview({ data, ui, href }: P) {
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
      <Section title={ui.sections.running} id="c08-running">
        <JobTable jobs={running} ui={ui} />
      </Section>
      <Section title={ui.sections.nextToStart} id="c08-next">
        <p className="c08-muted">{ui.hints.nextToStart}</p>
        {queued.length === 0 ? (
          <Empty text={ui.empty.queue} />
        ) : (
          <JobTable jobs={queued} ui={ui} />
        )}
      </Section>
    </>
  );
}

function Machines({ data, ui, href }: P) {
  const s = data.summary;
  const over = data.machines.filter((m) => m.overBudget);
  return (
    <>
      <Strip label={ui.headings.machines}>
        <Cell
          label={ui.tiles.machinesOnline}
          value={`${s.machinesOnline} / ${s.machinesTotal}`}
          series={data.machines.map((m) => (m.state === 'offline' ? 0 : 1))}
          max={1}
          tone={s.machinesOnline < s.machinesTotal ? 'needs-you' : 'done'}
          toneWord={
            s.machinesOnline < s.machinesTotal ? ui.machineState.offline : undefined
          }
        />
        <Cell
          label={ui.tiles.slotsBusy}
          value={`${s.slotsBusy} / ${s.slotsTotal}`}
          series={data.machines.map((m) => m.slotsUsed)}
          max={Math.max(...data.machines.map((m) => m.slotsTotal))}
        />
        <Cell
          label={ui.columns.load}
          value={fmt.percent(Math.max(...data.machines.map((m) => m.load)))}
          series={data.machines.map((m) => m.load)}
          max={100}
          tone={over.length > 0 ? 'problem' : 'done'}
          toneWord={over.length > 0 ? ui.overBudget : undefined}
          sub={over.map((m) => m.name).join(', ')}
        />
        <Cell
          label={ui.machineState.drained}
          value={data.machines.filter((m) => m.state === 'drained').length}
          tone="quiet"
        />
      </Strip>
      <p className="c08-muted">{ui.hints.machinesIntro}</p>
      <div className="c08-actions">
        <Link className="c08-btn primary" to={href('add-machine')}>
          {ui.actions.addMachine}
        </Link>
      </div>
      {data.machines.length === 0 ? (
        <Empty text={ui.empty.machines} />
      ) : (
        <MachineTable machines={data.machines} ui={ui} href={href} />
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
  const jobOf = (id: string | null) => data.jobs.find((j) => j.id === id);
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
        <Cell
          label={f.slots}
          value={slotsText(m)}
          series={d.runners.map((r) => (r.jobId ? 1 : 0))}
          max={1}
          live
        />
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
        <Cell
          label={ui.columns.ran}
          value={d.recentJobs.length}
          series={d.recentJobs.map((j) => j.ran ?? 0)}
          sub={ui.sections.recentJobs}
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
                <th scope="col">{c.currentJob}</th>
                <th scope="col" className="r">
                  {c.age}
                </th>
              </tr>
            </thead>
            <tbody>
              {d.runners.map((r) => {
                const j = jobOf(r.jobId);
                return (
                  <tr key={r.id}>
                    <th scope="row" data-label={c.runner}>
                      {r.name}
                    </th>
                    <td data-label={c.backend}>{ui.backend[r.backend]}</td>
                    <td data-label={c.kind}>{ui.persistence[r.persistence]}</td>
                    <td data-label={c.labels}>{r.labels.join(', ')}</td>
                    <td data-label={c.currentJob}>{j ? jobTitle(j) : ui.idle}</td>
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
      <Section title={ui.sections.recentJobs} id="c08-recent">
        {d.recentJobs.length === 0 ? (
          <Empty text={ui.empty.jobs} />
        ) : (
          <JobTable jobs={d.recentJobs} ui={ui} />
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
      <Strip label={ui.headings.jobs}>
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
      <Strip label={ui.headings.repositories}>
        {data.repositories.map((r) => {
          const isOn = on[r.id] ?? r.poolOn;
          const series = perBucket(data.jobs.filter((j) => j.repository === r.fullName));
          return (
            <Cell
              key={r.id}
              label={r.fullName}
              value={r.jobsToday}
              series={series}
              tone={isOn ? 'quiet' : 'needs-you'}
              toneWord={isOn ? undefined : `${c.pool} ${ui.poolOff}`}
              sub={isOn ? `${c.medianWait} ${fmt.duration(r.medianWait)}` : undefined}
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
              <th scope="col" className="r">
                {c.jobsToday}
              </th>
              <th scope="col" className="r">
                {c.medianWait}
              </th>
              <th scope="col" className="r">
                {c.medianRun}
              </th>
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
                  <td className="r" data-label={c.jobsToday}>
                    {r.jobsToday}
                  </td>
                  <td className="r" data-label={c.medianWait}>
                    {fmt.duration(r.medianWait)}
                  </td>
                  <td className="r" data-label={c.medianRun}>
                    {fmt.duration(r.medianRun)}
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

// ------------------------------------------------------------------------------------------ frame

export default function C08(props: ConceptProps): ReactElement {
  const { data, ui, screen, screens, href, wizardHref, wizardState } = props;
  const p: P = { data, ui, href, wizardHref, wizardState };
  const body: Record<ScreenId, ReactElement> = {
    overview: <Overview {...p} />,
    machines: <Machines {...p} />,
    machine: <MachineScreen {...p} />,
    jobs: <Jobs {...p} />,
    repositories: <Repositories {...p} />,
    'add-machine': <AddMachine {...p} />,
  };
  return (
    <div className="c08-app">
      <aside className="c08-rail">
        <p className="c08-brand">
          <span aria-hidden="true">▍</span>
          {ui.product}
        </p>
        <nav aria-label={ui.product}>
          <ul>
            {screens.map((s) => (
              <li key={s.id}>
                <Link to={href(s.id)} aria-current={s.id === screen ? 'page' : undefined}>
                  <span aria-hidden="true" className="c08-nav-glyph">
                    {NAV_GLYPH[s.id]}
                  </span>
                  {ui.screens[s.id]}
                </Link>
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
            {ui.headings[screen]}
          </h1>
          <p className="c08-asof">
            <span aria-hidden="true" className="c08-live">
              ●
            </span>{' '}
            {ui.asOfLabel} {data.asOf}
          </p>
        </header>
        <main id="screen" tabIndex={-1}>
          {body[screen]}
        </main>
      </div>
    </div>
  );
}

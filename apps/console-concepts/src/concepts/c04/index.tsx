// Concept 04, Dracula Hairline (LOOK76, look only). The console's menu and pages stay as they are; the look is a
// real Dracula palette with 1 px gradient hairlines on the top edge of a panel as the only decoration, thin
// box-drawing corners, and the system focus glow. Every word comes from ConceptProps (data.ts).
import { useState, type CSSProperties, type ReactElement, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import './style.css';
import { fmt } from '../../data.ts';
import type {
  Job,
  JobState,
  Machine,
  MachineState,
  Severity,
  Ui,
  VariableState,
  WizardProgress,
  WizardState,
} from '../../data.ts';
import type { ConceptProps, ScreenId } from '../../screens.ts';

type P = Pick<ConceptProps, 'data' | 'ui' | 'href' | 'wizardHref' | 'wizardState'>;
type Tone = 'done' | 'needs' | 'problem' | 'note' | 'quiet' | 'accent';

/** Each tone has a glyph as well as a colour and a word (UX-26, UX-58). */
const GLYPH: Record<Tone, string> = {
  done: '●',
  needs: '▲',
  problem: '✕',
  note: '◆',
  quiet: '○',
  accent: '◇',
};

const JOB: Record<JobState, { tone: Tone; glyph: string }> = {
  queued: { tone: 'quiet', glyph: '◌' },
  running: { tone: 'note', glyph: '▶' },
  succeeded: { tone: 'done', glyph: '●' },
  failed: { tone: 'problem', glyph: '✕' },
  cancelled: { tone: 'quiet', glyph: '⊘' },
};

const MACHINE: Record<MachineState, { tone: Tone; glyph: string }> = {
  online: { tone: 'done', glyph: '●' },
  busy: { tone: 'note', glyph: '◐' },
  drained: { tone: 'needs', glyph: '‖' },
  offline: { tone: 'problem', glyph: '✕' },
};

const SEVERITY: Record<Severity, Tone> = {
  problem: 'problem',
  'needs-you': 'needs',
  note: 'note',
};

const VARS: Record<VariableState, Tone> = {
  set: 'done',
  missing: 'problem',
  differs: 'needs',
};

const NAV_GLYPH: Record<ScreenId, string> = {
  overview: '◈',
  machines: '▤',
  machine: '▣',
  jobs: '≡',
  repositories: '⌥',
  'add-machine': '+',
};

const STEP_GLYPH: Record<WizardProgress['status'], { tone: Tone; glyph: string }> = {
  done: { tone: 'done', glyph: '✓' },
  active: { tone: 'note', glyph: '◐' },
  later: { tone: 'quiet', glyph: '○' },
  failed: { tone: 'problem', glyph: '✕' },
};

function ToneTag({
  tone,
  glyph,
  children,
}: {
  tone: Tone;
  glyph?: string;
  children: ReactNode;
}) {
  return (
    <span className={`c04-tag c04-tag--${tone}`}>
      <span className="c04-tag__g" aria-hidden="true">
        {glyph ?? GLYPH[tone]}
      </span>
      <span>{children}</span>
    </span>
  );
}

function Panel({
  id,
  title,
  tone = 'accent',
  aside,
  children,
}: {
  id: string;
  title: string;
  tone?: Tone;
  aside?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className={`c04-panel c04-panel--${tone}`} aria-labelledby={id}>
      <div className="c04-panel__head">
        <h2 id={id} className="c04-h2">
          {title}
        </h2>
        {aside ? <div className="c04-panel__aside">{aside}</div> : null}
      </div>
      <div className="c04-panel__body">{children}</div>
    </section>
  );
}

/** A load meter: the value as a bar, the budget as a tick, and always the numbers in words beside it. */
function Meter({
  value,
  budget,
  over,
}: {
  value: number;
  budget?: number;
  over?: boolean;
}) {
  const vars = {
    '--c04-v': `${Math.min(100, value)}%`,
    '--c04-b': `${budget ?? 100}%`,
  } as CSSProperties;
  return (
    <span
      className={`c04-meter${over ? ' c04-meter--over' : ''}${budget === undefined ? ' c04-meter--plain' : ''}`}
      style={vars}
      aria-hidden="true"
    >
      <span className="c04-meter__fill" />
      {budget !== undefined ? <span className="c04-meter__tick" /> : null}
    </span>
  );
}

function LoadCell({ m, ui }: { m: Machine; ui: Ui }) {
  return (
    <span className="c04-load">
      <span className="c04-num">
        {fmt.percent(m.load)} / {fmt.percent(m.loadBudget)}
      </span>
      <Meter value={m.load} budget={m.loadBudget} over={m.overBudget} />
      {m.overBudget ? <ToneTag tone="problem">{ui.overBudget}</ToneTag> : null}
    </span>
  );
}

function JobStatus({ j, ui }: { j: Job; ui: Ui }) {
  const s = JOB[j.state];
  return (
    <span className="c04-status">
      <ToneTag tone={s.tone} glyph={s.glyph}>
        {ui.jobState[j.state]}
        {j.state === 'running' && j.progress !== null
          ? ` ${fmt.percent(j.progress)}`
          : ''}
      </ToneTag>
      {j.state === 'running' && j.progress !== null ? <Meter value={j.progress} /> : null}
      {j.waitReason ? (
        <span className="c04-why">{ui.waitShort[j.waitReason]}</span>
      ) : null}
    </span>
  );
}

function JobTable({
  jobs,
  ui,
  caption,
}: {
  jobs: readonly Job[];
  ui: Ui;
  caption: string;
}) {
  const c = ui.columns;
  return (
    <table className="c04-table">
      <caption className="kit-sr">{caption}</caption>
      <thead>
        <tr>
          <th scope="col">{c.job}</th>
          <th scope="col">{c.repository}</th>
          <th scope="col">{c.status}</th>
          <th scope="col">{c.machine}</th>
          <th scope="col" className="c04-r">
            {c.waited}
          </th>
          <th scope="col" className="c04-r">
            {c.ran}
          </th>
        </tr>
      </thead>
      <tbody>
        {jobs.map((j) => (
          <tr key={j.id} className={`c04-row--${JOB[j.state].tone}`}>
            <th scope="row">
              <span className="c04-job">
                <span className="c04-job__wf">{j.workflow}</span>
                <span className="c04-sep" aria-hidden="true">
                  ›
                </span>
                {j.name}
              </span>
              <span className="c04-sub">
                {j.branch} · {j.queuedAt}
              </span>
            </th>
            <td data-label={c.repository}>{j.repository}</td>
            <td data-label={c.status}>
              <JobStatus j={j} ui={ui} />
            </td>
            <td data-label={c.machine}>
              {j.machine ?? <span className="c04-muted">{ui.noMachine}</span>}
            </td>
            <td data-label={c.waited} className="c04-r c04-num">
              {fmt.duration(j.waited)}
            </td>
            <td data-label={c.ran} className="c04-r c04-num">
              {j.ran === null ? '–' : fmt.duration(j.ran)}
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
  caption,
}: {
  machines: readonly Machine[];
  ui: Ui;
  href: P['href'];
  caption: string;
}) {
  const c = ui.columns;
  return (
    <table className="c04-table">
      <caption className="kit-sr">{caption}</caption>
      <thead>
        <tr>
          <th scope="col">{c.machine}</th>
          <th scope="col">{c.state}</th>
          <th scope="col">{c.system}</th>
          <th scope="col">{c.cpu}</th>
          <th scope="col" className="c04-r">
            {c.memory}
          </th>
          <th scope="col">{c.load}</th>
          <th scope="col" className="c04-r">
            {c.slots}
          </th>
          <th scope="col">{c.lastSeen}</th>
        </tr>
      </thead>
      <tbody>
        {machines.map((m) => {
          const st = MACHINE[m.state];
          return (
            <tr key={m.id} className={`c04-row--${m.overBudget ? 'problem' : st.tone}`}>
              <th scope="row">
                <Link className="c04-link" to={href('machine')}>
                  {m.name}
                </Link>
              </th>
              <td data-label={c.state}>
                <ToneTag tone={st.tone} glyph={st.glyph}>
                  {ui.machineState[m.state]}
                </ToneTag>
              </td>
              <td data-label={c.system}>{ui.os[m.os]}</td>
              <td data-label={c.cpu}>
                {m.cpu}
                <span className="c04-sub">
                  {m.cores} {ui.facts.cores}
                </span>
              </td>
              <td data-label={c.memory} className="c04-r c04-num">
                {m.memoryGb} GB
              </td>
              <td data-label={c.load}>
                <LoadCell m={m} ui={ui} />
              </td>
              <td data-label={c.slots} className="c04-r c04-num">
                {m.slotsUsed} / {m.slotsTotal}
              </td>
              <td data-label={c.lastSeen} className="c04-num c04-muted">
                {m.lastSeen}
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

function Findings({ data, ui, href, list }: P & { list: P['data']['findings'] }) {
  if (list.length === 0) return <p className="c04-empty">{ui.empty.findings}</p>;
  return (
    <ul className="c04-findings">
      {list.map((x) => {
        const tone = SEVERITY[x.severity];
        const target: ScreenId = x.scope?.startsWith('r-')
          ? 'repositories'
          : x.scope === data.machineDetail.machine.id
            ? 'machine'
            : 'machines';
        return (
          <li key={x.id} className={`c04-finding c04-finding--${tone}`}>
            <ToneTag tone={tone}>{ui.severity[x.severity]}</ToneTag>
            <div className="c04-finding__text">
              <h3 className="c04-h3">{x.title}</h3>
              <p>{x.text}</p>
            </div>
            {x.fix === ui.actions.open ? (
              <Link className="c04-btn" to={href(target)}>
                {x.fix}
              </Link>
            ) : (
              <button type="button" className="c04-btn">
                {x.fix}
              </button>
            )}
          </li>
        );
      })}
    </ul>
  );
}

function Overview(p: P) {
  const { data, ui, href } = p;
  const s = data.summary;
  const t = ui.tiles;
  const tiles: [string, string, string, Tone][] = [
    [t.machinesOnline, `${s.machinesOnline}`, `/ ${s.machinesTotal}`, 'needs'],
    [t.slotsBusy, `${s.slotsBusy}`, `/ ${s.slotsTotal}`, 'note'],
    [t.queue, String(s.queueLength), '', 'quiet'],
    [t.jobsToday, fmt.num(s.jobsToday), '', 'accent'],
    [t.minutesSaved, fmt.num(s.minutesSaved), '', 'done'],
    [t.moneySaved, fmt.money(s.savedCents), '', 'done'],
  ];
  const next = data.jobs.filter((j) => j.state === 'queued');
  const running = data.jobs.filter((j) => j.state === 'running');
  return (
    <>
      <Panel
        id="c04-needs"
        title={ui.sections.needsYou}
        tone={data.needsYou.length > 0 ? 'needs' : 'done'}
        aside={
          <ToneTag tone={data.needsYou.length > 0 ? 'needs' : 'done'}>
            {data.needsYou.length}
          </ToneTag>
        }
      >
        {data.needsYou.length === 0 ? (
          <p className="c04-empty">{ui.empty.needsYou}</p>
        ) : (
          <ul className="c04-needs">
            {data.needsYou.map((n) => (
              <li key={n.id}>
                <span className="c04-needs__g" aria-hidden="true">
                  {GLYPH.needs}
                </span>
                <p>{n.text}</p>
                <Link className="c04-btn c04-btn--needs" to={href(n.screen)}>
                  {n.action}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Panel>
      <Panel id="c04-pool" title={ui.sections.pool}>
        <dl className="c04-tiles">
          {tiles.map(([k, v, of, tone]) => (
            <div key={k} className={`c04-tile c04-tile--${tone}`}>
              <dt>{k}</dt>
              <dd>
                <span className="c04-tile__v">{v}</span>
                {of ? <span className="c04-tile__of">{of}</span> : null}
              </dd>
            </div>
          ))}
        </dl>
      </Panel>
      <Panel
        id="c04-doctor"
        title={ui.sections.doctor}
        tone="problem"
        aside={<span className="c04-num c04-muted">{data.findings.length}</span>}
      >
        <Findings {...p} list={data.findings} />
      </Panel>
      <Panel
        id="c04-machines"
        title={ui.sections.machines}
        aside={
          <Link className="c04-link" to={href('machines')}>
            {ui.actions.seeAll}
          </Link>
        }
      >
        <MachineTable
          machines={data.machines}
          ui={ui}
          href={href}
          caption={ui.sections.machines}
        />
      </Panel>
      <div className="c04-pair">
        <Panel id="c04-running" title={ui.sections.running} tone="note">
          {running.length === 0 ? (
            <p className="c04-empty">{ui.empty.queue}</p>
          ) : (
            <JobTable jobs={running} ui={ui} caption={ui.sections.running} />
          )}
        </Panel>
        <Panel id="c04-next" title={ui.sections.nextToStart} tone="quiet">
          <p className="c04-lead">{ui.hints.nextToStart}</p>
          {next.length === 0 ? (
            <p className="c04-empty">{ui.empty.queue}</p>
          ) : (
            <JobTable jobs={next} ui={ui} caption={ui.sections.nextToStart} />
          )}
        </Panel>
      </div>
    </>
  );
}

function Machines({ data, ui, href }: P) {
  return (
    <>
      <div className="c04-intro">
        <p className="c04-lead">{ui.hints.machinesIntro}</p>
        <Link className="c04-btn c04-btn--primary" to={href('add-machine')}>
          <span aria-hidden="true">+</span> {ui.actions.addMachine}
        </Link>
      </div>
      <Panel
        id="c04-mlist"
        title={ui.sections.machines}
        aside={
          <span className="c04-num c04-muted">
            {data.summary.machinesOnline} / {data.summary.machinesTotal}
          </span>
        }
      >
        {data.machines.length === 0 ? (
          <p className="c04-empty">{ui.empty.machines}</p>
        ) : (
          <MachineTable
            machines={data.machines}
            ui={ui}
            href={href}
            caption={ui.sections.machines}
          />
        )}
      </Panel>
    </>
  );
}

function MachineScreen(p: P) {
  const { data, ui } = p;
  const d = data.machineDetail;
  const m = d.machine;
  const f = ui.facts;
  const c = ui.columns;
  const st = MACHINE[m.state];
  const facts: [string, string][] = [
    [f.os, `${ui.os[m.os]}, ${d.osVersion}`],
    [f.cpu, m.cpu],
    [f.cores, String(m.cores)],
    [f.memory, `${m.memoryGb} GB`],
    [f.disk, `${d.diskGb} GB`],
    [f.diskFree, `${d.diskFreeGb} GB`],
    [f.agent, d.agentVersion],
    [f.uptime, d.uptime],
    [f.lastSeen, m.lastSeen],
  ];
  const jobOf = (id: string | null) => data.jobs.find((j) => j.id === id);
  return (
    <>
      <div className="c04-ident">
        <p className="c04-ident__name">
          <span className="c04-corner" aria-hidden="true">
            ╭
          </span>
          {m.name}
        </p>
        <ToneTag tone={st.tone} glyph={st.glyph}>
          {ui.machineState[m.state]}
        </ToneTag>
        {m.overBudget ? <ToneTag tone="problem">{ui.overBudget}</ToneTag> : null}
      </div>
      <div className="c04-act">
        <button type="button" className="c04-btn c04-btn--primary">
          <span aria-hidden="true">‖</span> {ui.actions.stopNewJobs}
        </button>
        <p className="c04-muted">{ui.hints.stopNewJobs}</p>
      </div>
      <div className="c04-pair">
        <Panel
          id="c04-load"
          title={ui.sections.load}
          tone={m.overBudget ? 'problem' : 'note'}
        >
          <dl className="c04-gauges">
            <div>
              <dt>{f.load}</dt>
              <dd>
                <span className="c04-big">{fmt.percent(m.load)}</span>
                <Meter value={m.load} budget={m.loadBudget} over={m.overBudget} />
              </dd>
            </div>
            <div>
              <dt>{f.loadBudget}</dt>
              <dd>
                <span className="c04-big">{fmt.percent(m.loadBudget)}</span>
              </dd>
            </div>
            <div>
              <dt>{f.slots}</dt>
              <dd>
                <span className="c04-big">
                  {m.slotsUsed} / {m.slotsTotal}
                </span>
                <Meter value={(m.slotsUsed / m.slotsTotal) * 100} />
              </dd>
            </div>
          </dl>
        </Panel>
        <Panel id="c04-specs" title={ui.sections.specs}>
          <dl className="c04-facts">
            {facts.map(([k, v]) => (
              <div key={k}>
                <dt>{k}</dt>
                <dd>{v}</dd>
              </div>
            ))}
          </dl>
        </Panel>
      </div>
      <Panel id="c04-mdoctor" title={ui.sections.doctor} tone="problem">
        <Findings {...p} list={d.findings} />
      </Panel>
      <Panel
        id="c04-runners"
        title={ui.sections.runners}
        aside={<span className="c04-num c04-muted">{d.runners.length}</span>}
      >
        {d.runners.length === 0 ? (
          <p className="c04-empty">{ui.empty.runners}</p>
        ) : (
          <table className="c04-table">
            <caption className="kit-sr">{ui.sections.runners}</caption>
            <thead>
              <tr>
                <th scope="col">{c.runner}</th>
                <th scope="col">{c.backend}</th>
                <th scope="col">{c.kind}</th>
                <th scope="col">{c.labels}</th>
                <th scope="col">{c.currentJob}</th>
                <th scope="col" className="c04-r">
                  {c.age}
                </th>
              </tr>
            </thead>
            <tbody>
              {d.runners.map((r) => {
                const j = jobOf(r.jobId);
                return (
                  <tr key={r.id} className={`c04-row--${j ? 'note' : 'quiet'}`}>
                    <th scope="row">{r.name}</th>
                    <td data-label={c.backend}>{ui.backend[r.backend]}</td>
                    <td data-label={c.kind}>{ui.persistence[r.persistence]}</td>
                    <td data-label={c.labels}>
                      <span className="c04-labels">
                        {r.labels.map((l) => (
                          <code key={l}>{l}</code>
                        ))}
                      </span>
                    </td>
                    <td data-label={c.currentJob}>
                      {j ? (
                        <ToneTag tone="note" glyph={JOB.running.glyph}>
                          {j.workflow} › {j.name}
                        </ToneTag>
                      ) : (
                        <ToneTag tone="quiet">{ui.idle}</ToneTag>
                      )}
                    </td>
                    <td data-label={c.age} className="c04-r c04-num">
                      {fmt.duration(r.ageSeconds)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </Panel>
      <Panel id="c04-recent" title={ui.sections.recentJobs}>
        {d.recentJobs.length === 0 ? (
          <p className="c04-empty">{ui.empty.jobs}</p>
        ) : (
          <JobTable jobs={d.recentJobs} ui={ui} caption={ui.sections.recentJobs} />
        )}
      </Panel>
      <Panel id="c04-caches" title={ui.sections.caches}>
        {d.caches.length === 0 ? (
          <p className="c04-empty">{ui.empty.caches}</p>
        ) : (
          <table className="c04-table">
            <caption className="kit-sr">{ui.sections.caches}</caption>
            <thead>
              <tr>
                <th scope="col">{c.cache}</th>
                <th scope="col">{c.size}</th>
                <th scope="col">{c.lastWiped}</th>
                <th scope="col" className="c04-r">
                  <span className="kit-sr">{ui.actions.wipe}</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {d.caches.map((k) => {
                const pct = k.capGb === null ? null : (k.sizeGb / k.capGb) * 100;
                const near = pct !== null && pct >= 90;
                return (
                  <tr key={k.id} className={`c04-row--${near ? 'needs' : 'quiet'}`}>
                    <th scope="row">{k.name}</th>
                    <td data-label={c.size}>
                      <span className="c04-load">
                        <span className="c04-num">
                          {fmt.gb(k.sizeGb)}
                          {k.capGb === null ? '' : ` / ${fmt.gb(k.capGb)}`}
                        </span>
                        {pct === null ? (
                          <span className="c04-muted">{ui.noCap}</span>
                        ) : (
                          <Meter value={pct} over={near} />
                        )}
                      </span>
                    </td>
                    <td data-label={c.lastWiped} className="c04-num">
                      {k.lastWiped ?? <span className="c04-muted">{ui.never}</span>}
                    </td>
                    <td className="c04-r">
                      <button type="button" className="c04-btn c04-btn--small">
                        {ui.actions.wipe}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </Panel>
    </>
  );
}

const JOB_STATES: readonly JobState[] = [
  'running',
  'queued',
  'failed',
  'succeeded',
  'cancelled',
];

function Jobs({ data, ui }: P) {
  const [state, setState] = useState<JobState | 'all'>('all');
  const [q, setQ] = useState('');
  const needle = q.trim().toLowerCase();
  const shown = data.jobs.filter(
    (j) =>
      (state === 'all' || j.state === state) &&
      (needle === '' ||
        `${j.workflow} ${j.name} ${j.repository}`.toLowerCase().includes(needle)),
  );
  const countOf = (s: JobState) => data.jobs.filter((j) => j.state === s).length;
  return (
    <>
      <p className="c04-lead">{ui.hints.jobsIntro}</p>
      <div className="c04-filters">
        <div className="c04-chips" role="group" aria-label={ui.filters.state}>
          <button
            type="button"
            className="c04-chip"
            aria-pressed={state === 'all'}
            onClick={() => setState('all')}
          >
            {ui.filters.all} <span className="c04-num">{data.jobs.length}</span>
          </button>
          {JOB_STATES.map((s) => (
            <button
              key={s}
              type="button"
              className={`c04-chip c04-chip--${JOB[s].tone}`}
              aria-pressed={state === s}
              onClick={() => setState(s)}
            >
              <span aria-hidden="true">{JOB[s].glyph}</span> {ui.jobState[s]}{' '}
              <span className="c04-num">{countOf(s)}</span>
            </button>
          ))}
        </div>
        <div className="c04-search">
          <label htmlFor="c04-q">{ui.filters.searchLabel}</label>
          <span className="c04-search__box">
            <span aria-hidden="true">/</span>
            <input
              id="c04-q"
              type="search"
              value={q}
              placeholder={ui.filters.searchPlaceholder}
              onChange={(e) => setQ(e.target.value)}
            />
            {q ? (
              <button
                type="button"
                className="c04-btn c04-btn--small"
                onClick={() => setQ('')}
              >
                {ui.actions.clear}
              </button>
            ) : null}
          </span>
        </div>
      </div>
      <Panel
        id="c04-jlist"
        title={state === 'all' ? ui.screens.jobs : ui.jobState[state]}
        aside={<span className="c04-num c04-muted">{shown.length}</span>}
      >
        {shown.length === 0 ? (
          <p className="c04-empty">{ui.empty.jobs}</p>
        ) : (
          <JobTable jobs={shown} ui={ui} caption={ui.screens.jobs} />
        )}
      </Panel>
    </>
  );
}

function Repositories({ data, ui }: P) {
  const c = ui.columns;
  return (
    <>
      <p className="c04-lead">{ui.hints.repositoriesIntro}</p>
      <Panel
        id="c04-rlist"
        title={ui.screens.repositories}
        aside={
          <span className="c04-num c04-muted">
            {data.repositories.filter((r) => r.poolOn).length} /{' '}
            {data.repositories.length}
          </span>
        }
      >
        {data.repositories.length === 0 ? (
          <p className="c04-empty">{ui.empty.repositories}</p>
        ) : (
          <table className="c04-table">
            <caption className="kit-sr">{ui.screens.repositories}</caption>
            <thead>
              <tr>
                <th scope="col">{c.repository}</th>
                <th scope="col">{c.pool}</th>
                <th scope="col">{c.labels}</th>
                <th scope="col">{c.variables}</th>
                <th scope="col">{c.priority}</th>
                <th scope="col" className="c04-r">
                  {c.parallelLimit}
                </th>
                <th scope="col" className="c04-r">
                  {c.jobsToday}
                </th>
                <th scope="col" className="c04-r">
                  {c.medianWait}
                </th>
                <th scope="col" className="c04-r">
                  {c.medianRun}
                </th>
              </tr>
            </thead>
            <tbody>
              {data.repositories.map((r) => {
                const vt = VARS[r.variables];
                return (
                  <tr
                    key={r.id}
                    className={`c04-row--${!r.poolOn ? 'quiet' : vt === 'done' ? 'done' : vt}`}
                  >
                    <th scope="row">{r.fullName}</th>
                    <td data-label={c.pool}>
                      <span className="c04-toggle">
                        <ToneTag tone={r.poolOn ? 'done' : 'quiet'}>
                          {r.poolOn ? ui.poolOn : ui.poolOff}
                        </ToneTag>
                        <button type="button" className="c04-btn c04-btn--small">
                          {r.poolOn ? ui.actions.turnOff : ui.actions.turnOn}
                        </button>
                      </span>
                    </td>
                    <td data-label={c.labels}>
                      <span className="c04-labels">
                        {r.labels.map((l) => (
                          <code key={l}>{l}</code>
                        ))}
                      </span>
                    </td>
                    <td data-label={c.variables}>
                      <ToneTag tone={vt}>{ui.variables[r.variables]}</ToneTag>
                    </td>
                    <td data-label={c.priority}>{ui.priority[r.priority]}</td>
                    <td data-label={c.parallelLimit} className="c04-r c04-num">
                      {r.parallelLimit === null ? (
                        <span className="c04-muted">{ui.noLimit}</span>
                      ) : (
                        r.parallelLimit
                      )}
                    </td>
                    <td data-label={c.jobsToday} className="c04-r c04-num">
                      {r.jobsToday}
                    </td>
                    <td data-label={c.medianWait} className="c04-r c04-num">
                      {fmt.duration(r.medianWait)}
                    </td>
                    <td data-label={c.medianRun} className="c04-r c04-num">
                      {fmt.duration(r.medianRun)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </Panel>
    </>
  );
}

function AddMachine({ data, ui, href, wizardState, wizardHref }: P) {
  const w = data.wizard;
  const st: WizardState = w.states[wizardState];
  const w2 = ui.wizardWords;
  const running = st.id === 'running';
  const stepWord: Record<WizardProgress['status'], string> = {
    done: w.states.done.label,
    active: w.states.running.label,
    later: w.states['first-run'].progress[0]!.status,
    failed: w.states.failed.label,
  };
  const lineTone: Tone =
    st.id === 'failed'
      ? 'problem'
      : st.id === 'done'
        ? 'done'
        : running
          ? 'note'
          : 'accent';
  return (
    <>
      <nav className="c04-states" aria-label={w2.stateLabel}>
        <span className="c04-states__k" aria-hidden="true">
          {w2.stateLabel}
        </span>
        <ul>
          {(Object.keys(w.states) as (keyof typeof w.states)[]).map((k) => (
            <li key={k}>
              <Link
                className="c04-chip"
                to={wizardHref(k)}
                aria-current={k === wizardState ? 'true' : undefined}
              >
                {w.states[k].label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
      <div className="c04-wizard">
        <Panel id="c04-steps" title={w2.steps}>
          <ol className="c04-steps">
            {w.steps.map((s, i) => {
              const failedHere = st.id === 'failed' && i === st.current;
              const status = failedHere
                ? 'failed'
                : i < st.current || (st.id === 'done' && i === st.current)
                  ? 'done'
                  : i === st.current
                    ? 'active'
                    : 'later';
              const g = STEP_GLYPH[status];
              return (
                <li
                  key={s.id}
                  className={`c04-step c04-step--${g.tone}`}
                  aria-current={i === st.current ? 'step' : undefined}
                >
                  <span className="c04-step__g" aria-hidden="true">
                    {g.glyph}
                  </span>
                  <span className="c04-step__n c04-num" aria-hidden="true">
                    {i + 1}
                  </span>
                  <span className="c04-step__t">
                    <strong>{s.name}</strong>
                    <span>{s.line}</span>
                  </span>
                </li>
              );
            })}
          </ol>
        </Panel>
        <div className="c04-wizard__main">
          <Panel id="c04-now" title={w.steps[st.current]!.name} tone={lineTone}>
            <p className={`c04-say c04-say--${lineTone}`}>
              <span aria-hidden="true">
                {GLYPH[lineTone === 'accent' ? 'accent' : lineTone]}
              </span>
              <span>{st.line}</span>
            </p>
            {st.id === 'first-run' ? (
              <div className="c04-choices">
                <fieldset className="c04-field">
                  <legend>{w2.system}</legend>
                  {w.systems.map((s, i) => (
                    <label key={s.id} className="c04-radio">
                      <input type="radio" name="c04-system" defaultChecked={i === 0} />
                      <span>{s.label}</span>
                    </label>
                  ))}
                </fieldset>
                <fieldset className="c04-field">
                  <legend>{w2.how}</legend>
                  {w.methods.map((m, i) => (
                    <label key={m.id} className="c04-radio">
                      <input type="radio" name="c04-how" defaultChecked={i === 0} />
                      <span>{m.label}</span>
                    </label>
                  ))}
                </fieldset>
              </div>
            ) : null}
            {st.id === 'first-run' || running ? (
              <div className="c04-cmd">
                <div className="c04-cmd__head">
                  <h3 className="c04-h3">{w2.command}</h3>
                  <button type="button" className="c04-btn c04-btn--small">
                    {ui.actions.copy}
                  </button>
                </div>
                <pre>
                  <span aria-hidden="true">$ </span>
                  {w.joinCommand.linux}
                </pre>
                <p className="c04-muted">
                  {w2.oneTimeCode}: <code className="c04-code">{w.oneTimeCode}</code>.{' '}
                  {w.codeLine}
                </p>
              </div>
            ) : null}
            <div className="c04-wizard__go">
              {st.id === 'done' ? (
                <Link className="c04-btn c04-btn--primary" to={href('machines')}>
                  {st.primary}
                </Link>
              ) : (
                <button
                  type="button"
                  className="c04-btn c04-btn--primary"
                  disabled={running}
                  aria-busy={running || undefined}
                >
                  {running ? (
                    <span className="c04-spin" aria-hidden="true">
                      ◐
                    </span>
                  ) : null}
                  {st.primary}
                </button>
              )}
              {st.stop ? (
                <button type="button" className="c04-btn c04-btn--problem">
                  <span aria-hidden="true">■</span> {st.stop}
                </button>
              ) : null}
              {st.id === 'first-run' ? (
                <span className="c04-muted">{w2.nothingChanged}</span>
              ) : null}
            </div>
          </Panel>
          <Panel id="c04-live" title={w2.live} tone={lineTone}>
            <ol className="c04-progress">
              {st.progress.map((x) => {
                const g = STEP_GLYPH[x.status];
                return (
                  <li key={x.name} className={`c04-prog c04-prog--${g.tone}`}>
                    <span className="c04-prog__g" aria-hidden="true">
                      {g.glyph}
                    </span>
                    <span className="c04-prog__n">{x.name}</span>
                    <ToneTag tone={g.tone} glyph="">
                      {stepWord[x.status]}
                    </ToneTag>
                  </li>
                );
              })}
            </ol>
          </Panel>
        </div>
      </div>
    </>
  );
}

/** The console frame: the menu on the left (a wrapped row on a phone), a header line, then the page. */
export default function Concept04(props: ConceptProps) {
  const { data, ui, screen, href, wizardHref, wizardState, screens } = props;
  const p: P = { data, ui, href, wizardHref, wizardState };
  const body: Record<ScreenId, ReactElement> = {
    overview: <Overview {...p} />,
    machines: <Machines {...p} />,
    machine: <MachineScreen {...p} />,
    jobs: <Jobs {...p} />,
    repositories: <Repositories {...p} />,
    'add-machine': <AddMachine {...p} />,
  };
  const needs = data.needsYou.length;
  return (
    <div className="c04-frame">
      <aside className="c04-side">
        <p className="c04-brand">
          <span className="c04-brand__g" aria-hidden="true">
            ◆
          </span>
          {ui.product}
        </p>
        <nav aria-label={ui.product}>
          <ul className="c04-menu">
            {screens.map((s) => (
              <li key={s.id}>
                <Link
                  className="c04-menu__a"
                  to={href(s.id)}
                  aria-current={s.id === screen ? 'page' : undefined}
                >
                  <span className="c04-menu__g" aria-hidden="true">
                    {NAV_GLYPH[s.id]}
                  </span>
                  <span>{ui.screens[s.id]}</span>
                  {s.id === 'overview' && needs > 0 ? (
                    <span className="c04-menu__n">
                      <span aria-hidden="true">{GLYPH.needs}</span>
                      <span className="kit-sr">{ui.sections.needsYou}</span> {needs}
                    </span>
                  ) : null}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </aside>
      <div className="c04-body">
        <header className="c04-head">
          <p className="c04-crumb">
            <span className="c04-muted">{ui.product}</span>
            <span className="c04-sep" aria-hidden="true">
              /
            </span>
            <span>{ui.screens[screen]}</span>
          </p>
          <p className="c04-asof">
            <span className="c04-live" aria-hidden="true" />
            <span className="c04-muted">{ui.asOfLabel}</span>{' '}
            <span className="c04-num">{data.asOf}</span>
          </p>
        </header>
        <main id="screen" tabIndex={-1} className="c04-main">
          <h1 className="c04-h1">
            <span className="c04-h1__c" aria-hidden="true">
              ┌
            </span>
            {ui.headings[screen]}
          </h1>
          {body[screen]}
        </main>
      </div>
    </div>
  );
}

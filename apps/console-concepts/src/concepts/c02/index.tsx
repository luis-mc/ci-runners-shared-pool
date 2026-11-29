// Concept 02, Phosphor Mono Display (look only). Type is the premium: a bundled mono display face for titles and
// numbers at large size, a calm system mono for the body, tabular figures everywhere, thin dividers only.
// The menu and page structure follow the console; only the styling changes. Every word comes from ConceptProps.
import type { CSSProperties, ReactElement, ReactNode } from 'react';
import { Link, useNavigate } from 'react-router-dom';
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

type P = Pick<ConceptProps, 'data' | 'ui' | 'href' | 'go' | 'wizardHref' | 'wizardState'>;
type Tone = 'done' | 'need' | 'prob' | 'note' | 'live' | 'quiet';

// ------------------------------------------------------------------ glyphs and tones (a tone is never colour alone)

const JOB: Record<JobState, [string, Tone]> = {
  queued: ['◌', 'quiet'],
  running: ['●', 'live'],
  succeeded: ['✓', 'done'],
  failed: ['✕', 'prob'],
  cancelled: ['⊘', 'quiet'],
};
const MACHINE: Record<MachineState, [string, Tone]> = {
  online: ['●', 'done'],
  busy: ['◉', 'live'],
  drained: ['‖', 'note'],
  offline: ['○', 'need'],
};
const SEVERITY: Record<Severity, [string, Tone]> = {
  problem: ['✕', 'prob'],
  'needs-you': ['▲', 'need'],
  note: ['◆', 'note'],
};
const VARIABLES: Record<VariableState, [string, Tone]> = {
  set: ['✓', 'done'],
  missing: ['▲', 'need'],
  differs: ['◆', 'note'],
};
const PROGRESS: Record<WizardProgress['status'], [string, Tone]> = {
  done: ['✓', 'done'],
  active: ['●', 'live'],
  later: ['◌', 'quiet'],
  failed: ['✕', 'prob'],
};

function T({ g, tone, children }: { g: string; tone: Tone; children: ReactNode }) {
  return (
    <span className={`c02-tone c02-tone--${tone}`}>
      <span className="c02-glyph" aria-hidden="true">
        {g}
      </span>
      <span>{children}</span>
    </span>
  );
}

function Section({
  id,
  title,
  count,
  children,
}: {
  id: string;
  title: string;
  count?: number;
  children: ReactNode;
}) {
  return (
    <section className="c02-section" aria-labelledby={id}>
      <h2 id={id} className="c02-label">
        <span>{title}</span>
        {count === undefined ? null : <span className="c02-label__n">{count}</span>}
      </h2>
      {children}
    </section>
  );
}

function Meter({ pct, over }: { pct: number; over: boolean }) {
  return (
    <span
      className={`c02-meter${over ? ' c02-meter--over' : ''}`}
      aria-hidden="true"
      style={{ '--c02-pct': `${Math.min(100, pct)}%` } as CSSProperties}
    />
  );
}

// ------------------------------------------------------------------ tables (restack on a phone)

function JobTable({ jobs, ui }: { jobs: readonly Job[]; ui: Ui }) {
  const c = ui.columns;
  return (
    <table className="c02-table">
      <thead>
        <tr>
          <th scope="col">{c.job}</th>
          <th scope="col">{c.repository}</th>
          <th scope="col">{c.status}</th>
          <th scope="col">{c.machine}</th>
          <th scope="col" className="c02-num">
            {c.waited}
          </th>
          <th scope="col" className="c02-num">
            {c.ran}
          </th>
        </tr>
      </thead>
      <tbody>
        {jobs.map((j) => {
          const [g, tone] = JOB[j.state];
          return (
            <tr key={j.id} className={`c02-row--${tone}`}>
              <th scope="row">
                <span className="c02-muted">{j.workflow} /</span> {j.name}
                <span className="c02-sub">{j.branch}</span>
              </th>
              <td data-label={c.repository}>{j.repository}</td>
              <td data-label={c.status}>
                <T g={g} tone={tone}>
                  {ui.jobState[j.state]}
                  {j.state === 'running' && j.progress !== null
                    ? ` ${fmt.percent(j.progress)}`
                    : ''}
                </T>
                {j.state === 'running' && j.progress !== null ? (
                  <Meter pct={j.progress} over={false} />
                ) : null}
                {j.waitReason ? (
                  <span className="c02-sub">{ui.waitShort[j.waitReason]}</span>
                ) : null}
              </td>
              <td data-label={c.machine}>
                {j.machine ?? <span className="c02-muted">{ui.noMachine}</span>}
              </td>
              <td data-label={c.waited} className="c02-num">
                {fmt.duration(j.waited)}
              </td>
              <td data-label={c.ran} className="c02-num">
                {j.ran === null ? <span aria-hidden="true">–</span> : fmt.duration(j.ran)}
              </td>
            </tr>
          );
        })}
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
  href: P['href'];
}) {
  const c = ui.columns;
  return (
    <table className="c02-table">
      <thead>
        <tr>
          <th scope="col">{c.machine}</th>
          <th scope="col">{c.state}</th>
          <th scope="col">{c.system}</th>
          <th scope="col">{c.cpu}</th>
          <th scope="col" className="c02-num">
            {c.memory}
          </th>
          <th scope="col" className="c02-num">
            {c.load}
          </th>
          <th scope="col" className="c02-num">
            {c.slots}
          </th>
        </tr>
      </thead>
      <tbody>
        {machines.map((m) => {
          const [g, tone] = MACHINE[m.state];
          return (
            <tr
              key={m.id}
              className={m.state === 'offline' ? 'c02-row--need' : undefined}
            >
              <th scope="row">
                <Link to={href('machine')}>{m.name}</Link>
              </th>
              <td data-label={c.state}>
                <T g={g} tone={tone}>
                  {ui.machineState[m.state]}
                </T>
              </td>
              <td data-label={c.system}>{ui.os[m.os]}</td>
              <td data-label={c.cpu}>{m.cpu}</td>
              <td data-label={c.memory} className="c02-num">
                {m.memoryGb} GB
              </td>
              <td data-label={c.load} className="c02-num">
                <span className={m.overBudget ? 'c02-tone--prob c02-strong' : undefined}>
                  {fmt.percent(m.load)}
                </span>
                <span className="c02-muted"> / {fmt.percent(m.loadBudget)}</span>
                <Meter pct={m.load} over={m.overBudget} />
                {m.overBudget ? (
                  <span className="c02-sub">
                    <T g="▲" tone="prob">
                      {ui.overBudget}
                    </T>
                  </span>
                ) : null}
              </td>
              <td data-label={c.slots} className="c02-num">
                {m.slotsUsed}
                <span className="c02-muted"> / {m.slotsTotal}</span>
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

// ------------------------------------------------------------------ screens

function Overview({ data, ui, href }: P) {
  const s = data.summary;
  const t = ui.tiles;
  const tiles: [string, string, string | null, boolean][] = [
    [t.machinesOnline, String(s.machinesOnline), `/ ${s.machinesTotal}`, false],
    [t.slotsBusy, String(s.slotsBusy), `/ ${s.slotsTotal}`, false],
    [t.queue, String(s.queueLength), null, s.queueLength > 0],
    [t.jobsToday, fmt.num(s.jobsToday), null, false],
    [t.minutesSaved, fmt.num(s.minutesSaved), null, false],
    [t.moneySaved, fmt.money(s.savedCents), null, false],
  ];
  const next = data.jobs.filter((j) => j.state === 'queued');
  const running = data.jobs.filter((j) => j.state === 'running');
  return (
    <>
      <Section id="c02-needs" title={ui.sections.needsYou} count={data.needsYou.length}>
        {data.needsYou.length === 0 ? (
          <p className="c02-empty">
            <T g="✓" tone="done">
              {ui.empty.needsYou}
            </T>
          </p>
        ) : (
          <ul className="c02-needs">
            {data.needsYou.map((n, i) => (
              <li key={n.id}>
                <span className="c02-needs__n" aria-hidden="true">
                  {String(i + 1).padStart(2, '0')}
                </span>
                <span className="c02-needs__text">
                  <T g="▲" tone="need">
                    {ui.severity['needs-you']}
                  </T>
                  <span>{n.text}</span>
                </span>
                <Link className="c02-btn" to={href(n.screen)}>
                  {n.action}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Section>
      <Section id="c02-pool" title={ui.sections.pool}>
        <dl className="c02-figures">
          {tiles.map(([k, v, of, hot]) => (
            <div key={k} className={hot ? 'c02-figure c02-figure--hot' : 'c02-figure'}>
              <dt>{k}</dt>
              <dd>
                <span className="c02-figure__v">{v}</span>
                {of ? <span className="c02-figure__of">{of}</span> : null}
              </dd>
            </div>
          ))}
        </dl>
      </Section>
      <Section
        id="c02-machines"
        title={ui.sections.machines}
        count={data.machines.length}
      >
        <MachineTable machines={data.machines} ui={ui} href={href} />
      </Section>
      <Section id="c02-running" title={ui.sections.running} count={running.length}>
        <JobTable jobs={running} ui={ui} />
      </Section>
      <Section id="c02-next" title={ui.sections.nextToStart} count={next.length}>
        <p className="c02-lead">{ui.hints.nextToStart}</p>
        {next.length === 0 ? (
          <p className="c02-empty">{ui.empty.queue}</p>
        ) : (
          <JobTable jobs={next} ui={ui} />
        )}
      </Section>
    </>
  );
}

function Machines({ data, ui, href }: P) {
  return (
    <>
      <div className="c02-intro">
        <p className="c02-lead">{ui.hints.machinesIntro}</p>
        <Link className="c02-btn c02-btn--primary" to={href('add-machine')}>
          <span aria-hidden="true">+</span> {ui.actions.addMachine}
        </Link>
      </div>
      {data.machines.length === 0 ? (
        <p className="c02-empty">{ui.empty.machines}</p>
      ) : (
        <Section id="c02-mlist" title={ui.sections.machines} count={data.machines.length}>
          <MachineTable machines={data.machines} ui={ui} href={href} />
        </Section>
      )}
    </>
  );
}

function MachineScreen({ data, ui }: P) {
  const d = data.machineDetail;
  const m = d.machine;
  const f = ui.facts;
  const c = ui.columns;
  const [mg, mt] = MACHINE[m.state];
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
      <div className="c02-hero">
        <div className="c02-hero__id">
          <p className="c02-hero__name">{m.name}</p>
          <p>
            <T g={mg} tone={mt}>
              {ui.machineState[m.state]}
            </T>
          </p>
        </div>
        <dl className="c02-hero__figs">
          <div className="c02-figure c02-figure--prob">
            <dt>{f.load}</dt>
            <dd>
              <span className="c02-figure__v">{fmt.percent(m.load)}</span>
              <span className="c02-figure__of">/ {fmt.percent(m.loadBudget)}</span>
            </dd>
            {m.overBudget ? (
              <dd className="c02-figure__note">
                <T g="▲" tone="prob">
                  {ui.overBudget}
                </T>
              </dd>
            ) : null}
          </div>
          <div className="c02-figure">
            <dt>{f.slots}</dt>
            <dd>
              <span className="c02-figure__v">{m.slotsUsed}</span>
              <span className="c02-figure__of">/ {m.slotsTotal}</span>
            </dd>
          </div>
        </dl>
        <div className="c02-hero__act">
          <button type="button" className="c02-btn c02-btn--primary">
            {ui.actions.stopNewJobs}
          </button>
          <p className="c02-hint">{ui.hints.stopNewJobs}</p>
        </div>
      </div>
      <Section id="c02-doctor" title={ui.sections.doctor} count={d.findings.length}>
        {d.findings.length === 0 ? (
          <p className="c02-empty">{ui.empty.findings}</p>
        ) : (
          <ul className="c02-findings">
            {d.findings.map((x) => {
              const [g, tone] = SEVERITY[x.severity];
              return (
                <li key={x.id} className={`c02-finding c02-finding--${tone}`}>
                  <T g={g} tone={tone}>
                    {ui.severity[x.severity]}
                  </T>
                  <div>
                    <p className="c02-strong">{x.title}</p>
                    <p className="c02-muted">{x.text}</p>
                  </div>
                  <button type="button" className="c02-btn">
                    {x.fix}
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </Section>
      <Section id="c02-specs" title={ui.sections.specs}>
        <dl className="c02-facts">
          {facts.map(([k, v]) => (
            <div key={k}>
              <dt>{k}</dt>
              <dd>{v}</dd>
            </div>
          ))}
        </dl>
      </Section>
      <Section id="c02-runners" title={ui.sections.runners} count={d.runners.length}>
        {d.runners.length === 0 ? (
          <p className="c02-empty">{ui.empty.runners}</p>
        ) : (
          <table className="c02-table">
            <thead>
              <tr>
                <th scope="col">{c.runner}</th>
                <th scope="col">{c.backend}</th>
                <th scope="col">{c.kind}</th>
                <th scope="col">{c.labels}</th>
                <th scope="col">{c.currentJob}</th>
                <th scope="col" className="c02-num">
                  {c.age}
                </th>
              </tr>
            </thead>
            <tbody>
              {d.runners.map((r) => {
                const j = jobOf(r.jobId);
                return (
                  <tr key={r.id}>
                    <th scope="row">{r.name}</th>
                    <td data-label={c.backend}>{ui.backend[r.backend]}</td>
                    <td data-label={c.kind}>{ui.persistence[r.persistence]}</td>
                    <td data-label={c.labels}>
                      <span className="c02-tags">
                        {r.labels.map((l) => (
                          <code key={l}>{l}</code>
                        ))}
                      </span>
                    </td>
                    <td data-label={c.currentJob}>
                      {j ? (
                        <T g="●" tone="live">
                          {j.workflow} / {j.name}
                        </T>
                      ) : (
                        <T g="◌" tone="quiet">
                          {ui.idle}
                        </T>
                      )}
                    </td>
                    <td data-label={c.age} className="c02-num">
                      {fmt.duration(r.ageSeconds)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </Section>
      <Section id="c02-recent" title={ui.sections.recentJobs} count={d.recentJobs.length}>
        {d.recentJobs.length === 0 ? (
          <p className="c02-empty">{ui.empty.jobs}</p>
        ) : (
          <JobTable jobs={d.recentJobs} ui={ui} />
        )}
      </Section>
      <Section id="c02-caches" title={ui.sections.caches} count={d.caches.length}>
        {d.caches.length === 0 ? (
          <p className="c02-empty">{ui.empty.caches}</p>
        ) : (
          <table className="c02-table">
            <thead>
              <tr>
                <th scope="col">{c.cache}</th>
                <th scope="col" className="c02-num">
                  {c.size}
                </th>
                <th scope="col">{c.lastWiped}</th>
                <th scope="col">
                  <span className="kit-sr">{ui.actions.wipe}</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {d.caches.map((k) => {
                const pct =
                  k.capGb === null ? null : Math.round((k.sizeGb / k.capGb) * 100);
                const near = pct !== null && pct >= 90;
                return (
                  <tr key={k.id}>
                    <th scope="row">{k.name}</th>
                    <td data-label={c.size} className="c02-num">
                      <span className={near ? 'c02-tone--note c02-strong' : undefined}>
                        {fmt.gb(k.sizeGb)}
                      </span>
                      <span className="c02-muted">
                        {k.capGb === null ? ` ${ui.noCap}` : ` / ${fmt.gb(k.capGb)}`}
                      </span>
                      {pct !== null ? <Meter pct={pct} over={near} /> : null}
                    </td>
                    <td data-label={c.lastWiped}>
                      {k.lastWiped ?? <span className="c02-muted">{ui.never}</span>}
                    </td>
                    <td className="c02-act">
                      <button type="button" className="c02-btn">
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
  return (
    <>
      <p className="c02-lead">{ui.hints.jobsIntro}</p>
      {data.jobs.length === 0 ? (
        <p className="c02-empty">{ui.empty.jobs}</p>
      ) : (
        <Section id="c02-jobs" title={ui.screens.jobs} count={data.jobs.length}>
          <JobTable jobs={data.jobs} ui={ui} />
        </Section>
      )}
    </>
  );
}

function Repositories({ data, ui }: P) {
  const c = ui.columns;
  return (
    <>
      <p className="c02-lead">{ui.hints.repositoriesIntro}</p>
      {data.repositories.length === 0 ? (
        <p className="c02-empty">{ui.empty.repositories}</p>
      ) : (
        <Section
          id="c02-repos"
          title={ui.screens.repositories}
          count={data.repositories.length}
        >
          <table className="c02-table">
            <thead>
              <tr>
                <th scope="col">{c.repository}</th>
                <th scope="col">{c.pool}</th>
                <th scope="col">{c.labels}</th>
                <th scope="col" className="c02-num">
                  {c.parallelLimit}
                </th>
                <th scope="col">{c.priority}</th>
                <th scope="col">{c.variables}</th>
                <th scope="col" className="c02-num">
                  {c.jobsToday}
                </th>
                <th scope="col" className="c02-num">
                  {c.medianWait}
                </th>
                <th scope="col" className="c02-num">
                  {c.medianRun}
                </th>
              </tr>
            </thead>
            <tbody>
              {data.repositories.map((r) => {
                const [vg, vt] = VARIABLES[r.variables];
                return (
                  <tr key={r.id} className={r.poolOn ? undefined : 'c02-row--off'}>
                    <th scope="row">{r.fullName}</th>
                    <td data-label={c.pool}>
                      <span className="c02-pool">
                        {r.poolOn ? (
                          <T g="●" tone="done">
                            {ui.poolOn}
                          </T>
                        ) : (
                          <T g="○" tone="quiet">
                            {ui.poolOff}
                          </T>
                        )}
                        <button type="button" className="c02-btn c02-btn--small">
                          {r.poolOn ? ui.actions.turnOff : ui.actions.turnOn}
                        </button>
                      </span>
                    </td>
                    <td data-label={c.labels}>
                      {r.labels.length === 0 ? (
                        <span aria-hidden="true" className="c02-muted">
                          –
                        </span>
                      ) : (
                        <span className="c02-tags">
                          {r.labels.map((l) => (
                            <code key={l}>{l}</code>
                          ))}
                        </span>
                      )}
                    </td>
                    <td data-label={c.parallelLimit} className="c02-num">
                      {r.parallelLimit === null ? (
                        <span className="c02-muted">{ui.noLimit}</span>
                      ) : (
                        r.parallelLimit
                      )}
                    </td>
                    <td data-label={c.priority}>{ui.priority[r.priority]}</td>
                    <td data-label={c.variables}>
                      <T g={vg} tone={vt}>
                        {ui.variables[r.variables]}
                      </T>
                    </td>
                    <td data-label={c.jobsToday} className="c02-num">
                      {r.jobsToday}
                    </td>
                    <td data-label={c.medianWait} className="c02-num">
                      {fmt.duration(r.medianWait)}
                    </td>
                    <td data-label={c.medianRun} className="c02-num">
                      {fmt.duration(r.medianRun)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </Section>
      )}
    </>
  );
}

function AddMachine({ data, ui, go, wizardState, wizardHref }: P) {
  const nav = useNavigate();
  const w = data.wizard;
  const st: WizardState = w.states[wizardState];
  const w2 = ui.wizardWords;
  const keys = Object.keys(w.states) as (keyof typeof w.states)[];
  const running = st.id === 'running';
  const choosing = st.id === 'first-run';
  const lineTone: Tone =
    st.id === 'failed' ? 'prob' : st.id === 'done' ? 'done' : running ? 'live' : 'quiet';
  const lineGlyph =
    st.id === 'failed' ? '✕' : st.id === 'done' ? '✓' : running ? '●' : '›';
  const onPrimary = () => {
    if (st.id === 'first-run') nav(wizardHref('running'));
    else if (st.id === 'done') go('machines');
    else if (st.id === 'failed') nav(wizardHref('first-run'));
  };
  return (
    <>
      <nav className="c02-states" aria-label={w2.stateLabel}>
        <span className="c02-label c02-label--inline">{w2.stateLabel}</span>
        <ul>
          {keys.map((k) => (
            <li key={k}>
              <Link
                to={wizardHref(k)}
                aria-current={k === wizardState ? 'true' : undefined}
              >
                {w.states[k].label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
      <Section id="c02-steps" title={w2.steps}>
        <ol className="c02-steps">
          {w.steps.map((s, i) => {
            const state =
              i < st.current || st.id === 'done'
                ? 'done'
                : i === st.current
                  ? st.id === 'failed'
                    ? 'failed'
                    : 'now'
                  : 'later';
            return (
              <li
                key={s.id}
                className={`c02-step c02-step--${state}`}
                aria-current={i === st.current ? 'step' : undefined}
              >
                <span className="c02-step__n" aria-hidden="true">
                  {state === 'done'
                    ? '✓'
                    : state === 'failed'
                      ? '✕'
                      : String(i + 1).padStart(2, '0')}
                </span>
                <span className="c02-step__name">{s.name}</span>
                <span className="c02-step__line">{s.line}</span>
              </li>
            );
          })}
        </ol>
      </Section>
      <p className={`c02-status c02-status--${lineTone}`} role="status">
        <span className="c02-glyph" aria-hidden="true">
          {lineGlyph}
        </span>
        <span>{st.line}</span>
      </p>
      {choosing ? (
        <div className="c02-choices">
          <fieldset className="c02-fieldset">
            <legend className="c02-label">{w2.system}</legend>
            {w.systems.map((s, i) => (
              <label key={s.id} className="c02-radio">
                <input type="radio" name="c02-system" defaultChecked={i === 0} />
                <span>{s.label}</span>
              </label>
            ))}
          </fieldset>
          <fieldset className="c02-fieldset">
            <legend className="c02-label">{w2.how}</legend>
            {w.methods.map((m, i) => (
              <label key={m.id} className="c02-radio">
                <input type="radio" name="c02-how" defaultChecked={i === 0} />
                <span>{m.label}</span>
              </label>
            ))}
          </fieldset>
        </div>
      ) : null}
      {choosing || running ? (
        <Section id="c02-command" title={w2.command}>
          <div className="c02-command">
            <pre>
              <span className="c02-prompt" aria-hidden="true">
                $
              </span>{' '}
              {w.joinCommand.linux}
            </pre>
            <button type="button" className="c02-btn">
              {ui.actions.copy}
            </button>
          </div>
          <p className="c02-code">
            <span className="c02-label c02-label--inline">{w2.oneTimeCode}</span>
            <code>{w.oneTimeCode}</code>
            <span className="c02-muted">{w.codeLine}</span>
          </p>
        </Section>
      ) : null}
      <Section id="c02-live" title={w2.live}>
        <ol className="c02-progress">
          {st.progress.map((p) => {
            const [g, tone] = PROGRESS[p.status];
            return (
              <li key={p.name}>
                <T g={g} tone={tone}>
                  {p.name}
                </T>
              </li>
            );
          })}
        </ol>
      </Section>
      <div className="c02-actions">
        <button
          type="button"
          className="c02-btn c02-btn--primary"
          disabled={running}
          aria-busy={running ? 'true' : undefined}
          onClick={onPrimary}
        >
          {running ? (
            <span className="c02-spin" aria-hidden="true">
              ●
            </span>
          ) : null}
          {st.primary}
        </button>
        {running ? <span className="c02-hint">{ui.busy.joining}</span> : null}
        {st.stop ? (
          <button
            type="button"
            className="c02-btn"
            onClick={() => nav(wizardHref('first-run'))}
          >
            <span aria-hidden="true">■</span> {st.stop}
          </button>
        ) : null}
      </div>
    </>
  );
}

// ------------------------------------------------------------------ the frame

export default function C02(props: ConceptProps) {
  const { data, ui, screen, href, go, wizardHref, wizardState, screens } = props;
  const p: P = { data, ui, href, go, wizardHref, wizardState };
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
    <div className="c02">
      <header className="c02-head">
        <Link to={href('overview')} className="c02-brand">
          <span className="c02-brand__mark" aria-hidden="true">
            ▍
          </span>
          {ui.product}
        </Link>
        <div className="c02-head__meta">
          {needs > 0 ? (
            <Link to={href('overview')} className="c02-head__needs">
              <T g="▲" tone="need">
                <span className="c02-tab">{needs}</span> {ui.sections.needsYou}
              </T>
            </Link>
          ) : null}
          <span className="c02-head__asof">
            <span className="c02-muted">{ui.asOfLabel}</span> <time>{data.asOf}</time>
          </span>
        </div>
      </header>
      <div className="c02-body">
        <nav className="c02-menu" aria-label={ui.product}>
          <ul>
            {screens.map((s) => (
              <li key={s.id}>
                <Link to={href(s.id)} aria-current={s.id === screen ? 'page' : undefined}>
                  <span className="c02-menu__n" aria-hidden="true">
                    {s.key.padStart(2, '0')}
                  </span>
                  <span>{ui.screens[s.id]}</span>
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <main id="screen" tabIndex={-1} className="c02-main">
          <h1 key={screen} className="c02-title">
            <span className="c02-title__prompt" aria-hidden="true">
              &gt;
            </span>
            <span>{ui.headings[screen]}</span>
            <span className="c02-caret" aria-hidden="true" />
          </h1>
          <div className={`c02-page c02-page--${screen}`}>{body[screen]}</div>
        </main>
      </div>
    </div>
  );
}

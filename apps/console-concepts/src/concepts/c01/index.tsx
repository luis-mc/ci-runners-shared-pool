// Concept 01, Tonal Ledger (look only). Surfaces, not borders: page, panel and raised steps of one neutral
// ramp separate everything; a hairline appears only on inputs and on the focused row. Same menu, same pages.
// Every word comes from ConceptProps (data.ts).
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
  Severity,
  Ui,
  VariableState,
  WizardProgress,
  WizardState,
} from '../../data.ts';
import type { ConceptProps, ScreenId } from '../../screens.ts';

type P = Pick<ConceptProps, 'data' | 'ui' | 'href' | 'wizardHref' | 'wizardState'>;

type Tone = 'done' | 'needs' | 'problem' | 'note' | 'run' | 'quiet';

// The tone glyphs the console already uses (UX-58), plus a dash for a neutral state.
const GLYPH: Record<Tone, string> = {
  done: '✓',
  needs: '◷',
  problem: '✕',
  note: 'ⓘ',
  run: '▶',
  quiet: '–',
};

const JOB_TONE: Record<JobState, Tone> = {
  queued: 'needs',
  running: 'run',
  succeeded: 'done',
  failed: 'problem',
  cancelled: 'quiet',
};

const MACHINE_TONE: Record<MachineState, Tone> = {
  online: 'done',
  busy: 'run',
  drained: 'needs',
  offline: 'problem',
};

const SEVERITY_TONE: Record<Severity, Tone> = {
  problem: 'problem',
  'needs-you': 'needs',
  note: 'note',
};

const VAR_TONE: Record<VariableState, Tone> = {
  set: 'done',
  missing: 'needs',
  differs: 'note',
};

const PROGRESS_TONE: Record<WizardProgress['status'], Tone> = {
  done: 'done',
  active: 'run',
  later: 'quiet',
  failed: 'problem',
};

const pct = (n: number): CSSProperties => ({ '--c01-pct': `${n}%` }) as CSSProperties;

function State({ tone, children }: { tone: Tone; children?: ReactNode }) {
  return (
    <span className={`c01-state c01-t-${tone}`}>
      <span className="c01-glyph" aria-hidden="true">
        {GLYPH[tone]}
      </span>
      {children ? <span className="c01-word">{children}</span> : null}
    </span>
  );
}

function Panel({
  id,
  title,
  aside,
  children,
  wide,
}: {
  id: string;
  title: string;
  aside?: ReactNode;
  children: ReactNode;
  wide?: boolean;
}) {
  return (
    <section
      className={`c01-panel${wide ? ' c01-panel--wide' : ''}`}
      aria-labelledby={id}
    >
      <div className="c01-panel__head">
        <h2 id={id}>{title}</h2>
        {aside ? <div className="c01-panel__aside">{aside}</div> : null}
      </div>
      {children}
    </section>
  );
}

function Bar({ value, mark, tone }: { value: number; mark?: number; tone: Tone }) {
  return (
    <span className={`c01-bar c01-t-${tone}`} aria-hidden="true" style={pct(value)}>
      <span className="c01-bar__fill" />
      {mark !== undefined ? <span className="c01-bar__mark" style={pct(mark)} /> : null}
    </span>
  );
}

function JobStatus({ j, ui }: { j: Job; ui: Ui }) {
  return (
    <>
      <State tone={JOB_TONE[j.state]}>
        {ui.jobState[j.state]}
        {j.state === 'running' && j.progress !== null
          ? ` ${fmt.percent(j.progress)}`
          : ''}
      </State>
      {j.state === 'running' && j.progress !== null ? (
        <Bar value={j.progress} tone="run" />
      ) : null}
      {j.waitReason ? (
        <span className="c01-sub">{ui.waitShort[j.waitReason]}</span>
      ) : null}
    </>
  );
}

function JobTable({ jobs, ui, id }: { jobs: readonly Job[]; ui: Ui; id: string }) {
  const c = ui.columns;
  return (
    <table className="c01-table" aria-labelledby={id}>
      <thead>
        <tr>
          <th scope="col">{c.job}</th>
          <th scope="col">{c.repository}</th>
          <th scope="col">{c.status}</th>
          <th scope="col">{c.machine}</th>
          <th scope="col" className="c01-num">
            {c.waited}
          </th>
          <th scope="col" className="c01-num">
            {c.ran}
          </th>
        </tr>
      </thead>
      <tbody>
        {jobs.map((j) => (
          <tr key={j.id} tabIndex={0} className={`c01-row c01-row--${JOB_TONE[j.state]}`}>
            <th scope="row">
              <span className="c01-strong">{j.name}</span>
              <span className="c01-sub">
                {j.workflow} · {j.branch}
              </span>
            </th>
            <td data-label={c.repository}>{j.repository}</td>
            <td data-label={c.status}>
              <JobStatus j={j} ui={ui} />
            </td>
            <td data-label={c.machine}>
              {j.machine ?? <span className="c01-muted">{ui.noMachine}</span>}
            </td>
            <td data-label={c.waited} className="c01-num">
              {fmt.duration(j.waited)}
            </td>
            <td data-label={c.ran} className="c01-num">
              {j.ran === null ? (
                <span className="c01-muted">–</span>
              ) : (
                fmt.duration(j.ran)
              )}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function LoadCell({ m, ui }: { m: Machine; ui: Ui }) {
  return (
    <>
      <span className="c01-load">
        <span className="c01-numtext">
          {fmt.percent(m.load)}
          <span className="c01-muted"> / {fmt.percent(m.loadBudget)}</span>
        </span>
        <Bar
          value={m.load}
          mark={m.loadBudget}
          tone={m.overBudget ? 'problem' : 'quiet'}
        />
      </span>
      {m.overBudget ? <State tone="problem">{ui.overBudget}</State> : null}
    </>
  );
}

function MachineTable({
  machines,
  ui,
  href,
  id,
}: {
  machines: readonly Machine[];
  ui: Ui;
  href: P['href'];
  id: string;
}) {
  const c = ui.columns;
  return (
    <table className="c01-table" aria-labelledby={id}>
      <thead>
        <tr>
          <th scope="col">{c.machine}</th>
          <th scope="col">{c.state}</th>
          <th scope="col">{c.load}</th>
          <th scope="col" className="c01-num">
            {c.slots}
          </th>
          <th scope="col">{c.system}</th>
          <th scope="col">{c.cpu}</th>
          <th scope="col" className="c01-num">
            {c.memory}
          </th>
        </tr>
      </thead>
      <tbody>
        {machines.map((m) => (
          <tr
            key={m.id}
            className={`c01-row c01-row--${m.overBudget ? 'problem' : MACHINE_TONE[m.state]}`}
          >
            <th scope="row">
              <Link className="c01-rowlink" to={href('machine')}>
                {m.name}
              </Link>
              <span className="c01-sub">
                {ui.columns.lastSeen} {m.lastSeen}
              </span>
            </th>
            <td data-label={c.state}>
              <State tone={MACHINE_TONE[m.state]}>{ui.machineState[m.state]}</State>
            </td>
            <td data-label={c.load}>
              <LoadCell m={m} ui={ui} />
            </td>
            <td data-label={c.slots} className="c01-num">
              {m.slotsUsed}
              <span className="c01-muted"> / {m.slotsTotal}</span>
            </td>
            <td data-label={c.system}>{ui.os[m.os]}</td>
            <td data-label={c.cpu}>{m.cpu}</td>
            <td data-label={c.memory} className="c01-num">
              {m.memoryGb} GB
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function Findings({
  findings,
  ui,
  href,
}: {
  findings: readonly DoctorFinding[];
  ui: Ui;
  href: P['href'];
}) {
  if (findings.length === 0) return <p className="c01-empty">{ui.empty.findings}</p>;
  return (
    <ul className="c01-list">
      {findings.map((x) => {
        const tone = SEVERITY_TONE[x.severity];
        const isOpen = x.fix === ui.actions.open;
        const target: ScreenId = x.scope?.startsWith('r-') ? 'repositories' : 'machine';
        return (
          <li key={x.id} className={`c01-item c01-item--${tone}`}>
            <div className="c01-item__body">
              <State tone={tone}>{ui.severity[x.severity]}</State>
              <p className="c01-item__title">{x.title}</p>
              <p className="c01-item__text">{x.text}</p>
            </div>
            {isOpen ? (
              <Link className="c01-btn" to={href(target)}>
                {x.fix}
              </Link>
            ) : (
              <button type="button" className="c01-btn">
                {x.fix}
              </button>
            )}
          </li>
        );
      })}
    </ul>
  );
}

function Overview({ data, ui, href }: P) {
  const s = data.summary;
  const t = ui.tiles;
  const tiles: [string, ReactNode, number | null][] = [
    [
      t.machinesOnline,
      <>
        {s.machinesOnline}
        <span className="c01-muted"> / {s.machinesTotal}</span>
      </>,
      (s.machinesOnline / s.machinesTotal) * 100,
    ],
    [
      t.slotsBusy,
      <>
        {s.slotsBusy}
        <span className="c01-muted"> / {s.slotsTotal}</span>
      </>,
      (s.slotsBusy / s.slotsTotal) * 100,
    ],
    [t.queue, String(s.queueLength), null],
    [t.jobsToday, fmt.num(s.jobsToday), null],
    [t.minutesSaved, fmt.num(s.minutesSaved), null],
    [t.moneySaved, fmt.money(s.savedCents), null],
  ];
  const next = data.jobs.filter((j) => j.state === 'queued');
  const running = data.jobs.filter((j) => j.state === 'running');
  return (
    <>
      <section className="c01-panel c01-panel--needs" aria-labelledby="c01-needs">
        <div className="c01-panel__head">
          <h2 id="c01-needs">
            <State tone="needs" />
            {ui.sections.needsYou}
          </h2>
          <span className="c01-count">{data.needsYou.length}</span>
        </div>
        {data.needsYou.length === 0 ? (
          <p className="c01-empty">{ui.empty.needsYou}</p>
        ) : (
          <ul className="c01-list">
            {data.needsYou.map((n) => (
              <li key={n.id} className="c01-item c01-item--needs">
                <p className="c01-item__title">{n.text}</p>
                <Link className="c01-btn c01-btn--primary" to={href(n.screen)}>
                  {n.action}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
      <Panel id="c01-pool" title={ui.sections.pool}>
        <dl className="c01-tiles">
          {tiles.map(([k, v, p]) => (
            <div key={k} className="c01-tile">
              <dt>{k}</dt>
              <dd>
                <span className="c01-tile__value">{v}</span>
                {p !== null ? <Bar value={Math.round(p)} tone="quiet" /> : null}
              </dd>
            </div>
          ))}
        </dl>
      </Panel>
      <Panel
        id="c01-doctor"
        title={ui.sections.doctor}
        aside={<span className="c01-count">{data.findings.length}</span>}
      >
        <Findings findings={data.findings} ui={ui} href={href} />
      </Panel>
      <Panel
        id="c01-machines"
        title={ui.sections.machines}
        wide
        aside={
          <Link className="c01-link" to={href('machines')}>
            {ui.actions.seeAll}
          </Link>
        }
      >
        <MachineTable machines={data.machines} ui={ui} href={href} id="c01-machines" />
      </Panel>
      <Panel id="c01-running" title={ui.sections.running} wide>
        <JobTable jobs={running} ui={ui} id="c01-running" />
      </Panel>
      <Panel
        id="c01-next"
        title={ui.sections.nextToStart}
        wide
        aside={
          <Link className="c01-link" to={href('jobs')}>
            {ui.actions.seeAll}
          </Link>
        }
      >
        <p className="c01-hint">{ui.hints.nextToStart}</p>
        {next.length === 0 ? (
          <p className="c01-empty">{ui.empty.queue}</p>
        ) : (
          <JobTable jobs={next} ui={ui} id="c01-next" />
        )}
      </Panel>
    </>
  );
}

function Machines({ data, ui, href }: P) {
  const states: MachineState[] = ['online', 'busy', 'drained', 'offline'];
  return (
    <>
      <div className="c01-lead">
        <p className="c01-hint">{ui.hints.machinesIntro}</p>
        <Link className="c01-btn c01-btn--primary" to={href('add-machine')}>
          {ui.actions.addMachine}
        </Link>
      </div>
      <ul className="c01-counts">
        {states.map((st) => (
          <li key={st}>
            <State tone={MACHINE_TONE[st]}>{ui.machineState[st]}</State>
            <span className="c01-count">
              {data.machines.filter((m) => m.state === st).length}
            </span>
          </li>
        ))}
        <li>
          <State tone="problem">{ui.overBudget}</State>
          <span className="c01-count">
            {data.machines.filter((m) => m.overBudget).length}
          </span>
        </li>
      </ul>
      <Panel id="c01-mlist" title={ui.sections.machines} wide>
        {data.machines.length === 0 ? (
          <p className="c01-empty">{ui.empty.machines}</p>
        ) : (
          <MachineTable machines={data.machines} ui={ui} href={href} id="c01-mlist" />
        )}
      </Panel>
    </>
  );
}

function MachineScreen({ data, ui, href }: P) {
  const d = data.machineDetail;
  const m = d.machine;
  const f = ui.facts;
  const c = ui.columns;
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
    [f.slots, `${m.slotsUsed} / ${m.slotsTotal}`],
  ];
  const jobOf = (id: string | null) => data.jobs.find((j) => j.id === id);
  return (
    <>
      <section
        className={`c01-hero${m.overBudget || m.state === 'offline' ? ' c01-hero--problem' : ''}`}
        aria-labelledby="c01-mname"
      >
        <div className="c01-hero__id">
          <h2 id="c01-mname" className="c01-hero__name">
            {m.name}
          </h2>
          <div className="c01-hero__states">
            <State tone={MACHINE_TONE[m.state]}>{ui.machineState[m.state]}</State>
            {m.overBudget ? <State tone="problem">{ui.overBudget}</State> : null}
          </div>
        </div>
        <dl className="c01-hero__load">
          <div>
            <dt>{f.load}</dt>
            <dd className={m.overBudget ? 'c01-t-problem' : undefined}>
              {fmt.percent(m.load)}
            </dd>
          </div>
          <div>
            <dt>{f.loadBudget}</dt>
            <dd>{fmt.percent(m.loadBudget)}</dd>
          </div>
          <div className="c01-hero__bar">
            <Bar
              value={m.load}
              mark={m.loadBudget}
              tone={m.overBudget ? 'problem' : 'quiet'}
            />
          </div>
        </dl>
        <div className="c01-hero__act">
          <button type="button" className="c01-btn c01-btn--primary">
            {ui.actions.stopNewJobs}
          </button>
          <p className="c01-hint">{ui.hints.stopNewJobs}</p>
        </div>
      </section>
      <Panel
        id="c01-mdoctor"
        title={ui.sections.doctor}
        aside={<span className="c01-count">{d.findings.length}</span>}
      >
        <Findings findings={d.findings} ui={ui} href={href} />
      </Panel>
      <Panel id="c01-specs" title={ui.sections.specs}>
        <dl className="c01-facts">
          {facts.map(([k, v]) => (
            <div key={k}>
              <dt>{k}</dt>
              <dd>{v}</dd>
            </div>
          ))}
        </dl>
      </Panel>
      <Panel id="c01-runners" title={ui.sections.runners} wide>
        {d.runners.length === 0 ? (
          <p className="c01-empty">{ui.empty.runners}</p>
        ) : (
          <table className="c01-table" aria-labelledby="c01-runners">
            <thead>
              <tr>
                <th scope="col">{c.runner}</th>
                <th scope="col">{c.currentJob}</th>
                <th scope="col">{c.backend}</th>
                <th scope="col">{c.kind}</th>
                <th scope="col">{c.labels}</th>
                <th scope="col" className="c01-num">
                  {c.age}
                </th>
              </tr>
            </thead>
            <tbody>
              {d.runners.map((r) => {
                const j = jobOf(r.jobId);
                return (
                  <tr key={r.id} tabIndex={0} className="c01-row">
                    <th scope="row">
                      <span className="c01-strong">{r.name}</span>
                    </th>
                    <td data-label={c.currentJob}>
                      {j ? (
                        <State tone={JOB_TONE[j.state]}>
                          {j.workflow} / {j.name}
                        </State>
                      ) : (
                        <State tone="quiet">{ui.idle}</State>
                      )}
                    </td>
                    <td data-label={c.backend}>{ui.backend[r.backend]}</td>
                    <td data-label={c.kind}>{ui.persistence[r.persistence]}</td>
                    <td data-label={c.labels}>
                      <span className="c01-labels">
                        {r.labels.map((l) => (
                          <code key={l}>{l}</code>
                        ))}
                      </span>
                    </td>
                    <td data-label={c.age} className="c01-num">
                      {fmt.duration(r.ageSeconds)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </Panel>
      <Panel id="c01-recent" title={ui.sections.recentJobs} wide>
        {d.recentJobs.length === 0 ? (
          <p className="c01-empty">{ui.empty.jobs}</p>
        ) : (
          <JobTable jobs={d.recentJobs} ui={ui} id="c01-recent" />
        )}
      </Panel>
      <Panel id="c01-caches" title={ui.sections.caches} wide>
        {d.caches.length === 0 ? (
          <p className="c01-empty">{ui.empty.caches}</p>
        ) : (
          <table className="c01-table" aria-labelledby="c01-caches">
            <thead>
              <tr>
                <th scope="col">{c.cache}</th>
                <th scope="col">{c.size}</th>
                <th scope="col">{c.lastWiped}</th>
                <th scope="col" className="c01-num">
                  <span className="kit-sr">{ui.actions.wipe}</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {d.caches.map((k) => {
                const share = k.capGb === null ? null : (k.sizeGb / k.capGb) * 100;
                return (
                  <tr key={k.id} className="c01-row">
                    <th scope="row">
                      <span className="c01-strong">{k.name}</span>
                    </th>
                    <td data-label={c.size}>
                      <span className="c01-load">
                        <span className="c01-numtext">
                          {fmt.gb(k.sizeGb)}
                          <span className="c01-muted">
                            {k.capGb === null ? `, ${ui.noCap}` : ` / ${fmt.gb(k.capGb)}`}
                          </span>
                        </span>
                        {share !== null ? (
                          <Bar value={Math.round(share)} tone="quiet" />
                        ) : null}
                      </span>
                    </td>
                    <td data-label={c.lastWiped}>
                      {k.lastWiped ?? <span className="c01-muted">{ui.never}</span>}
                    </td>
                    <td className="c01-num c01-cell-act">
                      <button type="button" className="c01-btn">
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

function Jobs({ data, ui }: P) {
  const states: JobState[] = ['queued', 'running', 'succeeded', 'failed', 'cancelled'];
  return (
    <>
      <div className="c01-lead">
        <p className="c01-hint">{ui.hints.jobsIntro}</p>
      </div>
      <ul className="c01-counts">
        {states.map((st) => (
          <li key={st}>
            <State tone={JOB_TONE[st]}>{ui.jobState[st]}</State>
            <span className="c01-count">
              {data.jobs.filter((j) => j.state === st).length}
            </span>
          </li>
        ))}
      </ul>
      <Panel id="c01-jlist" title={ui.screens.jobs} wide>
        {data.jobs.length === 0 ? (
          <p className="c01-empty">{ui.empty.jobs}</p>
        ) : (
          <JobTable jobs={data.jobs} ui={ui} id="c01-jlist" />
        )}
      </Panel>
    </>
  );
}

function Repositories({ data, ui }: P) {
  const c = ui.columns;
  return (
    <>
      <div className="c01-lead">
        <p className="c01-hint">{ui.hints.repositoriesIntro}</p>
      </div>
      <Panel id="c01-rlist" title={ui.screens.repositories} wide>
        {data.repositories.length === 0 ? (
          <p className="c01-empty">{ui.empty.repositories}</p>
        ) : (
          <table className="c01-table c01-table--repos" aria-labelledby="c01-rlist">
            <thead>
              <tr>
                <th scope="col">{c.repository}</th>
                <th scope="col">{c.pool}</th>
                <th scope="col">{c.variables}</th>
                <th scope="col">{c.labels}</th>
                <th scope="col">{c.priority}</th>
                <th scope="col" className="c01-num">
                  {c.parallelLimit}
                </th>
                <th scope="col" className="c01-num">
                  {c.jobsToday}
                </th>
                <th scope="col" className="c01-num">
                  {c.medianWait}
                </th>
                <th scope="col" className="c01-num">
                  {c.medianRun}
                </th>
              </tr>
            </thead>
            <tbody>
              {data.repositories.map((r) => (
                <tr
                  key={r.id}
                  className={`c01-row${r.poolOn ? '' : ' c01-row--off'} c01-row--${r.poolOn ? VAR_TONE[r.variables] : 'quiet'}`}
                >
                  <th scope="row">
                    <span className="c01-strong">{r.fullName}</span>
                  </th>
                  <td data-label={c.pool} className="c01-cell-pool">
                    <span className="c01-pool">
                      <State tone={r.poolOn ? 'done' : 'quiet'}>
                        {r.poolOn ? ui.poolOn : ui.poolOff}
                      </State>
                      <button
                        type="button"
                        className={`c01-btn${r.poolOn ? '' : ' c01-btn--primary'}`}
                      >
                        {r.poolOn ? ui.actions.turnOff : ui.actions.turnOn}
                      </button>
                    </span>
                  </td>
                  <td data-label={c.variables}>
                    <State tone={VAR_TONE[r.variables]}>
                      {ui.variables[r.variables]}
                    </State>
                  </td>
                  <td data-label={c.labels}>
                    {r.labels.length === 0 ? (
                      <span className="c01-muted">–</span>
                    ) : (
                      <span className="c01-labels">
                        {r.labels.map((l) => (
                          <code key={l}>{l}</code>
                        ))}
                      </span>
                    )}
                  </td>
                  <td data-label={c.priority}>{ui.priority[r.priority]}</td>
                  <td data-label={c.parallelLimit} className="c01-num">
                    {r.parallelLimit === null ? (
                      <span className="c01-muted">{ui.noLimit}</span>
                    ) : (
                      r.parallelLimit
                    )}
                  </td>
                  <td data-label={c.jobsToday} className="c01-num">
                    {r.jobsToday}
                  </td>
                  <td data-label={c.medianWait} className="c01-num">
                    {fmt.duration(r.medianWait)}
                  </td>
                  <td data-label={c.medianRun} className="c01-num">
                    {fmt.duration(r.medianRun)}
                  </td>
                </tr>
              ))}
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
  const failed = st.id === 'failed';
  const done = st.id === 'done';
  const running = st.id === 'running';
  const showForm = st.current <= 1 || st.current === 3;
  const stepTone = (i: number): Tone => {
    if (i < st.current || (done && i === st.current)) return 'done';
    if (i === st.current) return failed ? 'problem' : 'run';
    return 'quiet';
  };
  const lineTone: Tone = failed ? 'problem' : done ? 'done' : running ? 'run' : 'note';
  return (
    <>
      <nav className="c01-seg" aria-label={w2.stateLabel}>
        <span className="c01-seg__label" aria-hidden="true">
          {w2.stateLabel}
        </span>
        <ul>
          {(Object.keys(w.states) as (keyof typeof w.states)[]).map((k) => (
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
      <div className="c01-wizard">
        <section className="c01-panel c01-steps" aria-labelledby="c01-steps">
          <div className="c01-panel__head">
            <h2 id="c01-steps">{w2.steps}</h2>
          </div>
          <ol>
            {w.steps.map((s, i) => (
              <li
                key={s.id}
                className={`c01-step c01-step--${stepTone(i)}`}
                aria-current={i === st.current ? 'step' : undefined}
              >
                <span className="c01-step__mark" aria-hidden="true">
                  {stepTone(i) === 'quiet' ? String(i + 1) : GLYPH[stepTone(i)]}
                </span>
                <span>
                  <span className="c01-step__name">{s.name}</span>
                  <span className="c01-sub">{s.line}</span>
                </span>
              </li>
            ))}
          </ol>
        </section>
        <div className="c01-wizard__main">
          <div className={`c01-banner c01-banner--${lineTone}`} role="status">
            <State tone={lineTone}>{st.label}</State>
            <p>{st.line}</p>
          </div>
          {showForm ? (
            <section className="c01-panel" aria-labelledby="c01-setup">
              <h2 id="c01-setup" className="kit-sr">
                {w.steps[0]?.name}
              </h2>
              <div className="c01-fields">
                <fieldset disabled={running || failed}>
                  <legend>{w2.system}</legend>
                  {w.systems.map((s, i) => (
                    <label key={s.id} className="c01-choice">
                      <input type="radio" name="c01-system" defaultChecked={i === 0} />
                      <span>{s.label}</span>
                    </label>
                  ))}
                </fieldset>
                <fieldset disabled={running || failed}>
                  <legend>{w2.how}</legend>
                  {w.methods.map((m, i) => (
                    <label key={m.id} className="c01-choice">
                      <input type="radio" name="c01-how" defaultChecked={i === 0} />
                      <span>{m.label}</span>
                    </label>
                  ))}
                </fieldset>
              </div>
              <div className="c01-cmd">
                <div className="c01-panel__head">
                  <h3>{w2.command}</h3>
                  <button type="button" className="c01-btn" disabled={failed}>
                    {ui.actions.copy}
                  </button>
                </div>
                <pre>
                  <span aria-hidden="true" className="c01-muted">
                    ${' '}
                  </span>
                  {w.joinCommand.linux}
                </pre>
                <p className="c01-hint">
                  {w2.oneTimeCode}: <code className="c01-code">{w.oneTimeCode}</code>.{' '}
                  {w.codeLine}
                </p>
              </div>
            </section>
          ) : null}
          <section className="c01-panel" aria-labelledby="c01-live">
            <div className="c01-panel__head">
              <h2 id="c01-live">{w2.live}</h2>
            </div>
            <ol className="c01-progress">
              {st.progress.map((p) => (
                <li
                  key={p.name}
                  className={`c01-step c01-step--${PROGRESS_TONE[p.status]}`}
                >
                  <span className="c01-step__mark" aria-hidden="true">
                    {GLYPH[PROGRESS_TONE[p.status]]}
                  </span>
                  <span className="c01-step__name">{p.name}</span>
                  <span className="c01-word c01-progress__word">
                    {p.status === 'done'
                      ? w.states.done.label
                      : p.status === 'active'
                        ? w.states.running.label
                        : p.status === 'failed'
                          ? w.states.failed.label
                          : ''}
                  </span>
                </li>
              ))}
            </ol>
          </section>
          <div className="c01-actions">
            {done ? (
              <Link className="c01-btn c01-btn--primary" to={href('machines')}>
                {st.primary}
              </Link>
            ) : (
              <button
                type="button"
                className="c01-btn c01-btn--primary"
                disabled={running}
                aria-describedby={running ? 'c01-busy' : undefined}
              >
                {running ? (
                  <span className="c01-spin" aria-hidden="true">
                    ▶
                  </span>
                ) : null}
                {st.primary}
              </button>
            )}
            {st.stop ? (
              <button type="button" className="c01-btn">
                {st.stop}
              </button>
            ) : null}
            {running ? (
              <span id="c01-busy" className="c01-hint">
                {ui.busy.joining}
              </span>
            ) : null}
            {st.id === 'first-run' ? (
              <span className="c01-hint">{w2.nothingChanged}</span>
            ) : null}
          </div>
        </div>
      </div>
    </>
  );
}

/** The frame: the same menu and page structure as the console, separated by surface steps alone. */
export default function TonalLedger(props: ConceptProps) {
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
  const running = data.jobs.filter((j) => j.state === 'running').length;
  return (
    <div className="c01-frame">
      <aside className="c01-menu">
        <Link className="c01-brand" to={href('overview')}>
          <span className="c01-brand__mark" aria-hidden="true">
            ▍
          </span>
          {ui.product}
        </Link>
        <nav aria-label={ui.product}>
          <ul>
            {screens.map((s) => (
              <li key={s.id}>
                <Link
                  to={href(s.id)}
                  aria-current={s.id === screen ? 'page' : undefined}
                  className={s.id === 'machine' ? 'c01-menu__sub' : undefined}
                >
                  <span>{ui.screens[s.id]}</span>
                  {s.id === 'overview' && needs > 0 ? (
                    <span className="c01-menu__badge c01-t-needs">
                      <span aria-hidden="true">{GLYPH.needs}</span> {needs}
                    </span>
                  ) : null}
                  {s.id === 'jobs' && running > 0 ? (
                    <span className="c01-menu__badge c01-t-run">
                      <span aria-hidden="true">{GLYPH.run}</span> {running}
                    </span>
                  ) : null}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </aside>
      <div className="c01-page">
        <main id="screen" tabIndex={-1} className="c01-main">
          <header className="c01-head">
            <h1>{ui.headings[screen]}</h1>
            <p className="c01-asof">
              <span className="c01-live" aria-hidden="true" />
              {ui.asOfLabel} <time>{data.asOf}</time>
            </p>
          </header>
          {body[screen]}
        </main>
      </div>
    </div>
  );
}

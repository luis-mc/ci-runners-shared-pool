// Concept 03, Status Rail (look only). Everything is neutral. A 3 px rail on the left edge of a row, with a glyph and
// the state word in the same tone, is the only colour; amber and red rows also get a tint. The menu and the page
// structure are the console's own. All words come from ConceptProps (data.ts).
import type { CSSProperties, ReactElement } from 'react';
import { Link } from 'react-router-dom';
import './style.css';
import { fmt } from '../../data.ts';
import type {
  Cache,
  DoctorFinding,
  Job,
  Machine,
  Repository,
  Runner,
  Severity,
  Ui,
} from '../../data.ts';
import type { ConceptProps, ScreenId } from '../../screens.ts';

type Tone = 'done' | 'wait' | 'needs' | 'problem' | 'note' | 'run';

const GLYPH: Record<Tone, string> = {
  done: '●',
  run: '●',
  wait: '◌',
  needs: '▲',
  problem: '✕',
  note: '◇',
};

const sevTone: Record<Severity, Tone> = {
  problem: 'problem',
  'needs-you': 'needs',
  note: 'note',
};

function machineTone(m: Machine): Tone {
  if (m.overBudget) return 'problem';
  if (m.state === 'offline') return 'needs';
  if (m.state === 'drained') return 'wait';
  return 'done';
}

function jobTone(j: Job): Tone {
  if (j.state === 'failed') return 'problem';
  if (j.state === 'running') return 'run';
  if (j.state === 'queued')
    return j.waitReason === 'no_runner_with_labels' ? 'needs' : 'wait';
  if (j.state === 'cancelled') return 'wait';
  return 'done';
}

function repoTone(r: Repository): Tone {
  if (r.variables === 'missing') return 'needs';
  if (!r.poolOn) return 'wait';
  if (r.variables === 'differs') return 'note';
  return 'done';
}

/** Glyph and word in the tone: a state is never colour alone. */
function St({ tone, children }: { tone: Tone; children: React.ReactNode }) {
  return (
    <span className="c03-st" data-tone={tone}>
      <span aria-hidden="true" className="c03-g">
        {GLYPH[tone]}
      </span>
      <span>{children}</span>
    </span>
  );
}

function Meter({
  value,
  budget,
  bad,
}: {
  value: number;
  budget?: number;
  bad?: boolean;
}) {
  const style = { '--v': `${value}%`, '--b': `${budget ?? 0}%` } as CSSProperties;
  return (
    <span
      className="c03-meter"
      data-bad={bad ? '' : undefined}
      style={style}
      aria-hidden="true"
    >
      {budget === undefined ? null : <i />}
    </span>
  );
}

const jobTitle = (j: Job) => `${j.workflow} / ${j.name}`;

function JobState({ j, ui, why }: { j: Job; ui: Ui; why?: boolean }) {
  return (
    <>
      <St tone={jobTone(j)}>
        {ui.jobState[j.state]}
        {j.state === 'running' && j.progress !== null
          ? ` ${fmt.percent(j.progress)}`
          : ''}
      </St>
      {why && j.waitReason ? (
        <span className="c03-sub">{ui.waitShort[j.waitReason]}</span>
      ) : null}
    </>
  );
}

function JobTable({
  jobs,
  ui,
  why = true,
}: {
  jobs: readonly Job[];
  ui: Ui;
  why?: boolean;
}) {
  const c = ui.columns;
  return (
    <table className="c03-table">
      <thead>
        <tr>
          <th scope="col">{c.job}</th>
          <th scope="col">{c.repository}</th>
          <th scope="col">{c.status}</th>
          <th scope="col">{c.machine}</th>
          <th scope="col" className="c03-num">
            {c.waited}
          </th>
          <th scope="col" className="c03-num">
            {c.ran}
          </th>
        </tr>
      </thead>
      <tbody>
        {jobs.map((j) => (
          <tr key={j.id} data-tone={jobTone(j)}>
            <th scope="row" data-label={c.job}>
              {jobTitle(j)}
            </th>
            <td data-label={c.repository} className="c03-dim">
              {j.repository}
            </td>
            <td data-label={c.status}>
              <JobState j={j} ui={ui} why={why} />
            </td>
            <td data-label={c.machine} className="c03-dim">
              {j.machine ?? ui.noMachine}
            </td>
            <td data-label={c.waited} className="c03-num">
              {fmt.duration(j.waited)}
            </td>
            <td data-label={c.ran} className="c03-num">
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
    <table className="c03-table">
      <thead>
        <tr>
          <th scope="col">{c.machine}</th>
          <th scope="col">{c.state}</th>
          <th scope="col">{c.system}</th>
          <th scope="col">{c.cpu}</th>
          <th scope="col" className="c03-num">
            {c.memory}
          </th>
          <th scope="col">{c.load}</th>
          <th scope="col" className="c03-num">
            {c.slots}
          </th>
        </tr>
      </thead>
      <tbody>
        {machines.map((m) => (
          <tr key={m.id} data-tone={machineTone(m)}>
            <th scope="row" data-label={c.machine}>
              <Link to={href('machine')}>{m.name}</Link>
            </th>
            <td data-label={c.state}>
              <St tone={machineTone(m)}>{ui.machineState[m.state]}</St>
            </td>
            <td data-label={c.system} className="c03-dim">
              {ui.os[m.os]}
            </td>
            <td data-label={c.cpu} className="c03-dim">
              {m.cpu}
            </td>
            <td data-label={c.memory} className="c03-num">
              {m.memoryGb} GB
            </td>
            <td data-label={c.load}>
              <span className="c03-load">
                <Meter value={m.load} budget={m.loadBudget} bad={m.overBudget} />
                <span className={m.overBudget ? 'c03-strong' : undefined}>
                  {fmt.percent(m.load)} / {fmt.percent(m.loadBudget)}
                </span>
              </span>
              {m.overBudget ? <span className="c03-sub">{ui.overBudget}</span> : null}
            </td>
            <td data-label={c.slots} className="c03-num">
              {m.slotsUsed} / {m.slotsTotal}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function Section({
  id,
  title,
  hint,
  children,
}: {
  id: string;
  title: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <section className="c03-sec" aria-labelledby={id}>
      <h2 id={id}>{title}</h2>
      {hint ? <p className="c03-hint">{hint}</p> : null}
      {children}
    </section>
  );
}

function Stat({ k, v, tone }: { k: string; v: string; tone?: Tone }) {
  return (
    <div className="c03-stat" data-tone={tone}>
      <dt>{k}</dt>
      <dd>{v}</dd>
    </div>
  );
}

// ------------------------------------------------------------------------------------------------ screens

type P = Pick<ConceptProps, 'data' | 'ui' | 'href' | 'wizardHref' | 'wizardState'>;

function Overview({ data, ui, href }: P) {
  const s = data.summary;
  const t = ui.tiles;
  const running = data.jobs.filter((j) => j.state === 'running');
  const next = data.jobs.filter((j) => j.state === 'queued');
  return (
    <>
      <Section id="c03-needs" title={ui.sections.needsYou}>
        {data.needsYou.length === 0 ? (
          <p className="c03-hint">{ui.empty.needsYou}</p>
        ) : (
          <ul className="c03-list">
            {data.needsYou.map((n) => (
              <li key={n.id} data-tone="needs" className="c03-item">
                <St tone="needs">{ui.severity['needs-you']}</St>
                <span className="c03-item__text">{n.text}</span>
                <Link className="c03-btn" to={href(n.screen)}>
                  {n.action}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Section>
      <Section id="c03-pool" title={ui.sections.pool}>
        <dl className="c03-stats">
          <Stat k={t.machinesOnline} v={`${s.machinesOnline} / ${s.machinesTotal}`} />
          <Stat k={t.slotsBusy} v={`${s.slotsBusy} / ${s.slotsTotal}`} />
          <Stat k={t.queue} v={String(s.queueLength)} />
          <Stat k={t.jobsToday} v={fmt.num(s.jobsToday)} />
          <Stat k={t.minutesSaved} v={fmt.num(s.minutesSaved)} />
          <Stat k={t.moneySaved} v={fmt.money(s.savedCents)} />
        </dl>
      </Section>
      <Section id="c03-running" title={ui.sections.running}>
        <ul className="c03-list">
          {running.map((j) => (
            <li key={j.id} data-tone="run" className="c03-item">
              <St tone="run">
                {ui.jobState.running}
                {j.progress !== null ? ` ${fmt.percent(j.progress)}` : ''}
              </St>
              <span className="c03-item__text">
                {jobTitle(j)} <span className="c03-dim">{j.repository}</span>
              </span>
              <span className="c03-dim c03-num">{j.machine}</span>
            </li>
          ))}
        </ul>
      </Section>
      <Section id="c03-machines" title={ui.sections.machines}>
        <MachineTable machines={data.machines} ui={ui} href={href} />
      </Section>
      <Section id="c03-next" title={ui.sections.nextToStart} hint={ui.hints.nextToStart}>
        {next.length === 0 ? (
          <p className="c03-hint">{ui.empty.queue}</p>
        ) : (
          <JobTable jobs={next} ui={ui} />
        )}
      </Section>
    </>
  );
}

function Machines({ data, ui, href }: P) {
  const tones = data.machines.map(machineTone);
  const n = (t: Tone) => tones.filter((x) => x === t).length;
  return (
    <>
      <div className="c03-bar">
        <p className="c03-hint">{ui.hints.machinesIntro}</p>
        <Link className="c03-btn c03-btn--primary" to={href('add-machine')}>
          {ui.actions.addMachine}
        </Link>
      </div>
      <ul className="c03-legend">
        <li>
          <St tone="problem">{ui.severity.problem}</St> {n('problem')}
        </li>
        <li>
          <St tone="needs">{ui.severity['needs-you']}</St> {n('needs')}
        </li>
        <li>
          <St tone="wait">{ui.machineState.drained}</St> {n('wait')}
        </li>
        <li>
          <St tone="done">{ui.machineState.online}</St> {n('done')}
        </li>
      </ul>
      {data.machines.length === 0 ? (
        <p className="c03-hint">{ui.empty.machines}</p>
      ) : (
        <MachineTable machines={data.machines} ui={ui} href={href} />
      )}
    </>
  );
}

function CacheTable({ caches, ui }: { caches: readonly Cache[]; ui: Ui }) {
  const c = ui.columns;
  return (
    <table className="c03-table">
      <thead>
        <tr>
          <th scope="col">{c.cache}</th>
          <th scope="col">{c.size}</th>
          <th scope="col">{c.lastWiped}</th>
          <th scope="col">
            <span className="kit-sr">{ui.actions.wipe}</span>
          </th>
        </tr>
      </thead>
      <tbody>
        {caches.map((k) => {
          const pct = k.capGb === null ? null : Math.round((k.sizeGb / k.capGb) * 100);
          const near = pct !== null && pct >= 90;
          return (
            <tr
              key={k.id}
              data-tone={near ? 'note' : 'done'}
              data-quiet={near ? undefined : ''}
            >
              <th scope="row" data-label={c.cache}>
                {k.name}
              </th>
              <td data-label={c.size}>
                <span className="c03-load">
                  {pct === null ? null : <Meter value={pct} />}
                  <span>
                    {fmt.gb(k.sizeGb)}
                    {k.capGb === null ? `, ${ui.noCap}` : ` / ${fmt.gb(k.capGb)}`}
                  </span>
                </span>
                {near ? (
                  <span className="c03-sub">
                    <St tone="note">{fmt.percent(pct)}</St>
                  </span>
                ) : null}
              </td>
              <td data-label={c.lastWiped} className="c03-dim">
                {k.lastWiped ?? ui.never}
              </td>
              <td>
                <button type="button" className="c03-btn">
                  {ui.actions.wipe}
                </button>
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

function RunnerTable({
  runners,
  jobs,
  ui,
}: {
  runners: readonly Runner[];
  jobs: readonly Job[];
  ui: Ui;
}) {
  const c = ui.columns;
  return (
    <table className="c03-table">
      <thead>
        <tr>
          <th scope="col">{c.runner}</th>
          <th scope="col">{c.backend}</th>
          <th scope="col">{c.kind}</th>
          <th scope="col">{c.labels}</th>
          <th scope="col">{c.currentJob}</th>
          <th scope="col" className="c03-num">
            {c.age}
          </th>
        </tr>
      </thead>
      <tbody>
        {runners.map((r) => {
          const j = jobs.find((x) => x.id === r.jobId);
          return (
            <tr key={r.id} data-tone={j ? 'run' : 'wait'} data-quiet="">
              <th scope="row" data-label={c.runner}>
                {r.name}
              </th>
              <td data-label={c.backend} className="c03-dim">
                {ui.backend[r.backend]}
              </td>
              <td data-label={c.kind} className="c03-dim">
                {ui.persistence[r.persistence]}
              </td>
              <td data-label={c.labels} className="c03-dim">
                {r.labels.join(', ')}
              </td>
              <td data-label={c.currentJob}>
                {j ? jobTitle(j) : <span className="c03-dim">{ui.idle}</span>}
              </td>
              <td data-label={c.age} className="c03-num">
                {fmt.duration(r.ageSeconds)}
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

function Finding({ f, ui }: { f: DoctorFinding; ui: Ui }) {
  const tone = sevTone[f.severity];
  return (
    <li data-tone={tone} className="c03-item c03-item--stack">
      <St tone={tone}>{ui.severity[f.severity]}</St>
      <span className="c03-item__text">
        <strong>{f.title}</strong>
        <span className="c03-sub">{f.text}</span>
      </span>
      <button type="button" className="c03-btn">
        {f.fix}
      </button>
    </li>
  );
}

function MachineScreen({ data, ui }: P) {
  const d = data.machineDetail;
  const m = d.machine;
  const f = ui.facts;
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
    [f.load, fmt.percent(m.load)],
    [f.loadBudget, fmt.percent(m.loadBudget)],
    [f.slots, `${m.slotsUsed} / ${m.slotsTotal}`],
  ];
  return (
    <>
      <div className="c03-head" data-tone={machineTone(m)}>
        <div className="c03-head__who">
          <p className="c03-name">{m.name}</p>
          <p>
            <St tone={machineTone(m)}>{ui.machineState[m.state]}</St>
            {m.overBudget ? <span className="c03-sub">{ui.overBudget}</span> : null}
          </p>
        </div>
        <div className="c03-head__act">
          <button type="button" className="c03-btn c03-btn--primary">
            {ui.actions.stopNewJobs}
          </button>
          <p className="c03-hint">{ui.hints.stopNewJobs}</p>
        </div>
      </div>
      <Section id="c03-doctor" title={ui.sections.doctor}>
        {d.findings.length === 0 ? (
          <p className="c03-hint">{ui.empty.findings}</p>
        ) : (
          <ul className="c03-list">
            {d.findings.map((x) => (
              <Finding key={x.id} f={x} ui={ui} />
            ))}
          </ul>
        )}
      </Section>
      <Section id="c03-specs" title={ui.sections.specs}>
        <dl className="c03-facts">
          {facts.map(([k, v]) => (
            <div key={k}>
              <dt>{k}</dt>
              <dd>{v}</dd>
            </div>
          ))}
        </dl>
      </Section>
      <Section id="c03-runners" title={ui.sections.runners}>
        {d.runners.length === 0 ? (
          <p className="c03-hint">{ui.empty.runners}</p>
        ) : (
          <RunnerTable runners={d.runners} jobs={data.jobs} ui={ui} />
        )}
      </Section>
      <Section id="c03-recent" title={ui.sections.recentJobs}>
        {d.recentJobs.length === 0 ? (
          <p className="c03-hint">{ui.empty.jobs}</p>
        ) : (
          <JobTable jobs={d.recentJobs} ui={ui} />
        )}
      </Section>
      <Section id="c03-caches" title={ui.sections.caches}>
        {d.caches.length === 0 ? (
          <p className="c03-hint">{ui.empty.caches}</p>
        ) : (
          <CacheTable caches={d.caches} ui={ui} />
        )}
      </Section>
    </>
  );
}

function Jobs({ data, ui }: P) {
  const states = ['failed', 'running', 'queued', 'succeeded', 'cancelled'] as const;
  return (
    <>
      <p className="c03-hint">{ui.hints.jobsIntro}</p>
      <ul className="c03-legend">
        {states.map((s) => {
          const of = data.jobs.filter((j) => j.state === s);
          const sample = of[0];
          return (
            <li key={s}>
              <St tone={sample ? jobTone(sample) : 'wait'}>{ui.jobState[s]}</St>{' '}
              {of.length}
            </li>
          );
        })}
      </ul>
      {data.jobs.length === 0 ? (
        <p className="c03-hint">{ui.empty.jobs}</p>
      ) : (
        <JobTable jobs={data.jobs} ui={ui} />
      )}
    </>
  );
}

function Repositories({ data, ui }: P) {
  const c = ui.columns;
  return (
    <>
      <p className="c03-hint">{ui.hints.repositoriesIntro}</p>
      {data.repositories.length === 0 ? (
        <p className="c03-hint">{ui.empty.repositories}</p>
      ) : (
        <table className="c03-table">
          <thead>
            <tr>
              <th scope="col">{c.repository}</th>
              <th scope="col">{c.pool}</th>
              <th scope="col">{c.variables}</th>
              <th scope="col">{c.labels}</th>
              <th scope="col">{c.parallelLimit}</th>
              <th scope="col">{c.priority}</th>
              <th scope="col" className="c03-num">
                {c.jobsToday}
              </th>
              <th scope="col" className="c03-num">
                {c.medianWait}
              </th>
              <th scope="col" className="c03-num">
                {c.medianRun}
              </th>
            </tr>
          </thead>
          <tbody>
            {data.repositories.map((r) => (
              <tr key={r.id} data-tone={repoTone(r)}>
                <th scope="row" data-label={c.repository}>
                  {r.fullName}
                </th>
                <td data-label={c.pool}>
                  <St tone={r.poolOn ? 'done' : 'wait'}>
                    {r.poolOn ? ui.poolOn : ui.poolOff}
                  </St>
                  <button type="button" className="c03-btn c03-btn--quiet">
                    {r.poolOn ? ui.actions.turnOff : ui.actions.turnOn}
                  </button>
                </td>
                <td data-label={c.variables}>
                  {r.variables === 'set' ? (
                    <span className="c03-dim">{ui.variables.set}</span>
                  ) : (
                    <St tone={r.variables === 'missing' ? 'needs' : 'note'}>
                      {ui.variables[r.variables]}
                    </St>
                  )}
                </td>
                <td data-label={c.labels} className="c03-dim">
                  {r.labels.join(', ')}
                </td>
                <td data-label={c.parallelLimit} className="c03-dim">
                  {r.parallelLimit === null ? ui.noLimit : r.parallelLimit}
                </td>
                <td data-label={c.priority} className="c03-dim">
                  {ui.priority[r.priority]}
                </td>
                <td data-label={c.jobsToday} className="c03-num">
                  {r.jobsToday}
                </td>
                <td data-label={c.medianWait} className="c03-num">
                  {fmt.duration(r.medianWait)}
                </td>
                <td data-label={c.medianRun} className="c03-num">
                  {fmt.duration(r.medianRun)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </>
  );
}

const progTone = {
  done: 'done',
  active: 'run',
  later: 'wait',
  failed: 'problem',
} as const;

function AddMachine({ data, ui, wizardState, wizardHref, href }: P) {
  const w = data.wizard;
  const st = w.states[wizardState];
  const w2 = ui.wizardWords;
  const asking = st.current <= 1 || st.current === 3;
  const running = st.id === 'running';
  const doneTone: Tone =
    st.id === 'failed' ? 'problem' : st.id === 'done' ? 'done' : 'run';
  return (
    <>
      <nav aria-label={w2.stateLabel} className="c03-tabs">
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
      <Section id="c03-steps" title={w2.steps}>
        <ol className="c03-steps">
          {w.steps.map((s, i) => {
            const tone: Tone =
              i < st.current
                ? 'done'
                : i === st.current
                  ? st.id === 'failed'
                    ? 'problem'
                    : st.id === 'done'
                      ? 'done'
                      : 'run'
                  : 'wait';
            return (
              <li
                key={s.id}
                data-tone={tone}
                data-now={i === st.current ? '' : undefined}
                aria-current={i === st.current ? 'step' : undefined}
              >
                <span aria-hidden="true" className="c03-g">
                  {i === st.current ? '›' : GLYPH[tone]}
                </span>
                <span className="c03-steps__name">{s.name}</span>
                <span className="c03-sub">{s.line}</span>
              </li>
            );
          })}
        </ol>
      </Section>
      <div
        className="c03-state"
        data-tone={doneTone === 'problem' ? 'problem' : undefined}
      >
        <St tone={doneTone}>{w.steps[st.current]?.name}</St>
        <p className="c03-state__line">{st.line}</p>
      </div>
      {asking ? (
        <div className="c03-form">
          <fieldset>
            <legend>{w2.system}</legend>
            {w.systems.map((s, i) => (
              <label key={s.id} className="c03-choice">
                <input type="radio" name="c03-system" defaultChecked={i === 0} />
                <span>{s.label}</span>
              </label>
            ))}
          </fieldset>
          <fieldset>
            <legend>{w2.how}</legend>
            {w.methods.map((m, i) => (
              <label key={m.id} className="c03-choice">
                <input type="radio" name="c03-how" defaultChecked={i === 0} />
                <span>{m.label}</span>
              </label>
            ))}
          </fieldset>
          <Section id="c03-cmd" title={w2.command}>
            <pre className="c03-pre">{w.joinCommand.linux}</pre>
            <p className="c03-hint">
              {w2.oneTimeCode}: <code>{w.oneTimeCode}</code>. {w.codeLine}
            </p>
          </Section>
        </div>
      ) : null}
      <Section id="c03-live" title={w2.live}>
        <ol className="c03-prog">
          {st.progress.map((p) => (
            <li key={p.name} data-tone={progTone[p.status]}>
              <St tone={progTone[p.status]}>{p.name}</St>
              <span className="c03-sub">{p.status}</span>
            </li>
          ))}
        </ol>
      </Section>
      <div className="c03-actions">
        {st.id === 'done' ? (
          <Link className="c03-btn c03-btn--primary" to={href('machines')}>
            {st.primary}
          </Link>
        ) : (
          <button
            type="button"
            className="c03-btn c03-btn--primary"
            disabled={running}
            aria-busy={running ? 'true' : undefined}
          >
            {st.primary}
          </button>
        )}
        {st.stop ? (
          <button type="button" className="c03-btn">
            {st.stop}
          </button>
        ) : null}
      </div>
    </>
  );
}

export default function C03(props: ConceptProps): ReactElement {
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
  const alerts = data.needsYou.length;
  return (
    <div className="c03-frame">
      <header className="c03-top">
        <p className="c03-brand">
          <span aria-hidden="true">›</span> {ui.product}
        </p>
        <nav aria-label={ui.product} className="c03-menu">
          <ul>
            {screens.map((s) => (
              <li key={s.id}>
                <Link to={href(s.id)} aria-current={s.id === screen ? 'page' : undefined}>
                  <span aria-hidden="true" className="c03-menu__mark">
                    {s.id === screen ? '›' : ''}
                  </span>
                  {ui.screens[s.id]}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <p className="c03-top__note">
          <St tone={alerts > 0 ? 'needs' : 'done'}>
            {ui.sections.needsYou} {alerts}
          </St>
        </p>
      </header>
      <main id="screen" tabIndex={-1} className="c03-main">
        <h1>{ui.headings[screen]}</h1>
        {body[screen]}
        <footer className="c03-foot">
          {ui.asOfLabel} {data.asOf}
        </footer>
      </main>
    </div>
  );
}

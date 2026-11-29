// Concept 06, Needs-You First (look and layout). Every page opens with an action queue: what needs you, one line
// each with its one action. Everything healthy sits quiet below it, in neutral colour, folded where it can be.
// Amber and red live only in the queue. All words come from ConceptProps (data.ts).
import { useEffect, useRef, useState } from 'react';
import type { CSSProperties, ReactElement, ReactNode } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import './style.css';
import { fmt } from '../../data.ts';
import type {
  DemoData,
  Job,
  JobState,
  Machine,
  MachineState,
  Severity,
  Ui,
  WizardStateId,
} from '../../data.ts';
import type { ConceptProps, ScreenId } from '../../screens.ts';

// ------------------------------------------------------------------------------------------------ glyphs

const SEV_GLYPH: Record<Severity, string> = { problem: '✕', 'needs-you': '▲', note: '◆' };
const JOB_GLYPH: Record<JobState, string> = {
  queued: '◌',
  running: '▶',
  succeeded: '●',
  failed: '✕',
  cancelled: '○',
};
const MACHINE_GLYPH: Record<MachineState, string> = {
  online: '●',
  busy: '◐',
  drained: '‖',
  offline: '○',
};
const SEV_ORDER: Record<Severity, number> = { problem: 0, 'needs-you': 1, note: 2 };

type Ctx = Pick<
  ConceptProps,
  'data' | 'ui' | 'go' | 'href' | 'wizardState' | 'wizardHref' | 'screens' | 'screen'
>;

// ------------------------------------------------------------------------------------------------ the queue

type Run =
  { kind: 'done' } | { kind: 'go'; screen: ScreenId } | { kind: 'focus'; target: string };

interface QItem {
  id: string;
  tone: Severity;
  title: string;
  text: string;
  action: string;
  run: Run;
}

const bySeverity = (a: QItem, b: QItem) => SEV_ORDER[a.tone] - SEV_ORDER[b.tone];

/** The queue of one screen: only what a person must act on, worst first. */
function queueFor(
  screen: ScreenId,
  data: DemoData,
  ui: Ui,
  wizardState: WizardStateId,
): QItem[] {
  const f = (id: string, run: Run): QItem => {
    const x = data.findings.find((y) => y.id === id)!;
    return {
      id: x.id,
      tone: x.severity,
      title: x.title,
      text: x.text,
      action: x.fix,
      run,
    };
  };
  const drained = data.machines
    .filter((m) => m.state === 'drained')
    .map((m): QItem => ({
      id: `drained-${m.id}`,
      tone: 'needs-you',
      title: m.name,
      text: ui.machineState.drained,
      action: ui.actions.resume,
      run: { kind: 'done' },
    }));
  let items: QItem[] = [];
  if (screen === 'overview') {
    items = [
      f('f-load', { kind: 'done' }),
      f('f-offline', { kind: 'go', screen: 'machines' }),
      f('f-label', { kind: 'go', screen: 'repositories' }),
    ];
  } else if (screen === 'machines') {
    items = [
      f('f-load', { kind: 'done' }),
      f('f-offline', { kind: 'focus', target: 'm-linux-3' }),
      ...drained,
    ];
  } else if (screen === 'machine') {
    items = data.machineDetail.findings.map((x) => f(x.id, { kind: 'done' }));
  } else if (screen === 'jobs') {
    const failed = data.jobs
      .filter((j) => j.state === 'failed')
      .map((j): QItem => ({
        id: j.id,
        tone: 'problem',
        title: `${j.workflow} / ${j.name}`,
        text: `${j.repository}, ${j.branch}`,
        action: ui.actions.tryAgain,
        run: { kind: 'done' },
      }));
    const stuck = data.jobs
      .filter(
        (j) =>
          j.state === 'queued' &&
          (j.waitReason === 'no_runner_with_labels' ||
            j.waitReason === 'machine_drained'),
      )
      .map((j): QItem => ({
        id: j.id,
        tone: 'needs-you',
        title: `${j.workflow} / ${j.name}`,
        text: `${j.repository}, ${ui.waitReason[j.waitReason!]}`,
        action: ui.actions.open,
        run: {
          kind: 'go',
          screen: j.waitReason === 'machine_drained' ? 'machines' : 'repositories',
        },
      }));
    items = [...failed, ...stuck];
  } else if (screen === 'repositories') {
    const infra = f('f-label', { kind: 'focus', target: 'r-infra' });
    const differs = data.repositories
      .filter((r) => r.variables === 'differs')
      .map((r): QItem => ({
        id: `v-${r.id}`,
        tone: 'needs-you',
        title: r.fullName,
        text: ui.variables.differs,
        action: ui.actions.open,
        run: { kind: 'focus', target: r.id },
      }));
    const off = data.repositories
      .filter((r) => !r.poolOn)
      .map((r): QItem => ({
        id: `off-${r.id}`,
        tone: 'note',
        title: r.fullName,
        text: `${ui.columns.pool}: ${ui.poolOff}`,
        action: ui.actions.turnOn,
        run: { kind: 'done' },
      }));
    items = [infra, ...differs, ...off];
  } else if (wizardState === 'failed') {
    const st = data.wizard.states.failed;
    items = [
      {
        id: 'w-failed',
        tone: 'problem',
        title: st.progress[0]!.name,
        text: st.line,
        action: st.primary,
        run: { kind: 'go', screen: 'add-machine' },
      },
    ];
  }
  return items.sort(bySeverity);
}

function Queue({
  items,
  ctx,
  onRun,
}: {
  items: QItem[];
  ctx: Ctx;
  onRun: (item: QItem) => void;
}) {
  const { ui, data } = ctx;
  const [leaving, setLeaving] = useState<ReadonlySet<string>>(new Set());
  const [gone, setGone] = useState<ReadonlySet<string>>(new Set());
  const itemsRef = useRef<QItem[]>(items);
  const shown = items.filter((i) => !gone.has(i.id));
  itemsRef.current = shown;

  const act = (item: QItem) => {
    if (item.run.kind === 'done') {
      setLeaving((s) => new Set(s).add(item.id));
      window.setTimeout(() => {
        setGone((s) => new Set(s).add(item.id));
        onRun(item);
      }, 150);
    } else onRun(item);
  };

  // Quick keys: Alt+1 to Alt+9 run the item of that number. Plain digits belong to the review bar.
  const actRef = useRef(act);
  actRef.current = act;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!e.altKey || e.ctrlKey || e.metaKey) return;
      const m = /^Digit([1-9])$/.exec(e.code);
      if (!m) return;
      const item = itemsRef.current[Number(m[1]) - 1];
      if (item) {
        e.preventDefault();
        actRef.current(item);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const cls = shown.length === 0 ? 'c06-band c06-band--empty' : 'c06-band';
  return (
    <section className={cls} aria-labelledby="c06-queue">
      <h2 id="c06-queue" className="c06-band__title">
        <span className="c06-band__count" aria-hidden="true">
          {shown.length}
        </span>
        <span>{ui.sections.needsYou}</span>
        {shown.length > 0 ? <span className="kit-sr">{shown.length}</span> : null}
      </h2>
      {shown.length === 0 ? (
        <p className="c06-band__empty" role="status">
          <span className="c06-band__ok" aria-hidden="true">
            ●
          </span>
          <span>{ui.empty.needsYou}</span>
          <span className="c06-muted">
            {ui.asOfLabel} {data.asOf}
          </span>
        </p>
      ) : (
        <ol className="c06-band__list">
          {shown.map((item, i) => (
            <li
              key={item.id}
              className={`c06-item c06-item--${item.tone}${
                leaving.has(item.id) ? ' is-leaving' : ''
              }`}
            >
              <span className="c06-item__tone">
                <span className="c06-item__glyph" aria-hidden="true">
                  {SEV_GLYPH[item.tone]}
                </span>
                <span>{ui.severity[item.tone]}</span>
              </span>
              <span className="c06-item__body">
                <strong className="c06-item__title">{item.title}</strong>
                <span className="c06-item__text">{item.text}</span>
              </span>
              <button
                type="button"
                className="c06-btn c06-btn--primary c06-item__act"
                aria-keyshortcuts={i < 9 ? `Alt+${i + 1}` : undefined}
                onClick={() => act(item)}
              >
                {i < 9 ? (
                  <span className="c06-key" aria-hidden="true">
                    {`[${i + 1}]`}
                  </span>
                ) : null}
                {item.action}
              </button>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

// ------------------------------------------------------------------------------------------------ quiet parts

function Counts({ tiles }: { tiles: [string, string][] }) {
  return (
    <dl className="c06-counts">
      {tiles.map(([k, v]) => (
        <div key={k} className="c06-counts__cell">
          <dd>{v}</dd>
          <dt>{k}</dt>
        </div>
      ))}
    </dl>
  );
}

function Fold({
  title,
  count,
  open,
  children,
}: {
  title: string;
  count?: number;
  open?: boolean;
  children: ReactNode;
}) {
  return (
    <details className="c06-fold" open={open}>
      <summary className="c06-fold__sum">
        <span className="c06-fold__caret" aria-hidden="true" />
        <span className="c06-fold__title">{title}</span>
        {count === undefined ? null : <span className="c06-fold__n">{count}</span>}
      </summary>
      <div className="c06-fold__body">{children}</div>
    </details>
  );
}

function Meter({ value, budget }: { value: number; budget?: number }) {
  const style = { '--v': `${value}%`, '--b': `${budget ?? 0}%` } as CSSProperties;
  return (
    <span
      className={`c06-meter${budget === undefined ? '' : ' c06-meter--budget'}`}
      style={style}
      aria-hidden="true"
    />
  );
}

function JobState_({ j, ui }: { j: Job; ui: Ui }) {
  return (
    <span className="c06-state">
      <span
        className={`c06-glyph${j.state === 'running' ? ' c06-glyph--live' : ''}`}
        aria-hidden="true"
      >
        {JOB_GLYPH[j.state]}
      </span>
      <span>
        {ui.jobState[j.state]}
        {j.state === 'running' && j.progress !== null
          ? ` ${fmt.percent(j.progress)}`
          : ''}
        {j.waitReason ? `, ${ui.waitShort[j.waitReason]}` : ''}
      </span>
      {j.state === 'running' && j.progress !== null ? <Meter value={j.progress} /> : null}
    </span>
  );
}

function JobTable({ jobs, ui }: { jobs: readonly Job[]; ui: Ui }) {
  const c = ui.columns;
  return (
    <table className="c06-table">
      <thead>
        <tr>
          <th scope="col">{c.job}</th>
          <th scope="col">{c.repository}</th>
          <th scope="col">{c.status}</th>
          <th scope="col">{c.machine}</th>
          <th scope="col">{c.waited}</th>
          <th scope="col">{c.ran}</th>
        </tr>
      </thead>
      <tbody>
        {jobs.map((j) => (
          <tr key={j.id}>
            <th scope="row">
              {j.workflow} / {j.name}
            </th>
            <td data-label={c.repository}>{j.repository}</td>
            <td data-label={c.status}>
              <JobState_ j={j} ui={ui} />
            </td>
            <td data-label={c.machine}>{j.machine ?? ui.noMachine}</td>
            <td data-label={c.waited} className="c06-num">
              {fmt.duration(j.waited)}
            </td>
            <td data-label={c.ran} className="c06-num">
              {j.ran === null ? '' : fmt.duration(j.ran)}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function MachineState_({ m, ui }: { m: Machine; ui: Ui }) {
  return (
    <span className="c06-state">
      <span className="c06-glyph" aria-hidden="true">
        {MACHINE_GLYPH[m.state]}
      </span>
      <span>{ui.machineState[m.state]}</span>
    </span>
  );
}

function MachineTable({
  machines,
  ui,
  href,
}: {
  machines: readonly Machine[];
  ui: Ui;
  href: Ctx['href'];
}) {
  const c = ui.columns;
  return (
    <table className="c06-table">
      <thead>
        <tr>
          <th scope="col">{c.machine}</th>
          <th scope="col">{c.system}</th>
          <th scope="col">{c.cpu}</th>
          <th scope="col">{c.memory}</th>
          <th scope="col">{c.load}</th>
          <th scope="col">{c.slots}</th>
          <th scope="col">{c.state}</th>
        </tr>
      </thead>
      <tbody>
        {machines.map((m) => (
          <tr key={m.id}>
            <th scope="row">
              <Link id={`c06-${m.id}`} to={href('machine')} className="c06-link">
                {m.name}
              </Link>
            </th>
            <td data-label={c.system}>{ui.os[m.os]}</td>
            <td data-label={c.cpu}>{m.cpu}</td>
            <td data-label={c.memory} className="c06-num">
              {m.memoryGb} GB
            </td>
            <td data-label={c.load}>
              <span className="c06-load">
                <span className="c06-num">
                  {fmt.percent(m.load)} / {fmt.percent(m.loadBudget)}
                </span>
                <Meter value={m.load} budget={m.loadBudget} />
                {m.overBudget ? (
                  <span>
                    <span aria-hidden="true">▲ </span>
                    {ui.overBudget}
                  </span>
                ) : null}
              </span>
            </td>
            <td data-label={c.slots} className="c06-num">
              {m.slotsUsed} / {m.slotsTotal}
            </td>
            <td data-label={c.state}>
              <MachineState_ m={m} ui={ui} />
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

// ------------------------------------------------------------------------------------------------ screens

function Overview({ data, ui, href }: Ctx) {
  const s = data.summary;
  const t = ui.tiles;
  const running = data.jobs.filter((j) => j.state === 'running');
  const queued = data.jobs.filter((j) => j.state === 'queued');
  const failed = data.jobs.filter((j) => j.state === 'failed').length;
  return (
    <>
      <Counts
        tiles={[
          [t.machinesOnline, `${s.machinesOnline} / ${s.machinesTotal}`],
          [t.slotsBusy, `${s.slotsBusy} / ${s.slotsTotal}`],
          [t.queue, String(s.queueLength)],
          [t.jobsToday, fmt.num(s.jobsToday)],
          [t.minutesSaved, fmt.num(s.minutesSaved)],
          [t.moneySaved, fmt.money(s.savedCents)],
        ]}
      />
      <div className="c06-stack">
        <Fold title={ui.sections.nextToStart} count={queued.length} open>
          <p className="c06-hint">{ui.hints.nextToStart}</p>
          {queued.length === 0 ? (
            <p>{ui.empty.queue}</p>
          ) : (
            <JobTable jobs={queued} ui={ui} />
          )}
        </Fold>
        <Fold title={ui.sections.running} count={running.length}>
          <JobTable jobs={running} ui={ui} />
        </Fold>
        <Fold title={ui.sections.machines} count={data.machines.length}>
          <MachineTable machines={data.machines} ui={ui} href={href} />
        </Fold>
        <p className="c06-jump">
          <Link to={href('jobs')} className="c06-link">
            {ui.jobState.failed} {failed}
          </Link>
          <Link to={href('jobs')} className="c06-link">
            {ui.actions.seeAll}
          </Link>
        </p>
      </div>
    </>
  );
}

function Machines({ data, ui, href }: Ctx) {
  const s = data.summary;
  const t = ui.tiles;
  return (
    <>
      <p className="c06-hint">{ui.hints.machinesIntro}</p>
      <Counts
        tiles={[
          [t.machinesOnline, `${s.machinesOnline} / ${s.machinesTotal}`],
          [t.slotsBusy, `${s.slotsBusy} / ${s.slotsTotal}`],
        ]}
      />
      <div className="c06-stack">
        {data.machines.length === 0 ? (
          <p>{ui.empty.machines}</p>
        ) : (
          <MachineTable machines={data.machines} ui={ui} href={href} />
        )}
        <p className="c06-jump">
          <Link to={href('add-machine')} className="c06-btn">
            {ui.actions.addMachine}
          </Link>
        </p>
      </div>
    </>
  );
}

function MachineScreen({ data, ui }: Ctx) {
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
    [f.diskFree, `${d.diskFreeGb} GB`],
    [f.agent, d.agentVersion],
    [f.uptime, d.uptime],
    [f.lastSeen, m.lastSeen],
  ];
  const jobOf = (id: string | null) => data.jobs.find((j) => j.id === id);
  const [wiped, setWiped] = useState<ReadonlySet<string>>(new Set());
  const [stopped, setStopped] = useState(false);
  return (
    <>
      <p className="c06-lede">
        <MachineState_ m={m} ui={ui} />
        <span className="c06-muted">{m.name}</span>
      </p>
      <Counts
        tiles={[
          [f.load, `${fmt.percent(m.load)}`],
          [f.loadBudget, fmt.percent(m.loadBudget)],
          [f.slots, `${m.slotsUsed} / ${m.slotsTotal}`],
          [f.diskFree, `${d.diskFreeGb} GB`],
        ]}
      />
      <p className="c06-stop">
        <button
          type="button"
          className="c06-btn"
          disabled={stopped}
          aria-busy={stopped}
          onClick={() => setStopped(true)}
        >
          {stopped ? ui.busy.stopping : ui.actions.stopNewJobs}
        </button>
        <span className="c06-hint">{ui.hints.stopNewJobs}</span>
      </p>
      <div className="c06-stack">
        <Fold title={ui.sections.specs} open>
          <dl className="c06-facts">
            {facts.map(([k, v]) => (
              <div key={k}>
                <dt>{k}</dt>
                <dd>{v}</dd>
              </div>
            ))}
          </dl>
        </Fold>
        <Fold title={ui.sections.runners} count={d.runners.length}>
          {d.runners.length === 0 ? (
            <p>{ui.empty.runners}</p>
          ) : (
            <table className="c06-table">
              <thead>
                <tr>
                  <th scope="col">{c.runner}</th>
                  <th scope="col">{c.backend}</th>
                  <th scope="col">{c.kind}</th>
                  <th scope="col">{c.labels}</th>
                  <th scope="col">{c.currentJob}</th>
                  <th scope="col">{c.age}</th>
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
                      <td data-label={c.labels}>{r.labels.join(', ')}</td>
                      <td data-label={c.currentJob}>
                        {j ? `${j.workflow} / ${j.name}` : ui.idle}
                      </td>
                      <td data-label={c.age} className="c06-num">
                        {fmt.duration(r.ageSeconds)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </Fold>
        <Fold title={ui.sections.recentJobs} count={d.recentJobs.length}>
          {d.recentJobs.length === 0 ? (
            <p>{ui.empty.jobs}</p>
          ) : (
            <JobTable jobs={d.recentJobs} ui={ui} />
          )}
        </Fold>
        <Fold title={ui.sections.caches} count={d.caches.length}>
          {d.caches.length === 0 ? (
            <p>{ui.empty.caches}</p>
          ) : (
            <table className="c06-table">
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
                {d.caches.map((k) => {
                  const done = wiped.has(k.id);
                  return (
                    <tr key={k.id}>
                      <th scope="row">{k.name}</th>
                      <td data-label={c.size} className="c06-num">
                        {done ? fmt.gb(0) : fmt.gb(k.sizeGb)}
                        {k.capGb === null ? `, ${ui.noCap}` : ` / ${fmt.gb(k.capGb)}`}
                      </td>
                      <td data-label={c.lastWiped}>
                        {done ? data.asOf : (k.lastWiped ?? ui.never)}
                      </td>
                      <td>
                        <button
                          type="button"
                          className="c06-btn c06-btn--small"
                          disabled={done}
                          onClick={() => setWiped((s) => new Set(s).add(k.id))}
                        >
                          {done ? ui.busy.wiping : ui.actions.wipe}
                          <span className="kit-sr"> {k.name}</span>
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </Fold>
      </div>
    </>
  );
}

const JOB_ORDER: JobState[] = ['running', 'queued', 'failed', 'succeeded', 'cancelled'];

function Jobs({ data, ui }: Ctx) {
  return (
    <>
      <p className="c06-hint">{ui.hints.jobsIntro}</p>
      <Counts
        tiles={JOB_ORDER.map((s): [string, string] => [
          `${JOB_GLYPH[s]} ${ui.jobState[s]}`,
          String(data.jobs.filter((j) => j.state === s).length),
        ])}
      />
      <div className="c06-stack">
        {data.jobs.length === 0 ? <p>{ui.empty.jobs}</p> : null}
        {JOB_ORDER.map((s) => {
          const own = data.jobs.filter((j) => j.state === s);
          return (
            <Fold
              key={s}
              title={ui.jobState[s]}
              count={own.length}
              open={s === 'running' || s === 'queued'}
            >
              <JobTable jobs={own} ui={ui} />
            </Fold>
          );
        })}
      </div>
    </>
  );
}

function Repositories({ data, ui }: Ctx) {
  const c = ui.columns;
  const [flipped, setFlipped] = useState<ReadonlySet<string>>(new Set());
  const isOn = (id: string, on: boolean) => (flipped.has(id) ? !on : on);
  const on = data.repositories.filter((r) => isOn(r.id, r.poolOn)).length;
  return (
    <>
      <p className="c06-hint">{ui.hints.repositoriesIntro}</p>
      <Counts
        tiles={[
          [`● ${ui.poolOn}`, String(on)],
          [`○ ${ui.poolOff}`, String(data.repositories.length - on)],
          [c.jobsToday, fmt.num(data.repositories.reduce((n, r) => n + r.jobsToday, 0))],
        ]}
      />
      <div className="c06-stack">
        {data.repositories.length === 0 ? (
          <p>{ui.empty.repositories}</p>
        ) : (
          <table className="c06-table c06-table--repos">
            <thead>
              <tr>
                <th scope="col">{c.repository}</th>
                <th scope="col">{c.pool}</th>
                <th scope="col">{c.labels}</th>
                <th scope="col">{c.parallelLimit}</th>
                <th scope="col">{c.priority}</th>
                <th scope="col">{c.variables}</th>
                <th scope="col">{c.jobsToday}</th>
                <th scope="col">{c.medianWait}</th>
                <th scope="col">{c.medianRun}</th>
              </tr>
            </thead>
            <tbody>
              {data.repositories.map((r) => {
                const poolOn = isOn(r.id, r.poolOn);
                return (
                  <tr key={r.id}>
                    <th scope="row">
                      <span id={`c06-${r.id}`} tabIndex={-1} className="c06-anchor">
                        {r.fullName}
                      </span>
                    </th>
                    <td data-label={c.pool}>
                      <span className="c06-state">
                        <span className="c06-glyph" aria-hidden="true">
                          {poolOn ? '●' : '○'}
                        </span>
                        <span>{poolOn ? ui.poolOn : ui.poolOff}</span>
                        <button
                          type="button"
                          className="c06-btn c06-btn--small"
                          onClick={() =>
                            setFlipped((s) => {
                              const n = new Set(s);
                              if (n.has(r.id)) n.delete(r.id);
                              else n.add(r.id);
                              return n;
                            })
                          }
                        >
                          {poolOn ? ui.actions.turnOff : ui.actions.turnOn}
                          <span className="kit-sr"> {r.fullName}</span>
                        </button>
                      </span>
                    </td>
                    <td data-label={c.labels}>{r.labels.join(', ')}</td>
                    <td data-label={c.parallelLimit} className="c06-num">
                      {r.parallelLimit === null ? ui.noLimit : r.parallelLimit}
                    </td>
                    <td data-label={c.priority}>{ui.priority[r.priority]}</td>
                    <td data-label={c.variables}>
                      {r.variables === 'set' ? '' : <span aria-hidden="true">▲ </span>}
                      {ui.variables[r.variables]}
                    </td>
                    <td data-label={c.jobsToday} className="c06-num">
                      {r.jobsToday}
                    </td>
                    <td data-label={c.medianWait} className="c06-num">
                      {fmt.duration(r.medianWait)}
                    </td>
                    <td data-label={c.medianRun} className="c06-num">
                      {fmt.duration(r.medianRun)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </>
  );
}

function AddMachine({ data, ui, wizardState, wizardHref, go }: Ctx) {
  const w = data.wizard;
  const st = w.states[wizardState];
  const w2 = ui.wizardWords;
  const navigate = useNavigate();
  const inputs = st.current <= 1;
  const showCommand = st.current === 3;
  const stateKeys = Object.keys(w.states) as WizardStateId[];
  const running = st.id === 'running';
  const onPrimary = () => {
    if (st.id === 'first-run') navigate(wizardHref('running'));
    else if (st.id === 'done') go('machines');
    else if (st.id === 'failed') navigate(wizardHref('first-run'));
  };
  return (
    <>
      <nav className="c06-shown" aria-label={w2.stateLabel}>
        <span className="c06-muted">{w2.stateLabel}</span>
        <ul>
          {stateKeys.map((k) => (
            <li key={k}>
              <Link
                to={wizardHref(k)}
                className="c06-chip"
                aria-current={k === wizardState ? 'true' : undefined}
              >
                {w.states[k].label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
      <div className="c06-stack c06-wizard">
        <section aria-labelledby="c06-steps" className="c06-steps">
          <h2 id="c06-steps" className="c06-sub">
            {w2.steps}
          </h2>
          <ol>
            {w.steps.map((s, i) => {
              const status =
                i < st.current ? 'done' : i === st.current ? 'current' : 'later';
              const failedHere = st.id === 'failed' && i === st.current;
              return (
                <li
                  key={s.id}
                  className={`c06-step c06-step--${status}`}
                  aria-current={i === st.current ? 'step' : undefined}
                >
                  <span className="c06-step__glyph" aria-hidden="true">
                    {failedHere
                      ? '✕'
                      : status === 'done'
                        ? '●'
                        : status === 'current'
                          ? '▶'
                          : '○'}
                  </span>
                  <span className="c06-step__name">{s.name}</span>
                  <span className="c06-step__line">{s.line}</span>
                </li>
              );
            })}
          </ol>
        </section>
        <section aria-labelledby="c06-now" className="c06-now">
          <h2 id="c06-now" className="c06-sub">
            {w.steps[st.current]!.name}
          </h2>
          <p className="c06-lede2">{st.line}</p>
          {inputs ? (
            <div className="c06-fields">
              <fieldset className="c06-fieldset">
                <legend>{w2.system}</legend>
                {w.systems.map((s, i) => (
                  <label key={s.id} className="c06-choice">
                    <input type="radio" name="c06-system" defaultChecked={i === 0} />
                    <span>{s.label}</span>
                  </label>
                ))}
              </fieldset>
              <fieldset className="c06-fieldset">
                <legend>{w2.how}</legend>
                {w.methods.map((m, i) => (
                  <label key={m.id} className="c06-choice">
                    <input type="radio" name="c06-how" defaultChecked={i === 0} />
                    <span>{m.label}</span>
                  </label>
                ))}
              </fieldset>
            </div>
          ) : null}
          {inputs || showCommand ? (
            <div className="c06-command">
              <h3 className="c06-sub">{w2.command}</h3>
              <pre>
                <code>{w.joinCommand.linux}</code>
              </pre>
              <p className="c06-muted">
                {w2.oneTimeCode}: <code>{w.oneTimeCode}</code>. {w.codeLine}
              </p>
            </div>
          ) : null}
          <div className="c06-live">
            <h3 className="c06-sub">{w2.live}</h3>
            <ol>
              {st.progress.map((p) => (
                <li key={p.name} className={`c06-prog c06-prog--${p.status}`}>
                  <span
                    className={`c06-glyph${p.status === 'active' ? ' c06-glyph--live' : ''}`}
                    aria-hidden="true"
                  >
                    {p.status === 'done'
                      ? '●'
                      : p.status === 'active'
                        ? '▶'
                        : p.status === 'failed'
                          ? '✕'
                          : '○'}
                  </span>
                  <span>{p.name}</span>
                </li>
              ))}
            </ol>
          </div>
          <p className="c06-actions">
            {st.id !== 'failed' ? (
              <button
                type="button"
                className="c06-btn c06-btn--primary"
                disabled={running}
                aria-busy={running}
                onClick={onPrimary}
              >
                {st.primary}
              </button>
            ) : null}
            {st.stop ? (
              <button type="button" className="c06-btn">
                {st.stop}
              </button>
            ) : null}
          </p>
        </section>
      </div>
    </>
  );
}

// ------------------------------------------------------------------------------------------------ frame

function Page({ ctx }: { ctx: Ctx }) {
  const { screen, data, ui, wizardState, go } = ctx;
  const [version, setVersion] = useState(0);
  const items = queueFor(screen, data, ui, wizardState);
  const onRun = (item: QItem) => {
    if (item.run.kind === 'go') go(item.run.screen);
    else if (item.run.kind === 'focus') {
      const el = document.getElementById(`c06-${item.run.target}`);
      el?.focus();
      el?.scrollIntoView({ block: 'center' });
    } else if (item.run.kind === 'done' && screen === 'add-machine')
      setVersion((v) => v + 1);
  };
  const body: Record<ScreenId, ReactElement> = {
    overview: <Overview {...ctx} />,
    machines: <Machines {...ctx} />,
    machine: <MachineScreen {...ctx} />,
    jobs: <Jobs {...ctx} />,
    repositories: <Repositories {...ctx} />,
    'add-machine': <AddMachine {...ctx} />,
  };
  return (
    <>
      <h1 className="c06-h1">
        <span className="c06-h1__prompt" aria-hidden="true">
          &gt;
        </span>
        {ui.headings[screen]}
      </h1>
      <Queue
        key={`${screen}-${wizardState}-${version}`}
        items={items}
        ctx={ctx}
        onRun={onRun}
      />
      <div className="c06-rest">{body[screen]}</div>
    </>
  );
}

export default function C06(props: ConceptProps) {
  const { data, ui, screen, screens, href, go, wizardState, wizardHref } = props;
  const ctx: Ctx = { data, ui, screen, screens, href, go, wizardState, wizardHref };
  return (
    <div className="c06-frame">
      <header className="c06-top">
        <span className="c06-brand">
          <span aria-hidden="true">&gt;_</span> {ui.product}
        </span>
        <span className="c06-asof">
          {ui.asOfLabel} {data.asOf}
        </span>
      </header>
      <nav className="c06-nav" aria-label={ui.product}>
        <ul>
          {screens.map((s) => (
            <li key={s.id}>
              <Link
                to={href(s.id)}
                className="c06-nav__link"
                aria-current={s.id === screen ? 'page' : undefined}
              >
                <span className="c06-nav__mark" aria-hidden="true">
                  {s.id === screen ? '›' : ''}
                </span>
                {ui.screens[s.id]}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
      <main id="screen" tabIndex={-1} className="c06-main">
        <Page key={`${screen}`} ctx={ctx} />
      </main>
    </div>
  );
}

// Concept 15 (Rack): the parts of the map: gate strip, queue lanes, racks with slot cells, the fold of a big pool,
// the details pane. All words come from ui.graph and the data; glyphs always sit next to a word.
import { Link } from 'react-router-dom';
import type { ReactNode } from 'react';
import type { Ui } from '../../data.ts';
import type { GateId, PoolGraph, ScreenId } from '../../screens.ts';
import {
  MACHINE_GLYPH,
  RUNNER_GLYPH,
  RUNNER_TONE,
  jobGlyph,
  jobTone,
  machineMark,
  shortId,
} from './glyphs.ts';
import { GATE_LIST, meter, worstOf } from './model.ts';
import type { JobView, Lane, MachineView, Snap, SystemView } from './model.ts';

export interface Ctx {
  ui: Ui;
  graph: PoolGraph;
  snap: Snap;
  sel: string | null;
  select: (id: string | null) => void;
  /** Slot id to what just happened to it (a job came in or went out). */
  fresh: ReadonlyMap<string, 'in' | 'out'>;
  tick: number;
  gate: GateId | null;
  setGate: (g: GateId | null) => void;
  lit: ReadonlySet<string>;
  focus: boolean;
  href: (s: ScreenId) => string;
}

const lit = (c: Ctx, id: string) => (c.focus && c.lit.has(id) ? 'true' : undefined);

// ---------------------------------------------------------------------------------------------- gate strip

/** The seven gates in their fixed order; each counts the jobs stopped there. Choosing one filters the lanes. */
export function GateStrip({ c }: { c: Ctx }) {
  const { ui, graph, snap } = c;
  const g = ui.graph;
  return (
    <ol className="c15-gates" aria-label={g.gatesTitle}>
      {graph.gates.order.map((gate) => {
        const n = snap.stopped[gate.id].length;
        return (
          <li key={gate.id}>
            <button
              type="button"
              className="c15-gate"
              aria-pressed={c.gate === gate.id}
              data-n={n > 0 ? 'some' : 'none'}
              title={gate.passes}
              onClick={() => c.setGate(c.gate === gate.id ? null : gate.id)}
            >
              <span className="c15-gate__no">
                {g.gateWord} {gate.id}
              </span>
              <span className="c15-gate__name">{gate.name}</span>
              <span className="c15-gate__n">
                {n > 0 ? '◷ ' : '· '}
                {n}
              </span>
            </button>
          </li>
        );
      })}
    </ol>
  );
}

// ---------------------------------------------------------------------------------------------- queue lanes

function reasonText(c: Ctx, j: JobView): string {
  const r = j.reason ? c.ui.graph.reasons[j.reason].short : '';
  return r;
}

export function JobChip({ c, j }: { c: Ctx; j: JobView }) {
  const g = c.ui.graph;
  const m = j.machine ? c.snap.machines.get(j.machine) : null;
  const dim = c.gate !== null && j.gate !== c.gate;
  return (
    <li>
      <button
        type="button"
        className="c15-job"
        data-node={j.id}
        data-tone={jobTone(j.state, j.result)}
        data-dim={dim ? 'true' : undefined}
        data-lit={lit(c, j.id)}
        aria-pressed={c.sel === j.id}
        title={`${j.name}: ${reasonText(c, j)}`}
        onClick={() => c.select(c.sel === j.id ? null : j.id)}
      >
        <span className="c15-job__head">
          <span aria-hidden="true">{jobGlyph(j.state, j.result)}</span>
          <span className="c15-job__id">{shortId(j.id)}</span>
          <span className="c15-job__name">{j.name}</span>
        </span>
        <span className="c15-job__why">
          {g.gateWord} {j.gate} · {reasonText(c, j)}
        </span>
        <span className="c15-job__to">
          {m ? `→ ${m.name} #${j.place}` : `✕ ${g.looseLabel}`}
        </span>
      </button>
    </li>
  );
}

function racksUnder(snap: Snap, lane: Lane): MachineView[] {
  const out: MachineView[] = [];
  for (const s of snap.systems)
    for (const m of s.machines)
      if (m.runners.some((r) => lane.labels.every((l) => r.labels.includes(l))))
        out.push(m);
  return out;
}

/** One lane: the label set a job asks for, its queued jobs, and the racks it feeds (or the mark that none can). */
export function LaneView({
  c,
  lane,
  cap,
}: {
  c: Ctx;
  lane: Lane;
  cap?: number | undefined;
}) {
  const g = c.ui.graph;
  const under = racksUnder(c.snap, lane);
  const shown = cap ? lane.jobs.slice(0, cap) : lane.jobs;
  const hidden = lane.jobs.length - shown.length;
  const unbacked = lane.loose.length > 0 || under.length === 0;
  return (
    <section
      className="c15-lane"
      data-unbacked={unbacked ? 'true' : undefined}
      data-node={`lane:${lane.key}`}
      aria-label={`${g.nodeKind.label} ${lane.key}`}
    >
      <header className="c15-lane__head">
        <span className="c15-lane__labels">
          {lane.labels.map((l) => (
            <code key={l} data-loose={lane.loose.includes(l) ? 'true' : undefined}>
              {l}
            </code>
          ))}
        </span>
        <span className="c15-lane__count">
          {lane.jobs.length} {g.wire.jobsTo}{' '}
          {unbacked ? `✕ ${g.looseLabel}` : `↓ ${under.length} ${g.fold.machines}`}
        </span>
      </header>
      {shown.length === 0 ? (
        <p className="c15-lane__none">· {g.noJobs}</p>
      ) : (
        <ul className="c15-lane__jobs">
          {shown.map((j) => (
            <JobChip key={j.id} c={c} j={j} />
          ))}
          {hidden > 0 ? <li className="c15-lane__more">+{hidden}</li> : null}
        </ul>
      )}
    </section>
  );
}

// ---------------------------------------------------------------------------------------------- racks

export function MachineWord({ ui, m }: { ui: Ui; m: MachineView }) {
  const g = ui.graph;
  const mark = machineMark(m);
  return (
    <span className="c15-state" data-tone={mark.tone}>
      <span aria-hidden="true">{mark.glyph}</span>{' '}
      {m.overBudget && m.state !== 'offline'
        ? g.fold.overBudget
        : g.machineState[m.state]}
      {m.battery ? ` · ${g.battery}` : ''}
    </span>
  );
}

export function LoadMeter({ ui, m }: { ui: Ui; m: MachineView }) {
  const g = ui.graph;
  const text = m.load === null ? '–' : `${m.load}%`;
  return (
    <p
      className="c15-load"
      data-over={m.overBudget ? 'true' : undefined}
      role="img"
      aria-label={`${g.facts.load} ${text}, ${g.facts.budget} ${m.budget}%`}
    >
      <span className="c15-load__label">{g.facts.load}</span>
      <code className="c15-load__bar" aria-hidden="true">
        {meter(m.load, m.budget)}
      </code>
      <span className="c15-load__n">
        {text} <small>│ {m.budget}%</small>
      </span>
    </p>
  );
}

function Cell({ c, m, s }: { c: Ctx; m: MachineView; s: MachineView['slots'][number] }) {
  const g = c.ui.graph;
  const job = s.job ? c.snap.jobs.get(s.job) : null;
  const f = c.fresh.get(s.id);
  const label = `${g.nodeKind.slot} ${s.n} ${g.slot.kind[s.kind]}: ${
    job ? `${g.slot.heldBy} ${job.name}` : g.slot.free
  }`;
  return (
    <li>
      <button
        type="button"
        className="c15-cell"
        data-node={s.id}
        data-held={job ? 'true' : 'false'}
        data-tone={job ? jobTone(job.state, job.result) : 'off'}
        data-fresh={f}
        data-lit={lit(c, s.id)}
        aria-pressed={c.sel === s.id}
        aria-label={label}
        title={job ? `${job.name} (${job.repo})` : label}
        disabled={m.state === 'offline' && !job}
        onClick={() => c.select(c.sel === s.id ? null : s.id)}
      >
        <span className="c15-cell__top">
          <span aria-hidden="true">{job ? '■' : '□'}</span> {s.n}
          <small>{g.slot.kind[s.kind]}</small>
        </span>
        <span className="c15-cell__job">{job ? shortId(job.id) : g.slot.free}</span>
        {f ? (
          <span key={`${s.id}:${c.tick}`} className="c15-tok" aria-hidden="true">
            {f === 'in' ? '▸' : jobGlyph('done', job?.result ?? 'success')}
          </span>
        ) : null}
      </button>
    </li>
  );
}

/** One machine as a rack: name and state on the head, the load against its budget, slot cells, runners on the door. */
export function Rack({
  c,
  m,
  detail,
  to,
}: {
  c: Ctx;
  m: MachineView;
  detail?: boolean;
  /** When set, the name is a link to a prototype page instead of a selection. */
  to?: string;
}) {
  const g = c.ui.graph;
  const mark = machineMark(m);
  const name = (
    <>
      <span aria-hidden="true">{mark.glyph}</span> {m.name}
    </>
  );
  return (
    <article
      className="c15-rack"
      data-node={m.id}
      data-tone={mark.tone}
      data-state={m.state}
      data-sel={c.sel === m.id ? 'true' : undefined}
      data-lit={lit(c, m.id)}
      aria-label={`${g.nodeKind.machine} ${m.name}`}
    >
      <header className="c15-rack__head">
        <h3 className="c15-rack__name">
          {to ? (
            <Link to={to}>{name}</Link>
          ) : (
            <button
              type="button"
              aria-pressed={c.sel === m.id}
              onClick={() => c.select(c.sel === m.id ? null : m.id)}
            >
              {name}
            </button>
          )}
        </h3>
        <MachineWord ui={c.ui} m={m} />
      </header>
      <LoadMeter ui={c.ui} m={m} />
      <ul
        className="c15-cells"
        aria-label={`${g.facts.slots} ${m.used}/${m.slots.length}`}
      >
        {m.slots.map((s) => (
          <Cell key={s.id} c={c} m={m} s={s} />
        ))}
      </ul>
      <p className="c15-rack__foot">
        <span>
          {g.facts.slots} {m.used}/{m.slots.length}
        </span>
        <span data-tone={m.tickets.length > 0 ? 'warn' : 'off'}>
          {m.tickets.length > 0 ? '◷' : '·'} {g.facts.tickets} {m.tickets.length}
        </span>
        {m.poolSize ? (
          <span>
            {g.facts.poolSize} {m.poolSize.cpus}·{m.poolSize.memoryGib}
          </span>
        ) : null}
      </p>
      <details className="c15-door" open={detail ? true : undefined}>
        <summary>
          {g.facts.runners} {m.runners.length}
        </summary>
        <ul>
          {m.runners.map((r) => (
            <li key={r.id} data-tone={RUNNER_TONE[r.state]}>
              <span aria-hidden="true">{RUNNER_GLYPH[r.state]}</span> {r.name}{' '}
              <small>
                {g.runnerState[r.state]}
                {r.size ? ` · ${g.size[r.size]}` : ''}
              </small>
            </li>
          ))}
        </ul>
      </details>
    </article>
  );
}

export function SystemHead({ c, sys }: { c: Ctx; sys: SystemView }) {
  const g = c.ui.graph;
  const over = sys.machines.filter((m) => m.overBudget).length;
  return (
    <h3 className="c15-sys__head">
      <span>{sys.name}</span>
      <small>
        {sys.machines.length} {g.fold.machines}
        {over > 0 ? ` · ✕ ${over} ${g.fold.overBudget}` : ''}
      </small>
    </h3>
  );
}

/** The racks of the small pool: systems, then machines, in the order of identity. */
export function RackFloor({ c }: { c: Ctx }) {
  return (
    <div className="c15-floor">
      {c.snap.systems.map((sys) => (
        <section
          key={sys.id}
          className="c15-sys"
          aria-label={sys.name}
          style={{ '--n': sys.machines.length } as React.CSSProperties}
        >
          <SystemHead c={c} sys={sys} />
          <div className="c15-racks">
            {sys.machines.map((m) => (
              <Rack key={m.id} c={c} m={m} />
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}

// ---------------------------------------------------------------------------------------------- the folded pool

const WORST_GLYPH = {
  offline: '○',
  over: '✕',
  drained: '◌',
  paused: '‖',
  ok: '✓',
} as const;
const WORST_TONE = {
  offline: 'problem',
  over: 'problem',
  drained: 'warn',
  paused: 'warn',
  ok: 'ok',
} as const;

/** A big pool: one counted node per system that carries its worst state; open it for one cell per machine. */
export function FoldFloor({
  c,
  open,
  toggle,
}: {
  c: Ctx;
  open: ReadonlySet<string>;
  toggle: (id: string) => void;
}) {
  const g = c.ui.graph;
  return (
    <div className="c15-floor">
      {c.snap.systems.map((sys) => {
        const worst = worstOf(sys.machines);
        const over = sys.machines.filter((m) => m.overBudget).length;
        const off = sys.machines.filter((m) => m.state === 'offline').length;
        const drained = sys.machines.filter((m) => m.state === 'drained').length;
        const tickets = sys.machines.reduce((n, m) => n + m.tickets.length, 0);
        const isOpen = open.has(sys.id);
        return (
          <section
            key={sys.id}
            className="c15-fold"
            data-tone={WORST_TONE[worst]}
            data-node={sys.id}
            data-lit={lit(c, sys.id)}
            aria-label={sys.name}
          >
            <h3 className="c15-fold__head">
              <button
                type="button"
                aria-expanded={isOpen}
                aria-controls={`c15-fold-${sys.id}`}
                onClick={() => toggle(sys.id)}
              >
                <span aria-hidden="true">{isOpen ? '▾' : '▸'}</span> {sys.name}{' '}
                <small>
                  {g.fold.folded}: {sys.machines.length} {g.fold.machines}
                </small>
              </button>
              <span className="c15-state" data-tone={WORST_TONE[worst]}>
                <span aria-hidden="true">{WORST_GLYPH[worst]}</span> {g.fold.worst}:{' '}
                {worst === 'over'
                  ? g.fold.overBudget
                  : worst === 'ok'
                    ? g.machineState.online
                    : g.machineState[worst]}
              </span>
            </h3>
            <p className="c15-fold__facts">
              <span data-tone={over > 0 ? 'problem' : 'off'}>
                ✕ {over} {g.fold.overBudget}
              </span>
              <span data-tone={off > 0 ? 'problem' : 'off'}>
                ○ {off} {g.machineState.offline}
              </span>
              <span data-tone={drained > 0 ? 'warn' : 'off'}>
                ◌ {drained} {g.machineState.drained}
              </span>
              <span data-tone={tickets > 0 ? 'warn' : 'off'}>
                ◷ {tickets} {g.facts.tickets}
              </span>
            </p>
            <ul id={`c15-fold-${sys.id}`} className="c15-grid" hidden={!isOpen}>
              {sys.machines.map((m) => {
                const mark = machineMark(m);
                return (
                  <li key={m.id}>
                    <button
                      type="button"
                      className="c15-mcell"
                      data-node={m.id}
                      data-tone={mark.tone}
                      data-sel={c.sel === m.id ? 'true' : undefined}
                      aria-pressed={c.sel === m.id}
                      aria-label={`${m.name}: ${m.overBudget ? g.fold.overBudget : g.machineState[m.state]}`}
                      title={`${m.name}: ${g.machineState[m.state]}, ${g.facts.slots} ${m.used}/${m.slots.length}`}
                      onClick={() => c.select(c.sel === m.id ? null : m.id)}
                    >
                      <span aria-hidden="true">{mark.glyph}</span>
                      <span className="c15-mcell__n">
                        {m.name.replace(/^[a-z-]*?-/, '')}
                      </span>
                      <span className="c15-mcell__fill" aria-hidden="true">
                        {`${m.used}/${m.slots.length}`}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}
    </div>
  );
}

// ---------------------------------------------------------------------------------------------- details pane

function Fact({ k, children }: { k: string; children: ReactNode }) {
  return (
    <div>
      <dt>{k}</dt>
      <dd>{children}</dd>
    </div>
  );
}

/** The text of the path of a job: repository, run, label, gate, machine. The words a wire would carry. */
export function pathOf(c: Ctx, j: JobView): string[] {
  const g = c.ui.graph;
  const out = [`${j.repo} · ${j.run}`, `${g.nodeKind.label} ${j.labels.join(' ')}`];
  if (j.state === 'queued' && j.gate && j.reason) {
    out.push(`${g.gateWord} ${j.gate} · ${g.reasons[j.reason].long}`);
    const m = j.machine ? c.snap.machines.get(j.machine) : null;
    out.push(m ? `${m.name} · ${g.facts.place} ${j.place}` : `✕ ${g.looseLabel}`);
  } else {
    const m = j.machine ? c.snap.machines.get(j.machine) : null;
    if (m)
      out.push(
        `${m.name}${j.slot ? ` · ${g.nodeKind.slot} ${j.slot.split('-s').pop()}` : ''}`,
      );
    out.push(g.jobState[j.state]);
  }
  return out;
}

export function Pane({
  c,
  idLabel,
  onClose,
}: {
  c: Ctx;
  idLabel: string;
  onClose: () => void;
}) {
  const g = c.ui.graph;
  const id = c.sel;
  const node = id ? c.graph.nodes.find((n) => n.id === id) : undefined;
  const bigNode = id ? c.snap.machines.get(id) : undefined;
  const open = (screen: ScreenId) => (
    <Link className="c15-btn" to={c.href(screen)}>
      {g.pane.open} →
    </Link>
  );
  let body: ReactNode = <p className="c15-pane__pick">{g.pane.pick}</p>;
  let title = g.pane.title;
  let link: ReactNode = null;

  const machine = id ? c.snap.machines.get(id) : undefined;
  const job = id ? c.snap.jobs.get(id) : undefined;
  if (machine) {
    title = `${g.nodeKind.machine} ${machine.name}`;
    link = open('machine');
    body = (
      <>
        <Rack c={c} m={machine} detail />
        {machine.tickets.length > 0 ? (
          <>
            <h4>{g.facts.tickets}</h4>
            <ol className="c15-pane__list">
              {machine.tickets.map((t) => {
                const j = c.snap.jobs.get(t);
                return j ? (
                  <li key={t}>
                    <button type="button" onClick={() => c.select(t)}>
                      {j.place}. ◷ {shortId(j.id)} {j.name}
                      <small>
                        {g.gateWord} {j.gate} ·{' '}
                        {j.reason ? g.reasons[j.reason].short : ''}
                      </small>
                    </button>
                  </li>
                ) : null;
              })}
            </ol>
          </>
        ) : null}
      </>
    );
  } else if (job) {
    title = `${g.nodeKind.job} ${shortId(job.id)}`;
    link = open('jobs');
    body = (
      <>
        <p className="c15-pane__big" data-tone={jobTone(job.state, job.result)}>
          <span aria-hidden="true">{jobGlyph(job.state, job.result)}</span> {job.name}
        </p>
        <dl className="c15-facts">
          <Fact k={g.nodeKind.repository}>{job.repo}</Fact>
          <Fact k={g.nodeKind.job}>
            {g.jobState[job.state]}
            {job.result ? ` · ${g.result[job.result]}` : ''}
          </Fact>
          <Fact k={g.facts.labels}>{job.labels.join(' ')}</Fact>
        </dl>
        <ol className="c15-path">
          {pathOf(c, job).map((p, i) => (
            <li key={i}>{p}</li>
          ))}
        </ol>
        {job.machine ? (
          <button type="button" className="c15-btn" onClick={() => c.select(job.machine)}>
            {g.nodeKind.machine} {c.snap.machines.get(job.machine)?.name}
          </button>
        ) : null}
      </>
    );
  } else if (node?.kind === 'slot') {
    const m = c.snap.machines.get(node.parent ?? '');
    const held = m?.slots.find((s) => s.id === node.id)?.job;
    const j = held ? c.snap.jobs.get(held) : undefined;
    title = `${g.nodeKind.slot} ${node.n}`;
    link = open('machine');
    body = (
      <>
        <dl className="c15-facts">
          <Fact k={g.nodeKind.machine}>{m?.name}</Fact>
          <Fact k={g.nodeKind.slot}>
            {g.slot.kind[node.slotKind]} ·{' '}
            {j ? `${g.slot.heldBy} ${j.name}` : g.slot.free}
          </Fact>
        </dl>
        {m ? (
          <button type="button" className="c15-btn" onClick={() => c.select(m.id)}>
            {g.nodeKind.machine} {m.name}
          </button>
        ) : null}
        {j ? (
          <button type="button" className="c15-btn" onClick={() => c.select(j.id)}>
            {g.nodeKind.job} {shortId(j.id)}
          </button>
        ) : null}
      </>
    );
  } else if (node?.kind === 'label') {
    title = `${g.nodeKind.label} ${node.name}`;
    link = open('repositories');
    body = (
      <dl className="c15-facts">
        <Fact k={g.carriedBy}>{node.carriedBy}</Fact>
        <Fact k={g.wantedBy}>{node.wantedBy}</Fact>
        {node.carriedBy === 0 ? <Fact k={g.nodeKind.label}>✕ {g.looseLabel}</Fact> : null}
      </dl>
    );
  } else if (node?.kind === 'repository') {
    title = `${g.nodeKind.repository} ${node.name}`;
    link = open('repositories');
    body = (
      <dl className="c15-facts">
        <Fact k={g.routing[node.routing]}>
          {node.poolOn ? c.ui.poolOn : c.ui.poolOff}
        </Fact>
        <Fact k={g.fold.jobs}>
          {
            [...c.snap.jobs.values()].filter(
              (j) => j.repoId === node.id && j.state === 'queued',
            ).length
          }{' '}
          · {g.jobState.queued}
        </Fact>
      </dl>
    );
  } else if (node?.kind === 'system') {
    const sys = c.snap.systems.find((s) => s.id === node.id);
    title = `${g.nodeKind.system} ${node.name}`;
    link = open('machines');
    body = (
      <dl className="c15-facts">
        <Fact k={g.fold.machines}>{sys?.machines.length ?? 0}</Fact>
        <Fact k={g.fold.overBudget}>
          {sys?.machines.filter((m) => m.overBudget).length ?? 0}
        </Fact>
      </dl>
    );
  } else if (node?.kind === 'runner') {
    title = `${g.nodeKind.runner} ${node.name}`;
    link = open('machines');
    body = (
      <dl className="c15-facts">
        <Fact k={g.nodeKind.runner}>
          <span aria-hidden="true">{RUNNER_GLYPH[node.state]}</span>{' '}
          {g.runnerState[node.state]}
          {node.size ? ` · ${g.size[node.size]}` : ''}
        </Fact>
        <Fact k={g.facts.labels}>{node.labels.join(' ')}</Fact>
      </dl>
    );
  }
  void bigNode;
  void MACHINE_GLYPH;
  return (
    <aside
      className="c15-pane"
      aria-label={g.pane.title}
      data-open={id ? 'true' : 'false'}
    >
      <header className="c15-pane__head">
        <h2 id={idLabel}>{title}</h2>
        <button type="button" className="c15-btn" onClick={onClose}>
          ✕ {g.pane.close}
        </button>
      </header>
      <div className="c15-pane__body">{body}</div>
      {link ? <footer className="c15-pane__foot">{link}</footer> : null}
    </aside>
  );
}

export { GATE_LIST };

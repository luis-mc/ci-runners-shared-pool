// Pieces several Greenhouse screens share: the link to a page the prototype may lack, the planter, the stakes.
import { Link } from 'react-router-dom';
import type { DemoData, Machine, MachineState, PageLink, Tone } from '../../data.ts';
import type { LayoutProps } from '../../screens.ts';
import { BlockMeter, Plant, Stake, Tag, type PlantKind, type Role } from './parts.tsx';

export type P = LayoutProps;

/** A link to a page of the prototype, or an inert word (aria-disabled) when the prototype has no such page. */
export function LinkTo({
  item,
  p,
  className,
}: {
  item: PageLink;
  p: P;
  className?: string;
}) {
  if (item.screen === null)
    return (
      <span className={className} aria-disabled="true" title={p.ui.shell.notBuilt}>
        {item.label}
      </span>
    );
  return (
    <Link className={className} to={p.href(item.screen)}>
      {item.label}
    </Link>
  );
}

export const MSTATE: Record<MachineState, { role: Role; glyph: string }> = {
  online: { role: 'ok', glyph: '✓' },
  busy: { role: 'plain', glyph: '●' },
  drained: { role: 'waiting', glyph: '◌' },
  offline: { role: 'off', glyph: '○' },
};

export function MachineTag({ m, p }: { m: Machine; p: P }) {
  const s = MSTATE[m.state];
  return (
    <Tag role={s.role} glyph={s.glyph}>
      {p.ui.machineState[m.state]}
    </Tag>
  );
}

export const TILE_GLYPH: Record<string, string> = {
  running: '▶',
  starting: '◔',
  queued: '◷',
  'no-runner': '◷',
};

export function toneGlyph(t: Tone): string {
  return t === 'ok' || t === 'money'
    ? '✓'
    : t === 'warn'
      ? '◷'
      : t === 'problem'
        ? '✗'
        : t === 'off'
          ? '○'
          : '▶';
}

// ---------------------------------------------------------------------------------------------- the planter

interface Hole {
  kind: PlantKind;
  progress: number | null;
  word: string;
}

/** The holes of one machine, one per slot: a plant per running job, an idle dot, or a free hole. */
export function holesOf(m: Machine, data: DemoData, p: P): Hole[] {
  const ui = p.ui;
  if (m.state === 'offline')
    return Array.from({ length: m.slotsTotal }, () => ({
      kind: 'offline' as PlantKind,
      progress: null,
      word: ui.graph.runnerState.offline,
    }));
  const busy = data.jobs.filter(
    (j) => j.machine === m.name && (j.state === 'running' || j.state === 'starting'),
  );
  const idle = data.runners.filter(
    (r) => r.machineId === m.id && r.online && r.jobId === null,
  ).length;
  const out: Hole[] = [];
  for (let i = 0; i < Math.max(m.slotsTotal, busy.length); i += 1) {
    const j = busy[i];
    if (j)
      out.push({
        kind: j.state === 'starting' ? 'starting' : 'running',
        progress: j.progress,
        word: ui.jobState[j.state],
      });
    else if (i - busy.length < idle)
      out.push({ kind: 'idle', progress: null, word: ui.idle });
    else out.push({ kind: 'free', progress: null, word: ui.graph.slot.free });
  }
  return out;
}

/** One planter: a machine, its load and its holes. Shown on Overview with live holes. */
export function Planter({ m, p, foot }: { m: Machine; p: P; foot: React.ReactNode }) {
  const ui = p.ui;
  const holes = holesOf(m, p.data, p);
  return (
    <article
      className="gh-planter"
      data-state={m.state}
      aria-labelledby={`gh-pl-${m.id}`}
    >
      <header className="gh-planter__head">
        <h3 id={`gh-pl-${m.id}`} className="gh-planter__name">
          {m.name}
        </h3>
        <MachineTag m={m} p={p} />
      </header>
      {m.overBudget ? (
        <p className="gh-planter__over">
          <span aria-hidden="true">✗ </span>
          {ui.overBudget}
        </p>
      ) : null}
      {m.state === 'offline' ? null : (
        <p className="gh-planter__load">
          <span className="gh-small">{ui.columns.load}</span>{' '}
          <BlockMeter
            percent={m.load}
            budget={m.loadBudget}
            cells={10}
            over={m.overBudget}
          />{' '}
          <span
            className="gh-planter__nums"
            data-over={m.overBudget ? 'true' : undefined}
          >
            {m.load}/{m.loadBudget}%
          </span>
        </p>
      )}
      <footer className="gh-planter__foot">{foot}</footer>
      <ul className="gh-holes">
        {holes.map((h, i) => (
          <li key={i} className="gh-hole">
            <Plant kind={h.kind} progress={h.progress} dim={m.state === 'offline'} />
            <span className="gh-hole__word">{h.word}</span>
          </li>
        ))}
      </ul>
      <div className="gh-planter__soil" aria-hidden="true" />
    </article>
  );
}

// ---------------------------------------------------------------------------------------------- stakes

/** The stakes: what needs the person. Each has its action button. */
export function Stakes({ p }: { p: P }) {
  const { data, ui } = p;
  if (data.needsYou.length === 0) return null;
  return (
    <ul className="gh-stakes" aria-label={ui.shell.needsYou}>
      {data.needsYou.map((n) => (
        <Stake
          key={n.id}
          role="waiting"
          glyph="◷"
          word={ui.shell.needsYou}
          action={
            <Link className="gh-btn" to={p.href(n.screen)}>
              {n.action}
            </Link>
          }
        >
          {n.text}
        </Stake>
      ))}
    </ul>
  );
}

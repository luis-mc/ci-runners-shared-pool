// The local pieces of the Radar Machine page (CRSP508, D162: from the approved prototype): one machine as its own
// small orbit (its slots in a ring, the waiting jobs that are reserved for it on the outer ring, each on a wire) and
// the branch of that machine as an outline. Both read the same orbit model as the map, so they say the same.
import {
  GATE_GLYPH,
  describeNode,
  indexOrbit,
  polar,
  reasonShort,
  type OrbitJob,
  type OrbitMachine,
  type OrbitModel,
  type Pt,
} from '../orbitData';
import { WORDS as MAP_WORDS } from '../overviewWords';
import { WORDS } from './machinesWords';

const C: Pt = { x: 190, y: 190 };

export interface MachineView {
  machine: OrbitMachine;
  /** The waiting jobs reserved for this machine, in queue order. */
  tickets: readonly OrbitJob[];
}

/** The machine of the page in the orbit model, with the waiting jobs that are tied to it. */
export function machineViewOf(model: OrbitModel, rawId: string): MachineView | undefined {
  const machine = indexOrbit(model).machine.get(`machine:${rawId}`);
  if (!machine) return undefined;
  const tickets = model.jobs
    .filter((j) => !j.running && j.machineId === machine.id)
    .sort((a, b) => a.jobId - b.jobId);
  return { machine, tickets };
}

export function MachineScope({ model, view }: { model: OrbitModel; view: MachineView }) {
  const { machine, tickets } = view;
  const body = describeNode(model, machine.id);
  return (
    <svg
      className="rdr-sc"
      viewBox="0 0 380 380"
      role="group"
      aria-label={`${MAP_WORDS.kind.machine} ${machine.name}`}
    >
      {[70, 98, 152].map((r) => (
        <circle key={r} className="rdr-sc__ring" cx={C.x} cy={C.y} r={r} />
      ))}
      <g
        className="rdr-sc__body"
        data-tone={body?.tone}
        data-over={machine.over ? 'true' : undefined}
      >
        <rect x={C.x - 28} y={C.y - 28} width="56" height="56" />
        <text x={C.x} y={C.y + 10} textAnchor="middle" className="rdr-sc__glyph">
          {body?.glyph}
        </text>
      </g>
      {machine.slots.map((s, k) => {
        const p = polar((360 * k) / machine.slots.length, 70, C);
        return (
          <g key={s.id} className="rdr-sc__cell" data-held={s.job ? 'true' : undefined}>
            <rect x={p.x - 13} y={p.y - 13} width="26" height="26" />
            <text x={p.x} y={p.y + 5} textAnchor="middle" className="rdr-sc__num">
              {s.job ? '▶' : s.n}
            </text>
          </g>
        );
      })}
      {tickets.map((t, k) => {
        const p = polar(tickets.length === 1 ? 0 : (360 * k) / tickets.length, 152, C);
        return (
          <g key={t.id}>
            <line className="rdr-sc__wire" x1={C.x} y1={C.y} x2={p.x} y2={p.y} />
            <g
              className="rdr-sc__ticket"
              data-tone={t.gate === 1 ? 'problem' : 'warn'}
              role="img"
              aria-label={`${t.name}: ${WORDS.place} ${k + 1}, ${reasonShort(t.reason)}`}
            >
              <rect x={p.x - 14} y={p.y - 14} width="28" height="28" />
              <text x={p.x} y={p.y + 5} textAnchor="middle" className="rdr-sc__glyph">
                {GATE_GLYPH[t.gate ?? 7]}
              </text>
              <text x={p.x + 17} y={p.y - 10} className="rdr-sc__place">
                {k + 1}
              </text>
            </g>
          </g>
        );
      })}
    </svg>
  );
}

/** The branch of one machine as an outline: its slots with who holds them, then its tickets. */
export function Branch({ model, view }: { model: OrbitModel; view: MachineView }) {
  const lines = [
    ...view.machine.slots.map((s) => {
      const d = describeNode(model, s.id);
      return d ? { key: s.id, d, tail: d.state } : null;
    }),
    ...view.tickets.map((t, k) => {
      const d = describeNode(model, t.id);
      return d
        ? { key: t.id, d, tail: `${WORDS.place} ${k + 1} · ${reasonShort(t.reason)}` }
        : null;
    }),
  ].flatMap((l) => (l ? [l] : []));
  return (
    <ul className="rdr-branch" aria-label={MAP_WORDS.kind.machine}>
      {lines.map((l, i) => (
        <li key={l.key} data-tone={l.d.tone}>
          <span aria-hidden="true" className="rdr-branch__dim">
            {i === lines.length - 1 ? '└─ ' : '├─ '}
          </span>
          <span aria-hidden="true" className="rdr-branch__glyph">
            {l.d.glyph}
          </span>{' '}
          <span className="rdr-branch__dim">{l.d.kindWord}</span> {l.d.name}{' '}
          <span className="rdr-branch__dim">{l.tail}</span>
        </li>
      ))}
    </ul>
  );
}

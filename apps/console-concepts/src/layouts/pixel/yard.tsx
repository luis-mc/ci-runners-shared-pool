// The yard: a machine as a row of bays. A bay holds a bot in the pose of its job's state, or is a free bay. On Setup
// screens a bay is only counted and drawn empty. Words come from `ui`; nothing is written here.
import { Link } from 'react-router-dom';
import type { Job, Machine } from '../../data.ts';
import type { LayoutProps, RunnerNode } from '../../screens.ts';
import { Bot, Sprite, jobLook, type Role } from './kit.tsx';

interface Bay {
  kind: 'free' | 'held' | 'off';
  role: Role;
  pose: ReturnType<typeof jobLook>['pose'];
  /** The state word of the job that holds it. */
  word: string | null;
  runnerId: string | null;
}

/** The bays of a machine, in slot order: held first (running before starting), then free. */
export function baysOf(
  m: Machine,
  jobs: readonly Job[],
  ui: LayoutProps['ui'],
  runners: readonly RunnerNode[],
  live: boolean,
): Bay[] {
  const mine = runners.filter((r) => r.parent === m.id).sort((a, b) => a.order - b.order);
  if (m.state === 'offline')
    return Array.from({ length: m.slotsTotal }, () => ({
      kind: 'off' as const,
      role: 'off' as const,
      pose: 'off' as const,
      word: null,
      runnerId: null,
    }));
  const held = jobs
    .filter(
      (j) => j.machine === m.name && (j.state === 'running' || j.state === 'starting'),
    )
    .sort((a, b) => (a.state === b.state ? 0 : a.state === 'running' ? -1 : 1));
  return Array.from({ length: m.slotsTotal }, (_, i) => {
    if (!live || i >= m.slotsUsed)
      return {
        kind: 'free' as const,
        role: 'off' as const,
        pose: 'idle' as const,
        word: null,
        runnerId: null,
      };
    const job = held[i];
    const look = jobLook(job?.state ?? 'running');
    return {
      kind: 'held' as const,
      role: look.role,
      pose: look.pose,
      word: ui.jobState[job?.state ?? 'running'],
      runnerId: mine[i]?.id ?? null,
    };
  });
}

/** The bays as a row of 24 px tiles. With `runnerHref` a held bay opens the runner board. */
export function Bays({
  machine,
  bays,
  ui,
  runnerHref,
}: {
  machine: Machine;
  bays: readonly Bay[];
  ui: LayoutProps['ui'];
  runnerHref?: ((id: string) => string) | undefined;
}) {
  return (
    <span
      className="px-bays"
      role="group"
      aria-label={`${machine.name}: ${ui.graph.nodeKind.slot}`}
    >
      {bays.map((b, i) => {
        const name = `${ui.graph.nodeKind.slot} ${i + 1}: ${
          b.kind === 'held'
            ? `${ui.graph.slot.heldBy} ${b.word}`
            : b.kind === 'off'
              ? ui.machineState.offline
              : ui.graph.slot.free
        }`;
        const art =
          b.kind === 'held' ? (
            <Bot pose={b.pose} size={24} />
          ) : b.kind === 'off' ? (
            <Sprite name="machine-off" size={24} />
          ) : (
            <Sprite name="slot-free" size={24} />
          );
        return b.kind === 'held' && runnerHref && b.runnerId ? (
          <Link
            key={i}
            className="px-bay"
            data-role={b.role}
            to={runnerHref(b.runnerId)}
            aria-label={name}
          >
            {art}
          </Link>
        ) : (
          <span
            key={i}
            className="px-bay"
            data-role={b.role}
            role="img"
            aria-label={name}
          >
            {art}
          </span>
        );
      })}
    </span>
  );
}

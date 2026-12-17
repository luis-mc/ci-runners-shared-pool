// The leftovers of the Doctor (LOOK180, CRSP745 port of the prototype's LOOK214 `LeftoverPane`): every runner service and
// folder an older install left on any machine. The To fix row "Remove N" opens this pane; it lists the items in one
// column per machine, removes them with one danger button and shows a result per item: removed, already gone, kept or
// failed, with the agent's reason. Machines are cleared one after the other through the per-machine call, which answers
// each item. The page passes data; busy and disabled states come from the shared parts.
import {
  Button,
  Cluster,
  Message,
  PaneColumns,
  Pane,
  Progress,
  Status,
  formatSize,
  type StatusKind,
} from '@snap/ui';
import { useCallback, useRef, useState } from 'react';
import { errorText, unwrap, useClient, type Schemas } from '../../api/api';
import type { Finding } from './fixClient';

type Leftover = Schemas['RunnerLeftover'];
type Result = Schemas['RemoveRunnerLeftoversResult']['results'][number];

/** One leftover with the machine that holds it. */
export interface PoolLeftover extends Leftover {
  machineId: string;
  machine: string;
}

export type LeftoverPhase = 'idle' | 'confirm' | 'running' | 'gone';

const WORD: Record<Result['outcome'], { kind: StatusKind; word: string }> = {
  removed: { kind: 'ok', word: 'removed' },
  already_gone: { kind: 'ok', word: 'already gone' },
  refused: { kind: 'waiting', word: 'kept' },
  failed: { kind: 'failed', word: 'failed' },
};

const itemKey = (machineId: string, kind: string, name: string) =>
  `${machineId}\u0000${kind}\u0000${name}`;

/** Every leftover the doctor found, from the findings that carry a list of them. */
export function poolLeftovers(findings: readonly Finding[]): PoolLeftover[] {
  const out: PoolLeftover[] = [];
  for (const f of findings) {
    if (f.action?.id !== 'remove_runner_leftovers') continue;
    for (const i of f.items ?? [])
      out.push({ ...i, machineId: f.subject.id, machine: f.subject.name });
  }
  return out;
}

/** A sentence from the agent or the check ends in one full stop, whether it came with one or not. */
const endSentence = (t: string): string => `${t.replace(/\.+$/, '')}.`;

/** The machines whose agent has no administrator rights, so they cannot remove services. */
export function noRightsOn(findings: readonly Finding[]): string[] {
  return findings
    .filter((f) => f.action?.id === 'remove_runner_leftovers' && f.needs_admin)
    .map((f) => f.subject.name);
}

export interface LeftoversState {
  phase: LeftoverPhase;
  items: PoolLeftover[];
  results: Record<string, Result>;
  /** How many items were tried. */
  done: number;
  total: number;
  /** The machine being cleared now. */
  current?: string | undefined;
  error?: string | undefined;
  open: () => void;
  cancel: () => void;
  remove: () => Promise<void>;
}

/** The state of the leftovers removal, shared by the To fix row and the pane. `onRemoved` checks again after it. */
export function useLeftovers(
  findings: readonly Finding[],
  onRemoved: () => void,
): LeftoversState {
  const client = useClient();
  const live = poolLeftovers(findings);
  const [phase, setPhase] = useState<LeftoverPhase>('idle');
  // The list is kept once removal starts, so the result stays after the check turns green.
  const [snap, setSnap] = useState<PoolLeftover[] | undefined>(undefined);
  const [results, setResults] = useState<Record<string, Result>>({});
  const [done, setDone] = useState(0);
  const [current, setCurrent] = useState<string | undefined>(undefined);
  const [error, setError] = useState<string | undefined>(undefined);
  const running = useRef(false);
  const items = snap ?? live;
  const remove = useCallback(async () => {
    if (running.current) return;
    running.current = true;
    const list = live;
    setSnap(list);
    setResults({});
    setDone(0);
    setError(undefined);
    setPhase('running');
    const machines = [...new Set(list.map((i) => i.machineId))];
    try {
      for (const machineId of machines) {
        const mine = list.filter((i) => i.machineId === machineId);
        setCurrent(machineId);
        const r = await unwrap(
          client.POST('/api/v1/machines/{machineId}/runner-leftovers/remove', {
            params: { path: { machineId } },
            body: { items: mine.map((i) => ({ kind: i.kind, name: i.name })) },
          }),
        );
        setResults((prev) => {
          const next = { ...prev };
          for (const x of r.results) next[itemKey(machineId, x.kind, x.name)] = x;
          return next;
        });
        setDone((n) => n + mine.length);
      }
      setPhase('gone');
    } catch (e) {
      setError(errorText(e));
      setPhase('confirm');
    } finally {
      running.current = false;
      setCurrent(undefined);
      onRemoved();
    }
  }, [client, live, onRemoved]);
  return {
    phase,
    items,
    results,
    done,
    total: items.length,
    current,
    error,
    open: () => {
      setSnap(undefined);
      setError(undefined);
      setPhase('confirm');
    },
    cancel: () => {
      setSnap(undefined);
      setPhase('idle');
    },
    remove,
  };
}

export function LeftoverPane({
  lo,
  findings,
  admin,
  viewerReason,
}: {
  lo: LeftoversState;
  findings: readonly Finding[];
  admin: boolean;
  viewerReason: string;
}) {
  const { phase, items, results, done, total } = lo;
  const running = phase === 'running';
  const gone = phase === 'gone';
  const machines = [...new Map(items.map((i) => [i.machineId, i.machine]))];
  const all = Object.values(results);
  const kept = all.filter((r) => r.outcome === 'refused').length;
  const failed = all.filter((r) => r.outcome === 'failed').length;
  const removed = all.filter(
    (r) => r.outcome === 'removed' || r.outcome === 'already_gone',
  ).length;
  const size = items.reduce((n, i) => n + (i.size_bytes ?? 0), 0);
  const freed = items.reduce((n, i) => {
    const r = results[itemKey(i.machineId, i.kind, i.name)];
    return r?.outcome === 'removed' ? n + (i.size_bytes ?? 0) : n;
  }, 0);
  const noRights = noRightsOn(findings);
  const reason = !admin
    ? viewerReason
    : noRights.length > 0
      ? `The agent on ${noRights.join(', ')} has no administrator rights. Run it as a service with rights.`
      : undefined;
  const lead = gone
    ? [
        freed > 0 ? `Freed about ${formatSize(freed)}.` : '',
        kept > 0
          ? `${kept} ${kept === 1 ? 'item was' : 'items were'} kept, see its line below.`
          : '',
        failed > 0 ? `${failed} could not be removed, see its line below.` : '',
        'The runners that work were not touched.',
      ]
        .filter(Boolean)
        .join(' ')
    : `These ${total} items were made by an older install. No job uses them. Removing them frees their names${size > 0 ? ` and about ${formatSize(size)}` : ''}.`;
  return (
    <Pane
      title={
        gone
          ? `Leftovers: ${removed} of ${total} removed`
          : running
            ? `Removing ${total} leftovers`
            : `Remove ${total} leftovers?`
      }
      {...(gone ? {} : { tone: 'needs' as const })}
    >
      <p className="ds-fold-line">{lead}</p>
      <PaneColumns columns={3}>
        {machines.map(([machineId, name]) => (
          <section key={machineId} aria-label={name}>
            <b>{name}</b>
            <ul className="ds-plain-list">
              {items
                .filter((i) => i.machineId === machineId)
                .map((i, n) => {
                  const r = results[itemKey(machineId, i.kind, i.name)];
                  const status = r
                    ? WORD[r.outcome]
                    : running && lo.current === machineId
                      ? { kind: 'waiting' as StatusKind, word: 'removing' }
                      : running
                        ? { kind: 'off' as StatusKind, word: 'queued' }
                        : { kind: 'off' as StatusKind, word: i.kind };
                  return (
                    <li key={`${n}${i.kind}${i.name}`}>
                      <Status kind={status.kind} word={status.word} />{' '}
                      <code>{i.name}</code>
                      <span className="ds-sub">
                        {i.size_bytes === undefined
                          ? ''
                          : `${formatSize(i.size_bytes)}; `}
                        {endSentence(i.why)}
                        {r && r.outcome !== 'removed' && r.error
                          ? ` Result: ${endSentence(`${WORD[r.outcome].word}: ${r.error}`)}`
                          : ''}
                      </span>
                    </li>
                  );
                })}
            </ul>
          </section>
        ))}
      </PaneColumns>
      {running ? (
        <Progress label={`${done} of ${total} removed`} value={done} max={total} />
      ) : null}
      <p className="ds-fold-line" role="status">
        {running
          ? `${done} of ${total} removed.`
          : gone
            ? 'Done. This list stays until you leave the page.'
            : 'Services are stopped, then deleted; folders are deleted. The runners that work now are not touched.'}
      </p>
      {lo.error ? (
        <Message tone="problem">{`Could not remove the leftovers. ${lo.error}`}</Message>
      ) : null}
      {gone ? null : (
        <Cluster>
          <Button
            kind="danger"
            busy={running}
            busyLabel={`Removing ${done} of ${total}`}
            disabled={reason !== undefined || total === 0}
            reason={reason}
            onPress={() => void lo.remove()}
          >
            {`Remove ${total} ${total === 1 ? 'item' : 'items'}`}
          </Button>
          <Button disabled={running} onPress={lo.cancel}>
            Cancel
          </Button>
        </Cluster>
      )}
    </Pane>
  );
}

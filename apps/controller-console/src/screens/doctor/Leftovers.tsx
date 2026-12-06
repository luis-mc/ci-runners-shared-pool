// The pool-wide leftovers pane of the Doctor (LOOK180, port P24): every runner service and folder an older install left
// on any machine, in one list, with one Remove that asks first (Q-D8, UX-9) and a result per item: removed, already
// gone, kept or failed. Machines are cleared one after the other through the per-machine call, which answers each item
// (the pool-wide fix answers only a count). The page passes data; busy and disabled states come from the shared parts.
import {
  Button,
  Message,
  Pane,
  Progress,
  Status,
  Text,
  formatSize,
  type StatusKind,
} from '@crsp/ui';
import { useState } from 'react';
import { unwrap, useClient, type Schemas } from '../../api/api';
import { useQuestion } from '../../api/hooks';
import { Ask } from '../common';
import type { Finding } from './fixClient';

type Leftover = Schemas['RunnerLeftover'];
type Result = Schemas['RemoveRunnerLeftoversResult']['results'][number];

/** One leftover with the machine that holds it. */
export interface PoolLeftover extends Leftover {
  machineId: string;
  machine: string;
}

const KIND_WORD: Record<Leftover['kind'], string> = {
  service: 'service',
  folder: 'folder',
  account: 'account',
  download: 'download',
};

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

/** What one item says after it was tried: the reason it was kept or failed comes from the agent. */
function resultLine(r: Result): string {
  const w = WORD[r.outcome].word;
  return r.error ? `${w}: ${r.error}` : w;
}

export function LeftoversPane({
  findings,
  admin,
  why,
  onRemoved,
}: {
  findings: readonly Finding[];
  admin: boolean;
  why?: string | undefined;
  /** Called when every machine was tried, so the page checks again. */
  onRemoved: () => void;
}) {
  const client = useClient();
  const live = poolLeftovers(findings);
  // The list is kept once removal starts, so the result stays after the check turns green.
  const [snap, setSnap] = useState<PoolLeftover[] | undefined>(undefined);
  const items = snap ?? live;
  const [results, setResults] = useState<Record<string, Result>>({});
  const [tried, setTried] = useState(0);
  const [total, setTotal] = useState(0);
  const [finished, setFinished] = useState(false);
  const machines = [...new Map(items.map((i) => [i.machineId, i.machine]))];

  const ask = useQuestion(
    async () => {
      setSnap(items);
      setFinished(false);
      setTried(0);
      setTotal(items.length);
      setResults({});
      for (const [machineId] of machines) {
        const mine = items.filter((i) => i.machineId === machineId);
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
        setTried((n) => n + mine.length);
      }
      setFinished(true);
    },
    () => onRemoved(),
  );

  if (items.length === 0) return null;
  const all = items;
  const count = finished ? total : all.length;
  const kept = Object.values(results).filter((r) => r.outcome === 'refused').length;
  const failed = Object.values(results).filter((r) => r.outcome === 'failed').length;
  const removed = Object.values(results).filter(
    (r) => r.outcome === 'removed' || r.outcome === 'already_gone',
  ).length;
  const size = all.reduce((n, i) => n + (i.size_bytes ?? 0), 0);
  // A machine whose agent has no administrator rights cannot remove services: say so and keep the button off.
  const noRights = findings
    .filter((f) => f.action?.id === 'remove_runner_leftovers' && f.needs_admin)
    .map((f) => f.subject.name);
  const reason = !admin
    ? why
    : noRights.length > 0
      ? `The agent on ${noRights.join(', ')} has no administrator rights. Run it as a service with rights.`
      : undefined;
  const busy = ask.busy;
  const words = `${count} ${count === 1 ? 'leftover' : 'leftovers'}`;
  return (
    <Pane
      title={
        finished
          ? `Leftovers: ${removed} of ${total} removed`
          : busy
            ? `Removing ${words}`
            : `Remove ${words}?`
      }
      {...(finished ? {} : { tone: 'needs' as const })}
      actions={
        finished ? undefined : (
          <Button
            kind="danger"
            busy={busy}
            busyLabel={`Removing ${tried} of ${total}`}
            disabled={!admin || noRights.length > 0 || all.length === 0}
            reason={reason}
            onPress={() =>
              ask.ask(
                all.map(
                  (i) =>
                    `${i.machine}: ${KIND_WORD[i.kind]} ${i.name}${i.size_bytes === undefined ? '' : ` (${formatSize(i.size_bytes)})`}`,
                ),
                [],
              )
            }
          >
            {`Remove ${all.length} ${all.length === 1 ? 'item' : 'items'}`}
          </Button>
        )
      }
    >
      <Text>
        {finished
          ? `${kept > 0 ? `${kept} ${kept === 1 ? 'item was' : 'items were'} kept, see its line below. ` : ''}${failed > 0 ? `${failed} could not be removed, see its line below. ` : ''}The runners that work were not touched.`
          : `These ${count} items were made by an older install and no runner of this pool owns them.${size > 0 ? ` Removing them frees about ${formatSize(size)}.` : ''}`}
      </Text>
      {machines.map(([machineId, name]) => (
        <section key={machineId} aria-label={name}>
          <b>{name}</b>
          <ul className="ds-plain-list">
            {all
              .filter((i) => i.machineId === machineId)
              .map((i, n) => {
                const r = results[itemKey(machineId, i.kind, i.name)];
                const status = r
                  ? WORD[r.outcome]
                  : busy
                    ? { kind: 'off' as StatusKind, word: 'queued' }
                    : { kind: 'off' as StatusKind, word: KIND_WORD[i.kind] };
                return (
                  <li key={`${n}${i.kind}${i.name}`}>
                    <Status kind={status.kind} word={status.word} /> <code>{i.name}</code>{' '}
                    <span>
                      {i.size_bytes === undefined ? '' : `${formatSize(i.size_bytes)}; `}
                      {endSentence(i.why)}
                      {r && r.outcome !== 'removed'
                        ? ` Result: ${endSentence(resultLine(r))}`
                        : ''}
                    </span>
                  </li>
                );
              })}
          </ul>
        </section>
      ))}
      {busy ? (
        <Progress label={`${tried} of ${total} removed`} value={tried} max={total} />
      ) : null}
      <p role="status">
        {busy
          ? `${tried} of ${total} removed.`
          : finished
            ? 'Done.'
            : 'Services are stopped, then deleted; folders are deleted. The runners that work now are not touched.'}
      </p>
      {ask.error && !ask.question ? (
        <Message tone="problem">{`Could not remove the leftovers. ${ask.error}`}</Message>
      ) : null}
      <Ask
        title={`Remove ${words}?`}
        intro="Each item below is removed from its machine. This cannot be undone."
        action="Remove"
        busyLabel="Removing"
        q={ask.question}
        busy={ask.busy}
        error={ask.error}
        onCancel={ask.cancel}
        onConfirm={() => void ask.confirm()}
      />
    </Pane>
  );
}

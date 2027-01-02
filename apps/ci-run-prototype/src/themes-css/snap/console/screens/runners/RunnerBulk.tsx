// LOOK393 (owner D714): the fleet list's one bulk part. Ticked runners offer Pause and Resume only. Remove is not here: it lives on
// the machine's Runners tab row, where the runner's machine is known. Same shape as the machine list's bulk part.
import { ActionBar, Button, Message, selectedStatus } from '@snap/ui';
import { useState, type ReactNode } from 'react';
import { ApiError, unwrap, useClient, type Schemas } from '../../api/api';
import { useCommand } from '../../api/hooks';
import { useSession } from '../../auth/session';
import { RUNNER_WORDS as W } from '../crsp/setup/runners/words';
import { canPause, canResume } from './Runners';

type Runner = Schemas['Runner'];

export interface RunnerBulk {
  picked: ReadonlySet<string>;
  toggle: (id: string) => void;
  /** Ticks exactly these rows (Select all N; Clear passes none, UX-12). */
  pick: (ids: readonly string[]) => void;
  /** The messages above the list (a failed pause). */
  notices: ReactNode;
  /** The action bar: Pause and Resume of the ticked rows. */
  bar: () => ReactNode;
}

export function useRunnerBulk(items: readonly Runner[], reload: () => void): RunnerBulk {
  const session = useSession();
  const client = useClient();
  const admin = session.can('admin');
  const why = session.whyNot('admin');
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [word, setWord] = useState<'Pausing' | 'Resuming' | undefined>(undefined);
  const bulk = useCommand(async (rs: readonly Runner[], what: 'pause' | 'resume') => {
    setWord(what === 'pause' ? 'Pausing' : 'Resuming');
    try {
      for (const r of rs) {
        try {
          await unwrap(
            client.POST(
              what === 'pause'
                ? '/api/v1/runners/{runnerId}/pause'
                : '/api/v1/runners/{runnerId}/resume',
              { params: { path: { runnerId: r.id } } },
            ),
          );
        } catch (e) {
          // A runner that is already gone is not a problem.
          if (e instanceof ApiError && e.code === 'not_found') continue;
          throw e;
        }
      }
      setPicked(new Set());
      reload();
    } finally {
      setWord(undefined);
    }
  });
  const chosen = items.filter((r) => picked.has(r.id));
  const toPause = chosen.filter(canPause);
  const toResume = chosen.filter(canResume);
  const refusal = (n: number, none: string) =>
    !admin ? why : chosen.length === 0 ? W.tickHint : n === 0 ? none : undefined;
  return {
    picked,
    toggle: (id) =>
      setPicked((p) => {
        const n = new Set(p);
        if (n.has(id)) n.delete(id);
        else n.add(id);
        return n;
      }),
    pick: (ids) => setPicked(new Set(ids)),
    notices: bulk.error ? (
      <Message tone="problem">{`Could not pause or resume. ${bulk.error}`}</Message>
    ) : null,
    bar: () => (
      <ActionBar
        status={chosen.length > 0 ? selectedStatus(chosen.length) : W.tickHint}
        secondary={
          <Button
            disabled={!admin || toResume.length === 0 || bulk.busy}
            reasonQuiet
            reason={refusal(toResume.length, W.noResume)}
            busy={bulk.busy && word === 'Resuming'}
            busyLabel="Resuming"
            onPress={() => void bulk.run(toResume, 'resume')}
          >
            {toResume.length > 0 ? W.resumeN(toResume.length) : W.resume}
          </Button>
        }
        primary={
          <Button
            kind="primary"
            disabled={!admin || toPause.length === 0 || bulk.busy}
            reasonQuiet
            reason={refusal(toPause.length, W.noPause)}
            busy={bulk.busy && word === 'Pausing'}
            busyLabel="Pausing"
            onPress={() => void bulk.run(toPause, 'pause')}
          >
            {toPause.length > 0 ? W.pauseN(toPause.length) : W.pause}
          </Button>
        }
      />
    ),
  };
}

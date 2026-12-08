// CRSP712 (moved from the Machines list by CRSP735): Pause, Resume and Remove of the machines ticked in the list. Pause
// keeps the machine in the pool and takes no new job (running jobs finish); Resume undoes it; Remove asks first and waits
// for a running job. The controller machine is never paused or removed from here. One part for the list of Setup.
import { ActionBar, Button, Message, selectedStatus } from '@crsp/ui';
import { useState, type ReactNode } from 'react';
import { ApiError, unwrap, useClient, type Schemas } from '../../api/api';
import { useCommand, useQuestion } from '../../api/hooks';
import { useSession } from '../../auth/session';
import { Ask } from '../common';

type Machine = Schemas['Machine'];

/** CRSP712: the controller machine is the PC the console runs on; it is never paused or removed from here. */
export const canPauseMachine = (m: Machine): boolean =>
  !m.is_controller && m.state === 'active';
export const canResumeMachine = (m: Machine): boolean =>
  !m.is_controller && m.state === 'drained';
export const canRemoveMachine = (m: Machine): boolean =>
  !m.is_controller && m.state !== 'removing';

export interface MachineBulk {
  picked: ReadonlySet<string>;
  toggle: (id: string) => void;
  /** Ticks exactly these rows (Select all N; Clear passes none, UX-12). */
  pick: (ids: readonly string[]) => void;
  /** The messages above the list (a failed pause, the controller note). */
  notices: ReactNode;
  /** The question before Remove. */
  dialogs: ReactNode;
  /** The action bar: Pause, Resume and Remove of the ticked rows, and its one primary, Add a machine (`onAdd`). */
  bar: (onAdd: () => void) => ReactNode;
}

export function useMachineBulk(
  items: readonly Machine[],
  reload: () => void,
): MachineBulk {
  const session = useSession();
  const client = useClient();
  const admin = session.can('admin');
  const why = session.whyNot('admin');
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [bulkWord, setBulkWord] = useState<'Pausing' | 'Resuming' | undefined>(undefined);
  const bulk = useCommand(async (ms: readonly Machine[], what: 'pause' | 'resume') => {
    setBulkWord(what === 'pause' ? 'Pausing' : 'Resuming');
    try {
      for (const m of ms) {
        try {
          if (what === 'pause')
            await unwrap(
              client.POST('/api/v1/machines/{machineId}/drain', {
                params: { path: { machineId: m.id } },
                body: {},
              }),
            );
          else
            await unwrap(
              client.POST('/api/v1/machines/{machineId}/resume', {
                params: { path: { machineId: m.id }, query: { confirm: true } },
              }),
            );
        } catch (e) {
          if (e instanceof ApiError && e.code === 'not_found') continue;
          throw e;
        }
      }
      setPicked(new Set());
      reload();
    } finally {
      setBulkWord(undefined);
    }
  });
  const [removeIds, setRemoveIds] = useState<string[]>([]);
  const removeAsk = useQuestion(
    async () => {
      for (const id of removeIds) {
        try {
          await unwrap(
            client.DELETE('/api/v1/machines/{machineId}', {
              params: { path: { machineId: id }, query: { confirm: true } },
            }),
          );
        } catch (e) {
          // A machine that is already gone is what the person asked for.
          if (e instanceof ApiError && e.code === 'not_found') continue;
          throw e;
        }
      }
    },
    () => {
      setPicked(new Set());
      setRemoveIds([]);
      reload();
    },
  );
  const chosen = items.filter((m) => picked.has(m.id));
  const toPause = chosen.filter(canPauseMachine);
  const toResume = chosen.filter(canResumeMachine);
  const toRemove = chosen.filter(canRemoveMachine);
  const controller = chosen.filter((m) => m.is_controller);
  const noTick = 'Tick one or more machines in the list first.';
  const count = (n: number) => `${n} ${n === 1 ? 'machine' : 'machines'}`;
  const refusal = (n: number, none: string) =>
    !admin
      ? why
      : chosen.length === 0
        ? noTick
        : n === 0
          ? controller.length === chosen.length
            ? 'The controller machine is not paused or removed from here.'
            : none
          : undefined;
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
    notices: (
      <>
        {bulk.error ? (
          <Message tone="problem">{`Could not pause or resume. ${bulk.error}`}</Message>
        ) : null}
        {controller.length > 0 ? (
          <Message tone="note">
            {`${controller.map((m) => m.name).join(', ')} ${controller.length === 1 ? 'is' : 'are'} the controller machine. It is not paused or removed from here.`}
          </Message>
        ) : null}
      </>
    ),
    dialogs: (
      <Ask
        title="Remove these machines from the pool?"
        intro="A machine with a job running waits for it: the job is never cut. Its row says finishing jobs, then removing, until it is gone. Then its runners, images, caches, settings and key go."
        action="Remove"
        busyLabel="Removing"
        q={removeAsk.question}
        busy={removeAsk.busy}
        error={removeAsk.error}
        onCancel={() => {
          removeAsk.cancel();
          setRemoveIds([]);
        }}
        onConfirm={() => void removeAsk.confirm()}
      />
    ),
    bar: (onAdd) => (
      <ActionBar
        status={
          chosen.length > 0
            ? selectedStatus(chosen.length)
            : 'Tick machines to pause, resume or remove them.'
        }
        secondary={
          <>
            <Button
              disabled={!admin || toPause.length === 0 || bulk.busy}
              reasonQuiet
              reason={refusal(
                toPause.length,
                'None of the ticked machines can be paused.',
              )}
              busy={bulk.busy && bulkWord === 'Pausing'}
              busyLabel="Pausing"
              onPress={() => void bulk.run(toPause, 'pause')}
            >
              {toPause.length > 0 ? `Pause ${count(toPause.length)}` : 'Pause'}
            </Button>
            <Button
              disabled={!admin || toResume.length === 0 || bulk.busy}
              reasonQuiet
              reason={refusal(toResume.length, 'None of the ticked machines is paused.')}
              busy={bulk.busy && bulkWord === 'Resuming'}
              busyLabel="Resuming"
              onPress={() => void bulk.run(toResume, 'resume')}
            >
              {toResume.length > 0 ? `Resume ${count(toResume.length)}` : 'Resume'}
            </Button>
            <Button
              kind="danger"
              disabled={!admin || toRemove.length === 0}
              reasonQuiet
              reason={refusal(toRemove.length, 'The ticked machines are already going.')}
              onPress={() => {
                setRemoveIds(toRemove.map((m) => m.id));
                removeAsk.ask(
                  toRemove.map((m) => `Machine ${m.name}`),
                  toRemove.flatMap((m) =>
                    (m.running_jobs ?? []).map((j) => `${j.repository} ${j.job_name}`),
                  ),
                );
              }}
            >
              {toRemove.length > 0 ? `Remove ${count(toRemove.length)}` : 'Remove'}
            </Button>
          </>
        }
        primary={
          <Button
            kind="primary"
            disabled={!admin}
            reason={admin ? undefined : why}
            onPress={onAdd}
          >
            Add a machine
          </Button>
        }
      />
    ),
  };
}

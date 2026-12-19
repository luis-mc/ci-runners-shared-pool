// LOOK413 (owner D771): the machine's actions are one menu on the title row: Restart the agent and Remove from the pool. Pause and Resume
// are the pause control of the Overview. Restart opens its wizard (it waits for the running jobs); Remove asks first, naming what goes, and
// changes nothing until the person says yes. Shared parts only (RowMenu, the question card of `Ask`).
import { RowMenu } from '@crsp/ui';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ApiError, unwrap, useClient, type Schemas } from '../../../../api/api';
import { useCommand, useQuestion } from '../../../../api/hooks';
import { useSession } from '../../../../auth/session';
import { Ask } from '../../../common';
import { MACHINE_ONE_WORDS as W } from '../../../runnermodel/words';
import { MACHINES_PATH, machineRestartPath } from '../../common/paths';

type Machine = Schemas['Machine'];

/** What Remove asks, in words that do not name a running job (LOOK339). */
const REMOVE_LINES = [
  'Running jobs finish first. A running job is never cut.',
  'Its runners, images, caches, settings and key go.',
];
// D681: the PC the controller runs on can leave the pool; the controller service keeps running.
const CONTROLLER_STAYS =
  'The controller keeps running on this PC. Add this PC puts it back in the pool.';

export function MachineMenu({ m }: { m: Machine }) {
  const client = useClient();
  const session = useSession();
  const navigate = useNavigate();
  const admin = session.can('admin');
  const [asking, setAsking] = useState(false);
  const remove = (confirm: boolean) =>
    unwrap(
      client.DELETE('/api/v1/machines/{machineId}', {
        params: { path: { machineId: m.id }, query: confirm ? { confirm: true } : {} },
      }),
    );
  const removeQ = useQuestion(
    () => remove(true),
    () => void navigate(MACHINES_PATH),
  );
  // The first press asks the server what goes: without a yes it lists it and changes nothing.
  const look = useCommand(async () => {
    try {
      await remove(false);
    } catch (e) {
      if (e instanceof ApiError && e.code === 'needs_confirmation') {
        removeQ.ask(m.is_controller ? [...REMOVE_LINES, CONTROLLER_STAYS] : REMOVE_LINES);
        setAsking(true);
        return;
      }
      throw e;
    }
  });
  const restartOff = !admin || !m.online;
  return (
    <>
      <RowMenu
        label={W.menuLabel}
        name={m.name}
        busy={look.busy}
        busyLabel="Reading what goes"
        disabled={!admin}
        reason={session.whyNot('admin')}
        items={[
          // An offline machine cannot be restarted from here: the item is left out.
          ...(restartOff ? [] : [{ value: 'restart', label: W.restart, current: false }]),
          { value: 'remove', label: W.remove, current: false },
        ]}
        onPick={(v) => {
          if (v === 'restart') void navigate(machineRestartPath(m.id));
          else void look.run();
        }}
      />
      {asking ? (
        <Ask
          title={`Remove ${m.name}?`}
          action="Remove"
          busyLabel="Removing"
          q={removeQ.question}
          busy={removeQ.busy}
          error={removeQ.error ?? look.error}
          onCancel={() => {
            removeQ.cancel();
            setAsking(false);
          }}
          onConfirm={() => void removeQ.confirm()}
        />
      ) : null}
    </>
  );
}

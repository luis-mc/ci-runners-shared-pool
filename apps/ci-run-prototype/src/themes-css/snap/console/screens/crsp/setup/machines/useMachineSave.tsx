// LOOK413 (owner D770): every change of the machine page saves at once and says "Saved · Undo" for a few seconds; the controller logs
// the change in the machine's Events. One hook for every section of the page: it sends the change, remembers how to put it back,
// and gives the line to draw (the shared `SavedUndo` part) and the problem line when the save fails.
import { Message, SavedUndo } from '@snap/ui';
import { useState, type ReactNode } from 'react';
import { unwrap, useClient, type Schemas } from '../../../../api/api';
import { useCommand } from '../../../../api/hooks';

type Machine = Schemas['Machine'];
export type MachineChange = Record<string, unknown>;

export interface MachineSaver {
  /** Sends `body`; `undo` is what puts the old value back; `what` is said after "Saved". */
  save: (what: string, body: MachineChange, undo: MachineChange) => void;
  busy: boolean;
  /** The "Saved · Undo" line and the problem line, for the section that saved. */
  note: ReactNode;
}

export function useMachineSave(m: Machine, onChanged: () => void): MachineSaver {
  const client = useClient();
  const [rec, setRec] = useState<
    { token: number; what: string; undo: MachineChange; undone: boolean } | undefined
  >(undefined);
  const send = (body: MachineChange) =>
    unwrap(
      client.PATCH('/api/v1/machines/{machineId}', {
        params: { path: { machineId: m.id } },
        body: body as Schemas['MachineSettingsUpdate'],
      }),
    );
  const saveCmd = useCommand(
    async (what: string, body: MachineChange, undo: MachineChange) => {
      await send(body);
      setRec((old) => ({ token: (old?.token ?? 0) + 1, what, undo, undone: false }));
      onChanged();
    },
  );
  const undoCmd = useCommand(async () => {
    if (!rec) return;
    await send(rec.undo);
    setRec({ ...rec, token: rec.token + 1, undone: true });
    onChanged();
  });
  const error = saveCmd.error ?? undoCmd.error;
  return {
    save: (what, body, undo) => void saveCmd.run(what, body, undo),
    busy: saveCmd.busy || undoCmd.busy,
    note: (
      <>
        <SavedUndo
          token={rec?.token}
          what={rec?.what}
          undone={rec?.undone}
          undoing={undoCmd.busy}
          onUndo={() => void undoCmd.run()}
        />
        {error ? (
          <Message tone="problem">{`Could not save. ${error} Try again.`}</Message>
        ) : null}
      </>
    ),
  };
}

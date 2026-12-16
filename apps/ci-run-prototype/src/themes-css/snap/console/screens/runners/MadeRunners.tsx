// LOOK393 (owner D712): Add a machine's Done lists the persistent runners the join made, with a note when the Largest job turned out above the real CI budget (LOOK394). The list is the shared runners table, so it looks like the machine's Runners tab.
import { Message, Pane, Stack, Text } from '@snap/ui';
import { unwrap, useClient } from '../../api/api';
import { useLoad } from '../../api/hooks';
import { Load } from '../common';
import { KEPT_WORDS as K, type SizeName } from '../runnermodel/words';
import { RunnerListTable } from './Runners';

/** What Add a machine asked for and what its join made. */
export interface KeptMade {
  asked: number;
  sizeFits: boolean | undefined;
  size: SizeName;
  /** The whole CI budget in words, for the refusal. */
  budget?: string | undefined;
  /** The plan ended with a problem, in plain words. */
  problem?: string | undefined;
}

export function MadeRunners({ machineId, machineName, made }: { machineId: string; machineName: string; made: KeptMade }) {
  const client = useClient();
  const { result, reload } = useLoad(
    (signal) => unwrap(client.GET('/api/v1/runners', { params: { query: { machine_id: machineId } }, signal })),
    [machineId],
  );
  const refused = made.sizeFits === false;
  return (
    <Pane title={K.madeTitle}>
      <Stack>
        {refused ? <Message tone="note">{K.tooBig(machineName, made.size, made.budget ?? '')}</Message> : null}
        {made.problem ? <Message tone="problem">{K.addFailed(made.problem)}</Message> : null}
        <Load result={result} what="the runners" reload={reload}>
          {(data) => {
            const rows = data.items.filter((r) => r.machine_id === machineId);
            return rows.length === 0 ? (
              <Text>{K.noneMade(machineName)}</Text>
            ) : (
              <>
                <Text>{K.made(rows.length, machineName)}</Text>
                <RunnerListTable rows={rows} caption={`Runners on ${machineName}`} />
              </>
            );
          }}
        </Load>
      </Stack>
    </Pane>
  );
}

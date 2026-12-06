// Now page, idle state (LOOK164): no running or waiting job and no recent failure. No tiles of zero and no empty boxes
// (rule L4): one line says the pool is ready, then the last runs.
import { Pane, RunBlock, Text } from '@crsp/ui';
import type { NowData } from './nowData';
import { NOW_WORDS, idleWords } from './nowWords';

export function NowIdle({ data, machines }: { data: NowData; machines: number }) {
  return (
    <>
      <Text>
        {idleWords(
          data.slotsFree,
          data.takers.length || machines,
          data.offline.map((m) => m.name),
        )}
      </Text>
      {data.recent.length ? (
        <Pane title={NOW_WORDS.lastRuns} count={data.recent.length}>
          {data.recent.map((r) => (
            <RunBlock key={r.key} run={r} />
          ))}
        </Pane>
      ) : null}
    </>
  );
}

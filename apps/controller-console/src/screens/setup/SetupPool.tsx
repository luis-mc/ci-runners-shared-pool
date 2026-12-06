// Setup > Pool (LOOK192, prototype `PoolScreen`): the machines with their slots, and the ways in to the runners and to
// the sizes. A machine's own runners are on its page. The page passes data; the shared parts draw it.
import { Pane, RowList } from '@crsp/ui';
import { MachinesList } from '../machines/Machines';

export function SetupPool() {
  return (
    <MachinesList
      more={
        <Pane title="More about the pool" count={2}>
          <RowList
            items={[
              {
                key: 'runners',
                title: 'Runners',
                line: 'Every runner of the pool, with its state, and how to delete or replace one',
                to: '/setup/pool/runners',
              },
              {
                key: 'sizes',
                title: 'Sizes and backends',
                line: 'The job sizes, what each machine allows and what the pool is asked for',
                to: '/setup/pool/sizes',
              },
            ]}
          />
        </Pane>
      }
    />
  );
}

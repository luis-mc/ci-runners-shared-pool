// CRSP734, CRSP767 (prototype `pool11.PoolConfigScreen`): Setup > Pool configuration. The Pool pane first (name, public
// repositories, job timeout, queue order, each with its default), then the Mode choice, then My machines. Only
// "Only my machines" works: the other three modes are really not built, so each says "Not built yet" and nothing else
// does (the AWS and GitHub-hosted panes of the prototype are left out, as is the priority order that only a mix needs). The page has nothing to save while
// the one mode is the only one, so Save says why it is off. The ways in to Sizes and Runners, and to what Settings
// keeps for the pool, are in the one More section at the end.
import {
  ActionBar,
  Button,
  ChoiceField,
  FactGrid,
  MoreSection,
  Page,
  PageHeader,
  Pane,
  RowList,
  TextLink,
} from '@crsp/ui';
import { Load } from '../../../common';
import { useMachines } from '../../../../api/machines';
import { MACHINES_PATH, RUNNERS_PATH, SIZES_PATH } from '../../common/links';
import { WORDS } from '../../common/words';
import { POOL_MODES, machineCounts } from './poolModes';
import { PoolSettingsPane } from './PoolSettingsPane';

export function PoolConfigurationPage() {
  const { result, reload } = useMachines();
  return (
    <Page>
      <PageHeader
        title="Pool configuration"
        lead="Where the jobs of your repositories run."
      />
      <PoolSettingsPane />
      <Pane title="Mode" count={POOL_MODES.length}>
        <ChoiceField
          label="Where jobs run"
          value="mine"
          onChange={() => undefined}
          choices={POOL_MODES.map((m) => ({
            value: m.value,
            label: m.label,
            description: m.description,
            ...(m.value === 'mine' ? {} : { disabledReason: WORDS.notBuilt }),
          }))}
        />
      </Pane>
      <Pane title="My machines">
        <Load result={result} what="the machines" reload={reload}>
          {(data) => {
            const c = machineCounts(data.items);
            return (
              <FactGrid
                dense
                items={[
                  { name: 'Machines', value: String(c.machines) },
                  { name: 'Slots', value: String(c.slots) },
                  {
                    name: 'Manage',
                    value: <TextLink to={MACHINES_PATH}>Open Machines</TextLink>,
                  },
                ]}
              />
            );
          }}
        </Load>
      </Pane>
      <ActionBar
        label="Pool configuration"
        status="Nothing to save"
        primary={
          <Button kind="primary" disabled reason="Nothing changed">
            Save
          </Button>
        }
      />
      <MoreSection title={WORDS.more}>
        <Pane title="More about the pool" count={2}>
          <RowList
            items={[
              {
                key: 'runners',
                title: 'Runners',
                line: 'Every runner of the pool, with its state, and how to delete or replace one',
                to: RUNNERS_PATH,
              },
              {
                key: 'sizes',
                title: 'Sizes and backends',
                line: 'The job sizes, what each machine allows and what the pool is asked for',
                to: SIZES_PATH,
              },
            ]}
          />
        </Pane>
      </MoreSection>
    </Page>
  );
}

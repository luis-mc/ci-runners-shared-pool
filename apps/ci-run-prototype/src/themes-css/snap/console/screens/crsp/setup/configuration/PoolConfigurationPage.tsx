// CRSP734, CRSP767 (prototype `pool11.PoolConfigScreen`): Setup > Pool configuration. LOOK416 (owner D772 to D775, D782, D791): the Pool pane
// holds the read-only name (Rename in a row menu) and the Public repositories switch; there is nothing to fill in, so no Save bar.
// Where jobs run is its own tab (LOOK407); the shared services are the other tabs (LOOK329, PoolServiceFrame).
import { Page } from '@snap/ui';
import { PoolHead } from './PoolServiceFrame';
import { PoolSettingsPane } from './PoolSettingsPane';

export function PoolConfigurationPage() {
  return (
    <Page>
      <PoolHead />
      <PoolSettingsPane />
    </Page>
  );
}

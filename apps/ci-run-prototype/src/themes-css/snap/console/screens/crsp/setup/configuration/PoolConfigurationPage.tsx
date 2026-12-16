// CRSP734, CRSP767 (prototype `pool11.PoolConfigScreen`): Setup > Pool configuration. The Pool pane first (name, public
// repositories, job timeout, queue order, each with its default). LOOK407 (owner D742): the Mode frame (Only my machines, Only
// AWS, Only GitHub, Mix) is gone; where jobs run is the Where jobs run tab. Save is off except for a changed pool name: then Save starts the
// rename (LOOK324; the Pool name row has no button of its own). LOOK325: no More section (owner). LOOK329: the page is
// the first tab (Pool) of the Pool configuration tab row; the shared services are the other tabs (PoolServiceFrame).
import { ActionBar, Button, Page } from '@snap/ui';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { withQuery } from '../../common/paths';
import { GITHUB_PATH } from '../../common/links';
import { PoolHead } from './PoolServiceFrame';
import { PoolSettingsPane } from './PoolSettingsPane';
import { KeptRunnersPane } from '../../../runnermodel/KeptRunnersPane';

export function PoolConfigurationPage() {
  const navigate = useNavigate();
  const [newName, setNewName] = useState<string | undefined>(undefined);
  return (
    <Page>
      <PoolHead />
      <PoolSettingsPane onName={setNewName} />
      {/* LOOK368 (D94, D95): the runner model's advanced values, folded. */}
      <KeptRunnersPane />
      <ActionBar
        label="Pool"
        status={newName ? `Pool name: ${newName}` : ''}
        primary={
          <Button
            kind="primary"
            disabled={!newName}
            onPress={() =>
              newName && void navigate(withQuery(`${GITHUB_PATH}/rename`, { name: newName }))
            }
          >
            Save
          </Button>
        }
      />
    </Page>
  );
}

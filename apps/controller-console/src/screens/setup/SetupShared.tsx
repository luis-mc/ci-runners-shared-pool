// Setup > Shared services (LOOK192, prototype `SharedScreen`): what every machine and repository uses, one row each:
// Cloud overflow, the image registry, images and caches, and the GitHub App.
import { Page, Pane, RowList } from '@crsp/ui';

export function SetupShared() {
  return (
    <Page>
      <Pane title="Shared services" count={4}>
        <RowList
          items={[
            {
              key: 'cloud',
              title: 'Cloud overflow',
              line: 'Where a job goes when it waits too long for your machines',
              to: '/setup/shared/cloud',
            },
            {
              key: 'registry',
              title: 'Image registry',
              line: 'The mirror of upstream images, its budgets and the image of each machine',
              to: '/setup/shared/registry',
            },
            {
              key: 'images',
              title: 'Images and caches',
              line: 'Base images, cached layers and how much room they take',
              to: '/setup/shared/images',
            },
            {
              key: 'github',
              title: 'GitHub App',
              line: 'The App, its webhooks and the name of the pool',
              to: '/setup/shared/github',
            },
          ]}
        />
      </Pane>
    </Page>
  );
}

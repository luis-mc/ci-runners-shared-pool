// The Retention tab of the Images page (CRSP768, prototype `RetentionTab`, D346): the disk of each kind against its
// budget, the budgets and cleanup days to change, what crsp recommends deleting, and Clean up now.
import { Button, Message, Pane, Stack } from '@snap/ui';
import { unwrap, useClient } from '../../../api/api';
import { useCommand, useLoad } from '../../../api/hooks';
import { useSession } from '../../../auth/session';
import { useVersion } from '../../../live/LiveProvider';
import { Load } from '../../common';
import { BudgetsPanel } from '../../registry/RegistryBudgetsPage';
import { Recommendations } from '../../registry/RegistryTab';

export function RetentionTab() {
  const client = useClient();
  const session = useSession();
  const v = useVersion('registry');
  const { result, reload } = useLoad(
    (signal) => unwrap(client.GET('/api/v1/registry/overview', { signal })),
    [],
    [v],
  );
  const clean = useCommand(async () => {
    await unwrap(client.POST('/api/v1/registry/cleanup'));
    reload();
  });
  const running =
    result.state === 'ready' &&
    (result.data.where.read_only || result.data.last_cleanup?.state === 'running');
  return (
    <>
      <BudgetsPanel />
      <Load result={result} what="the recommendations" reload={reload}>
        {(o) => (
          <Pane
            title="Recommendations"
            count={o.recommendations.length}
            actions={
              <Button
                onPress={() => void clean.run()}
                busy={clean.busy || running}
                busyLabel="Cleaning up"
                disabled={!session.can('admin')}
                reason={session.whyNot('admin')}
              >
                Clean up now
              </Button>
            }
          >
            <Stack>
              <Recommendations items={o.recommendations} />
              {clean.error ? (
                <Message tone="problem">{`Could not clean up. ${clean.error}`}</Message>
              ) : null}
            </Stack>
          </Pane>
        )}
      </Load>
    </>
  );
}

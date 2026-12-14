// Setup > Pool configuration > Cloud connectors tab (LOOK190, LOOK329, port P37; owner answer to Q-S2: the console's engine with the
// prototype's wait first). The wait before a job goes away is the first control, then the targets and their caps, AWS
// EC2 kept. Settings > Cloud overflow answers by going here. Shared parts only (UX-2, UX-22, UX-71).
import { Text } from '@snap/ui';
import { unwrap, useClient } from '../../api/api';
import { useLoad } from '../../api/hooks';
import { useSession } from '../../auth/session';
import { Load } from '../common';
import { AwsOverflowSection } from './AwsOverflow';
import { completeTargets, OverflowForm, waitWords } from '../settings/Overflow';

export function CloudOverflowPage() {
  const client = useClient();
  const session = useSession();
  const { result, reload } = useLoad(() => unwrap(client.GET('/api/v1/settings')), []);
  return (
    <>
      <Text tone="muted">
        When a job waits very long, crsp can let someone else&apos;s runner take it. It costs money per minute; off keeps every job on your machines. A repository can set its own exception on its page.
      </Text>
      <Load result={result} what="cloud overflow" reload={reload}>
        {(s) => (
          <>
            <Text tone="muted">
              Now: {waitWords(s.overflow_after_minutes ?? 0).toLowerCase()}.
            </Text>
            <OverflowForm
              // No `key` on the saved values: the form keeps its own state after a save, so "Cloud overflow saved." stays.
              bar
              saved={completeTargets(s.overflow_targets)}
              savedWait={s.overflow_after_minutes ?? 0}
              usage={s.overflow_usage ?? []}
              onSaved={reload}
              canEdit={session.can('owner')}
              why={session.whyNot('owner')}
            />
          </>
        )}
      </Load>
      {/* LOOK380 (D669): the per-job AWS way. The other way, a machine that stays, is in Add a machine. */}
      <AwsOverflowSection />
    </>
  );
}

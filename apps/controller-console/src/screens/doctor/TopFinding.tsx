// The worst finding of the Doctor, on the Overview (CRSP665): a pool that can run nothing is said where the owner
// looks first, with the way to its fix: its row on the page of its object, else on Doctor (CRSP745). Nothing is drawn while there is no finding that fails or warns.
import { Message, TextLink } from '@crsp/ui';
import { unwrap, useClient, type Schemas } from '../../api/api';
import { useRefreshTick } from '../../api/machines';
import { useLoad } from '../../api/hooks';
import { useVersion } from '../../live/LiveProvider';
import { problemPath } from './problems';

type Finding = Schemas['DoctorFinding'];

/** The finding to show first: a failure before a warning, in the order the doctor gave them. */
export function topFinding(items: readonly Finding[]): Finding | undefined {
  return (
    items.find((f) => f.severity === 'fail') ?? items.find((f) => f.severity === 'warn')
  );
}

export function TopFinding() {
  const client = useClient();
  const tick = useRefreshTick();
  const v = useVersion('doctor');
  const { result } = useLoad(
    (signal) =>
      unwrap(client.GET('/api/v1/doctor/findings', { params: { query: {} }, signal })),
    [client, tick, v],
  );
  const top = result.state === 'ready' ? topFinding(result.data.items) : undefined;
  if (!top) return null;
  return (
    <Message
      tone={top.severity === 'fail' ? 'problem' : 'needs-you'}
      action={<TextLink to={problemPath(top)}>Open</TextLink>}
    >
      {`${top.title}. ${top.fix.text}`}
    </Message>
  );
}

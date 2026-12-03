// "Needs you n" in the header, for a layout that shows it (CRSP508 wave 4, LayoutInfo.headerNeeds). The count is the
// one the Doctor page lists under "Needs you": the findings that fail or warn. Nothing is asked when the layout does
// not show it, and nothing is drawn while the count is zero or not known.
import { unwrap, useClient, type Schemas } from '../api/api';
import { useRefreshTick } from '../api/machines';
import { useLoad } from '../api/hooks';

type Finding = Schemas['DoctorFinding'];

/** How many findings need the user: the Doctor's own rule (fail or warn). */
export function needsCount(items: readonly Pick<Finding, 'severity'>[]): number {
  return items.filter((f) => f.severity === 'fail' || f.severity === 'warn').length;
}

export function useNeedsCount(on: boolean): number | undefined {
  const client = useClient();
  const tick = useRefreshTick();
  const { result } = useLoad(
    (signal) =>
      on
        ? unwrap(
            client.GET('/api/v1/doctor/findings', { params: { query: {} }, signal }),
          ).then((r) => needsCount(r.items))
        : Promise.resolve(undefined),
    [client, on, tick],
  );
  return result.state === 'ready' ? result.data : undefined;
}

export function NeedsYou({ count }: { count: number | undefined }) {
  if (!count) return null;
  return (
    <>
      <span aria-hidden="true">◷</span> Needs you {count}
    </>
  );
}

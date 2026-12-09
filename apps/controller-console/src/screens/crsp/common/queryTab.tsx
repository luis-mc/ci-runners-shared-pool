// CRSP772 (prototype `useTab`, services217.tsx): the tabs of a page that has one address. The tab is the `?tab=` of the
// address; the first tab has no query; changing tab replaces the history entry. The shared `Tabs` part draws it.
import { Tabs } from '@crsp/ui';
import { useLocation, useSearchParams } from 'react-router-dom';

export interface QueryTab<T extends string = string> {
  id: T;
  label: string;
  tone?: 'problem' | undefined;
}

/** The tab the address names (`?tab=`), the first tab when none or an unknown one is named. */
export function useQueryTab<T extends string>(
  tabs: readonly QueryTab<T>[],
  /** The tab that holds the part an address ends in (`#hosted-fallback`), when the address names no tab. */
  byHash?: Readonly<Record<string, T>>,
): [T, (id: string) => void] {
  const [q, setQ] = useSearchParams();
  const { hash } = useLocation();
  const first = (tabs[0] as QueryTab<T>).id;
  const asked = q.get('tab');
  const tab =
    tabs.find((x) => x.id === asked)?.id ??
    (asked === null ? byHash?.[hash.slice(1)] : undefined) ??
    first;
  return [tab, (id) => setQ(id === first ? {} : { tab: id }, { replace: true })];
}

export function QueryTabs<T extends string>({
  label,
  tabs,
  current,
  onChange,
}: {
  label: string;
  tabs: readonly QueryTab<T>[];
  current: T;
  onChange: (id: string) => void;
}) {
  return (
    <Tabs
      label={label}
      tabs={tabs.map(({ id, label: l, tone }) => ({ id, label: l, tone }))}
      current={current}
      onChange={onChange}
    />
  );
}

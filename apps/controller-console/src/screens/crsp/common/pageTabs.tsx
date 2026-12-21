// CRSP767 (prototype LOOK216 `pagetabs.tsx`, owner 07 Dec): the tabs of a list page (Machines, Runners). The shared `Tabs`
// part, with each tab at its own address so a link (Doctor, the CRSP overview) opens the exact tab; the tab is read from
// the address. An Issues tab with problems takes the problem tone. The page passes data only.
import { Tabs } from '@crsp/ui';
import { useLocation, useNavigate } from 'react-router-dom';

export interface PageTab {
  id: string;
  label: string;
  /** The tab's own address. A tab may differ only by `?tab=` (LOOK473, from LOOK408: Repositories, Private and Public); other filters stay with the tab. */
  to: string;
  tone?: 'problem' | undefined;
  /** LOOK447: the word of a place that is Off (`Off`); the tab is struck through and says it. The tab still opens. */
  off?: string | undefined;
}

/** The label of an Issues tab: the word and its count. */
export const issuesLabel = (n: number): string => `Issues ${n}`;

/** The tab the address names; the first tab when none matches. */
export function usePageTab(tabs: readonly PageTab[]): string {
  const { pathname, search } = useLocation();
  const path = pathname.replace(/\/+$/, '') || '/';
  const asked = new URLSearchParams(search).get('tab') ?? '';
  const byQuery = tabs.some((t) => t.to.includes('?tab='));
  const at = (t: PageTab): boolean => {
    const [p = '', q = ''] = t.to.split('?');
    return (
      p === path && (!byQuery || (new URLSearchParams(q).get('tab') ?? '') === asked)
    );
  };
  return (tabs.find(at) ?? tabs[0])?.id ?? '';
}

export function PageTabs({ label, tabs }: { label: string; tabs: readonly PageTab[] }) {
  const navigate = useNavigate();
  const current = usePageTab(tabs);
  return (
    <Tabs
      label={label}
      tabs={tabs.map(({ id, label: l, tone, off }) => ({ id, label: l, tone, off }))}
      current={current}
      onChange={(id) => {
        const to = tabs.find((t) => t.id === id)?.to;
        if (to) void navigate(to);
      }}
    />
  );
}

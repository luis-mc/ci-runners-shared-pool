// CRSP767 (prototype LOOK216 `pagetabs.tsx`, owner 07 Dec): the tabs of a list page (Machines, Runners). The shared `Tabs`
// part, with each tab at its own address so a link (Doctor, the CRSP overview) opens the exact tab; the tab is read from
// the address. An Issues tab with problems takes the problem tone. The page passes data only.
import { Tabs } from '@crsp/ui';
import { useLocation, useNavigate } from 'react-router-dom';

export interface PageTab {
  id: string;
  label: string;
  /** The tab's own address (no query: the filters of a tab stay with it). */
  to: string;
  tone?: 'problem' | undefined;
}

/** The label of an Issues tab: the word and its count. */
export const issuesLabel = (n: number): string => `Issues ${n}`;

/** The tab the address names; the first tab when none matches. */
export function usePageTab(tabs: readonly PageTab[]): string {
  const { pathname } = useLocation();
  const path = pathname.replace(/\/+$/, '') || '/';
  return (tabs.find((t) => t.to === path) ?? tabs[0])?.id ?? '';
}

export function PageTabs({ label, tabs }: { label: string; tabs: readonly PageTab[] }) {
  const navigate = useNavigate();
  const current = usePageTab(tabs);
  return (
    <Tabs
      label={label}
      tabs={tabs.map(({ id, label: l, tone }) => ({ id, label: l, tone }))}
      current={current}
      onChange={(id) => {
        const to = tabs.find((t) => t.id === id)?.to;
        if (to) void navigate(to);
      }}
    />
  );
}

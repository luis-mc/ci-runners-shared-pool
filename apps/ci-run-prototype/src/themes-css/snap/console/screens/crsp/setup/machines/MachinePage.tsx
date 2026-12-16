// CRSP735, LOOK334 (owner D560-D563): Setup > Machines > one machine, no More section and no folded pane.
// LOOK385 (owner D680) replaces the one-page rule for this page: it has seven tabs, Overview, Runners, Settings,
// Disks, Events and Actions (LOOK388, owner D688 "issues should be a tab" and owner 15 Dec: "machine actions should be a tab too"), because one column mixed what is information, what sets up the machine and what sets up its runners.
//   Overview: the short facts, the jobs on this machine, the uptime (read only), and one line when there are issues.
//   Issues:   the Machines page's Issues set narrowed to this machine (the tab label has the count and the problem mark).
//   Runners:  the persistent runners with Add runners, or why there are none.
//   Settings: when it works and the CI budget, with the tab's Save bar.   Disks: the disks and the disk fields, with their own Save bar.
//   Events:   what was recorded for the machine.   Actions: Pause, Restart the crsp service, Remove from the pool.
// Only the head stays above the tabs on every tab. The tab is in the address (`?tab=`, Overview when it is
// missing), so a link opens a tab. The field state lives in the machine body, so switching a tab loses nothing. LOOK368:
// "Jobs on this machine" follows the facts; the runners list is for a machine that keeps runners.
import { Tabs, Text, TextLink } from '@snap/ui';
import type { ReactNode } from 'react';
import { useLocation, useParams, useSearchParams } from 'react-router-dom';
import { MachineDetail, type MachineParts } from '../../../machines/Machines';
import { useSession } from '../../../../auth/session';
import { issuesLabel } from '../../common/pageTabs';
import { MachineIssues, useMachineIssues } from './MachineIssues';
import { MachineDisks, MachineShortFacts, useMachineOwn } from '../../common/machinePanes';
import { usePageCrumbs } from '../../common/crumbs';
import { MACHINES_PATH, REPOSITORIES_PATH } from '../../common/links';
import { MACHINE_TABS, machineTabPath, type MachineTab } from '../../common/paths';
import { MachineHead } from '../../../pool/machine/MachineHead';
import { BudgetNowPane, MachineJobsPane, MachineNowPane } from '../../../runnermodel/MachineJobsPane';
import { mergeDrives } from '../../../pool/machine/machineView';
import { machineStateOf } from '../../../pool/machine/MachineFacts';
import { MODEL_WORDS } from '../../../runnermodel/words';
import { formatSize } from '@snap/ui';
import { MACHINE_TAB_WORDS as W } from '../../../runnermodel/words';
import { MachineEvents } from './MachineEvents';

const TAB_LABEL: Record<MachineTab, string> = {
  overview: W.overview,
  issues: W.issues,
  runners: W.runners,
  budget: W.budget,
  settings: W.settings,
  disks: W.disks,
  events: W.events,
  actions: W.actions,
};

/** The tab the address names; a link to a field of the settings (`#gate-max-wait`) opens Settings. */
function useMachineTab(): MachineTab {
  const [query] = useSearchParams();
  const { hash } = useLocation();
  const asked = MACHINE_TABS.find((t) => t === query.get('tab'));
  return asked ?? (hash === '#gate-max-wait' ? 'budget' : 'overview');
}

export function MachinePage() {
  const { id = '' } = useParams();
  return (
    <MachineDetail
      compose={(p) => (
        <MachineTrail id={id} name={p.m.name}>
          <MachineTabs id={id} p={p} />
        </MachineTrail>
      )}
    />
  );
}

function MachineTabs({ id, p }: { id: string; p: MachineParts }) {
  const tab = useMachineTab();
  const [, setQuery] = useSearchParams();
  // LOOK388 (owner D688): the issues of this machine are the Machines page's Issues set narrowed to it, and the tab label is
  // the label of every Issues tab (the word, the count when there is one, the problem mark).
  const { own, h } = useMachineOwn(p.m);
  const drives = mergeDrives(h?.volumes ?? []).filter((d) => d.free !== undefined);
  const tightest = [...drives].sort((a, b) => (a.free ?? 0) - (b.free ?? 0))[0];
  const keptRunners = own.filter((r) => r.isolation === 'persistent' || r.keeps_state);
  const nowLines = {
    state: machineStateOf(p.m),
    disk: tightest
      ? MODEL_WORDS.nowDiskLine(formatSize(tightest.free ?? 0), tightest.days !== undefined ? String(Math.round(tightest.days)) : undefined)
      : MODEL_WORDS.nowDiskUnknown,
    runners:
      keptRunners.length > 0
        ? MODEL_WORDS.nowRunnersLine(keptRunners.length, keptRunners.filter((r) => r.state === 'busy').length)
        : MODEL_WORDS.nowRunnersNone,
  };
  const found = useMachineIssues(
    p.m,
    own.map((r) => r.name),
  );
  const issues = found.issues;
  const admin = useSession().can('admin');
  return (
    <>
      <MachineHead m={p.m} switcher={false} />
      <Tabs
        label={W.label}
        tabs={MACHINE_TABS.map((t) =>
          t === 'issues'
            ? { id: t, label: issuesLabel(issues.count), tone: issues.count > 0 ? ('problem' as const) : undefined }
            : { id: t, label: TAB_LABEL[t] },
        )}
        current={tab}
        onChange={(next) =>
          setQuery(
            (q) => {
              const n = new URLSearchParams(q);
              if (next === 'overview') n.delete('tab');
              else n.set('tab', next);
              return n;
            },
            { replace: true },
          )
        }
      />
      {tab === 'overview' ? (
        <>
          {p.notices}
          {p.recovery}
          {issues.count > 0 ? (
            <Text>
              <TextLink to={machineTabPath(p.m.id, 'issues')}>{W.issuesLine(issues.count)}</TextLink>
            </Text>
          ) : null}
          <MachineNowPane machineId={id} lines={nowLines} />
          <MachineJobsPane machineId={id} />
          <MachineShortFacts m={p.m} />
          {p.uptime}
        </>
      ) : null}
      {tab === 'issues' ? (
        <MachineIssues
          issues={issues}
          admin={admin}
          reload={() => {
            found.reload();
            p.reload();
          }}
          emptyText={W.issuesEmpty(p.m.name)}
        />
      ) : null}
      {/* LOOK393 (D712): runners are made here: the list, Change size and Remove on a row, the Add form; Linux: a line, no form. */}
      {tab === 'runners' ? p.runners : null}
      {/* LOOK395 (D723): the Budget tab: the live use first, then the fields, saved with the Save bar. */}
      {tab === 'budget' ? (
        <>
          <BudgetNowPane machineId={id} />
          {p.budget}
          {p.status}
          {p.edit}
        </>
      ) : null}
      {tab === 'settings' ? (
        <>
          {p.settings}
          {p.status}
          {p.edit}
        </>
      ) : null}
      {tab === 'disks' ? (
        <>
          <MachineDisks m={p.m} />
          {p.disks}
          {p.diskStatus}
          {p.editDisks}
        </>
      ) : null}
      {tab === 'events' ? <MachineEvents machineId={p.m.id} name={p.m.name} /> : null}
      {tab === 'actions' ? p.actions : null}
      {p.dialogs}
    </>
  );
}

function MachineTrail({
  name,
  children,
}: {
  id: string;
  name: string;
  children: ReactNode;
}) {
  usePageCrumbs([
    { label: 'Setup', to: REPOSITORIES_PATH },
    { label: 'Machines', to: MACHINES_PATH },
    { label: name },
  ]);
  return <>{children}</>;
}

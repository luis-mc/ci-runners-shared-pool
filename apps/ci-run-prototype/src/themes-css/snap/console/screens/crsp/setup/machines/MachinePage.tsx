// CRSP735, LOOK334 (owner D560-D563): Setup > Machines > one machine, no More section and no folded pane.
// LOOK413 (owner D768 to D771) simplifies it: three tabs, Overview, Runners and Events, and nothing to Save.
//   Overview: the state and the runners line, how much of the CI budget is in use now, ONE slider for the share of this PC (the CPUs, the
//             memory and the jobs at once follow from it), ONE pause control, the jobs it runs, the disks as one row each, what crsp found on
//             the machine (read only), the short facts, the uptime, and Advanced (the few settings crsp works out itself, with a row menu).
//   Runners:  the persistent runners with Add runners, or why there are none.
//   LOOK456 (D816): Overview, Runners, Settings, About, Activity, Issues, the order of every resource page.
//   Overview: Now, In use now, the Jobs lines. Settings: the share, When it takes jobs, Advanced. About: found on the machine, facts, disk.
//   Activity: the uptime and the events (every change made on this page and what crsp did by itself).
//   Issues:   LOOK455 (D694, owner 17 Dec): the last tab, as on every resource page; its label has the count (`issuesLabel`).
// The machine's actions (Restart the agent, Remove from the pool) are one menu on the title row. Every change saves at once and says
// "Saved · Undo" (D770). The tab is in the address (`?tab=`, Overview when it is missing); the old tab names (budget, settings, disks,
// actions, issues) land on the place that took over (`OLD_MACHINE_TABS`).
import { Message, Tabs, TextLink } from '@snap/ui';
import { useState, type ReactNode } from 'react';
import { Navigate, useLocation, useParams, useSearchParams } from 'react-router-dom';
import { MachineDetail, type MachineParts } from '../../../machines/Machines';
import { usePageCrumbs } from '../../common/crumbs';
import { MACHINES_PATH, REPOSITORIES_PATH } from '../../common/links';
import {
  MACHINE_TABS,
  OLD_MACHINE_TABS,
  machineSpotPath,
  machineTabPath,
  type MachineTab,
} from '../../common/paths';
import { MachineHead } from '../../../pool/machine/MachineHead';
import {
  BudgetNowPane,
  MachineJobsPane,
  MachineNowPane,
  useJobsModel,
} from '../../../runnermodel/MachineJobsPane';
import { machineStateOf } from '../../../pool/machine/MachineFacts';
import { MODEL_WORDS, MACHINE_TAB_WORDS as W } from '../../../runnermodel/words';
import { MachineShortFacts, useMachineOwn } from '../../common/machinePanes';
import { issuesLabel } from '../../common/pageTabs';
import { useSession } from '../../../../auth/session';
import { MachineIssues, useMachineIssues } from './MachineIssues';
import { MachineEvents } from './MachineEvents';
import { MachineShare } from './MachineShare';
import { MachineWork } from './MachineWork';
import { MachineDiskBlock, diskHold, useDiskUse } from './MachineDiskBlock';
import { WslMemoryPane } from './WslMemoryPane';
import { DISK_WORDS } from './words944';
import { MachineFound } from './MachineFound';
import { MachineAdvanced } from './MachineAdvanced';
import { MachineComponents, componentsOf, wantedOf } from './MachineComponents';
import { MachineMenu } from './MachineMenu';

const TAB_LABEL: Record<MachineTab, string> = {
  overview: W.overview,
  runners: W.runners,
  components: W.components,
  settings: W.settings,
  about: W.about,
  activity: W.activity,
  issues: W.issues,
};

export function MachinePage() {
  const { id = '' } = useParams();
  const [query] = useSearchParams();
  // An old link (`?tab=budget`) lands on the place that took over.
  const old = OLD_MACHINE_TABS[query.get('tab') ?? ''];
  if (old?.to) return <Navigate to={old.to} replace />;
  if (old?.tab) return <Navigate to={machineTabPath(id, old.tab)} replace />;
  if (old)
    return (
      <Navigate
        to={old.spot ? machineSpotPath(id, old.spot) : `${MACHINES_PATH}/${id}`}
        replace
      />
    );
  return (
    <MachineDetail
      compose={(p) => (
        <MachineTrail name={p.m.name}>
          <MachineTabs id={id} p={p} />
        </MachineTrail>
      )}
    />
  );
}

function MachineTabs({ id, p }: { id: string; p: MachineParts }) {
  const [query, setQuery] = useSearchParams();
  // A Doctor link to a problem of this machine (`#problem-...`) opens the Issues tab.
  const { hash } = useLocation();
  const tab: MachineTab =
    MACHINE_TABS.find((t) => t === query.get('tab')) ??
    (hash.startsWith('#problem-') ? 'issues' : 'overview');
  // The jobs model is read again after a save that moves it (the share), so every pane that shows it follows.
  const [rev, setRev] = useState(0);
  const model = useJobsModel(id, rev);
  const modelNow = model.result.state === 'ready' ? model.result.data : undefined;
  const changed = () => {
    setRev((n) => n + 1);
    p.reload();
  };
  const { own, h } = useMachineOwn(p.m);
  const hold = diskHold(useDiskUse(p.m.id));
  const keptRunners = own.filter((r) => r.isolation === 'persistent' || r.keeps_state);
  const nowLines = {
    state: machineStateOf(p.m),
    runners:
      keptRunners.length > 0
        ? MODEL_WORDS.nowRunnersLine(
            keptRunners.length,
            // A job running on a Windows or macOS machine is a busy runner: the count follows the jobs that run now.
            Math.min(
              keptRunners.length,
              Math.max(
                keptRunners.filter((r) => r.state === 'busy').length,
                (['windows', 'macos'] as const).reduce(
                  (n, os) => n + (modelNow?.now[os]?.jobs ?? 0),
                  0,
                ),
              ),
            ),
          )
        : MODEL_WORDS.nowRunnersNone,
  };
  const found = useMachineIssues(
    p.m,
    own.map((r) => r.name),
  );
  const issues = found.issues;
  const missing = wantedOf(componentsOf(p.m));
  const admin = useSession().can('admin');
  const whyNot = useSession().whyNot('admin');
  return (
    <>
      <MachineHead m={p.m} switcher={false} action={<MachineMenu m={p.m} />} />
      <Tabs
        label={W.label}
        tabs={MACHINE_TABS.map((t) =>
          t === 'issues'
            ? {
                id: t,
                label: issuesLabel(issues.count + missing.length),
                tone:
                  issues.count + missing.length > 0 ? ('problem' as const) : undefined,
              }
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
          {hold ? (
            <Message tone="needs-you" dismissible={false}>
              {hold}{' '}
              <TextLink to={machineTabPath(id, 'about')}>{DISK_WORDS.seeDisk}</TextLink>
            </Message>
          ) : null}
          <WslMemoryPane machineId={p.m.id} />
          <MachineNowPane machineId={id} lines={nowLines} />
          <BudgetNowPane machineId={id} rev={rev} />
          <MachineJobsPane machineId={id} rev={rev} />
        </>
      ) : null}
      {/* LOOK456 (D816): Settings holds every control that changes something. */}
      {tab === 'settings' ? (
        <>
          <MachineShare m={p.m} model={modelNow} onChanged={changed} />
          <MachineWork m={p.m} onChanged={changed} />
          <MachineAdvanced m={p.m} onChanged={changed} />
        </>
      ) : null}
      {/* About: the facts that rarely change. */}
      {tab === 'about' ? (
        <>
          <MachineFound m={p.m} />
          <MachineShortFacts m={p.m} />
          <MachineDiskBlock machineId={p.m.id} health={h} />
        </>
      ) : null}
      {/* Activity: what happened, the uptime first and the events after it. */}
      {tab === 'activity' ? (
        <>
          {p.uptime}
          <MachineEvents machineId={p.m.id} name={p.m.name} />
        </>
      ) : null}
      {/* LOOK393 (D712): runners are made here: the list, Change size and Remove on a row, the Add form; Linux: a line, no form. */}
      {tab === 'runners' ? p.runners : null}
      {/* LOOK463 (D825): what the machine needs installed, and the way to have crsp set up what is missing. */}
      {tab === 'components' ? (
        <MachineComponents m={p.m} admin={admin} why={whyNot} />
      ) : null}
      {tab === 'issues' ? (
        <MachineIssues
          issues={issues}
          missing={missing.map((c) => ({ id: c.id, name: c.name, why: c.why ?? '' }))}
          machineId={p.m.id}
          admin={admin}
          reload={() => {
            found.reload();
            p.reload();
          }}
          emptyText={W.issuesEmpty(p.m.name)}
        />
      ) : null}
    </>
  );
}

function MachineTrail({ name, children }: { name: string; children: ReactNode }) {
  usePageCrumbs([
    { label: 'Setup', to: REPOSITORIES_PATH },
    { label: 'Machines', to: MACHINES_PATH },
    { label: name },
  ]);
  return <>{children}</>;
}

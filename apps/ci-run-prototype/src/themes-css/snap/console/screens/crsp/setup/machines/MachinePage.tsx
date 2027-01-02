// LOOK430 (owner D768 to D771, D816, D694): Setup > Machines > one machine, with the tabs of every resource page, in this order:
// Overview, Runners, Components, Settings, About, Activity, Issues (the last one carries its count; a missing component counts too).
//   Overview: what needs a look, the notices, the Now lines, then In use now and Jobs (the jobs model, LOOK475).
//   Runners:  the machine's runners with Add runners, or why there are none.
//   Components: LOOK463 (D825), CRSP839 (D826, D827) what the machine needs installed; each row has its own button (Set up, Start Docker).
//   Settings: Share of this PC for CI (two sliders: CPUs and memory, D824), When it takes jobs (ONE control), Advanced (its rows open).
//   About:    what crsp found on the machine (read only), the short facts, the disks.
//   Activity: the uptime and the events (every change made on this page and what crsp did by itself).
//   Issues:   the Doctor's problems about this machine and its runners.
// The machine's actions (Restart the agent, Remove from the pool) are one menu on the title row. Every change saves at once and
// says "Saved · Undo" (D770); there is no Save bar. The tab is in the address (`?tab=`, Overview when it is missing); the old tab
// names land on the place that took over (`OLD_MACHINE_TABS`). The page passes data only: the tabs are the shared `Tabs`.
import { FactGrid, Pane, Stack, Tabs, Text, TextLink } from '@snap/ui';
import type { ReactNode } from 'react';
import { Navigate, useLocation, useParams, useSearchParams } from 'react-router-dom';
import { useSession } from '../../../../auth/session';
import { MachineDetail, type MachineParts } from '../../../machines/Machines';
import { takingState } from '../../../machines/MachinePolicy';
import { MachineHead } from '../../../pool/machine/MachineHead';
import { useClient } from '../../../../api/api';
import { useLoad } from '../../../../api/hooks';
import { modelGet, type RunnerProposalData } from '../../../runnermodel/api';
import { proposalPath } from '../../../runnermodel/RunnerProposal';
import { rulesOf, runningNow } from '../../../runnermodel/runnerCounts';
import { MODEL_WORDS, PROPOSAL_WORDS } from '../../../runnermodel/words';
import {
  MachineInUsePane,
  MachineJobsPane,
  useJobsModel,
} from '../../../runnermodel/MachineJobsPane';
import { NeedsALook } from '../../../pool/machine/NeedsALook';
import { MACHINES_PATH, REPOSITORIES_PATH } from '../../common/links';
import {
  MachineDisks,
  MachineShortFacts,
  useMachineOwn,
} from '../../common/machinePanes';
import { issuesLabel } from '../../common/pageTabs';
import {
  MACHINE_TABS,
  OLD_MACHINE_TABS,
  machineSpotPath,
  machineTabPath,
  type MachineTab,
} from '../../common/paths';
import { usePageCrumbs } from '../../../../shell/pageCrumbs';
import { MachineAdvanced } from './MachineAdvanced';
import { MachineComponents, rulesOf as componentRulesOf } from './MachineComponents';
import { MachineEvents } from './MachineEvents';
import { MachineFound } from './MachineFound';
import { MachineIssues, useMachineIssues } from './MachineIssues';
import { MachineMenu } from './MachineMenu';
import { MachineShare } from './MachineShare';
import { VmStartPane } from './VmStartPane';
import { MachineWork } from './MachineWork';
import { MACHINE_TABS_WORDS as W } from './machineTabWords';

const TAB_LABEL: Record<MachineTab, string> = {
  overview: W.overview,
  runners: W.runners,
  components: W.components,
  settings: W.settings,
  about: W.about,
  activity: W.activity,
  issues: W.issues,
};

/** The state of a machine as one fact for the Now pane: online, the other state, or offline with its reason. */
export function machineStateOf(m: MachineParts['m']): string {
  return m.online
    ? m.state === 'active'
      ? 'online'
      : m.state
    : `offline${m.state_reason ? `: ${m.state_reason}` : ''}`;
}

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
        to={old.spot ? machineSpotPath(id, old.spot) : machineTabPath(id, 'overview')}
        replace
      />
    );
  return (
    <MachineDetail
      compose={(p) => (
        <MachineTrail name={p.m.name}>
          <MachineTabs p={p} />
        </MachineTrail>
      )}
    />
  );
}

function MachineTabs({ p }: { p: MachineParts }) {
  const [query, setQuery] = useSearchParams();
  // A Doctor link to a problem of this machine (`#problem-...`) opens the Issues tab.
  const { hash } = useLocation();
  const tab: MachineTab =
    MACHINE_TABS.find((t) => t === query.get('tab')) ??
    (hash.startsWith('#problem-')
      ? 'issues'
      : hash === '#gate-max-wait' // the Doctor's link to the hook wait, now a row of Advanced
        ? 'settings'
        : 'overview');
  // The jobs model is read again after a save that moves it (the share), so every pane and the slider's jobs line follow it.
  const model = useJobsModel(p.m.id, [p.m.slots_used]);
  const changed = () => {
    model.reload();
    p.reload();
  };
  const { own, h, reload: reloadRunners, reloadHealth } = useMachineOwn(p.m);
  // CRSP839 (D827): what a component is needed for comes from the machine's runner rules (the jobs model and its runners).
  const rules = componentRulesOf(
    model.result.state === 'ready' ? model.result.data : undefined,
    own,
  );
  const found = useMachineIssues(p.m, own, rules);
  const issues = found.issues;
  const admin = useSession().can('admin');
  const taking = takingState(p.m);
  const whyNot = useSession().whyNot('admin');
  // LOOK508: the Runners fact says what the Runners tab heading says: the rules and the runners running now, one definition (runnerCounts.ts).
  const client = useClient();
  const proposal = useLoad(
    (signal) => modelGet<RunnerProposalData>(client, proposalPath(p.m.id), signal),
    [p.m.id, p.m.slots_used],
  ).result;
  return (
    <>
      <MachineHead m={p.m} switcher={false} action={<MachineMenu m={p.m} />} />
      <Tabs
        label={W.label}
        tabs={MACHINE_TABS.map((t) =>
          t === 'issues'
            ? {
                id: t,
                label: issuesLabel(issues.count),
                tone: issues.count > 0 ? ('problem' as const) : undefined,
              }
            : { id: t, label: TAB_LABEL[t], tone: undefined },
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
        <Stack gap="section">
          {p.notices}
          {p.recovery}
          <NeedsALook m={p.m} health={h} />
          <Pane title={W.nowTitle}>
            <Stack>
              <FactGrid
                dense
                items={[
                  { name: MODEL_WORDS.nowStatus, value: machineStateOf(p.m) },
                  {
                    name: MODEL_WORDS.nowRunners,
                    value: (
                      <TextLink to={machineTabPath(p.m.id, 'runners')}>
                        {proposal.state === 'ready' && rulesOf(proposal.data) > 0
                          ? PROPOSAL_WORDS.rulesLine(
                              rulesOf(proposal.data),
                              runningNow(own),
                            )
                          : MODEL_WORDS.nowRunnersNone}
                      </TextLink>
                    ),
                  },
                ]}
              />
              {taking.taking ? null : (
                <Text>
                  {taking.note ? `${taking.word}. ${taking.note}` : taking.word}
                </Text>
              )}
            </Stack>
          </Pane>
          <MachineInUsePane model={model} />
          <MachineJobsPane model={model} />
          {/* CRSP928 (D293): the start time of Windows VM jobs is on the machine page only. */}
          {h?.vm_start ? <VmStartPane report={h.vm_start} /> : null}
        </Stack>
      ) : null}
      {/* Settings holds every control that changes something. */}
      {tab === 'settings' ? (
        <Stack gap="section">
          <MachineShare m={p.m} model={model} onChanged={changed} />
          <MachineWork m={p.m} onChanged={p.reload} />
          <MachineAdvanced m={p.m} onChanged={changed} />
        </Stack>
      ) : null}
      {/* About: the facts that rarely change. */}
      {tab === 'about' ? (
        <Stack gap="section">
          <MachineFound m={p.m} />
          <MachineShortFacts m={p.m} />
          <MachineDisks m={p.m} />
        </Stack>
      ) : null}
      {/* Activity: what happened, the uptime first and the events after it. */}
      {tab === 'activity' ? (
        <Stack gap="section">
          {p.uptime}
          <MachineEvents machineId={p.m.id} name={p.m.name} />
        </Stack>
      ) : null}
      {tab === 'runners' ? p.runners : null}
      {/* LOOK463 (D825): what the machine needs installed, and the way to have crsp set up what is missing. */}
      {tab === 'components' ? (
        <MachineComponents
          m={p.m}
          admin={admin}
          why={whyNot}
          rules={rules}
          findings={issues.findings}
          versions={h?.versions?.components}
          reload={() => {
            found.reload();
            reloadHealth();
            p.reload();
          }}
        />
      ) : null}
      {tab === 'issues' ? (
        <MachineIssues
          issues={issues}
          admin={admin}
          reload={() => {
            found.reload();
            reloadRunners();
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

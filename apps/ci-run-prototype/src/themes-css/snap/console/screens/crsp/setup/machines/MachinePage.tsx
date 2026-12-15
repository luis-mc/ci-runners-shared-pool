// CRSP735, LOOK334 (owner D560-D563): Setup > Machines > one machine, no More section and no folded pane.
// LOOK385 (owner D680) replaces the one-page rule for this page: it has five tabs, Overview, Runners, Settings, Disks and
// Events, because one column mixed what is information, what sets up the machine and what sets up its runners.
//   Overview: what needs a look, the short facts, the jobs on this machine and the uptime (read only).
//   Runners:  the kept runners with Add runners, or why there are none.
//   Settings: when it works and the CI budget, with the tab's Save bar.   Disks: the disks and the disk fields, with their own Save bar.
//   Events:   what was recorded for the machine.
// The head and the machine actions stay above the tabs on every tab. The tab is in the address (`?tab=`, Overview when it is
// missing), so a link opens a tab. The field state lives in the machine body, so switching a tab loses nothing. LOOK368:
// "Jobs on this machine" follows the facts; the runners list is for a machine that keeps runners.
import { LinkButton, Pane, Tabs, Text } from '@snap/ui';
import type { ReactNode } from 'react';
import { useLocation, useParams, useSearchParams } from 'react-router-dom';
import { MachineDetail } from '../../../machines/Machines';
import { MachineDisks, MachineShortFacts, MachineTop } from '../../common/machinePanes';
import { usePageCrumbs } from '../../common/crumbs';
import { MACHINES_PATH, REPOSITORIES_PATH } from '../../common/links';
import { MACHINE_TABS, type MachineTab } from '../../common/paths';
import { MachineHead } from '../../../pool/machine/MachineHead';
import { MachineJobsPane, keepsRunners, useJobsModel } from '../../../runnermodel/MachineJobsPane';
import { MACHINE_TAB_WORDS as W, SYSTEM_WORD, type System } from '../../../runnermodel/words';
import { MachineEvents } from './MachineEvents';

const TAB_LABEL: Record<MachineTab, string> = {
  overview: W.overview,
  runners: W.runners,
  settings: W.settings,
  disks: W.disks,
  events: W.events,
};

/** The tab the address names; a link to a field of the settings (`#gate-max-wait`) opens Settings. */
function useMachineTab(): MachineTab {
  const [query] = useSearchParams();
  const { hash } = useLocation();
  const asked = MACHINE_TABS.find((t) => t === query.get('tab'));
  return asked ?? (hash === '#gate-max-wait' ? 'settings' : 'overview');
}

export function MachinePage() {
  const { id = '' } = useParams();
  const tab = useMachineTab();
  const [, setQuery] = useSearchParams();
  // LOOK368 (D89): Linux jobs need no runner objects, so a machine that keeps no runner has no runners list.
  const model = useJobsModel(id).result;
  const listRunners = model.state !== 'ready' || keepsRunners(model.data);
  return (
    <MachineDetail
      compose={(p) => (
        <MachineTrail id={id} name={p.m.name}>
          <MachineHead m={p.m} switcher={false} />
          {p.actions}
          <Tabs
            label={W.label}
            tabs={MACHINE_TABS.map((t) => ({ id: t, label: TAB_LABEL[t] }))}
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
              <MachineTop
                head={false}
                m={p.m}
                notices={
                  <>
                    {p.notices}
                    {p.recovery}
                  </>
                }
              />
              <MachineShortFacts m={p.m} />
              <MachineJobsPane machineId={id} />
              {p.uptime}
            </>
          ) : null}
          {tab === 'runners' ? (
            listRunners ? (
              p.runners
            ) : (
              <Pane title={W.runners}>
                <Text>
                  <b>{W.noRunnersTitle}</b>
                </Text>
                <Text>{W.noRunnersLinux}</Text>
                {p.m.os === 'windows' || p.m.os === 'macos' ? (
                  <>
                    <Text>{W.noRunnersKept(SYSTEM_WORD[p.m.os as System])}</Text>
                    <LinkButton to={`/pool/runners/add?machine=${p.m.id}&os=${p.m.os}`}>
                      {W.addRunners}
                    </LinkButton>
                  </>
                ) : null}
              </Pane>
            )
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
          {p.dialogs}
        </MachineTrail>
      )}
    />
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

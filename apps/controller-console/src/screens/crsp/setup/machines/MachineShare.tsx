// LOOK430 (owner D768), LOOK463 (owner D824): the share of a PC for CI is two sliders, "CPUs for jobs" (whole CPUs) and "Memory for jobs"
// (GB). The jobs at once follow from them and from the sizes of the jobs crsp measured; they are said once, on the Runners tab ("See what
// runs at once"), not here. Each slider saves when the person lets go, with "Saved · Undo" (D770). Shared parts only; the words are in
// content.md.
import { Message, Pane, Slider, Stack, Text, TextLink } from '@crsp/ui';
import { useEffect, useRef, useState } from 'react';
import type { Schemas } from '../../../../api/api';
import { useSession } from '../../../../auth/session';
import {
  limitSystemsOf,
  type JobsModelState,
  type MachineJobsModel,
} from '../../../runnermodel/MachineJobsPane';
import { limitsFor, pctOf } from '../../../runnermodel/shareModel';
import { MACHINE_ONE_WORDS as W } from '../../../runnermodel/words';
import { machineTabPath } from '../../common/paths';
import { keptUnits, pcTotals, systemsOf } from './machineBudget';
import { useMachineSave } from './useMachineSave';

type Machine = Schemas['Machine'];

/** The controller keeps a budget between 10 and 95 percent (MachineSettings). */
export const SHARE_MIN = 10;
export const SHARE_MAX = 95;
const clampPct = (n: number) => Math.min(SHARE_MAX, Math.max(SHARE_MIN, n));
/** The whole units of a total the controller accepts: 10 to 95 percent of it, at least one. */
const range = (total: number) => {
  const min = Math.max(1, Math.ceil((total * SHARE_MIN) / 100));
  return { min, max: Math.max(min, Math.floor((total * SHARE_MAX) / 100)) };
};

/** What the controller will run at once of each system: its own answer (`limits`), the saved or default ones. A system the machine does not run is left out (a limit is 1 or more). */
const limitsOf = (model: MachineJobsModel) => ({ ...model.limits });

/**
 * LOOK475 + LOOK463: the jobs at once come from the controller's jobs model and are not said here (D824: the Runners tab says them once).
 * A change of the CPUs or the memory moves them, so the slider saves the limits worked out for the new share (`limitsFor`, which the
 * controller uses too) with it (`job_limits`), and Undo puts the saved ones back.
 */
export function MachineShare({
  m,
  model,
  onChanged,
}: {
  m: Machine;
  model: JobsModelState;
  onChanged: () => void;
}) {
  const session = useSession();
  const saver = useMachineSave(m, onChanged);
  const total = pcTotals(m);
  const now = keptUnits(m);
  const [cpus, setCpus] = useState(now.cpus);
  const [gb, setGb] = useState(now.gb);
  useEffect(() => setCpus(now.cpus), [now.cpus]);
  useEffect(() => setGb(now.gb), [now.gb]);
  const off = session.can('admin') ? undefined : session.whyNot('admin');
  const loaded = model.result.state === 'ready' ? model.result.data : undefined;
  const systems = loaded ? limitSystemsOf(loaded) : systemsOf(m);
  const undo = {
    budget_cpu_pct: m.settings.budget_cpu_pct,
    budget_memory_pct: m.settings.budget_memory_pct,
    ...(loaded ? { job_limits: limitsOf(loaded) } : {}),
  };
  // The WSL cap line. pending_idle comes from an older agent; restarting and failed follow an approval (CRSP976).
  const wsl = m.policy?.wsl_cap;
  const wslBusy = wsl?.state === 'restarting' || wsl?.state === 'pending_idle';
  // The page hands a new `onChanged` on every render; the timer keeps the latest one and is not reset by it.
  const again = useRef(onChanged);
  again.current = onChanged;
  useEffect(() => {
    if (!wslBusy) return;
    const timer = setInterval(() => again.current(), 2000);
    return () => clearInterval(timer);
  }, [wslBusy]);
  if (total.cpus <= 0 || total.gb <= 0)
    return (
      <Pane title={W.shareTitle} id="share">
        <Stack>
          <Text tone="muted">{W.shareUnknown}</Text>
          {wsl ? <WslLine cap={wsl} /> : null}
        </Stack>
      </Pane>
    );
  const cr = range(total.cpus);
  const mr = range(total.gb);
  return (
    <Pane title={W.shareTitle} id="share">
      <Stack>
        <Slider
          label={W.shareCpusLabel}
          help={W.shareCpusHelp}
          value={cpus}
          min={cr.min}
          max={cr.max}
          step={1}
          valueText={W.shareCpusValue(cpus, total.cpus)}
          onChange={setCpus}
          onCommit={(n) =>
            saver.save(
              W.savedCpus(n, total.cpus),
              {
                budget_cpu_pct: clampPct(pctOf(n, total.cpus)),
                job_limits: limitsFor(n, gb, systems),
              },
              undo,
            )
          }
          disabledReason={off}
        />
        <Slider
          label={W.shareMemoryLabel}
          help={W.shareMemoryHelp}
          value={gb}
          min={mr.min}
          max={mr.max}
          step={1}
          valueText={W.shareMemoryValue(gb, total.gb)}
          onChange={setGb}
          onCommit={(n) =>
            saver.save(
              W.savedMemory(n, total.gb),
              {
                budget_memory_pct: clampPct(pctOf(n, total.gb)),
                job_limits: limitsFor(cpus, n, systems),
              },
              undo,
            )
          }
          disabledReason={off}
        />
        <Text>
          <TextLink to={machineTabPath(m.id, 'runners')}>{W.seeRunsAtOnce}</TextLink>
        </Text>
        {wsl ? <WslLine cap={wsl} /> : null}
        {saver.note}
      </Stack>
    </Pane>
  );
}

function WslLine({
  cap,
}: {
  cap: NonNullable<NonNullable<Machine['policy']>['wsl_cap']>;
}) {
  switch (cap.state) {
    case 'pending_idle':
      return (
        <Text tone="muted">
          {W.wslPending(cap.desired_memory_gib, cap.running_linux_jobs)}
        </Text>
      );
    case 'restarting':
      return <Text tone="muted">{W.wslRestarting(cap.desired_memory_gib)}</Text>;
    case 'failed':
      return <Message tone="problem">{W.wslFailed(cap.detail)}</Message>;
    default:
      // measuring, proposed, approved_waiting, dismissed and no_room say what the file holds now; the
      // proposal and its approval get their own screen (CRSP944).
      if (cap.state !== 'applied' && cap.applied_memory_gib === undefined) return null;
      return (
        <Text tone="muted">
          {cap.restarted_idle
            ? W.wslRestarted(cap.desired_memory_gib)
            : W.wslApplied(cap.applied_memory_gib ?? cap.desired_memory_gib)}
        </Text>
      );
  }
}

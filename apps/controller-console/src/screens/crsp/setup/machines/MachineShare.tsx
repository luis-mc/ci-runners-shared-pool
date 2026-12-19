// LOOK430 (owner D768): the one slider of the machine page, "Share of this PC for CI". The CPUs, the memory and the jobs at once
// follow from it and from the sizes of the jobs crsp measured; the line under the slider shows them, read only. It saves when the
// person lets go, with "Saved · Undo" (D770). Shared parts only; the words are in content.md.
import { Pane, Slider, Stack, Text } from '@crsp/ui';
import { useEffect, useState } from 'react';
import type { Schemas } from '../../../../api/api';
import { useSession } from '../../../../auth/session';
import { Load } from '../../../common';
import {
  limitSystemsOf,
  type JobsModelState,
  type MachineJobsModel,
} from '../../../runnermodel/MachineJobsPane';
import { MACHINE_ONE_WORDS as W } from '../../../runnermodel/words';
import {
  jobsPhrase,
  keptUnits,
  limitsFor,
  pcTotals,
  shareOf,
  systemsOf,
} from './machineBudget';
import { useMachineSave } from './useMachineSave';

type Machine = Schemas['Machine'];

/** The controller keeps a budget between 10 and 95 percent (MachineSettings). */
export const SHARE_MIN = 10;
export const SHARE_MAX = 95;

/** What the controller will run at once of each system: its own answer (`limits`), the saved or default ones. A system the machine does not run is left out (a limit is 1 or more). */
const limitsOf = (model: MachineJobsModel) => ({ ...model.limits });

/**
 * LOOK475: the jobs at once come from the controller's jobs model. While the handle is moved the line shows the same rule worked
 * out for the new share (`limitsFor`, which the controller uses too), and the share saves the limits with it (`job_limits`).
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
  const cpuPct = m.settings.budget_cpu_pct;
  const memPct = m.settings.budget_memory_pct;
  const [value, setValue] = useState(cpuPct);
  useEffect(() => setValue(cpuPct), [cpuPct]);
  const byHand = cpuPct !== memPct;
  // CPUs and memory kept apart by hand (Advanced): the line shows what is saved, until the slider moves.
  const kept = keptUnits(m);
  const live = shareOf(m, value);
  const moved = value !== cpuPct;
  const shown = !moved && byHand ? kept : live;
  const loaded = model.result.state === 'ready' ? model.result.data : undefined;
  const systems = loaded ? limitSystemsOf(loaded) : systemsOf(m);
  const undo = {
    budget_cpu_pct: cpuPct,
    budget_memory_pct: memPct,
    ...(loaded ? { job_limits: limitsOf(loaded) } : {}),
  };
  const line = (jobs: string) =>
    W.shareLine(jobs, shown.cpus, total.cpus, shown.gb, total.gb);
  return (
    <Pane title={W.shareTitle} id="share">
      <Stack>
        <Slider
          label={W.shareLabel}
          help={W.shareHelp}
          value={value}
          min={SHARE_MIN}
          max={SHARE_MAX}
          step={5}
          valueText={W.shareValue(value)}
          onChange={setValue}
          onCommit={(n) =>
            saver.save(
              W.savedShare(n),
              {
                budget_cpu_pct: n,
                budget_memory_pct: n,
                // Without the PC's size (the agent has not reported it) there is nothing to work the limits out from.
                ...(total.cpus > 0 && total.gb > 0
                  ? {
                      job_limits: limitsFor(
                        shareOf(m, n).cpus,
                        shareOf(m, n).gb,
                        systems,
                      ),
                    }
                  : {}),
              },
              undo,
            )
          }
          disabledReason={session.can('admin') ? undefined : session.whyNot('admin')}
        />
        {total.cpus > 0 ? (
          moved ? (
            <Text>{line(jobsPhrase(live.limits))}</Text>
          ) : (
            <Load result={model.result} what={W.shareLineWhat} reload={model.reload}>
              {(data) => <Text>{line(jobsPhrase(limitsOf(data)))}</Text>}
            </Load>
          )
        ) : null}
        {byHand ? <Text tone="muted">{W.shareByHand}</Text> : null}
        {saver.note}
      </Stack>
    </Pane>
  );
}

// LOOK430 (owner D768): the one slider of the machine page, "Share of this PC for CI". The CPUs, the memory and the jobs at once
// follow from it and from the sizes of the jobs crsp measured; the line under the slider shows them, read only. It saves when the
// person lets go, with "Saved · Undo" (D770). Shared parts only; the words are in content.md.
import { Message, Pane, Slider, Stack, Text } from '@crsp/ui';
import { useEffect, useState } from 'react';
import type { Schemas } from '../../../../api/api';
import { useSession } from '../../../../auth/session';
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

export function MachineShare({ m, onChanged }: { m: Machine; onChanged: () => void }) {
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
  const shown = value === cpuPct && byHand ? kept : live;
  const limits =
    value === cpuPct && byHand
      ? limitsFor(kept.cpus, kept.gb, systemsOf(m))
      : live.limits;
  // D769: crsp writes `.wslconfig` and restarts WSL when no Linux job runs; the page says what it did.
  const wsl = m.policy?.wsl_cap;
  const wslBusy = wsl?.state === 'restarting' || wsl?.state === 'pending_idle';
  useEffect(() => {
    if (!wslBusy) return;
    const timer = setInterval(onChanged, 2000);
    return () => clearInterval(timer);
  }, [wslBusy, onChanged]);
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
              { budget_cpu_pct: n, budget_memory_pct: n },
              { budget_cpu_pct: cpuPct, budget_memory_pct: memPct },
            )
          }
          disabledReason={session.can('admin') ? undefined : session.whyNot('admin')}
        />
        {total.cpus > 0 ? (
          <Text>
            {W.shareLine(jobsPhrase(limits), shown.cpus, total.cpus, shown.gb, total.gb)}
          </Text>
        ) : null}
        {byHand ? <Text tone="muted">{W.shareByHand}</Text> : null}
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
      return (
        <Text tone="muted">
          {cap.restarted_idle
            ? W.wslRestarted(cap.desired_memory_gib)
            : W.wslApplied(cap.applied_memory_gib ?? cap.desired_memory_gib)}
        </Text>
      );
  }
}

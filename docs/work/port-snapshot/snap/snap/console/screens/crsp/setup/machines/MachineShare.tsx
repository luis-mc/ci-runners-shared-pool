// LOOK413 (owner D768, D769): the one slider of the machine page, "Share of this PC for CI". The CPUs, the memory and the jobs at once
// follow from it and from the sizes of the jobs crsp measured; the line under the slider shows them, read only. A PC whose Linux jobs run in
// WSL 2 also gets its memory cap from the share: crsp writes `.wslconfig` itself and restarts WSL when no Linux job runs, so the page only
// says what it set. Saves when the person lets go, with "Saved · Undo" (D770). Shared parts only; the words are in content.md.
import { Pane, Slider, Stack, Text } from '@snap/ui';
import { useEffect, useState } from 'react';
import type { Schemas } from '../../../../api/api';
import { useSession } from '../../../../auth/session';
import { budgetTotals } from '../../../budgetWords';
import type { MachineJobsModel } from '../../../runnermodel/api';
import { limitSystemsOf } from '../../../runnermodel/MachineJobsPane';
import { deriveShare } from '../../../runnermodel/shareModel';
import { MACHINE_ONE_WORDS as W, SYSTEM_WORD } from '../../../runnermodel/words';
import { useMachineSave } from './useMachineSave';

type Machine = Schemas['Machine'];

/** "1 Linux and 1 Windows job", Linux first, from the limits of the share. */
export function jobsPhrase(limits: MachineJobsModel['limits']): string {
  const order = (['linux', 'windows', 'macos'] as const).filter((os) => (limits[os] ?? 0) > 0);
  return W.jobsPhrase(order.map((os) => ({ n: limits[os] ?? 0, os: SYSTEM_WORD[os] })));
}

export function MachineShare({
  m,
  model,
  onChanged,
}: {
  m: Machine;
  model: MachineJobsModel | undefined;
  onChanged: () => void;
}) {
  const session = useSession();
  const saver = useMachineSave(m, onChanged);
  const total = budgetTotals(m);
  const cpuPct = m.settings.budget_cpu_pct;
  const memPct = m.settings.budget_memory_pct;
  const [value, setValue] = useState(cpuPct);
  useEffect(() => setValue(cpuPct), [cpuPct]);
  const systems = model ? limitSystemsOf(model) : [];
  const live = deriveShare(value, total, systems);
  // CPUs and memory kept apart by hand (Advanced): the line shows what is saved, until the slider moves.
  const byHand = cpuPct !== memPct;
  const shown = value === cpuPct && byHand ? deriveShare(cpuPct, { cpus: total.cpus, gb: 0 }, systems) : live;
  const gb = value === cpuPct && byHand ? Math.max(1, Math.round((total.gb * memPct) / 100)) : live.gb;
  const limits = value === cpuPct && byHand ? (model?.limits ?? live.limits) : live.limits;
  const running = model?.now.linux?.jobs ?? 0;
  const wsl = model?.wsl;
  return (
    <Pane title={W.shareTitle} id="share">
      <Stack>
        <Slider
          label={W.shareLabel}
          help={W.shareHelp}
          value={value}
          min={10}
          max={100}
          step={5}
          valueText={W.shareValue(value)}
          onChange={setValue}
          onCommit={(n) => {
            const next = deriveShare(n, total, systems);
            saver.save(
              W.savedShare(n),
              { budget_cpu_pct: n, budget_memory_pct: n, job_limits: next.limits },
              { budget_cpu_pct: cpuPct, budget_memory_pct: memPct, job_limits: model?.limits ?? {} },
            );
          }}
          disabledReason={session.can('admin') ? undefined : session.whyNot('admin')}
        />
        <Text>{W.shareLine(jobsPhrase(limits), shown.cpus, total.cpus, gb, total.gb)}</Text>
        {byHand ? <Text tone="muted">{W.shareByHand}</Text> : null}
        {wsl ? <Text tone="muted">{W.wslLine(Math.min(gb, wsl.spare_gb), running)}</Text> : null}
        {saver.note}
      </Stack>
    </Pane>
  );
}

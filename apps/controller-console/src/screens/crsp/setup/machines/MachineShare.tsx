// LOOK430 (owner D768), LOOK463 (owner D824): the share of a PC for CI is two sliders, "CPUs for jobs" (whole CPUs) and "Memory for jobs"
// (GB). The jobs at once follow from them and from the sizes of the jobs crsp measured; they are said once, on the Runners tab ("See what
// runs at once"), not here. Each slider saves when the person lets go, with "Saved · Undo" (D770). Shared parts only; the words are in
// content.md.
import { Pane, Slider, Stack, Text, TextLink } from '@crsp/ui';
import { useEffect, useState } from 'react';
import type { Schemas } from '../../../../api/api';
import { useSession } from '../../../../auth/session';
import { pctOf } from '../../../runnermodel/shareModel';
import { MACHINE_ONE_WORDS as W } from '../../../runnermodel/words';
import { machineTabPath } from '../../common/paths';
import { keptUnits, pcTotals } from './machineBudget';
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

export function MachineShare({ m, onChanged }: { m: Machine; onChanged: () => void }) {
  const session = useSession();
  const saver = useMachineSave(m, onChanged);
  const total = pcTotals(m);
  const now = keptUnits(m);
  const [cpus, setCpus] = useState(now.cpus);
  const [gb, setGb] = useState(now.gb);
  useEffect(() => setCpus(now.cpus), [now.cpus]);
  useEffect(() => setGb(now.gb), [now.gb]);
  const off = session.can('admin') ? undefined : session.whyNot('admin');
  const undo = {
    budget_cpu_pct: m.settings.budget_cpu_pct,
    budget_memory_pct: m.settings.budget_memory_pct,
  };
  if (total.cpus <= 0 || total.gb <= 0)
    return (
      <Pane title={W.shareTitle} id="share">
        <Text tone="muted">{W.shareUnknown}</Text>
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
              { budget_cpu_pct: clampPct(pctOf(n, total.cpus)) },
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
              { budget_memory_pct: clampPct(pctOf(n, total.gb)) },
              undo,
            )
          }
          disabledReason={off}
        />
        <Text>
          <TextLink to={machineTabPath(m.id, 'runners')}>{W.seeRunsAtOnce}</TextLink>
        </Text>
        {saver.note}
      </Stack>
    </Pane>
  );
}

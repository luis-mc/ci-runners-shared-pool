// LOOK413 (owner D768, D769), LOOK463 (owner D824): the share of a PC for CI is two sliders, "CPUs for jobs" (whole CPUs) and "Memory for jobs"
// (GB), the same two numbers the Runners tab uses for its verdict and its table. This card says no jobs-at-once figure: how many jobs fit
// depends on the sizes of the jobs, and that is said once, on the Runners tab ("See what runs at once"). A PC whose Linux jobs run in WSL 2 also
// gets its WSL cap from the memory slider: a new value only proposes a cap, which the owner approves under WSL memory (CRSP944, row 12b). Saves when the person lets go, with "Saved · Undo" (D770). Shared parts only; the words are in content.md.
import { Pane, Slider, Stack, Text, TextLink } from '@snap/ui';
import { useEffect, useState } from 'react';
import { useClient } from '../../../../api/api';
import { modelPost } from '../../../runnermodel/api';
import { WSL_WORDS } from './words944';
import type { Schemas } from '../../../../api/api';
import { useSession } from '../../../../auth/session';
import { budgetInUnits, budgetTotals, shareOf } from '../../../budgetWords';
import type { MachineJobsModel } from '../../../runnermodel/api';
import { limitSystemsOf } from '../../../runnermodel/MachineJobsPane';
import { limitsFor } from '../../../runnermodel/shareModel';
import { MACHINE_ONE_WORDS as W } from '../../../runnermodel/words';
import { machineTabPath } from '../../common/paths';
import { useMachineSave } from './useMachineSave';

type Machine = Schemas['Machine'];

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
  const client = useClient();
  const total = budgetTotals(m);
  const now = budgetInUnits(m);
  const [cpus, setCpus] = useState(now.cpus);
  const [gb, setGb] = useState(now.gb);
  useEffect(() => setCpus(now.cpus), [now.cpus]);
  useEffect(() => setGb(now.gb), [now.gb]);
  const systems = model ? limitSystemsOf(model) : [];
  const wsl = model?.wsl;
  const off = session.can('admin') ? undefined : session.whyNot('admin');
  const undo = {
    budget_cpu_pct: m.settings.budget_cpu_pct,
    budget_memory_pct: m.settings.budget_memory_pct,
    job_limits: model?.limits ?? {},
  };
  return (
    <Pane title={W.shareTitle} id="share">
      <Stack>
        <Slider
          label={W.shareCpusLabel}
          help={W.shareCpusHelp}
          value={cpus}
          min={1}
          max={Math.max(1, total.cpus)}
          step={1}
          valueText={W.shareCpusValue(cpus, total.cpus)}
          onChange={setCpus}
          onCommit={(n) =>
            saver.save(
              W.savedCpus(n, total.cpus),
              {
                budget_cpu_pct: shareOf(n, total.cpus),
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
          min={1}
          max={Math.max(1, total.gb)}
          step={1}
          valueText={W.shareMemoryValue(gb, total.gb)}
          onChange={setGb}
          onCommit={(n) => {
            saver.save(
              W.savedMemory(n, total.gb),
              {
                budget_memory_pct: shareOf(n, total.gb),
                job_limits: limitsFor(cpus, n, systems),
              },
              undo,
            );
            if (wsl)
              void modelPost(client, `/api/v1/machines/${m.id}/wsl-cap`, {
                action: 'propose',
                gb: Math.min(n, wsl.spare_gb),
              });
          }}
          disabledReason={off}
        />
        {wsl ? (
          <Text tone="muted">
            {WSL_WORDS.sliderNote}{' '}
            <TextLink to={machineTabPath(m.id, 'overview')}>{WSL_WORDS.see}</TextLink>
          </Text>
        ) : null}
        <Text>
          <TextLink to={machineTabPath(m.id, 'runners')}>{W.seeRunsAtOnce}</TextLink>
        </Text>
        {saver.note}
      </Stack>
    </Pane>
  );
}

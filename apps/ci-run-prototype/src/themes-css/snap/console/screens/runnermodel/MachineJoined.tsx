// LOOK368 (D91, RES23 section 4 step 1): at Done of Add a machine, what the new machine can run, its CI budget with
// the basis, and, when Docker answers there, the one question "Run Linux jobs in fresh containers on this machine?
// (recommended)" with Yes preselected. Nothing else to pick. The wizard's Done button saves the answer.
import { ChoiceField, FactGrid, Pane, Stack } from '@snap/ui';
import type { ApiClient } from '@snap/contract';
import { Load } from '../common';
import { modelPut, type MachineJobsModel } from './api';
import { SystemRows, budgetFacts, useJobsModel } from './MachineJobsPane';
import { MODEL_WORDS } from './words';

export const saveContainers = (client: ApiClient, machineId: string, on: boolean) =>
  modelPut<MachineJobsModel>(
    client,
    `/api/v1/machines/${encodeURIComponent(machineId)}/linux-containers`,
    { on },
  );

/** "No" to the question: Linux jobs keep a runner on a Linux machine, and a Windows machine runs no Linux jobs. */
function withoutContainers(m: MachineJobsModel): MachineJobsModel {
  return {
    ...m,
    systems: m.systems.flatMap((s) =>
      s.os !== 'linux' || s.how !== 'container'
        ? [s]
        : m.systems.some((x) => x.os !== 'linux')
          ? []
          : [{ os: 'linux' as const, how: 'kept' as const, kept: { count: 1, size: 'medium' as const } }],
    ),
  };
}

/** A machine that runs Windows (or macOS) jobs itself and Linux jobs in Docker beside them: Docker in WSL2. */
const wsl = (m: MachineJobsModel) => m.systems.some((s) => s.os === 'windows');

export function MachineJoined({
  machineId,
  containers,
  onContainers,
}: {
  machineId: string;
  containers: boolean;
  onContainers: (on: boolean) => void;
}) {
  const { result, reload } = useJobsModel(machineId);
  return (
    <Pane title={MODEL_WORDS.canRun}>
      <Load result={result} what="what this machine can run" reload={reload}>
        {(m) => (
          <Stack>
            {/* LOOK376: with Docker the question below says how Linux jobs run, so no Linux line repeats it. */}
            {(() => {
              const shown = containers ? m : withoutContainers(m);
              const rows = m.docker ? shown.systems.filter((s) => s.os !== 'linux') : shown.systems;
              return rows.length > 0 ? <SystemRows m={{ ...shown, systems: rows }} /> : null;
            })()}
            {m.docker ? (
              // D650: a Windows machine with Docker in WSL2 gets the same one-time question; its Windows jobs stay native.
              <ChoiceField
                label={MODEL_WORDS.containersQuestion}
                {...(wsl(m) ? { help: MODEL_WORDS.containersWslHelp } : {})}
                value={containers ? 'yes' : 'no'}
                onChange={(v) => onContainers(v === 'yes')}
                choices={[
                  { value: 'yes', label: MODEL_WORDS.containersYes },
                  wsl(m)
                    ? { value: 'no', label: MODEL_WORDS.containersWslNo }
                    : {
                        value: 'no',
                        label: MODEL_WORDS.containersNo,
                        description: MODEL_WORDS.containersNoHelp,
                      },
                ]}
              />
            ) : null}
            <FactGrid dense items={budgetFacts(m)} />
          </Stack>
        )}
      </Load>
    </Pane>
  );
}

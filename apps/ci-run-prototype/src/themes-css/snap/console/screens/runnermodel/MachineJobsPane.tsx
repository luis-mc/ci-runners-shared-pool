// LOOK368 (D87, D88, D89, D92, D95): the machine page's "Jobs on this machine" pane. One plain line per system it runs
// (Linux: a fresh container each time; Windows and macOS: a kept runner, cleaned between jobs), the CI budget in plain
// numbers with its basis (measured or measuring), the job slots, capacity used / reserved / free now, and what kept
// runners hold while idle. Shared parts only (StatusRow, FactGrid, MeterRow); words from words.ts.
import {
  FactGrid,
  LinkButton,
  MeterRow,
  Pane,
  Stack,
  Status,
  StatusRow,
  StatusRows,
  Text,
} from '@snap/ui';
import { useClient } from '../../api/api';
import { useLoad } from '../../api/hooks';
import { Load } from '../common';
import { modelGet, type MachineJobsModel } from './api';
import { machineTabPath } from '../crsp/common/paths';
import { HOW_LINE, HOW_LINE_NO_DOCKER, MODEL_WORDS } from './words';

export const jobsModelPath = (machineId: string) =>
  `/api/v1/machines/${encodeURIComponent(machineId)}/jobs-model`;

/**
 * Whether the machine keeps runners: only then does its page list runners (D89). LOOK372: a system with no kept runner
 * yet has its Add runners on its own line above, so an empty runners pane is not drawn.
 */
export const keepsRunners = (m: MachineJobsModel): boolean =>
  m.systems.some((s) => s.how === 'kept' && (s.kept?.count ?? 0) > 0);

export function useJobsModel(machineId: string) {
  const client = useClient();
  return useLoad(
    (signal) => modelGet<MachineJobsModel>(client, jobsModelPath(machineId), signal),
    [machineId],
  );
}

/** The lines of what the machine runs, as status rows (also drawn by Add a machine at Done). */
export function SystemRows({ m }: { m: MachineJobsModel }) {
  return (
    <StatusRows label={MODEL_WORDS.runsTitle}>
      {m.systems.map((s) => {
        const none = s.how === 'kept' && (s.kept?.count ?? 0) === 0;
        return (
          <StatusRow
            key={s.os}
            kind={none ? 'off' : 'ok'}
            word={MODEL_WORDS.howWord[none ? 'none' : s.how]}
            title={s.no_docker ? HOW_LINE_NO_DOCKER : HOW_LINE[s.os]}
            detail={
              s.how === 'container'
                ? MODEL_WORDS.linuxUpTo(m.slots)
                : none
                  ? MODEL_WORDS.noKeptYet(s.os)
                  : `${MODEL_WORDS.keptCount(s.kept?.count ?? 0, s.kept?.size ?? 'medium')}. ${MODEL_WORDS.recycleLine(m.recycle.jobs, m.recycle.days)}`
            }
            actions={
              none ? (
                <LinkButton to={`${machineTabPath(m.machine_id, 'runners')}&add=1`}>
                  {MODEL_WORDS.addRunners}
                </LinkButton>
              ) : undefined
            }
          />
        );
      })}
    </StatusRows>
  );
}

/** The budget facts: "Use up to N CPUs and M GB for CI", its basis and recommendation, and the job slots. */
export function budgetFacts(m: MachineJobsModel) {
  const b = m.budget;
  return [
    {
      name: MODEL_WORDS.budgetName,
      value: (
        <Stack>
          <Text>{MODEL_WORDS.budget(b.cpus, b.total_cpus, b.memory_gb, b.total_memory_gb)}</Text>
          <Text tone="muted">
            {b.basis === 'measured' && b.recommended
              ? MODEL_WORDS.budgetMeasured(b.recommended.cpus, b.recommended.memory_gb)
              : MODEL_WORDS.budgetMeasuring(b.hours_left ?? 24)}
          </Text>
        </Stack>
      ),
    },
    {
      name: MODEL_WORDS.basisName,
      value: (
        <Status
          kind={b.basis === 'measured' ? 'ok' : 'running'}
          word={MODEL_WORDS.basis[b.basis]}
        />
      ),
    },
    { name: MODEL_WORDS.slotsName, value: MODEL_WORDS.slots(m.slots) },
  ];
}

export function MachineJobsPane({ machineId }: { machineId: string }) {
  const { result, reload } = useJobsModel(machineId);
  return (
    <Pane title={MODEL_WORDS.paneTitle}>
      <Load result={result} what="how this machine runs jobs" reload={reload}>
        {(m) => {
          const c = m.capacity;
          return (
            <Stack>
              <SystemRows m={m} />
              <FactGrid
                items={[
                  ...budgetFacts(m),
                  {
                    name: MODEL_WORDS.reservedIdleName,
                    value: MODEL_WORDS.reservedIdle(
                      m.reserved_idle.cpus,
                      m.reserved_idle.memory_gb,
                    ),
                  },
                ]}
              />
              <MeterRow
                meters={[
                  {
                    key: 'cpu',
                    label: 'CPUs',
                    value: c.cpus.used + c.cpus.reserved,
                    max: m.budget.cpus,
                    text: MODEL_WORDS.cpuMeter(c.cpus.used, c.cpus.reserved, c.cpus.free),
                  },
                  {
                    key: 'memory',
                    label: 'Memory',
                    value: c.memory_gb.used + c.memory_gb.reserved,
                    max: m.budget.memory_gb,
                    text: MODEL_WORDS.memoryMeter(
                      c.memory_gb.used,
                      c.memory_gb.reserved,
                      c.memory_gb.free,
                    ),
                  },
                ]}
              />
              <Text tone="muted">
                {m.budget.basis === 'measured'
                  ? MODEL_WORDS.sharing
                  : MODEL_WORDS.sharingMeasuring}
              </Text>
            </Stack>
          );
        }}
      </Load>
    </Pane>
  );
}

// LOOK368 (D87, D88, D89, D92, D95), LOOK394 (D718, D721): the machine page's "Jobs on this machine" pane. One plain line per system
// it runs (Linux: a fresh container each time; Windows and macOS: a persistent runner, cleaned between jobs), the one CI budget in plain
// numbers with its basis, one live use bar coloured by what runs now (Windows or macOS jobs, Linux jobs, free), one line per system
// with its limit at once, and the jobs that wait for room. Nothing is reserved. Shared parts only (StatusRow, FactGrid, StateStrip).
import {
  FactGrid,
  LinkButton,
  Pane,
  Stack,
  Status,
  StatusRow,
  StateStrip,
  StatusRows,
  Text,
  TextLink,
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
 * Whether the machine keeps runners: only then does its page list runners (D89). LOOK372: a system with no persistent runner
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
                ? undefined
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

/** The budget facts: "Jobs may use N of M CPUs and G of T GB", its basis and recommendation. */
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
  ];
}

/** Whether Linux jobs run in WSL 2 on this machine (a Windows host), for the line "Linux jobs (WSL 2)". */
const inWsl = (m: MachineJobsModel) => m.systems.some((s) => s.os === 'windows') && Boolean(m.wsl);

/** D721: the live use of the one budget, by what runs now (Windows or macOS jobs, Linux jobs, free). */
export function BudgetUse({ m }: { m: MachineJobsModel }) {
  const b = m.budget;
  const kept = (['windows', 'macos'] as const).filter((os) => m.now[os]);
  const parts = [
    ...kept.map((os) => ({
      key: os,
      // not `running`: that kind is drawn underlined in some themes and read as a link (LOOK395)
      kind: 'ok' as const,
      word: MODEL_WORDS.useWord(os),
      count: m.now[os]?.cpus ?? 0,
    })),
    ...(m.now.linux
      ? [{ key: 'linux', kind: 'info' as const, word: MODEL_WORDS.useWord('linux'), count: m.now.linux.cpus }]
      : []),
    { key: 'free', kind: 'off' as const, word: MODEL_WORDS.useFree, count: m.capacity.cpus.free },
  ].filter((x) => x.count > 0);
  return (
    <Stack gap="tight">
      <Text>
        {MODEL_WORDS.useLabel(m.capacity.cpus.used, b.cpus, b.memory_gb, m.capacity.memory_gb.used)}
      </Text>
      <StateStrip items={parts} label={MODEL_WORDS.useTitle} />
    </Stack>
  );
}

/** The systems a machine has a limit for, Windows or macOS before Linux (the order of the bar). */
export const limitSystemsOf = (m: MachineJobsModel) =>
  m.systems
    .map((s) => s.os)
    .filter((os, i, all) => all.indexOf(os) === i)
    .sort((a, b) => Number(a === 'linux') - Number(b === 'linux'));

/** D721: one line per system with its limit at once, and the jobs that do not fit now. */
export function limitFacts(m: MachineJobsModel) {
  const wsl = inWsl(m);
  const lines = limitSystemsOf(m).map((os) => ({
    name: MODEL_WORDS.atOnceName(os, wsl),
    value: MODEL_WORDS.atOnce(m.limits[os] ?? 0),
  }));
  return [
    ...lines,
    {
      name: MODEL_WORDS.waitingName,
      value:
        m.waiting.length === 0
          ? MODEL_WORDS.waitingNone
          : m.waiting.map((w) => MODEL_WORDS.waitingLine(w.jobs, w.os, w.cpus)).join('; '),
    },
  ];
}

/** LOOK395 (D723): the Budget tab's top: the live use of the CI budget, the jobs that wait, and the one note that nothing is reserved. */
export function BudgetNowPane({ machineId }: { machineId: string }) {
  const { result, reload } = useJobsModel(machineId);
  return (
    <Pane title={MODEL_WORDS.useTabTitle}>
      <Load result={result} what="how this machine runs jobs" reload={reload}>
        {(m) => (
          <Stack>
            <BudgetUse m={m} />
            <FactGrid items={limitFacts(m).filter((f) => f.name === MODEL_WORDS.waitingName)} dense />
            <Text tone="muted">{MODEL_WORDS.oneBudget(limitSystemsOf(m))}</Text>
          </Stack>
        )}
      </Load>
    </Pane>
  );
}

/** LOOK395: the Overview's "Jobs" cluster, one plain line per system it runs (kept or fresh). */
export function MachineJobsPane({ machineId }: { machineId: string }) {
  const { result, reload } = useJobsModel(machineId);
  return (
    <Pane title={MODEL_WORDS.jobsTitle}>
      <Load result={result} what="how this machine runs jobs" reload={reload}>
        {(m) => <SystemRows m={m} />}
      </Load>
    </Pane>
  );
}

export interface NowLines {
  state: string;
  disk: string;
  runners: string;
}

/**
 * LOOK395 (D723, D725): the Overview's "Now" cluster: the state and one summary line per topic tab, each a link to its tab.
 * The page passes the words of the disk and runner lines; the budget line is read here from the same model as its tab.
 */
export function MachineNowPane({ machineId, lines }: { machineId: string; lines: NowLines }) {
  const { result, reload } = useJobsModel(machineId);
  return (
    <Pane title={MODEL_WORDS.nowTitle}>
      <Load result={result} what="how this machine runs jobs" reload={reload}>
        {(m) => {
          const waiting = m.waiting.reduce((n, w) => n + w.jobs, 0);
          return (
            <FactGrid
              dense
              items={[
                { name: MODEL_WORDS.nowStatus, value: lines.state },
                {
                  name: MODEL_WORDS.nowBudget,
                  value: (
                    <TextLink to={machineTabPath(machineId, 'budget')}>
                      {MODEL_WORDS.nowBudgetLine(m.capacity.cpus.used, m.budget.cpus, waiting)}
                    </TextLink>
                  ),
                },
                {
                  name: MODEL_WORDS.nowDisk,
                  value: <TextLink to={machineTabPath(machineId, 'disks')}>{lines.disk}</TextLink>,
                },
                {
                  name: MODEL_WORDS.nowRunners,
                  value: <TextLink to={machineTabPath(machineId, 'runners')}>{lines.runners}</TextLink>,
                },
              ]}
            />
          );
        }}
      </Load>
    </Pane>
  );
}

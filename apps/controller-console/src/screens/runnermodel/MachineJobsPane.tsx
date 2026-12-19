// LOOK475 (D87, D88, D89, D91, D718, D721, D768; ported from the prototype's MachineJobsPane): the machine Overview's two panes that
// the jobs model feeds. "In use now": the CI budget in use as one bar coloured by what runs now (Windows or macOS jobs, Linux jobs,
// free), the jobs that wait for room, and the one note that nothing is reserved. "Jobs": one plain line per system the machine runs
// (Linux: a fresh container each time; Windows and macOS: a persistent runner, cleaned between jobs) with its limit at once.
// Shared parts only (Pane, Stack, Text, FactGrid, StateStrip, StatusRows). The page reads the model once and passes it down.
import { FactGrid, Pane, StateStrip, Stack, StatusRow, StatusRows, Text } from '@crsp/ui';
import { unwrap, useClient, type Schemas } from '../../api/api';
import { useLoad, type Loaded } from '../../api/hooks';
import { Load } from '../common';
import {
  HOW_LINE,
  HOW_LINE_NO_DOCKER,
  MODEL_WORDS,
  type SizeName,
  type System,
} from './words';

export type MachineJobsModel = Schemas['MachineJobsModel'];

/** The model of one machine, read again when the page reloads it (after a save that moves it, the share). */
export interface JobsModelState {
  result: Loaded<MachineJobsModel>;
  reload: () => void;
}

export function useJobsModel(
  machineId: string,
  /** Values whose change means the model moved too (the jobs that run now): the model is read again. */
  refreshOn: readonly unknown[] = [],
): JobsModelState {
  const client = useClient();
  return useLoad(
    () =>
      unwrap(
        client.GET('/api/v1/machines/{machineId}/jobs-model', {
          params: { path: { machineId } },
        }),
      ),
    [machineId],
    refreshOn,
  );
}

const WHAT = 'how this machine runs jobs';

/** The container sizes of the contract include a size the console never shows (D647: no XL): it reads as Large. */
const sizeOf = (s: string): SizeName => (s === 'small' || s === 'medium' ? s : 'large');

/** The systems a machine has a limit for, Windows or macOS before Linux (the order of the bar). */
export const limitSystemsOf = (m: MachineJobsModel): System[] =>
  m.systems
    .map((s) => s.os)
    .filter((os, i, all) => all.indexOf(os) === i)
    .sort((a, b) => Number(a === 'linux') - Number(b === 'linux'));

/** The saved or default limit of one system, 0 when the machine has none for it. */
export const limitOf = (m: MachineJobsModel, os: System): number => m.limits[os] ?? 0;

/** Whether Linux jobs run in WSL 2 on this machine (a Windows host), for the line "Linux jobs (WSL 2)". */
const inWsl = (m: MachineJobsModel) =>
  m.systems.some((s) => s.os === 'windows') && Boolean(m.wsl);

/** D721: the live use of the one budget, by what runs now (Windows or macOS jobs, Linux jobs, free). */
export function BudgetUse({ m }: { m: MachineJobsModel }) {
  const b = m.budget;
  const kept = (['windows', 'macos'] as const).filter((os) => m.now[os]);
  const parts = [
    ...kept.map((os) => ({
      key: os,
      // not `running`: that kind is drawn underlined in some themes and read as a link
      kind: 'ok' as const,
      word: MODEL_WORDS.useWord(os),
      count: m.now[os]?.cpus ?? 0,
    })),
    ...(m.now.linux
      ? [
          {
            key: 'linux',
            kind: 'info' as const,
            word: MODEL_WORDS.useWord('linux'),
            count: m.now.linux.cpus,
          },
        ]
      : []),
    {
      key: 'free',
      kind: 'off' as const,
      word: MODEL_WORDS.useFree,
      count: m.capacity.cpus.free,
    },
  ].filter((x) => x.count > 0);
  return (
    <Stack gap="tight">
      <Text>
        {MODEL_WORDS.useLabel(
          m.capacity.cpus.used,
          b.cpus,
          b.memory_gb,
          m.capacity.memory_gb.used,
        )}
      </Text>
      <StateStrip items={parts} label={MODEL_WORDS.useTitle} />
    </Stack>
  );
}

/** The jobs that do not fit now, as one fact (`Waiting`), or the line that none waits. */
export function waitingFact(m: MachineJobsModel) {
  return {
    name: MODEL_WORDS.waitingName,
    value:
      m.waiting.length === 0
        ? MODEL_WORDS.waitingNone
        : m.waiting.map((w) => MODEL_WORDS.waitingLine(w.jobs, w.os, w.cpus)).join('; '),
  };
}

/** D721: the line of one system's limit: "Linux jobs: up to 4 at once". */
export function atOnceFacts(m: MachineJobsModel) {
  const wsl = inWsl(m);
  return limitSystemsOf(m).map((os) => ({
    name: MODEL_WORDS.atOnceName(os, wsl),
    value: MODEL_WORDS.atOnce(limitOf(m, os)),
  }));
}

/** The lines of what the machine runs, as status rows. */
export function SystemRows({ m }: { m: MachineJobsModel }) {
  return (
    <StatusRows label={MODEL_WORDS.runsTitle}>
      {m.systems.map((s) => {
        const count = s.kept?.count ?? 0;
        const none = s.how === 'kept' && count === 0;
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
                  : `${MODEL_WORDS.keptCount(count, sizeOf(s.kept?.size ?? 'medium'))}. ${MODEL_WORDS.recycleLine(m.recycle.jobs, m.recycle.days)}`
            }
          />
        );
      })}
    </StatusRows>
  );
}

/** The Overview's "In use now" pane: the live use of the CI budget, the jobs that wait, and the note that nothing is reserved. */
export function MachineInUsePane({ model }: { model: JobsModelState }) {
  return (
    <Pane title={MODEL_WORDS.useTabTitle}>
      <Load result={model.result} what={WHAT} reload={model.reload}>
        {(m) => (
          <Stack>
            <BudgetUse m={m} />
            <FactGrid items={[waitingFact(m)]} dense />
            <Text tone="muted">{MODEL_WORDS.oneBudget(limitSystemsOf(m))}</Text>
          </Stack>
        )}
      </Load>
    </Pane>
  );
}

/** The Overview's "Jobs" pane: one plain line per system the machine runs, with its limit at once. */
export function MachineJobsPane({ model }: { model: JobsModelState }) {
  return (
    <Pane title={MODEL_WORDS.jobsTitle}>
      <Load result={model.result} what={WHAT} reload={model.reload}>
        {(m) => (
          <Stack>
            <SystemRows m={m} />
            <FactGrid items={atOnceFacts(m)} dense />
          </Stack>
        )}
      </Load>
    </Pane>
  );
}

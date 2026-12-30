// LOOK509 (CRSP837): the one list of every runner record. A record is a pool slot (a runner crsp made and runs on a machine) or a
// GitHub registration (the entry GitHub lists for a runner on a repository or the whole organisation). Both kinds sit in one table,
// each tied to its machine and repo; a registration says which slot it belongs to, or "Not made by crsp"; a registration whose slot
// is gone says why and has the one button that fixes it. Shared Table, Status, Tag and links only.
import {
  Status,
  Table,
  Tag,
  Text,
  TextLink,
  type Column,
  type RowActionSpec,
  type StatusKind,
} from '@crsp/ui';
import type { Schemas } from '../../api/api';
import type { RegState, Registration } from '../../api/registrations';
import { MachineLink, RepoLink, runnerPath } from '../crsp/common/links';
import { RUNNER_WORDS as W } from '../crsp/setup/runners/words';
import { OS_WORD } from './kinds';
import { runnerStatus } from './Runners';

type Runner = Schemas['Runner'];

export type Rec =
  | { kind: 'slot'; key: string; runner: Runner }
  | { kind: 'reg'; key: string; reg: Registration };

export const recsOf = (
  runners: readonly Runner[],
  regs: readonly Registration[],
): Rec[] => [
  ...runners.map((runner): Rec => ({ kind: 'slot', key: runner.id, runner })),
  ...regs.map((reg): Rec => ({ kind: 'reg', key: `reg:${reg.id}`, reg })),
];

export const WHOLE_ORG = 'org';

/** The state of a pool slot in the four words of the list; a slot on its way in or out is in none (Every state shows it). */
export function slotState(r: Runner): RegState | undefined {
  if (r.unclean_reason) return undefined;
  switch (r.state) {
    case 'idle':
      return 'online';
    case 'busy':
    case 'draining':
      return 'busy';
    case 'paused':
      return 'paused';
    case 'offline':
    case 'failed':
    case 'not_registered':
    case 'stopped':
    case 'unknown':
      return 'offline';
    default:
      return undefined;
  }
}

export const stateOf = (r: Rec): RegState | undefined =>
  r.kind === 'slot' ? slotState(r.runner) : r.reg.state;
export const machineIdOf = (r: Rec): string =>
  r.kind === 'slot' ? r.runner.machine_id : r.reg.machine_id;
export const repoOf = (r: Rec): string =>
  r.kind === 'slot' ? WHOLE_ORG : (r.reg.repository ?? WHOLE_ORG);
export const nameOf = (r: Rec): string =>
  r.kind === 'slot' ? r.runner.name : r.reg.name;
export const labelsOf = (r: Rec): string[] =>
  r.kind === 'slot' ? r.runner.labels : r.reg.labels;

export const STATE_WORDS: Record<RegState, string> = {
  online: W.stateOnline,
  busy: W.stateBusy,
  offline: W.stateOffline,
  paused: W.statePaused,
};
const STATE_KIND: Record<RegState, StatusKind> = {
  online: 'ok',
  busy: 'ok',
  offline: 'failed',
  paused: 'off',
};

function statusOf(r: Rec): { kind: StatusKind; word: string } {
  if (r.kind === 'reg')
    return {
      kind: STATE_KIND[r.reg.state],
      word: STATE_WORDS[r.reg.state].toLowerCase(),
    };
  const s = slotState(r.runner);
  // A slot that is online, busy or paused says so; one on its way (creating, removing, not clean) keeps the word of its work.
  return s && s !== 'offline'
    ? { kind: STATE_KIND[s], word: STATE_WORDS[s].toLowerCase() }
    : runnerStatus(r.runner);
}

function whyOf(r: Rec): string | undefined {
  if (r.kind === 'reg') {
    if (r.reg.why) return r.reg.why;
    return r.reg.made_by_crsp ? undefined : W.notMadeReason;
  }
  const s = slotState(r.runner);
  if (s === 'offline') return r.runner.reason ?? r.runner.failed_reason ?? undefined;
  return undefined;
}

const lastJobOf = (r: Rec): string =>
  r.kind === 'reg'
    ? r.reg.last_job || '-'
    : r.runner.current_job
      ? `${r.runner.current_job.repository} ${r.runner.current_job.job_name}, running now`
      : W.noJob;

const COLUMNS: Column<Rec>[] = [
  {
    id: 'state',
    header: W.stateHeader,
    cell: (r) => {
      const st = statusOf(r);
      return <Status kind={st.kind} word={st.word} />;
    },
    sort: (r) => statusOf(r).word,
    line: 1,
  },
  {
    id: 'name',
    header: W.nameHeader,
    grow: 2,
    cell: (r) =>
      r.kind === 'slot' ? (
        <TextLink to={runnerPath(r.runner.id)}>{r.runner.name}</TextLink>
      ) : (
        <>
          {r.reg.name}
          <Text tone="muted">
            {r.reg.slot_id ? (
              <>
                {W.slotOf}{' '}
                <TextLink to={runnerPath(r.reg.slot_id)}>{r.reg.slot_id}</TextLink>
              </>
            ) : r.reg.made_by_crsp ? (
              W.slotGone
            ) : (
              W.notMadeByCrsp
            )}
          </Text>
        </>
      ),
    title: (r) => nameOf(r),
    sort: (r) => nameOf(r),
    line: 1,
  },
  {
    id: 'kind',
    header: W.kindHeader,
    cell: (r) => (r.kind === 'slot' ? W.kindSlot : W.kindRegistration),
    sort: (r) => r.kind,
    line: 2,
  },
  {
    id: 'machine',
    header: 'Machine',
    grow: 1,
    cell: (r) =>
      r.kind === 'slot' ? (
        <MachineLink
          id={r.runner.machine_id}
          name={r.runner.machine_name}
          tab="runners"
        />
      ) : r.reg.machine_id ? (
        <MachineLink id={r.reg.machine_id} name={r.reg.machine_name} tab="runners" />
      ) : (
        '-'
      ),
    sort: (r) => (r.kind === 'slot' ? r.runner.machine_name : r.reg.machine_name),
    line: 2,
  },
  {
    id: 'repo',
    header: W.repoHeader,
    grow: 1,
    cell: (r) =>
      r.kind === 'reg' && r.reg.repository ? (
        <RepoLink repo={r.reg.repository} />
      ) : (
        W.wholeOrg
      ),
    sort: (r) => repoOf(r),
    line: 2,
  },
  {
    id: 'system',
    header: 'System',
    cell: (r) => <Tag>{OS_WORD[r.kind === 'slot' ? r.runner.os : r.reg.os]}</Tag>,
    sort: (r) => (r.kind === 'slot' ? r.runner.os : r.reg.os),
    secondary: true,
  },
  {
    id: 'labels',
    header: W.labelsHeader,
    grow: 1,
    cell: (r) =>
      labelsOf(r)
        .filter((l) => l !== 'self-hosted')
        .join(', '),
    secondary: true,
  },
  {
    id: 'last',
    header: W.lastJobHeader,
    grow: 1,
    cell: (r) => lastJobOf(r),
    secondary: true,
  },
  {
    id: 'why',
    header: W.whyHeader,
    grow: 2,
    wrap: true,
    cell: (r) => whyOf(r) ?? '',
    line: 3,
  },
];

/** The one table of the Runners list. A box is only on a pool slot (Pause and Resume); the row action is only on a registration with a fix. */
export function RunnerRecordsTable({
  rows,
  picked,
  toggle,
  action,
}: {
  rows: readonly Rec[];
  picked: ReadonlySet<string>;
  toggle: (key: string) => void;
  action: RowActionSpec<Rec>;
}) {
  return (
    <Table
      caption="Every runner record of the pool"
      columns={COLUMNS}
      rows={[...rows]}
      rowKey={(r) => r.key}
      rowLabel={(r) => nameOf(r)}
      fold="lines"
      selected={picked}
      onToggle={toggle}
      toggleLabel={(r) => `Tick ${nameOf(r)}`}
      pickable={(r) => r.kind === 'slot'}
      action={action}
    />
  );
}

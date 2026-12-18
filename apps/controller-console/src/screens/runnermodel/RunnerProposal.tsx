// LOOK461 (owner D821, D822): the runners crsp SUGGESTS for a machine. crsp never makes runners by itself: the person sees every line (System,
// Kind, how it runs, how many, the size of a job, and why), changes the counts and sizes, switches a system off with "Off", and presses
// "Make these runners". A line the machine cannot run is drawn grey with its reason. When the share moves after the person approved,
// crsp shows what it would change and asks (Make it / Keep as is); it never changes a runner by itself. Shared parts only; the words
// are `PROPOSAL_WORDS` and are listed in content.md ("Runner proposal words, LOOK461").
// Two places draw it: the machine's Runners tab (`MachineProposal`, with its own buttons) and the Add a machine step "Runners"
// (`ProposalTable` and `useProposalModel`, the wizard's own primary button makes them).
import {
  Button,
  Cluster,
  Message,
  Pane,
  SelectField,
  Stack,
  Tag,
  Table,
  Text,
  TextLink,
  type Column,
} from '@crsp/ui';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useClient } from '../../api/api';
import { useCommand, useLoad } from '../../api/hooks';
import { useSession } from '../../auth/session';
import { Load } from '../common';
import { modelGet, modelPost, type ProposalLine, type RunnerProposalData } from './api';
import {
  PROPOSAL_WORDS as W,
  KEPT_WORDS as K,
  SYSTEM_WORD,
  type SizeName,
} from './words';

export const proposalPath = (machineId: string) =>
  `/api/v1/machines/${encodeURIComponent(machineId)}/runner-proposal`;

const HOLD: Record<SizeName, { cpus: number; gb: number; name: string }> = {
  small: { cpus: 2, gb: 4, name: 'Small' },
  medium: { cpus: 4, gb: 8, name: 'Medium' },
  large: { cpus: 8, gb: 16, name: 'Large' },
};
const SIZES: readonly SizeName[] = ['small', 'medium', 'large'];

export type Draft = Record<string, { count: number; size: SizeName }>;

/** A signature of what is made, so the draft starts again from the new numbers after a change. */
const sigOf = (p: RunnerProposalData): string =>
  `${p.state}|${p.share_pct}|${p.lines.map((l) => `${l.id}:${l.made.count}:${l.made.size}:${l.suggested.count}`).join(',')}`;

/** Pending: what crsp suggests. Approved: what is made now. */
const initialOf = (p: RunnerProposalData): Draft =>
  Object.fromEntries(
    p.lines
      .filter((l) => l.available)
      .map((l) => [l.id, { ...(p.state === 'pending' ? l.suggested : l.made) }]),
  );

export interface ProposalModel {
  p: RunnerProposalData;
  draft: Draft;
  setCount: (id: string, count: number) => void;
  setSize: (id: string, size: SizeName) => void;
  back: () => void;
  isSuggestion: boolean;
  make: () => Promise<void>;
  makeLine: (ids: readonly string[]) => Promise<void>;
  keep: () => Promise<void>;
  busy: boolean;
  /** "Making runner 2 of 4", while it goes on. */
  busyLabel: string;
  /** Why Make these runners cannot be pressed, or undefined. */
  reason: string | undefined;
  /** What the runners could use if all ran a job at once, and the share. */
  need: { cpus: number; gb: number };
  error: string | undefined;
  /** Runners made when the last make ended. */
  total: number;
}

const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

/** The draft and the actions of one proposal. `p` is undefined while it loads. */
export function useProposalModel(
  machineId: string,
  p: RunnerProposalData | undefined,
  reload: () => void,
  onMade?: (made: number) => void,
): ProposalModel | undefined {
  const client = useClient();
  const session = useSession();
  const sig = p ? sigOf(p) : '';
  const [draft, setDraft] = useState<Draft | undefined>(undefined);
  const [prog, setProg] = useState<{ i: number; n: number } | undefined>(undefined);
  // The draft starts again from the new numbers when what is made (the signature) or the machine changes.
  const latest = useRef(p);
  latest.current = p;
  useEffect(() => {
    const now = latest.current;
    setDraft(now ? initialOf(now) : undefined);
  }, [sig, machineId]);
  const run = useCommand(async (lines: Draft, adds: number) => {
    const n = Math.max(0, adds);
    for (let i = 1; i <= n; i++) {
      setProg({ i, n });
      await sleep(Math.min(380, 4000 / n));
    }
    if (n === 0) setProg({ i: 0, n: 0 });
    await modelPost(client, `${proposalPath(machineId)}/make`, { lines });
    setProg(undefined);
    reload();
    onMade?.(Object.values(lines).reduce((a, x) => a + x.count, 0));
  });
  const keepIt = useCommand(async () => {
    await modelPost(client, `${proposalPath(machineId)}/keep`, {});
    reload();
  });
  if (!p) return undefined;
  const d = draft ?? initialOf(p);
  const avail = p.lines.filter((l) => l.available);
  const pending = p.state === 'pending';
  const same = (pick: (l: ProposalLine) => { count: number; size: SizeName }) =>
    avail.every((l) => {
      const a = d[l.id] ?? { count: 0, size: 'medium' as SizeName };
      const b = pick(l);
      return a.count === b.count && (a.count === 0 || a.size === b.size);
    });
  const total = avail.reduce((n, l) => n + (d[l.id]?.count ?? 0), 0);
  const need = avail.reduce(
    (a, l) => {
      const x = d[l.id] ?? { count: 0, size: 'medium' as SizeName };
      return {
        cpus: a.cpus + x.count * HOLD[x.size].cpus,
        gb: a.gb + x.count * HOLD[x.size].gb,
      };
    },
    { cpus: 0, gb: 0 },
  );
  const adds = avail.reduce(
    (n, l) => n + Math.max(0, (d[l.id]?.count ?? 0) - (pending ? 0 : l.made.count)),
    0,
  );
  const unchanged = !pending && same((l) => l.made);
  const reason = !session.can('admin')
    ? session.whyNot('admin')
    : pending && total === 0
      ? W.chooseOne
      : unchanged
        ? W.nothingChanged
        : undefined;
  const busy = run.busy;
  const makeWith = async (lines: Draft, n: number) => void (await run.run(lines, n));
  return {
    p,
    draft: d,
    setCount: (id, count) =>
      setDraft({ ...d, [id]: { count, size: d[id]?.size ?? 'medium' } }),
    setSize: (id, size) => setDraft({ ...d, [id]: { count: d[id]?.count ?? 0, size } }),
    back: () =>
      setDraft(Object.fromEntries(avail.map((l) => [l.id, { ...l.suggested }]))),
    isSuggestion: same((l) => l.suggested),
    make: () => makeWith(d, adds),
    // "Make it" for the lines crsp asked about: the others stay as they are made.
    makeLine: (ids) => {
      const lines: Draft = Object.fromEntries(
        avail.map((l) => [
          l.id,
          ids.includes(l.id)
            ? { count: l.suggested.count, size: l.made.size }
            : { ...l.made },
        ]),
      );
      return makeWith(
        lines,
        avail.reduce(
          (n, l) =>
            n + (ids.includes(l.id) ? Math.max(0, l.suggested.count - l.made.count) : 0),
          0,
        ),
      );
    },
    keep: async () => void (await keepIt.run()),
    busy: busy || keepIt.busy,
    busyLabel: prog
      ? prog.n > 0
        ? W.makeBusy(prog.i, prog.n)
        : W.makeChanges
      : W.makeChanges,
    reason,
    need,
    error: run.error ?? keepIt.error,
    total,
  };
}

/** What the person made, in one line, for the Done step: "2 Windows persistent runners; Linux container per job, up to 4 at once". */
export function madeSummary(p: RunnerProposalData, draft: Draft | undefined): string {
  const d = draft ?? initialOf(p);
  const parts = p.lines
    .filter((l) => l.available && (d[l.id]?.count ?? 0) > 0)
    .map((l) => {
      const n = d[l.id]?.count ?? 0;
      return l.kind === 'persistent'
        ? `${n} ${SYSTEM_WORD[l.system]} persistent ${n === 1 ? 'runner' : 'runners'}`
        : `${SYSTEM_WORD[l.system]} ${l.how.toLowerCase()}, up to ${n} at once`;
    });
  return parts.length > 0 ? parts.join('; ') : W.doneNone;
}

const countChoices = (l: ProposalLine) =>
  Array.from({ length: l.max + 1 }, (_, n) => ({
    value: String(n),
    label: n === 0 ? W.off : l.up_to ? W.upTo(n) : W.count(n),
  }));

/** The table of lines, the room line and the question about a change; the buttons are the caller's. */
export function ProposalTable({ m }: { m: ProposalModel }) {
  const { p, draft } = m;
  const columns: Column<ProposalLine>[] = [
    {
      id: 'system',
      header: W.colSystem,
      cell: (l) => <Tag>{SYSTEM_WORD[l.system]}</Tag>,
      line: 1,
    },
    {
      id: 'how',
      header: W.colHow,
      cell: (l) => l.how,
      line: 1,
      grow: 1,
    },
    {
      id: 'kind',
      header: W.colKind,
      cell: (l) => (l.kind === 'persistent' ? K.kindPersistentPlain : K.kindFresh),
      line: 2,
    },
    {
      id: 'count',
      header: W.colCount,
      cell: (l) =>
        l.available ? (
          <SelectField
            compact
            label={W.countLabel(SYSTEM_WORD[l.system], l.how)}
            value={String(draft[l.id]?.count ?? 0)}
            choices={countChoices(l)}
            onChange={(v) => m.setCount(l.id, Number(v))}
          />
        ) : (
          W.notOffered
        ),
      line: 2,
    },
    {
      id: 'size',
      header: W.colSize,
      cell: (l) =>
        l.available ? (
          <SelectField
            compact
            label={W.sizeLabel(SYSTEM_WORD[l.system], l.how)}
            value={draft[l.id]?.size ?? 'medium'}
            choices={SIZES.map((s) => {
              const tooBig =
                HOLD[s].cpus > p.budget.cpus || HOLD[s].gb > p.budget.memory_gb;
              return {
                value: s,
                label: W.sizeOption(HOLD[s].name, HOLD[s].cpus, HOLD[s].gb),
                ...(tooBig
                  ? { disabledReason: W.sizeTooBig(p.budget.cpus, p.budget.memory_gb) }
                  : {}),
              };
            })}
            onChange={(v) => m.setSize(l.id, v as SizeName)}
          />
        ) : (
          ''
        ),
      line: 2,
    },
    {
      id: 'why',
      header: W.colWhy,
      grow: 2,
      wrap: true,
      cell: (l) => (
        <>
          {l.why}
          {l.fix ? (
            <>
              {' '}
              <TextLink to={l.fix.to}>{l.fix.label}</TextLink>
            </>
          ) : null}
        </>
      ),
      line: 3,
    },
  ];
  const over = m.need.cpus > p.budget.cpus || m.need.gb > p.budget.memory_gb;
  const share = { cpus: p.budget.cpus, gb: p.budget.memory_gb };
  return (
    <Stack>
      {p.state === 'pending' ? (
        <Message tone="needs-you" dismissible={false}>
          {W.leadPending(p.machine_name)}
        </Message>
      ) : (
        <Text>{W.leadMade}</Text>
      )}
      {p.difference && p.state === 'approved' ? (
        <Message
          tone="needs-you"
          dismissible={false}
          action={
            <Cluster>
              <Button onPress={() => void m.keep()} disabled={m.busy} busy={false}>
                {W.keepAsIs}
              </Button>
              <Button
                kind="primary"
                onPress={() => void m.makeLine(p.difference?.ids ?? [])}
                disabled={m.busy}
                busy={false}
              >
                {W.makeIt}
              </Button>
            </Cluster>
          }
        >
          {p.difference.text.join(' ')}
        </Message>
      ) : null}
      <Table
        caption={W.caption(p.machine_name)}
        columns={columns}
        rows={p.lines}
        rowKey={(l) => l.id}
        inactive={(l) => !l.available}
        rowLabel={(l) => `${SYSTEM_WORD[l.system]}, ${l.how}`}
        fold="lines"
      />
      <Text tone="muted">
        {over ? W.roomOver(m.need, share) : W.roomLeft(m.need, share)}
      </Text>
      {m.error ? <Message tone="problem">{m.error}</Message> : null}
    </Stack>
  );
}

/** Back to the suggestion: the secondary button of the proposal. */
export function BackToSuggestion({ m }: { m: ProposalModel }) {
  return (
    <Button
      onPress={m.back}
      disabled={m.isSuggestion || m.busy}
      {...(m.isSuggestion ? { reason: W.backSame, reasonQuiet: true } : {})}
    >
      {W.back}
    </Button>
  );
}

/** The machine's Runners tab: the proposal in its pane, with Back to the suggestion and Make these runners. */
export function MachineProposal({
  machineId,
  onMade,
}: {
  machineId: string;
  onMade?: () => void;
}): ReactNode {
  const client = useClient();
  const { result, reload } = useLoad(
    (signal) => modelGet<RunnerProposalData>(client, proposalPath(machineId), signal),
    [machineId],
  );
  return (
    <Load result={result} what={W.loadFailed} reload={reload}>
      {(data) => (
        <ProposalPane
          machineId={machineId}
          data={data}
          reload={reload}
          {...(onMade ? { onMade } : {})}
        />
      )}
    </Load>
  );
}

function ProposalPane({
  machineId,
  data,
  reload,
  onMade,
}: {
  machineId: string;
  data: RunnerProposalData;
  reload: () => void;
  onMade?: () => void;
}) {
  const m = useProposalModel(machineId, data, reload, () => onMade?.());
  if (!m) return null;
  return (
    <Pane
      title={W.title}
      actions={
        <>
          <BackToSuggestion m={m} />
          <Button
            kind="primary"
            onPress={() => void m.make()}
            busy={m.busy}
            busyLabel={m.busyLabel}
            disabled={Boolean(m.reason)}
            {...(m.reason ? { reason: m.reason } : {})}
          >
            {W.make}
          </Button>
        </>
      }
    >
      <ProposalTable m={m} />
    </Pane>
  );
}

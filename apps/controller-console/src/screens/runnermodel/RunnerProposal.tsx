// LOOK461 (owner D821, D822): the runners crsp SUGGESTS for a machine. crsp never makes runners by itself: the person sees every line,
// changes it and presses "Make these runners". When the share moves after the person approved, crsp shows what it would change and asks
// (Make it / Keep as is); it never changes a runner by itself. Shared parts only; the words are `PROPOSAL_WORDS` and are listed in
// content.md ("Runner proposal words, LOOK461" and "LOOK463").
// LOOK463 (owner D823), LOOK508 (RES26): a per-job line (a Linux container, a VM) has a count (Off, 1..n: the most jobs at once) and no size of its
// own: each job gets the size it needed before (Job sizes), and "Never bigger than" is an optional limit. A persistent line has a count and a size. A verdict
// (OK or Warning) and a table of the combinations that fit say what the share holds; they follow every change at once.
// Two places draw it: the machine's Runners tab (`ProposalPane`, with its own buttons) and the Add a machine step "Runners"
// (`ProposalTable` and `useProposalModel`, the wizard's own primary button makes them).
import {
  Button,
  SelectField,
  Stack,
  Status,
  Table,
  Tag,
  Text,
  TextLink,
  Message,
  Cluster,
  Pane,
  type Column,
} from '@crsp/ui';
import { useEffect, useRef, useState } from 'react';
import { useClient } from '../../api/api';
import { useCommand } from '../../api/hooks';
import { useSession } from '../../auth/session';
import { SIZES_PATH, machineSpotPath, machineTabPath } from '../crsp/common/paths';
import { modelPost, type ProposalLine, type RunnerProposalData } from './api';
import {
  HOLD,
  SIZES,
  countLimit,
  runnersThatFit,
  fitNotes,
  learnedLine,
  need,
  simulate,
  sizeReason,
  verdictOf,
  type Draft,
  type SimRow,
} from './capacity';
import {
  COMPONENT_WORDS,
  PROPOSAL_WORDS as W,
  KEPT_WORDS as K,
  SYSTEM_WORD,
  type SizeName,
} from './words';

export type { Draft } from './capacity';

export const proposalPath = (machineId: string) =>
  `/api/v1/machines/${encodeURIComponent(machineId)}/runner-proposal`;

/** A signature of what is made and of the share, so the draft starts again from the new numbers after a change. */
const sigOf = (p: RunnerProposalData): string =>
  `${p.state}|${p.budget.cpus}|${p.budget.memory_gb}|${p.lines.map((l) => `${l.id}:${l.made.count}:${l.made.size}:${l.made.cap}:${l.suggested.count}:${l.suggested.size}`).join(',')}`;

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
  setCap: (id: string, cap: SizeName | '') => void;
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
  /** What the persistent runners hold when all run a job at once. */
  need: { cpus: number; gb: number };
  /** What the primary button says it will do, from the difference: "Add 1 runner", "Remove 2 runners", "Add 1, remove 2", "No changes". */
  makeLabel: string;
  /** One line that is always there: the progress while it makes, else why Make waits, else "Ready to make." (a fixed place, so no button moves). */
  status: string;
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
  /** LOOK498: how many of this machine's runners are not online yet; "nothing has changed" is only true when it is 0. */
  notOnline = 0,
): ProposalModel | undefined {
  const client = useClient();
  const session = useSession();
  const sig = p ? sigOf(p) : '';
  const [draft, setDraft] = useState<Draft | undefined>(undefined);
  const [prog, setProg] = useState<
    { i: number; n: number; verb: 'add' | 'remove' } | undefined
  >(undefined);
  // The draft starts again from the new numbers when what is made (the signature) or the machine changes.
  const latest = useRef(p);
  latest.current = p;
  useEffect(() => {
    const now = latest.current;
    setDraft(now ? initialOf(now) : undefined);
  }, [sig, machineId]);
  const run = useCommand(
    async (lines: Draft, steps: { adds: number; removes: number }, made: number) => {
      const total = steps.adds + steps.removes;
      for (let i = 1; i <= total; i++) {
        const verb = i <= steps.removes ? 'remove' : 'add';
        setProg(
          verb === 'remove'
            ? { i, n: steps.removes, verb }
            : { i: i - steps.removes, n: steps.adds, verb },
        );
        await sleep(Math.min(380, 4000 / total));
      }
      if (total === 0) setProg({ i: 0, n: 0, verb: 'add' });
      await modelPost(client, `${proposalPath(machineId)}/make`, { lines });
      setProg(undefined);
      reload();
      onMade?.(made);
    },
  );
  const keepIt = useCommand(async () => {
    await modelPost(client, `${proposalPath(machineId)}/keep`, {});
    reload();
  });
  if (!p) return undefined;
  const d = draft ?? initialOf(p);
  const avail = p.lines.filter((l) => l.available);
  const pending = p.state === 'pending';
  const one = (id: string): Draft[string] =>
    d[id] ?? { count: 0, size: 'medium', cap: '' };
  const same = (pick: (l: ProposalLine) => Draft[string]) =>
    avail.every((l) => {
      const a = one(l.id);
      const b = pick(l);
      if (a.count !== b.count) return false;
      if (a.count === 0) return true;
      return l.kind === 'persistent' ? a.size === b.size : a.cap === b.cap;
    });
  const total = avail.reduce((n, l) => n + one(l.id).count, 0);
  const on = avail.reduce((n, l) => n + (one(l.id).count > 0 ? 1 : 0), 0);
  // Only the runners that are actually added or removed count in the progress.
  const stepsOf = (lines: Draft, ids?: readonly string[]) =>
    avail.reduce(
      (a, l) => {
        if (ids && !ids.includes(l.id)) return a;
        const delta = (lines[l.id]?.count ?? 0) - l.made.count;
        return {
          adds: a.adds + Math.max(0, delta),
          removes: a.removes + Math.max(0, -delta),
        };
      },
      { adds: 0, removes: 0 },
    );
  // The difference between what the rows say and what is made now: it names the primary button and the status line.
  const diffOf = (lines: Draft) => {
    const { adds, removes } = stepsOf(lines);
    const label: string[] = [];
    const will: string[] = [];
    let resized = false;
    for (const l of avail) {
      const x = lines[l.id] ?? { count: 0, size: 'medium' as SizeName, cap: '' as const };
      const sys = SYSTEM_WORD[l.system];
      // LOOK508: every line is a count of runners (a per-job line: how many may run at once); the button names the result.
      const delta = x.count - l.made.count;
      if (delta > 0) {
        will.push(W.willAdd(delta, sys));
        label.push(l.made.count === 0 ? W.createN(x.count, sys) : W.addN(delta, sys));
      }
      if (delta < 0) {
        will.push(W.willRemove(-delta, sys));
        label.push(W.removeN(-delta, sys));
      }
      if (
        x.count > 0 &&
        l.made.count > 0 &&
        (l.kind === 'persistent' ? x.size !== l.made.size : x.cap !== l.made.cap)
      ) {
        resized = true;
        will.push(
          W.willChange(l.kind === 'persistent' ? sys : (W.capacityWhat[l.id] ?? l.how)),
        );
      }
    }
    const parts = label.map((t, i) =>
      i === 0 ? t : t.charAt(0).toLowerCase() + t.slice(1),
    );
    const any = parts.length > 0 || resized || will.length > 0;
    return {
      any,
      // A long label would be wider than a phone: three or more changes are counted, and the status line names each one.
      label:
        parts.length > 0
          ? parts.join(', ').length > 30
            ? adds > 0 && removes === 0
              ? W.createTotal(adds)
              : removes > 0 && adds === 0
                ? W.removeTotal(removes)
                : W.makeMany(will.length)
            : parts.join(', ')
          : any
            ? W.makeApply
            : W.makeNone,
      will:
        will.length === 0
          ? ''
          : W.willLine(
              will.length > 1
                ? `${will.slice(0, -1).join(', ')} and ${will[will.length - 1]}`
                : will[0]!,
            ),
    };
  };
  const diff = diffOf(d);
  const unchanged = !diff.any;
  const reason = !session.can('admin')
    ? session.whyNot('admin')
    : pending && on === 0
      ? W.chooseOne
      : unchanged
        ? notOnline > 0
          ? W.notSettled(notOnline)
          : W.nothingChanged
        : undefined;
  const busy = run.busy;
  const makeWith = async (
    lines: Draft,
    steps: { adds: number; removes: number },
    made: number,
  ) => void (await run.run(lines, steps, made));
  const busyLabel =
    prog && prog.n > 0
      ? prog.verb === 'remove'
        ? W.removeBusy(prog.i, prog.n)
        : W.makeBusy(prog.i, prog.n)
      : W.makeChanges;
  return {
    p,
    draft: d,
    setCount: (id, count) => setDraft({ ...d, [id]: { ...one(id), count } }),
    setSize: (id, size) => setDraft({ ...d, [id]: { ...one(id), size } }),
    setCap: (id, cap) => setDraft({ ...d, [id]: { ...one(id), cap } }),
    back: () =>
      setDraft(Object.fromEntries(avail.map((l) => [l.id, { ...l.suggested }]))),
    isSuggestion: same((l) => l.suggested),
    make: () => makeWith(d, stepsOf(d), total),
    // "Make it" for the lines crsp asked about: the others stay as they are made.
    makeLine: (ids) => {
      const lines: Draft = Object.fromEntries(
        avail.map((l) => [
          l.id,
          ids.includes(l.id)
            ? { ...l.made, count: l.suggested.count, size: l.suggested.size }
            : { ...l.made },
        ]),
      );
      return makeWith(lines, stepsOf(lines, ids), total);
    },
    keep: async () => void (await keepIt.run()),
    busy: busy || keepIt.busy,
    busyLabel,
    reason,
    need: need(avail, d),
    makeLabel: diff.label,
    status: busy ? busyLabel : (reason ?? (diff.will || W.readyToMake)),
    error: run.error ?? keepIt.error,
    total,
  };
}

/** What the person made, in one line, for the Done step: "2 Windows kept runners; 3 Linux runners (a fresh one for each job)". */
export function madeSummary(p: RunnerProposalData, draft: Draft | undefined): string {
  const d = draft ?? initialOf(p);
  const parts = p.lines
    .filter((l) => l.available && (d[l.id]?.count ?? 0) > 0)
    .map((l) => {
      const n = d[l.id]?.count ?? 0;
      return l.kind === 'persistent'
        ? `${n} ${SYSTEM_WORD[l.system]} kept ${n === 1 ? 'runner' : 'runners'}`
        : `${n} ${SYSTEM_WORD[l.system]} ${n === 1 ? 'runner' : 'runners'} (a fresh one for each job)`;
    });
  return parts.length > 0 ? parts.join('; ') : W.doneNone;
}

/**
 * The count choices: Off, then 1 up to what the share holds (the same rule for every row). LOOK498: a count the share cannot hold at the
 * chosen size (or the typical job) is listed but not offered, with the reason; a count above it stays while it is set.
 */
const countChoices = (
  l: ProposalLine,
  p: RunnerProposalData,
  now: number,
  size: SizeName,
) => {
  const top = Math.max(countLimit(l, p.budget), now);
  // LOOK508: a per-job line has no size of its own: every count up to what the share holds in typical jobs is offered.
  const fits =
    l.kind === 'ephemeral'
      ? top
      : runnersThatFit(l, size, p.budget, p.learned.typical[l.system]);
  return Array.from({ length: top + 1 }, (_, n) => {
    const why = n > fits && n !== now ? W.countOver(fits, HOLD[size].name) : undefined;
    return {
      value: String(n),
      label: why ? `${W.count(n)}: ${why}` : n === 0 ? W.off : W.count(n),
      ...(why ? { disabledReason: why } : {}),
    };
  });
};

/** The table of lines, the lines the machine cannot run, the verdict, the combinations and the question about a change; the buttons are the caller's. */
export function ProposalTable({ m, button }: { m: ProposalModel; button?: string }) {
  const { p, draft } = m;
  // LOOK498: the lead names the button that is really there: the wizard's own, or the pane's, which says what it will do.
  const buttonName = button ?? m.makeLabel;
  const avail = p.lines.filter((l) => l.available);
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
      cell: (l) => (l.id === 'linux-container' ? W.linuxHow : l.how),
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
      grow: 1,
      cell: (l) => (
        <SelectField
          compact
          label={W.countLabel(SYSTEM_WORD[l.system], l.how)}
          value={String(draft[l.id]?.count ?? 0)}
          choices={countChoices(
            l,
            p,
            draft[l.id]?.count ?? 0,
            draft[l.id]?.size ?? 'medium',
          )}
          onChange={(v) => m.setCount(l.id, Number(v))}
        />
      ),
      line: 2,
    },
    {
      id: 'size',
      header: W.colSize,
      grow: 3,
      cell: (l) =>
        l.kind === 'persistent' ? (
          <SelectField
            compact
            label={W.sizeLabel(SYSTEM_WORD[l.system], l.how)}
            value={draft[l.id]?.size ?? 'medium'}
            choices={SIZES.map((s) => {
              const why = sizeReason(s, p.budget);
              return {
                value: s,
                label: why ?? W.sizeOption(HOLD[s].name, HOLD[s].cpus),
                ...(why ? { disabledReason: why } : {}),
              };
            })}
            onChange={(v) => m.setSize(l.id, v as SizeName)}
          />
        ) : (
          <SelectField
            compact
            label={W.capLabel(SYSTEM_WORD[l.system], l.how)}
            value={draft[l.id]?.cap ?? ''}
            choices={[
              { value: '', label: W.capNone },
              ...SIZES.map((s) => {
                const why = sizeReason(s, p.budget);
                return {
                  value: s,
                  label: why ?? W.capOption(HOLD[s].name, HOLD[s].cpus),
                  ...(why ? { disabledReason: why } : {}),
                };
              }),
            ]}
            onChange={(v) => m.setCap(l.id, v as SizeName | '')}
          />
        ),
      line: 2,
    },
    {
      id: 'why',
      header: W.colWhy,
      grow: 3,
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
  const rows: SimRow[] = simulate(avail, draft, p.learned, p.budget);
  const verdict = verdictOf(avail, draft, p.budget, rows[0]);
  const notes = fitNotes(avail, draft, p.learned, p.budget);
  const learned = learnedLine(avail, draft, p.learned);
  const away = p.lines.filter((l) => !l.available);
  return (
    <Stack>
      {p.state === 'pending' ? (
        <Message tone="needs-you" dismissible={false}>
          {W.leadPending(p.machine_name, buttonName)}
        </Message>
      ) : (
        <Text>{W.leadMade(buttonName)}</Text>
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
      {p.lines
        .filter((l) => l.available && l.waiting)
        .map((l) => (
          <Message key={l.id} tone="needs-you" dismissible={false}>
            {W.makesNoRunner(l.waiting ?? '')}
          </Message>
        ))}
      <Table
        caption={W.caption(p.machine_name)}
        columns={columns}
        rows={avail}
        rowKey={(l) => l.id}
        rowLabel={(l) => `${SYSTEM_WORD[l.system]}, ${l.how}`}
        fold="lines"
      />
      {avail
        .filter((l) => l.id === 'linux-container' && (draft[l.id]?.count ?? 0) > 0)
        .map((l) => (
          <Text key={`${l.id}-line`}>{W.containersLine(draft[l.id]!.count)}</Text>
        ))}
      {away.map((l) => (
        <Text key={l.id} tone="muted">
          {W.notOfferedLine(SYSTEM_WORD[l.system], l.why)}
          {l.fix ? (
            <>
              {' '}
              <TextLink to={l.fix.to}>{l.fix.label}</TextLink>{' '}
              <TextLink to={machineTabPath(p.machine_id, 'components')}>
                {COMPONENT_WORDS.seeComponents}
              </TextLink>
            </>
          ) : null}
        </Text>
      ))}
      <Text>
        <Status kind={verdict.ok ? 'ok' : 'waiting'} word={verdict.word} /> {verdict.text}
        {verdict.action ? (
          <>
            {' '}
            <TextLink to={machineSpotPath(p.machine_id, 'share')}>
              {verdict.action}
            </TextLink>
            .
          </>
        ) : null}
      </Text>
      {notes.map((n) => (
        <Message key={n} tone="note" dismissible={false}>
          {n}
        </Message>
      ))}
      {rows.length === 1 ? (
        <Text>
          {W.simOne(
            rows[0]!.text,
            rows[0]!.cpus,
            p.budget.cpus,
            rows[0]!.gb,
            p.budget.memory_gb,
          )}
        </Text>
      ) : null}
      {rows.length > 1 ? (
        <Table
          caption={W.simCaption(p.machine_name)}
          columns={[
            {
              id: 'text',
              header: W.simColRunners,
              cell: (r: SimRow) => r.text,
              grow: 3,
              wrap: true,
              line: 1,
            },
            {
              id: 'cpus',
              header: W.simColCpus,
              cell: (r: SimRow) => W.simUsed(r.cpus, p.budget.cpus),
              kind: 'fit',
              line: 2,
            },
            {
              id: 'gb',
              header: W.simColGb,
              cell: (r: SimRow) => W.simUsed(r.gb, p.budget.memory_gb),
              kind: 'fit',
              line: 2,
            },
          ]}
          rows={rows}
          rowKey={(r) => r.key}
          rowLabel={(r) => r.text}
        />
      ) : null}
      <Text tone="muted">
        {avail.some((l) => l.kind === 'ephemeral')
          ? `${W.autoSize(p.budget.cpus, p.budget.memory_gb)} `
          : ''}
        {learned.known}
        {learned.known ? ' ' : ''}
        {learned.missing.join(' ')}
        {learned.known || learned.missing.length ? ' ' : ''}
        <TextLink to={SIZES_PATH}>{W.jobSizesLink}</TextLink>
      </Text>
      {m.error ? <Message tone="problem">{m.error}</Message> : null}
    </Stack>
  );
}

/** Back to the suggestion: the secondary button of the proposal. */
export function BackToSuggestion({ m }: { m: ProposalModel }) {
  // LOOK508: when the rows already are crsp's suggestion the button is not drawn (a disabled button read as broken); the status line says so.
  if (m.isSuggestion) return null;
  return (
    <Button onPress={m.back} disabled={m.busy}>
      {W.back}
    </Button>
  );
}

/**
 * The machine's Runners tab: the proposal in its pane, with Back to the suggestion and Make these runners. LOOK463: the buttons never move.
 * Their reason is spoken but never drawn beside them (`reasonQuiet`), the label is the same while it works (the button is only disabled),
 * and the one status line sits under them (the pane footer), so a longer sentence never pushes them.
 */
export function ProposalPane({
  machineId,
  data,
  reload,
  onMade,
  notOnline = 0,
  title,
}: {
  machineId: string;
  data: RunnerProposalData;
  reload: () => void;
  onMade?: () => void;
  notOnline?: number;
  /** LOOK508: the Runners tab passes its heading, "Runners: 1 rule, 0 running now". */
  title?: string;
}) {
  const m = useProposalModel(machineId, data, reload, () => onMade?.(), notOnline);
  if (!m) return null;
  return (
    <Pane
      title={title ?? (data.state === 'pending' ? W.title : W.titleMade)}
      actions={
        <Cluster>
          <BackToSuggestion m={m} />
          <Button
            onPress={() => void m.make()}
            disabled={m.busy || Boolean(m.reason)}
            reason={m.busy ? m.busyLabel : (m.reason ?? W.readyToMake)}
            reasonQuiet
          >
            {m.makeLabel}
          </Button>
        </Cluster>
      }
      footer={
        <Text tone="muted">
          {m.isSuggestion && !m.busy ? `${W.isSuggestion} ${m.status}` : m.status}
        </Text>
      }
    >
      <ProposalTable m={m} />
    </Pane>
  );
}

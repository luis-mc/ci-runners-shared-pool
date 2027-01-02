// LOOK461 (owner D821, D822): the runners crsp SUGGESTS for a machine. crsp never makes runners by itself: the person sees every line,
// changes it and presses "Make these runners". When the share moves after the person approved, crsp shows what it would change and asks
// (Make it / Keep as is); it never changes a runner by itself. Shared parts only; the words are `PROPOSAL_WORDS` and are listed in
// content.md ("Runner proposal words, LOOK461" and "LOOK463").
// LOOK512 (CRSP859): the pane's one primary button is always "Apply changes"; it is disabled with its reason beside it ("No changes", or the
// machine is offline), says "Applying" while it works, and the footer says "Applied. N runner rules saved." LOOK511: the Linux container line
// is an On or Off switch ("Containers") and a limit in the fold "Advanced"; the controller sends how many jobs fit at once (`at_once`).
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
import { useEffect, useState } from 'react';
import { useClient } from '../../api/api';
import { useCommand } from '../../api/hooks';
import { useSession } from '../../auth/session';
import { SIZES_PATH, machineSpotPath, machineTabPath } from '../crsp/common/paths';
import { modelPost, type ProposalLine, type RunnerProposalData } from './api';
import { RemovalPanel, useRemovalJob } from './RemovalJob';
import {
  LinuxBlock,
  LinuxSizeCell,
  LinuxSwitch,
  atOnceOf,
  isLinuxContainer,
} from './LinuxContainers';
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
  LINUX_WORDS,
  REMOVAL_WORDS as RM,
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
  /** LOOK511: the Linux container switch: On is as many as fit (Automatic), Off is 0. */
  setLinuxOn: (id: string, on: boolean) => void;
  /** LOOK511: the limit "Most jobs at once" of the Linux container line; null is Automatic. */
  setLinuxLimit: (id: string, most: number | null) => void;
  back: () => void;
  isSuggestion: boolean;
  make: () => Promise<void>;
  /** LOOK510: presses Apply without the step-by-step animation; the pane follows the removals by their own plans. */
  makeNow: () => Promise<void>;
  /** LOOK510: how many runners this change removes (a Linux container switch removes none). */
  removals: number;
  makeLine: (ids: readonly string[]) => Promise<void>;
  keep: () => Promise<void>;
  busy: boolean;
  /** "Making runner 2 of 4", while it goes on. */
  busyLabel: string;
  /** Why Make these runners cannot be pressed, or undefined. */
  reason: string | undefined;
  /** What the persistent runners hold when all run a job at once. */
  need: { cpus: number; gb: number };
  /** LOOK512: the rows equal what is made now (no difference at all). */
  unchanged: boolean;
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
  // The draft belongs to the machine and the signature it was edited on: when what is made, the share or the machine changes, the
  // stored draft no longer matches the key and the rows start again from the new numbers. It is decided while drawing, not by an
  // effect after the first paint: an effect would run after the first row the person changed in that gap and wipe it (CRSP924).
  const key = `${machineId}|${sig}`;
  const [edited, setEdited] = useState<{ key: string; draft: Draft } | undefined>(
    undefined,
  );
  const draft = edited?.key === key ? edited.draft : undefined;
  const setDraft = (next: Draft) => setEdited({ key, draft: next });
  const [prog, setProg] = useState<
    { i: number; n: number; verb: 'add' | 'remove' } | undefined
  >(undefined);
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
  // LOOK511: the Linux container line is the switch and the limit; a persistent line the count and the size; another per-job line the count and its limit.
  const lineSame = (l: ProposalLine, a: Draft[string], b: Draft[string]) => {
    if (a.count !== b.count) return false;
    if (isLinuxContainer(l)) return (a.max_at_once ?? null) === (b.max_at_once ?? null);
    if (a.count === 0) return true;
    return l.kind === 'persistent' ? a.size === b.size : a.cap === b.cap;
  };
  const same = (pick: (l: ProposalLine) => Draft[string]) =>
    avail.every((l) => lineSame(l, one(l.id), pick(l)));
  const total = avail.reduce((n, l) => n + one(l.id).count, 0);
  const on = avail.reduce((n, l) => n + (one(l.id).count > 0 ? 1 : 0), 0);
  // Only the runners that are actually added or removed count in the progress.
  const stepsOf = (lines: Draft, ids?: readonly string[]) =>
    avail.reduce(
      (a, l) => {
        if (ids && !ids.includes(l.id)) return a;
        // LOOK511: the Linux container line is a switch, not runners to add or remove.
        if (isLinuxContainer(l)) return a;
        const delta = (lines[l.id]?.count ?? 0) - l.made.count;
        return {
          adds: a.adds + Math.max(0, delta),
          removes: a.removes + Math.max(0, -delta),
        };
      },
      { adds: 0, removes: 0 },
    );
  // The difference between what the rows say and what is made now: it names the status line and says whether Apply has anything to do.
  const diffOf = (lines: Draft) => {
    const will: string[] = [];
    for (const l of avail) {
      const x = lines[l.id] ?? { count: 0, size: 'medium' as SizeName, cap: '' as const };
      const sys = SYSTEM_WORD[l.system];
      if (isLinuxContainer(l)) {
        // LOOK511: a switch and a limit, not runners.
        const what = W.capacityWhat[l.id] ?? l.how;
        if (x.count > 0 && l.made.count === 0) will.push(W.willOn(what));
        else if (x.count === 0 && l.made.count > 0) will.push(W.willOff(what));
        else if (!lineSame(l, x, l.made)) will.push(W.willLimit(what));
        continue;
      }
      // LOOK508: every other line is a count of runners (a per-job line: how many may run at once).
      const delta = x.count - l.made.count;
      if (delta > 0) will.push(W.willAdd(delta, sys));
      if (delta < 0) will.push(W.willRemove(-delta, sys));
      if (
        x.count > 0 &&
        l.made.count > 0 &&
        (l.kind === 'persistent' ? x.size !== l.made.size : x.cap !== l.made.cap)
      ) {
        will.push(
          W.willChange(l.kind === 'persistent' ? sys : (W.capacityWhat[l.id] ?? l.how)),
        );
      }
    }
    return {
      any: will.length > 0,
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
  const madeNow = avail.reduce((n, l) => n + l.made.count, 0);
  const reason = !session.can('admin')
    ? session.whyNot('admin')
    : pending && on === 0
      ? W.chooseOne
      : unchanged
        ? notOnline > 0
          ? W.notSettled(notOnline)
          : madeNow > 0
            ? W.nothingChanged
            : W.chooseOne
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
    // LOOK511: On is as many as fit (the controller's `at_once`) with no limit; Off is 0.
    setLinuxOn: (id, on) => {
      const l = avail.find((x) => x.id === id);
      const fit = l ? atOnceOf(l) : 0;
      setDraft({
        ...d,
        [id]: { ...one(id), count: on ? fit : 0, enabled: on, max_at_once: null },
      });
    },
    setLinuxLimit: (id, most) => {
      const l = avail.find((x) => x.id === id);
      const fit = l ? atOnceOf(l) : 0;
      setDraft({
        ...d,
        [id]: {
          ...one(id),
          count: most === null ? fit : Math.min(most, fit),
          enabled: true,
          max_at_once: most,
        },
      });
    },
    back: () =>
      setDraft(Object.fromEntries(avail.map((l) => [l.id, { ...l.suggested }]))),
    isSuggestion: same((l) => l.suggested),
    make: () => makeWith(d, stepsOf(d), total),
    makeNow: () => makeWith(d, { adds: 0, removes: 0 }, total),
    removals: stepsOf(d).removes,
    // "Make it" for the lines crsp asked about: the others stay as they are made.
    makeLine: (ids) => {
      const lines: Draft = Object.fromEntries(
        avail.map((l) => [
          l.id,
          ids.includes(l.id)
            ? {
                ...l.made,
                count: l.suggested.count,
                size: l.suggested.size,
                ...(isLinuxContainer(l)
                  ? {
                      enabled: l.suggested.enabled ?? l.suggested.count > 0,
                      max_at_once: null,
                    }
                  : {}),
              }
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
    unchanged,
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
export function ProposalTable({
  m,
  button,
  inPane = false,
  locked = false,
}: {
  m: ProposalModel;
  button?: string;
  /** LOOK510: a removal goes; nothing on the table can be changed until it ends. */
  locked?: boolean;
  /** LOOK512: the pane's own lead (the button is in the pane's bottom row, "Apply changes below"). */
  inPane?: boolean;
}) {
  const { p, draft } = m;
  // LOOK498: the lead names the button that is really there: the wizard's own, or the pane's "Apply changes".
  const buttonName = button ?? W.apply;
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
      // LOOK511: a table that has only the Linux container line has no count to ask: the column is named by its switch.
      header: avail.every(isLinuxContainer) ? LINUX_WORDS.switchLabel : W.colCount,
      grow: 1,
      cell: (l) =>
        isLinuxContainer(l) ? (
          <LinuxSwitch
            l={l}
            draft={draft}
            locked={locked}
            onChange={(on) => m.setLinuxOn(l.id, on)}
          />
        ) : (
          <SelectField
            compact
            disabled={locked}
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
        isLinuxContainer(l) ? (
          <LinuxSizeCell />
        ) : l.kind === 'persistent' ? (
          <SelectField
            compact
            disabled={locked}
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
            disabled={locked}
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
  // LOOK511: the Linux container line that cannot run is drawn by `LinuxBlock` (a disabled switch with its reason).
  const away = p.lines.filter((l) => !l.available && !isLinuxContainer(l));
  return (
    <Stack>
      {p.state === 'pending' ? (
        <Message tone="needs-you" dismissible={false}>
          {inPane
            ? W.leadPanePending(p.machine_name)
            : W.leadPending(p.machine_name, buttonName)}
        </Message>
      ) : (
        <Text>{inPane ? W.leadPane : W.leadMade(buttonName)}</Text>
      )}
      {p.difference && p.state === 'approved' ? (
        <Message
          tone="needs-you"
          dismissible={false}
          action={
            <Cluster>
              <Button
                onPress={() => void m.keep()}
                disabled={m.busy || locked}
                busy={false}
              >
                {W.keepAsIs}
              </Button>
              <Button
                onPress={() => void m.makeLine(p.difference?.ids ?? [])}
                disabled={m.busy || locked}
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
      {p.lines.filter(isLinuxContainer).map((l) => (
        <LinuxBlock
          key={`${l.id}-block`}
          line={l}
          p={p}
          draft={draft}
          locked={locked}
          onLimit={(most) => m.setLinuxLimit(l.id, most)}
        />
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
export function BackToSuggestion({
  m,
  locked = false,
}: {
  m: ProposalModel;
  locked?: boolean;
}) {
  // LOOK508: when the rows already are crsp's suggestion the button is not drawn (a disabled button read as broken); the status line says so.
  if (m.isSuggestion) return null;
  return (
    <Button onPress={m.back} disabled={m.busy || locked}>
      {W.back}
    </Button>
  );
}

/**
 * The machine's Runners tab: the proposal in its pane, with Back to the suggestion and Apply changes. LOOK463: the buttons never move.
 * LOOK512: the primary is always "Apply changes". Disabled, its reason ("No changes", or the machine is offline) is read out and drawn once, in the footer (D832); while it
 * works it says "Applying"; the one status line sits under the buttons (the pane footer) and says what it will do, the progress, or
 * "Applied. N runner rules saved." (which goes when a row is edited again).
 */
export function ProposalPane({
  machineId,
  data,
  reload,
  onMade,
  notOnline = 0,
  title,
  offline,
}: {
  machineId: string;
  data: RunnerProposalData;
  reload: () => void;
  onMade?: () => void;
  notOnline?: number;
  /** LOOK508: the Runners tab passes its heading, "Runners: 1 rule, 0 running now". */
  title?: string;
  /** LOOK512: the machine's name while it is offline: Apply waits for it. */
  offline?: string | undefined;
}) {
  const m = useProposalModel(machineId, data, reload, () => onMade?.(), notOnline);
  // LOOK510: a change that removes runners is one job with one progress; the pane is locked while it runs.
  const rm = useRemovalJob(machineId, reload, () => onMade?.());
  const locked = rm.locked;
  const [applied, setApplied] = useState<number | undefined>(undefined);
  const dirty = m ? !m.unchanged : false;
  // The result line goes when the person changes a row again.
  useEffect(() => {
    if (dirty) setApplied(undefined);
  }, [dirty]);
  if (!m) return null;
  const press = () => {
    setApplied(undefined);
    // The rules this press saves: the lines whose count, limit or size differ from what is made now.
    const rules = data.lines.filter((l) => {
      const d = m.draft[l.id];
      if (!l.available || !d) return false;
      if (d.count !== l.made.count) return true;
      if (isLinuxContainer(l))
        return (d.max_at_once ?? null) !== (l.made.max_at_once ?? null);
      return (
        d.count > 0 &&
        (l.kind === 'persistent' ? d.size !== l.made.size : d.cap !== l.made.cap)
      );
    }).length;
    // A change that removes runners is followed by the controller's own removal plans (one job); when none began, it is just applied.
    if (m.removals > 0)
      void rm.start(m.makeNow).then((began) => !began && setApplied(rules));
    else void m.make().then(() => setApplied(rules));
  };
  const reason = offline
    ? W.offlineApply(offline)
    : m.unchanged && !m.busy && m.reason === W.nothingChanged
      ? W.makeNone
      : m.reason;
  const footerText = locked
    ? RM.lockedWhy(rm.count)
    : m.busy
      ? m.busyLabel
      : offline
        ? W.offlineApply(offline)
        : applied !== undefined && !dirty && !m.error
          ? W.applied(applied)
          : m.isSuggestion
            ? `${W.isSuggestion} ${m.status}`
            : m.status;
  // LOOK512 (D832): the disabled reason is read out (aria-describedby) and drawn once, in the footer; never beside the button.
  const footer = footerText;
  return (
    <Pane
      title={title ?? (data.state === 'pending' ? W.title : W.titleMade)}
      actions={
        <Cluster>
          <BackToSuggestion m={m} locked={locked} />
          {locked ? (
            <Button
              kind="stop"
              part="stop"
              onPress={rm.stop}
              disabled={rm.job?.stopping === true || rm.busy}
              busy={rm.job?.stopping === true}
              busyLabel={RM.stopBusy}
            >
              {RM.stop}
            </Button>
          ) : null}
          <Button
            onPress={press}
            busy={locked || m.busy || rm.starting}
            busyLabel={locked ? RM.removingN(rm.count) : W.applying}
            disabled={m.busy || rm.starting || locked || Boolean(reason)}
            reason={locked ? RM.lockedWhy(rm.count) : m.busy ? m.busyLabel : reason}
            reasonQuiet
          >
            {W.apply}
          </Button>
        </Cluster>
      }
      footer={<Text tone="muted">{footer}</Text>}
    >
      <Stack>
        <RemovalPanel m={rm} />
        <ProposalTable m={m} inPane locked={locked} />
      </Stack>
    </Pane>
  );
}

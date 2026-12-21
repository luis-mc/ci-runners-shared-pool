// The ONE list of problems (CRSP745, port of the prototype's LOOK214 `ProblemTable`): one row a problem, worst first, the
// object as a link and a short what, its fix on the row; why, what the fix does, the target, the command and the steps
// by hand only in the row's expand. A fix that removes or restarts something asks first in a dialog. A link ending in
// `#problem-<id>` scrolls to the row. Doctor and every element page (machine, runner, repository) draw their problems
// with it; `ProblemsPane` is what an element page shows. The page passes data; busy and disabled states come from the
// shared parts.
import {
  BulletList,
  Button,
  CodeBlock,
  Dialog,
  Disclosure,
  FactGrid,
  LinkButton,
  Message,
  Pane,
  Status,
  Table,
  TextLink,
  type Column,
  type RowPress,
} from '@crsp/ui';
import { useEffect, useState, type ReactNode } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { errorText, unwrap, useClient } from '../../api/api';
import { useSession } from '../../auth/session';
import { MACHINE_ADD_PATH, MACHINES_PATH, machinePath } from '../crsp/common/paths';
import { readyAddress } from '../dependencies/ReadyDoor';
import {
  AppPermissionFix,
  isAppActionsFinding,
  useAppPermission,
} from './AppPermissionFix';
import { DOCTOR_WORDS as W } from './doctorWords';
import { FIX_WORDS, asksFirst, canFix, type Finding, type useFixes } from './fixClient';
import { checkScope, manualContent } from './ManualFold';
import {
  blocksRepository,
  doctorProblemPath,
  doesSentence,
  problemAnchor,
  problemsOf,
  type Problem,
} from './problems';
import { groupAsks, groupFix, groupProblems, type ProblemGroup } from './problemGroups';
import { exactTarget, type RowActionTarget } from './rowAction';
import { repositoryPath } from '../crsp/common/paths';
import { consoleAddress } from './serverLinks';
import type { LeftoversState } from './Leftovers';

/** What the rows act through: the fix engine, the scoped check, the leftovers removal and a reload. */
export interface ProblemActions {
  fixes: ReturnType<typeof useFixes>;
  /** Runs the one check again ("I did this, check again"). */
  check: (f: Finding) => Promise<unknown>;
  /** The leftovers removal of the page, when it has one. */
  leftovers?: LeftoversState | undefined;
  /** Something changed outside the fix engine (a registration removed, a service started): read again. */
  changed: () => void;
  /** CRSP763 (D410): opens "Get this machine ready" inside the page (Doctor); without it the row opens the wizard's page. */
  ready?: ((machineId: string) => void) | undefined;
}

type Asking = {
  p: ProblemGroup;
  text: string;
  button: string;
  run: () => Promise<unknown>;
};

const isRegistration = (f: Finding) =>
  (f.action?.id === 'remove_github_runner' || f.action?.id === 'remove_runner_record') &&
  f.action.args !== undefined;
const isLogon = (f: Finding) =>
  f.check === 'runner.logon' && f.severity === 'fail' && Boolean(f.fix.link);

/** The page of one member of a shared problem: its repository when it is about one, else where its fix goes. */
const memberPath = (m: Problem): string =>
  m.f.subject.kind === 'repository' || m.f.subject.kind === 'variable'
    ? repositoryPath(m.f.subject.name.split(' ')[0] ?? m.f.subject.name)
    : (m.to ?? doctorProblemPath(m.id));
const memberName = (m: Problem): string =>
  m.f.subject.kind === 'variable' ? (m.f.subject.name.split(' ')[0] ?? m.obj) : m.obj;

/** The row's expand: why, what the fix does, the target, the command, the steps by hand. Never shown by default. */
function FixDetail({
  g,
  cause,
  busy,
  admin,
  onCheck,
  onReady,
}: {
  g: ProblemGroup;
  cause?: { to: string; name: string } | undefined;
  busy: boolean;
  admin: boolean;
  onCheck: () => void;
  onReady?: ((machineId: string) => void) | undefined;
}) {
  const p = g.head;
  const f = p.f;
  const does = doesSentence(f);
  const fixable = canFix(f) || isRegistration(f) || isLogon(f);
  const why = f.detail ?? f.fix.text;
  const together = g.members.length > 1;
  const items: { name: string; value: ReactNode }[] = [
    ...(why ? [{ name: W.why, value: why }] : []),
    ...(p.saw ? [{ name: W.saw, value: p.saw }] : []),
    ...(does ? [{ name: W.does, value: does }] : []),
    // LOOK493: the objects of one shared problem are listed once, as links, under Repositories (or what they are).
    ...(together ? [] : [{ name: W.target, value: f.subject.name }]),
    { name: W.admin, value: f.needs_admin ? W.adminYes : W.adminNo },
    ...(p.topic
      ? [{ name: W.help, value: <TextLink to={`/help/${p.topic}`}>{W.guide}</TextLink> }]
      : []),
    ...(cause
      ? [{ name: W.cause, value: <TextLink to={cause.to}>{cause.name}</TextLink> }]
      : []),
    ...(!cause && p.blocks.length > 0
      ? [
          {
            name: W.blocks,
            value: (
              <>
                {p.blocks.map((b, i) => (
                  <span key={b.to}>
                    {i > 0 ? ', ' : null}
                    <TextLink to={b.to}>{b.name}</TextLink>
                  </span>
                ))}
              </>
            ),
          },
        ]
      : []),
    // LOOK237, LOOK493: the members of a group, only here in the expand.
    ...(together && g.by === 'same'
      ? [
          {
            name: W.affects,
            value: (
              <BulletList
                label={W.affects}
                items={g.members.map((m) => (
                  <TextLink key={m.id} to={memberPath(m)}>
                    {memberName(m)}
                  </TextLink>
                ))}
              />
            ),
          },
        ]
      : together
        ? g.members.map((m) => ({
            name: m.obj,
            value: m.to ? <TextLink to={m.to}>{m.what}</TextLink> : m.what,
          }))
        : []),
  ];
  const manual = manualContent(f);
  return (
    <>
      <FactGrid items={items} dense />
      {f.fix.command ? (
        <CodeBlock label={`${W.command}: ${p.obj}`} text={f.fix.command} />
      ) : null}
      {f.action?.id === 'start_engine' && f.subject.kind === 'machine' ? (
        onReady ? (
          <Button onPress={() => onReady(f.subject.id)}>{W.ready}</Button>
        ) : (
          <LinkButton to={readyAddress(f.subject.id, 'linux', 'ephemeral', '/doctor')}>
            {W.ready}
          </LinkButton>
        )
      ) : null}
      {manual ? (
        <Disclosure summary={W.byHand}>
          {manual}
          {fixable ? null : (
            <Button
              busy={busy}
              busyLabel={W.checking}
              disabled={!admin}
              reason={admin ? undefined : W.viewer}
              onPress={onCheck}
            >
              {W.checkAgain}
            </Button>
          )}
        </Disclosure>
      ) : null}
    </>
  );
}

export function ProblemTable({
  findings,
  caption,
  act,
  repo,
  level,
}: {
  findings: readonly Finding[];
  caption: string;
  act: ProblemActions;
  /** LOOK493: only the failed or only the warning problems. */
  level?: 'fail' | 'warn' | undefined;
  /** Drawn on a repository page: a problem a machine causes names that machine. */
  repo?: string | undefined;
}) {
  const client = useClient();
  const session = useSession();
  const admin = session.can('admin');
  const nav = useNavigate();
  const { hash, pathname } = useLocation();
  const [asking, setAsking] = useState<Asking | null>(null);
  const [busy, setBusy] = useState<Record<string, boolean>>({});
  // LOOK241: the rows whose GitHub page was opened: their button now says Check again. (Other permissions than Actions.)
  const [opened, setOpened] = useState<Record<string, boolean>>({});
  // LOOK493: the Actions permission is a guided wait: two steps, crsp asks GitHub by itself and the row leaves when done.
  const perm = useAppPermission((x) => act.check(x).finally(act.changed));
  const [failed, setFailed] = useState<Record<string, string>>({});
  const problems = problemsOf(findings, level);
  const ids = problems.map((p) => p.id).join();
  useEffect(() => {
    if (hash.startsWith('#problem-'))
      document.getElementById(hash.slice(1))?.scrollIntoView({ block: 'center' });
  }, [hash, ids]);

  const track = async (id: string, run: () => Promise<unknown>) => {
    setBusy((b) => ({ ...b, [id]: true }));
    setFailed(({ [id]: _, ...rest }) => rest);
    try {
      await run();
    } catch (e) {
      setFailed((x) => ({ ...x, [id]: errorText(e) }));
    } finally {
      setBusy(({ [id]: _, ...rest }) => rest);
      act.changed();
    }
  };
  const removeRegistration = (f: Finding) =>
    unwrap(
      client.POST('/api/v1/doctor/registration-fixes', {
        params: { query: { confirm: true } },
        body: {
          action:
            f.action?.id === 'remove_runner_record'
              ? 'remove_runner_record'
              : 'remove_github_runner',
          args: f.action?.args ?? {},
        },
      }),
    );
  const startService = (f: Finding) => {
    const machineId = consoleAddress(f.fix.link ?? '').slice(`${MACHINES_PATH}/`.length);
    return unwrap(
      client.POST('/api/v1/machines/{machineId}/redetect', {
        params: { path: { machineId } },
      }),
    );
  };
  /** "I did this, check again": one scoped check a different scope of the members (a group checks each once). */
  const check = (g: ProblemGroup) =>
    track(`check:${g.id}`, async () => {
      const seen = new Set<string>();
      for (const m of g.members) {
        const key = JSON.stringify(checkScope(m.f));
        if (seen.has(key)) continue;
        seen.add(key);
        await act.check(m.f);
      }
    });

  const causeOf = (g: ProblemGroup): { to: string; name: string } | undefined =>
    repo && blocksRepository(g.head.f, repo)
      ? { to: g.to ?? doctorProblemPath(g.id), name: g.obj }
      : repo && g.head.f.subject.kind === 'machine' && g.to
        ? { to: g.to, name: g.obj }
        : undefined;

  const off = admin ? {} : { disabled: true, reason: W.viewer };
  const press = (g: ProblemGroup): RowPress | null => {
    const p = g.head;
    const f = p.f;
    const id = f.action?.id;
    if (g.members.length > 1) return groupPress(g);
    // LOOK493: the new Actions permission is two steps on GitHub; the one action opens them and starts the wait. While it
    // waits the label says what for.
    if (isAppActionsFinding(f)) {
      const waiting = perm.target !== null && perm.step !== undefined;
      return {
        label: waiting
          ? perm.step === 3
            ? W.permDone
            : perm.step === 1
              ? W.permWaitRow1
              : W.permWaitRow2
          : W.permFix,
        onPress: () => (perm.target ? perm.show() : perm.start(f)),
        ...off,
      };
    }
    // LOOK241: a missing App permission is allowed on GitHub by the owner: open the page, then check again.
    if (id === 'open_url' && f.action?.url) {
      const url = f.action.url;
      if (opened[g.id])
        return {
          label: W.checkAgain,
          busy: Boolean(busy[`check:${g.id}`]),
          busyLabel: W.checking,
          onPress: () => void check(g),
          ...off,
        };
      return {
        label: W.allowPermission(f.action.permissions ?? []),
        onPress: () => {
          window.open(url, '_blank', 'noopener,noreferrer');
          setOpened((o) => ({ ...o, [g.id]: true }));
        },
      };
    }
    if (canFix(f)) {
      const words = FIX_WORDS[id ?? ''];
      const fixState = act.fixes.states[p.id];
      const ask = asksFirst(f);
      return {
        label: f.action?.label ?? W.fix,
        busy: fixState?.phase === 'running',
        busyLabel: words?.busyLabel,
        kind: ask ? 'danger' : 'default',
        onPress: () =>
          ask
            ? setAsking({
                p: g,
                text: W.confirmText(words?.does ?? 'fix this'),
                button: f.action?.label ?? W.fix,
                run: () => act.fixes.start(f, true),
              })
            : void act.fixes.start(f, false),
        ...off,
      };
    }
    if (isRegistration(f)) {
      const name = f.action?.args?.name ?? f.subject.name;
      const record = id === 'remove_runner_record';
      return {
        label: f.action?.label ?? W.fix,
        busy: Boolean(busy[g.id]),
        busyLabel: W.removing,
        kind: 'danger',
        onPress: () =>
          setAsking({
            p: g,
            text: record ? W.removeRecordText(name) : W.removeGithubText(name),
            button: f.action?.label ?? W.fix,
            run: () => track(g.id, () => removeRegistration(f)),
          }),
        ...off,
      };
    }
    if (id === 'remove_runner_leftovers' && act.leftovers) {
      const lo = act.leftovers;
      return {
        label: W.removeLeftovers(lo.phase === 'idle' ? lo.items.length : lo.total),
        busy: lo.phase === 'running',
        busyLabel: W.removingLeftovers(lo.done, lo.total),
        kind: 'danger',
        disabled: !admin || lo.phase === 'confirm',
        reason: admin ? undefined : W.viewer,
        onPress: lo.open,
      };
    }
    if (isLogon(f))
      return {
        label: W.start,
        busy: Boolean(busy[g.id]),
        busyLabel: W.starting,
        onPress: () => void track(g.id, () => startService(f)),
        ...off,
      };
    if (f.capacity_hint)
      return { label: W.addMachine, onPress: () => void nav(MACHINE_ADD_PATH) };
    return placePress(g, f.manual !== undefined && f.manual.length > 0);
  };

  /** A problem crsp cannot fix by itself (LOOK483, UX-126): the row still has its one action. By hand steps: "I did this,
   * check again"; else the exact page that solves it, by its own name ("Open GameRoomPC"); never a list page, never
   * the page the row is on; else "Check again". */
  const placePress = (g: ProblemGroup, byHand: boolean): RowPress => {
    const m = g.head.f.machine;
    const one = g.members.length === 1;
    // A group of runners of one machine opens that machine's own page; a group of many things has no one page.
    const grouped: RowActionTarget | undefined =
      !one && g.by === 'machine' && m
        ? { to: machinePath(m.id), name: m.name }
        : undefined;
    // LOOK493: one problem on many objects opens the one place all of them share (the machine that can make the runner).
    const head = exactTarget(g.head.f, pathname);
    const shared: RowActionTarget | undefined =
      !one &&
      g.by === 'same' &&
      head &&
      g.members.every((x) => exactTarget(x.f, pathname)?.to === head.to)
        ? head
        : undefined;
    const target = byHand ? undefined : one ? head : (grouped ?? shared);
    if (target)
      return {
        label: target.label ?? W.openPlace(target.name),
        onPress: () => void nav(target.to),
      };
    return {
      label: W.checkAgain,
      busy: Boolean(busy[`check:${g.id}`]),
      busyLabel: W.checking,
      onPress: () => void check(g),
      ...off,
    };
  };

  /** The row of a group acts on all its members (LOOK237). */
  const groupPress = (g: ProblemGroup): RowPress => {
    const f = g.head.f;
    if (g.by === 'leftovers' && act.leftovers) {
      const lo = act.leftovers;
      return {
        label: W.removeLeftovers(lo.phase === 'idle' ? lo.items.length : lo.total),
        busy: lo.phase === 'running',
        busyLabel: W.removingLeftovers(lo.done, lo.total),
        kind: 'danger',
        disabled: !admin || lo.phase === 'confirm',
        reason: admin ? undefined : W.viewer,
        onPress: lo.open,
      };
    }
    if (groupFix(g)) {
      const words = FIX_WORDS[f.action?.id ?? ''];
      const ask = groupAsks(g);
      const list = g.members.map((m) => m.f);
      const running = g.members.some((m) => act.fixes.states[m.id]?.phase === 'running');
      return {
        label: W.fixMany(f.action?.label ?? W.fix, g.members.length),
        busy: running || act.fixes.all.running,
        busyLabel: words?.busyLabel,
        kind: ask ? 'danger' : 'default',
        onPress: () =>
          ask
            ? setAsking({
                p: g,
                text: W.confirmText(words?.does ?? 'fix this'),
                button: W.fixMany(f.action?.label ?? W.fix, g.members.length),
                run: () => act.fixes.startAll(list, true),
              })
            : void act.fixes.startAll(list, false),
        ...off,
      };
    }
    return placePress(g, g.head.f.manual !== undefined && g.head.f.manual.length > 0);
  };

  const rows = groupProblems(problems);
  const cols: Column<ProblemGroup>[] = [
    {
      id: 'what',
      header: W.what,
      grow: 4,
      cell: (g) => (
        <span id={problemAnchor(g.head.id)}>
          {g.members.slice(1).map((m) => (
            <span key={m.id} id={problemAnchor(m.id)} />
          ))}
          <Status kind={g.head.kind} word={g.head.word} iconOnly />{' '}
          {g.to ? <TextLink to={g.to}>{g.obj}</TextLink> : g.obj} {g.what}
        </span>
      ),
      sort: (g) => (g.head.kind === 'failed' ? 0 : 1),
      line: 1,
    },
  ];
  const fails = rows
    .flatMap((g) => g.members.map((p) => ({ g, p })))
    .map(({ g, p }) => ({
      p,
      why: failed[g.id] ?? failed[`check:${g.id}`] ?? failedFix(act, p),
    }))
    .filter((x): x is { p: Problem; why: string } => Boolean(x.why));
  // The result of a fix that is done: its row left the table, its words stay (progress and result per row).
  const dones = Object.entries(act.fixes.states).filter(
    ([, s]) => s.phase === 'done' && s.title,
  );
  return (
    <>
      {fails.map(({ p, why }) => (
        <Message key={p.id} tone="problem">
          {W.fixFailed(p.f.title, why)}
        </Message>
      ))}
      {dones.map(([id, s]) => (
        <Message key={id} tone="done">
          {W.fixDone(s.title ?? '', s.message)}
        </Message>
      ))}
      <Table<ProblemGroup>
        caption={caption}
        columns={cols}
        rows={rows}
        rowKey={(g) => g.id}
        rowLabel={(g) => `${g.obj} ${g.what}`}
        fold="lines"
        detail={{
          label: 'Details',
          rowOpen: true,
          render: (g) => (
            <FixDetail
              g={g}
              cause={causeOf(g)}
              busy={Boolean(busy[`check:${g.id}`])}
              admin={admin}
              onCheck={() => void check(g)}
              onReady={act.ready}
            />
          ),
        }}
        action={{ label: W.fix, name: (g) => `${g.obj} ${g.what}`, press, wide: true }}
      />
      <AppPermissionFix p={perm} />
      {asking ? (
        <Dialog
          title={asking.button}
          onClose={() => setAsking(null)}
          cancelLabel={W.confirmCancel}
          primary={{
            label: asking.button,
            kind: 'danger',
            onPress: () => {
              const run = asking.run;
              setAsking(null);
              void run();
            },
          }}
        >
          <p className="ds-text">{asking.text}</p>
        </Dialog>
      ) : null}
    </>
  );
}

/** The failure of a fix the engine ran, by the finding's id. */
function failedFix(act: ProblemActions, p: Problem): string | undefined {
  const s = act.fixes.states[p.id];
  return s?.phase === 'failed' ? s.message || ' ' : undefined;
}

/** What an element page (machine, runner, repository) shows of its problems: the same table under a pane; nothing when
 * there are none, or the empty line it passes. */
export function ProblemsPane({
  findings,
  act,
  repo,
  title = 'Needs you',
  emptyText,
}: {
  findings: readonly Finding[];
  act: ProblemActions;
  repo?: string | undefined;
  title?: string | undefined;
  emptyText?: string | undefined;
}) {
  const count = groupProblems(problemsOf(findings)).length;
  if (count === 0)
    return emptyText ? (
      <Pane title={title} count={0}>
        <Message tone="note">{emptyText}</Message>
      </Pane>
    ) : null;
  return (
    <Pane title={title} count={count} tone="problem">
      <ProblemTable findings={findings} caption={title} act={act} repo={repo} />
    </Pane>
  );
}

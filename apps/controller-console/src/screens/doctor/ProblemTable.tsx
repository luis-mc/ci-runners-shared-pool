// The ONE list of problems (CRSP745, port of the prototype's LOOK214 `ProblemTable`): one row a problem, worst first, the
// object as a link and a short what, its fix on the row; why, what the fix does, the target, the command and the steps
// by hand only in the row's expand. A fix that removes or restarts something asks first in a dialog. A link ending in
// `#problem-<id>` scrolls to the row. Doctor and every element page (machine, runner, repository) draw their problems
// with it; `ProblemsPane` is what an element page shows. The page passes data; busy and disabled states come from the
// shared parts.
import {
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
import { MACHINE_ADD_PATH, MACHINES_PATH } from '../crsp/common/paths';
import { readyAddress } from '../dependencies/ReadyDoor';
import { DOCTOR_WORDS as W } from './doctorWords';
import { FIX_WORDS, asksFirst, canFix, type Finding, type useFixes } from './fixClient';
import { manualContent } from './ManualFold';
import {
  blocksRepository,
  doctorProblemPath,
  doesSentence,
  problemAnchor,
  problemsOf,
  type Problem,
} from './problems';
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

type Asking = { p: Problem; text: string; button: string; run: () => Promise<unknown> };

const isRegistration = (f: Finding) =>
  (f.action?.id === 'remove_github_runner' || f.action?.id === 'remove_runner_record') &&
  f.action.args !== undefined;
const isLogon = (f: Finding) =>
  f.check === 'runner.logon' && f.severity === 'fail' && Boolean(f.fix.link);

/** The row's expand: why, what the fix does, the target, the command, the steps by hand. Never shown by default. */
function FixDetail({
  p,
  cause,
  busy,
  admin,
  onCheck,
  onReady,
}: {
  p: Problem;
  cause?: { to: string; name: string } | undefined;
  busy: boolean;
  admin: boolean;
  onCheck: () => void;
  onReady?: ((machineId: string) => void) | undefined;
}) {
  const f = p.f;
  const does = doesSentence(f);
  const fixable = canFix(f) || isRegistration(f) || isLogon(f);
  const why = f.detail ?? f.fix.text;
  const items: { name: string; value: ReactNode }[] = [
    ...(why ? [{ name: W.why, value: why }] : []),
    ...(p.saw ? [{ name: W.saw, value: p.saw }] : []),
    ...(does ? [{ name: W.does, value: does }] : []),
    { name: W.target, value: f.subject.name },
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
}: {
  findings: readonly Finding[];
  caption: string;
  act: ProblemActions;
  /** Drawn on a repository page: a problem a machine causes names that machine. */
  repo?: string | undefined;
}) {
  const client = useClient();
  const session = useSession();
  const admin = session.can('admin');
  const nav = useNavigate();
  const { hash } = useLocation();
  const [asking, setAsking] = useState<Asking | null>(null);
  const [busy, setBusy] = useState<Record<string, boolean>>({});
  // LOOK241: the rows whose GitHub page was opened: their button now says Check again.
  const [opened, setOpened] = useState<Record<string, boolean>>({});
  const [failed, setFailed] = useState<Record<string, string>>({});
  const problems = problemsOf(findings);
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
  const check = (p: Problem) => track(`check:${p.id}`, () => act.check(p.f));

  // CRSP763: on a repository page, a problem that blocks it without being about it names its cause (CRSP760 `affects`).
  const causeOf = (p: Problem): { to: string; name: string } | undefined =>
    repo && blocksRepository(p.f, repo)
      ? { to: p.to ?? doctorProblemPath(p.id), name: p.obj }
      : repo && p.f.subject.kind === 'machine' && p.to
        ? { to: p.to, name: p.obj }
        : undefined;

  const off = admin ? {} : { disabled: true, reason: W.viewer };
  const press = (p: Problem): RowPress | null => {
    const f = p.f;
    const id = f.action?.id;
    // LOOK241: a missing App permission is allowed on GitHub by the owner: open the page, then check again.
    if (id === 'open_url' && f.action?.url) {
      const url = f.action.url;
      if (opened[p.id])
        return {
          label: W.checkAgain,
          busy: Boolean(busy[`check:${p.id}`]),
          busyLabel: W.checking,
          onPress: () => void check(p),
          ...off,
        };
      return {
        label: W.allowPermission(f.action.permissions ?? []),
        onPress: () => {
          window.open(url, '_blank', 'noopener,noreferrer');
          setOpened((o) => ({ ...o, [p.id]: true }));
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
                p,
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
        busy: Boolean(busy[p.id]),
        busyLabel: W.removing,
        kind: 'danger',
        onPress: () =>
          setAsking({
            p,
            text: record ? W.removeRecordText(name) : W.removeGithubText(name),
            button: f.action?.label ?? W.fix,
            run: () => track(p.id, () => removeRegistration(f)),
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
        busy: Boolean(busy[p.id]),
        busyLabel: W.starting,
        onPress: () => void track(p.id, () => startService(f)),
        ...off,
      };
    if (f.capacity_hint)
      return { label: W.addMachine, onPress: () => void nav(MACHINE_ADD_PATH) };
    if (f.manual && f.manual.length > 0)
      return {
        label: W.checkAgain,
        busy: Boolean(busy[`check:${p.id}`]),
        busyLabel: W.checking,
        onPress: () => void check(p),
        ...off,
      };
    return null;
  };

  const cols: Column<Problem>[] = [
    {
      id: 'what',
      header: W.what,
      grow: 4,
      cell: (p) => (
        <span id={problemAnchor(p.id)}>
          <Status kind={p.kind} word={p.word} iconOnly />{' '}
          {p.to ? <TextLink to={p.to}>{p.obj}</TextLink> : p.obj} {p.what}
        </span>
      ),
      sort: (p) => (p.kind === 'failed' ? 0 : 1),
      line: 1,
    },
  ];
  const fails = problems
    .map((p) => ({
      p,
      why: failed[p.id] ?? failed[`check:${p.id}`] ?? failedFix(act, p),
    }))
    .filter((x): x is { p: Problem; why: string } => Boolean(x.why));
  return (
    <>
      {fails.map(({ p, why }) => (
        <Message key={p.id} tone="problem">
          {W.fixFailed(p.f.title, why)}
        </Message>
      ))}
      <Table<Problem>
        caption={caption}
        columns={cols}
        rows={problems}
        rowKey={(p) => p.id}
        rowLabel={(p) => `${p.obj} ${p.what}`}
        fold="lines"
        detail={{
          label: 'Details',
          rowOpen: true,
          render: (p) => (
            <FixDetail
              p={p}
              cause={causeOf(p)}
              busy={Boolean(busy[`check:${p.id}`])}
              admin={admin}
              onCheck={() => void check(p)}
              onReady={act.ready}
            />
          ),
        }}
        action={{ label: W.fix, name: (p) => `${p.obj} ${p.what}`, press, wide: true }}
      />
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
  const count = problemsOf(findings).length;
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

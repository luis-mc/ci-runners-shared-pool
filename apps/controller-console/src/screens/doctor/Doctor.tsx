// Doctor (CRSP745, port of the prototype's LOOK214 Doctor; owner 07 Dec: "lack of focus on fixing stuff"): built around
// fixing. LOOK406/LOOK493 (owner 16 and 21 Dec): five tabs, To fix (the issues: `ProblemTable`, one row a problem with its
// Fix button; Fix all in the action bar) and four lists of checks: Checks (every check that ran with its last status and the
// time it ran), Failed, Warnings and OK. The tab is in the address (`?tab=checks|failed|warnings|ok`; none is To fix). Every
// header count is the count of its tab. LOOK492: while a run goes the page shows what it is doing (the count, a bar, each
// check's own state, what a slow check waits on), keeps the last result dimmed until the new one arrives, and can be
// stopped. The busy state of a fix and of a run is the server's, not a timer (UX-13, UX-19). Fixing is for admins; a
// viewer sees why.
import {
  ActionBar,
  Button,
  Message,
  Page,
  PageHeader,
  Pane,
  Progress,
  Stale,
  Status,
  Table,
  Tabs,
  Text,
  TextLink,
  formatTime,
  type Column,
} from '@crsp/ui';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { unwrap, useClient, type Schemas } from '../../api/api';
import { useCommand, useLoad } from '../../api/hooks';
import { useSession } from '../../auth/session';
import { useVersion } from '../../live/LiveProvider';
import { isStale } from '../../shell/AutoDoctor';
import { Load } from '../common';
import { GetReadyWizard } from '../dependencies/GetReady';
import { areaOf, areaOrder, isProblem, severityStatus } from './areas';
import { DOCTOR_WORDS as W } from './doctorWords';
import { asksFirst, canFix, findingId, useFixes, type Finding } from './fixClient';
import { LeftoverPane, useLeftovers } from './Leftovers';
import { checkScope } from './ManualFold';
import { groupProblems } from './problemGroups';
import { ProblemTable, type ProblemActions } from './ProblemTable';
import { doctorProblemPath, problemsOf } from './problems';
import { openTarget } from './serverLinks';

type Run = Schemas['DoctorRun'];
type PlanItem = Schemas['DoctorPlanCheck'];

export { areaOf, severityStatus, openTarget };

/** How often a running run is asked again when no live event came. */
export const POLL_MS = 3000;
/** While a run reports its progress, it is asked this often (a live event makes it faster still). */
export const LIVE_POLL_MS = 700;
/** A check that has run this long is slow: the page names it as what the run waits for. */
export const SLOW_MS = 5000;

/** One row of the checking table: the check with its own state and the result it shows now (new, or the old one dimmed). */
interface LiveRow {
  key: string;
  area: string;
  what: string;
  state: PlanItem['state'];
  /** The new result when the check is done, else the one of the last run. */
  f?: Finding | undefined;
  slow: boolean;
}

const secs = (ms: number) => Math.round(ms / 1000);

const clockOf = (iso: string | undefined): string =>
  iso ? formatTime(Date.parse(iso)) : '';

const RANK: Record<string, number> = { fail: 0, warn: 1, info: 2, skip: 3, ok: 4 };
const planKey = (f: Finding): string => `${f.check}:${f.subject.id}`;

/** What a check says now: the fact it measured when it is not ok, else its own sentence. */
const resultOf = (f: Finding): string =>
  f.severity === 'ok' ? f.title : (f.saw ?? f.detail ?? f.title);

/** One check as a row of a Checks table. */
interface CheckRow {
  f: Finding;
  area: string;
  what: string;
  item: string;
  /** The id of the issue row this check feeds, when it failed or warned. */
  issue?: string | undefined;
}

const checkRow = (f: Finding): CheckRow => {
  const area = areaOf(f.check);
  const name = f.fix.target ?? f.subject.name;
  const item = name === area || name === f.subject.kind ? '-' : name;
  // LOOK410 (D753): the check's own name, never its result or the issue's cause.
  const title = f.check_name ?? f.title;
  const what =
    item !== '-' && title.startsWith(`${item}: `) ? title.slice(item.length + 2) : title;
  return { f, area, what, item, issue: isProblem(f) ? findingId(f) : undefined };
};

const statusOf = (f: Finding) => {
  const s = severityStatus(f.severity);
  const word =
    f.severity === 'ok'
      ? W.pass
      : f.severity === 'warn'
        ? W.warn
        : f.severity === 'fail'
          ? W.fail
          : s.word;
  return <Status kind={s.kind} word={word} />;
};

const checkColumns: Column<CheckRow>[] = [
  {
    id: 'state',
    header: W.colStatus,
    cell: (r) => statusOf(r.f),
    sort: (r) => RANK[r.f.severity] ?? 9,
  },
  { id: 'area', header: W.colArea, cell: (r) => r.area, sort: (r) => r.area },
  { id: 'what', header: W.check, grow: 3, cell: (r) => r.what, sort: (r) => r.what },
  { id: 'item', header: W.colItem, grow: 2, cell: (r) => r.item, sort: (r) => r.item },
  { id: 'fact', header: W.fact, grow: 3, cell: (r) => resultOf(r.f), line: 2 },
  {
    id: 'when',
    header: W.colChecked,
    cell: (r) => clockOf(r.f.checked_at),
    sort: (r) => r.f.checked_at ?? '',
  },
  {
    id: 'issue',
    header: W.colIssue,
    cell: (r) =>
      r.issue ? <TextLink to={doctorProblemPath(r.issue)}>{W.seeIssue}</TextLink> : '',
  },
];

const liveColumns: Column<LiveRow>[] = [
  {
    id: 'state',
    header: W.colStatus,
    cell: (r) => {
      if (r.state === 'running') return <Status kind="running" word={W.stateRunning} />;
      if (r.state === 'pending') return <Status kind="waiting" word={W.stateWaiting} />;
      return r.f ? statusOf(r.f) : <Status kind="off" word={W.noResultYet} />;
    },
  },
  { id: 'area', header: W.colArea, cell: (r) => r.area },
  { id: 'what', header: W.check, grow: 3, cell: (r) => r.what },
  {
    id: 'fact',
    header: W.fact,
    grow: 3,
    cell: (r) => {
      const text = r.f ? resultOf(r.f) : '';
      if (r.state === 'done') return text;
      return text ? (
        <Text tone="muted">{`${text} (${W.stateOld})`}</Text>
      ) : (
        <Text tone="muted">-</Text>
      );
    },
    line: 2,
  },
];

type Tab = 'issues' | 'checks' | 'failed' | 'warnings' | 'ok';

export function DoctorScreen() {
  const client = useClient();
  const session = useSession();
  const v = useVersion('doctor');
  const admin = session.can('admin');
  const { result, reload } = useLoad(
    () => unwrap(client.GET('/api/v1/doctor/findings', { params: { query: {} } })),
    [v],
  );
  const [run, setRun] = useState<Run | undefined>(undefined);
  const [stopping, setStopping] = useState(false);
  const start = useCommand(async (scope?: Schemas['DoctorScope']) => {
    setStopping(false);
    const r = await unwrap(
      client.POST('/api/v1/doctor/runs', { body: scope ? { scope } : {} }),
    );
    setRun(r);
    return r;
  });
  const fixes = useFixes(reload);
  const [query, setQuery] = useSearchParams();
  // LOOK493: To fix first, then Checks (all of them), Failed, Warnings and OK (one list of checks each).
  const tabParam = query.get('tab');
  const tab: Tab =
    tabParam === 'checks' ||
    tabParam === 'failed' ||
    tabParam === 'warnings' ||
    tabParam === 'ok'
      ? tabParam
      : 'issues';
  const running = run?.state === 'running';
  const runId = run?.id;
  const stop = useCallback(() => {
    if (!runId) return;
    setStopping(true);
    void unwrap(
      client.POST('/api/v1/doctor/runs/{runId}/cancel', { params: { path: { runId } } }),
    )
      .then((r) => {
        setRun(r);
        setStopping(false);
      })
      .catch(() => setStopping(false));
  }, [client, runId]);
  const data = result.state === 'ready' ? result.data : undefined;
  const items = data?.items ?? [];

  // Open with a fresh run when the last one is old or there is none (CRSP665).
  const autoStarted = useRef(false);
  const lastRunAt = data?.last_run_at;
  const loadedOnce = data !== undefined;
  useEffect(() => {
    if (!loadedOnce || autoStarted.current || !admin || running) return;
    autoStarted.current = true;
    if (isStale(lastRunAt, Date.now())) void start.run();
  }, [loadedOnce, admin, running, lastRunAt]);

  // The run's own state is read from the server: on every live doctor event, and on a poll (faster while it reports progress).
  const live = run?.progress !== undefined;
  useEffect(() => {
    if (!runId || !running) return;
    let alive = true;
    const ask = () =>
      unwrap(client.GET('/api/v1/doctor/runs/{runId}', { params: { path: { runId } } }))
        .then((r) => {
          if (!alive) return;
          setRun(r);
          if (r.state !== 'running') reload();
        })
        .catch(() => undefined);
    void ask();
    const timer = setInterval(() => void ask(), live ? LIVE_POLL_MS : POLL_MS);
    return () => {
      alive = false;
      clearInterval(timer);
    };
    // `v` makes a live doctor event ask again at once.
  }, [runId, running, live, v, client]);

  const checkAgain = useCallback((f: Finding) => start.run(checkScope(f)), [start]);
  const leftoversChecked = useCallback(
    () => void start.run({ checks: ['machine.runner_leftovers'] }),
    [start],
  );
  const lo = useLeftovers(items, leftoversChecked);
  // CRSP763 (D410, prototype LOOK214 `ReadyWizard`): "Get this machine ready" opens inside Doctor. The machine and the
  // wizard's job live in the address (`?ready=<machine>&job=<id>`), so a reload shows where the job is or how it ended.
  const readyId = query.get('ready') ?? undefined;
  const setReady = useCallback(
    (machineId: string | undefined, job?: string) =>
      setQuery(
        (prev) => {
          const next = new URLSearchParams(prev);
          if (machineId) next.set('ready', machineId);
          else next.delete('ready');
          if (machineId && job) next.set('job', job);
          else next.delete('job');
          return next;
        },
        { replace: true },
      ),
    [setQuery],
  );
  const act: ProblemActions = {
    fixes,
    check: checkAgain,
    leftovers: lo,
    changed: reload,
    ready: (machineId) => setReady(machineId),
  };
  const readyName = items.find(
    (f) => f.subject.kind === 'machine' && f.subject.id === readyId,
  )?.subject.name;

  const checking = running || start.busy;
  // The checking state (LOOK492): the count, the plan with each check's own state, and what a slow check waits on.
  const plan = checking ? (run?.checks ?? []) : [];
  const total = run?.progress?.total ?? 0;
  const doneCount = run?.progress?.done ?? 0;
  const countWord = total > 0 ? W.checkingCount(doneCount, total) : W.checkingStart;
  const slowNow = plan.filter(
    (p) => p.state === 'running' && (p.running_ms ?? 0) >= SLOW_MS,
  );
  const slowFirst = slowNow[0];
  const waitLine = slowFirst
    ? slowNow.length === 1
      ? W.slowOne(slowFirst.name, secs(slowFirst.running_ms ?? 0))
      : W.slowMany(slowFirst.name, secs(slowFirst.running_ms ?? 0), slowNow.length - 1)
    : '';
  const noRun = data !== undefined && !data.last_run_at && items.length === 0;
  // LOOK493: one problem on many objects is one row; the rows of the To fix tab are the one count of the page.
  const problems = problemsOf(items);
  const issueRows = groupProblems(problems);
  const safe = problems
    .flatMap((p) => (p.members ?? [p]).map((m) => m.f))
    .filter(
      (f) =>
        canFix(f) && !asksFirst(f) && fixes.states[findingKey(f)]?.phase !== 'running',
    );
  const busyFixes = Object.values(fixes.states).filter(
    (s) => s.phase === 'running',
  ).length;
  const at = clockOf(data?.last_run_at);
  // The last result of each check, by the worst finding it has: what a check row shows until its new result arrives.
  const worstOf = (list: readonly Finding[]) => {
    const by = new Map<string, Finding>();
    for (const f of list) {
      const cur = by.get(f.check);
      if (!cur || (RANK[f.severity] ?? 9) < (RANK[cur.severity] ?? 9)) by.set(f.check, f);
    }
    return by;
  };
  const oldBy = worstOf(items);
  const newBy = worstOf(run?.findings ?? []);
  const liveRows: LiveRow[] = plan
    .map((p) => ({
      key: p.check,
      area: areaOf(p.check),
      what: p.name,
      state: p.state,
      f:
        p.state === 'done'
          ? (newBy.get(p.check) ?? oldBy.get(p.check))
          : oldBy.get(p.check),
      slow: p.state === 'running' && (p.running_ms ?? 0) >= SLOW_MS,
    }))
    .sort((x, y) => Number(y.slow) - Number(x.slow));
  const showLive = checking && liveRows.length > 0 && (noRun || tab === 'checks');
  const justDone = !checking && run?.state === 'done' && run.progress;
  const justStopped = !checking && run?.state === 'cancelled' && run.progress;
  // LOOK493: a check links to the ROW of its issue, which is the shared row when many objects have the same problem.
  const issueRow = new Map<string, string>();
  for (const g of issueRows)
    for (const m of g.members)
      for (const c of [m.f]) issueRow.set(findingId(c), g.head.id);
  const rows = items
    .map(checkRow)
    .map((r) => (r.issue ? { ...r, issue: issueRow.get(r.issue) ?? r.issue } : r))
    .sort(
      (x, y) =>
        (RANK[x.f.severity] ?? 9) - (RANK[y.f.severity] ?? 9) ||
        areaOrder(x.area, y.area) ||
        x.what.localeCompare(y.what),
    );
  // LOOK493: every header count is the count of its tab: To fix counts the rows of its table, the other tabs count checks.
  const toFix = issueRows.length;
  const failing = items.filter((f) => f.severity === 'fail').length;
  const checkWarnings = items.filter((f) => f.severity === 'warn').length;
  const passing = items.filter((f) => f.severity === 'ok').length;
  const other = items.length - failing - checkWarnings - passing;
  const tabRows = (t: Tab): CheckRow[] =>
    t === 'failed'
      ? rows.filter((r) => r.f.severity === 'fail')
      : t === 'warnings'
        ? rows.filter((r) => r.f.severity === 'warn')
        : t === 'ok'
          ? rows.filter((r) => r.f.severity === 'ok')
          : rows;
  const tabNote =
    tab === 'failed'
      ? W.failedTabNote
      : tab === 'warnings'
        ? W.warningsTabNote
        : tab === 'ok'
          ? W.okTabNote
          : W.checksTabNote;
  const tabNone =
    tab === 'failed' ? W.noneFailed : tab === 'warnings' ? W.noneWarning : W.noneOk;
  const tabCaption =
    tab === 'failed'
      ? W.tabFailed(failing)
      : tab === 'warnings'
        ? W.tabWarnings(checkWarnings)
        : tab === 'ok'
          ? W.tabOk(passing)
          : W.checksCaption;

  // Fix all is the action bar's primary on the To fix tab while two or more safe fixes wait or fixes run.
  const fixBar =
    tab === 'issues' && (safe.length >= 2 || busyFixes > 0 || fixes.all.running);

  const stopButton =
    checking && run?.progress ? (
      <Button
        kind="stop"
        part="stop"
        busy={stopping}
        busyLabel={W.stopping}
        onPress={stop}
      >
        {W.stop}
      </Button>
    ) : undefined;
  const checkingStatus = checking ? waitLine || W.keepsOld(at) : undefined;

  const runButton = (word: string) => (
    <Button
      busy={checking}
      busyLabel={checking && total > 0 ? countWord : W.checking}
      disabled={!admin}
      reason={admin ? undefined : W.viewer}
      onPress={() => void start.run()}
    >
      {word}
    </Button>
  );

  return (
    <Page>
      <PageHeader
        title={W.title}
        action={fixBar && !noRun ? runButton(W.runAgain) : undefined}
        lead={noRun ? W.noRun : undefined}
        facts={
          data && !noRun
            ? [
                {
                  count: toFix,
                  word: W.toFixCount,
                  tone: toFix > 0 ? 'danger' : undefined,
                },
                { count: failing, word: W.failedCount },
                { count: checkWarnings, word: 'warning', plural: W.warningCount },
                { count: passing, word: W.passCount },
                ...(other > 0 ? [{ count: other, word: W.otherCount }] : []),
              ]
            : undefined
        }
        live={
          data && !noRun && at
            ? {
                at,
                text: `${W.status(toFix, failing, checkWarnings, passing, other)} · ${at}`,
              }
            : undefined
        }
      />
      <Load result={result} what="the doctor findings" reload={reload}>
        {() => (
          <>
            {checking ? (
              <Pane title={countWord}>
                <Progress label={W.progressLabel} value={doneCount} max={total} />
                {!showLive && liveRows.length > 0 && !noRun ? (
                  <Text tone="muted">
                    <TextLink to="?tab=checks">{W.showChecks}</TextLink>
                  </Text>
                ) : null}
              </Pane>
            ) : null}
            {justStopped && run?.progress ? (
              <Message tone="note">
                {W.stopped(run.progress.done, run.progress.total, at)}
              </Message>
            ) : null}
            {justDone && run?.progress ? (
              <Text tone="muted">
                {W.finished(
                  items.length,
                  clockOf(run.finished_at),
                  Math.max(
                    1,
                    Math.round(
                      (Date.parse(run.finished_at ?? '') - Date.parse(run.started_at)) /
                        1000,
                    ),
                  ),
                )}
              </Text>
            ) : null}
            {start.error ? (
              <Message tone="problem">{W.runError(start.error)}</Message>
            ) : null}
            {run?.state === 'failed' ? (
              <Message tone="problem">{W.runFailed}</Message>
            ) : null}
            {fixes.all.stoppedAt ? (
              <Message tone="problem">
                {W.allStopped(fixes.all.stoppedAt.title, fixes.all.stoppedAt.message)}
              </Message>
            ) : null}
            {lo.phase === 'gone' && lo.error === undefined ? (
              <Message tone="done">{W.leftoverDone(lo.total)}</Message>
            ) : null}
            {noRun ? null : (
              <Tabs
                label={W.tabLabel}
                tabs={[
                  {
                    id: 'issues',
                    label: W.tabToFix(toFix),
                    tone: toFix > 0 ? 'problem' : undefined,
                  },
                  { id: 'checks', label: W.tabChecks(items.length) },
                  {
                    id: 'failed',
                    label: W.tabFailed(failing),
                    tone: failing > 0 ? 'problem' : undefined,
                  },
                  { id: 'warnings', label: W.tabWarnings(checkWarnings) },
                  { id: 'ok', label: W.tabOk(passing) },
                ]}
                current={tab}
                onChange={(next: string) =>
                  setQuery((q) => {
                    const n = new URLSearchParams(q);
                    if (next === 'issues') n.delete('tab');
                    else n.set('tab', next);
                    return n;
                  })
                }
              />
            )}
            {showLive ? (
              <Table<LiveRow>
                caption={W.checksCaption}
                columns={liveColumns}
                rows={liveRows}
                rowKey={(r) => r.key}
                compact
                oneLine
              />
            ) : null}
            {noRun || tab !== 'issues' ? null : (
              <Pane title={W.toFix} count={toFix} tone="problem">
                <Stale on={checking}>
                  {toFix === 0 ? (
                    <Text tone="muted">{W.nothingToFix}</Text>
                  ) : (
                    <ProblemTable findings={items} caption={W.toFix} act={act} />
                  )}
                  {lo.phase !== 'idle' &&
                  !(lo.phase === 'gone' && lo.error === undefined) ? (
                    <LeftoverPane
                      lo={lo}
                      findings={items}
                      admin={admin}
                      viewerReason={W.viewer}
                    />
                  ) : null}
                </Stale>
              </Pane>
            )}
            {readyId ? (
              <GetReadyWizard
                key={readyId}
                embedded
                machineId={readyId}
                machineName={readyName}
                runnerOs="linux"
                runnerKind="ephemeral"
                jobId={query.get('job') ?? undefined}
                doneLabel={W.readyDone}
                onDone={() => {
                  setReady(undefined);
                  void start.run();
                }}
                onLeave={() => setReady(undefined)}
                onJob={(job) => setReady(readyId, job)}
              />
            ) : null}
            {noRun || tab === 'issues' || showLive ? null : (
              <Pane title={tabCaption}>
                <Stale on={checking}>
                  <Text tone="muted">{tabNote}</Text>
                  <Text>
                    {W.checksCounts(failing, checkWarnings, passing)} · {W.lastRun(at)}
                  </Text>
                  {tabRows(tab).length === 0 ? (
                    <Text tone="muted">{tabNone}</Text>
                  ) : (
                    <Table<CheckRow>
                      caption={tabCaption}
                      columns={checkColumns}
                      rows={tabRows(tab)}
                      rowKey={(r) => planKey(r.f)}
                      compact
                      oneLine
                    />
                  )}
                </Stale>
              </Pane>
            )}
          </>
        )}
      </Load>
      {fixBar ? (
        <ActionBar
          label={W.title}
          secondary={stopButton}
          status={
            busyFixes > 0 || fixes.all.running
              ? W.fixing(Math.max(busyFixes, 1))
              : (checkingStatus ?? W.safe(safe.length))
          }
          primary={
            <Button
              kind="primary"
              busy={fixes.all.running || (busyFixes > 0 && safe.length === 0)}
              busyLabel={W.fixing(Math.max(busyFixes, 1))}
              disabled={!admin || safe.length === 0 || checking}
              reason={admin ? undefined : W.viewer}
              onPress={() => void fixes.startAll(safe)}
            >
              {W.fixAll(safe.length)}
            </Button>
          }
        />
      ) : // No Fix all: Run checks (no run yet, or the findings could not load) or Run checks again is the screen's one
      // primary, in the action bar (UX-4, UX-71).
      noRun || result.state === 'failed' || data !== undefined ? (
        <ActionBar
          label={W.title}
          secondary={stopButton}
          status={checkingStatus}
          primary={
            <Button
              kind="primary"
              busy={checking}
              busyLabel={checking && total > 0 ? countWord : W.checking}
              disabled={!admin}
              reason={admin ? undefined : W.viewer}
              onPress={() => void start.run()}
            >
              {noRun || result.state === 'failed' ? W.runFirst : W.runAgain}
            </Button>
          }
        />
      ) : null}
    </Page>
  );
}

const findingKey = (f: Finding): string => f.finding_id ?? `${f.check}:${f.subject.id}`;

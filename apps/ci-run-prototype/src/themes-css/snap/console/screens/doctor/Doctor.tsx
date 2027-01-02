// Doctor (CRSP745, port of the prototype's LOOK214 Doctor; owner 07 Dec: "lack of focus on fixing stuff"): built around
// fixing. LOOK406 (owner 16 Dec): two tabs, To fix (the issues: `ProblemTable`, one row an issue with its Fix button; Fix
// all in the action bar) and Checks (every check that ran, one table with its status; a failed check names the issue it
// feeds). The tab is in the address (`?tab=checks`; none is To fix). Run checks again stays on both tabs. No More section,
// no suggestions link. The busy state of a fix and of a run is the server's, not a timer (UX-13, UX-19). Fixing is for
// admins; a viewer sees why.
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
} from '@snap/ui';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { unwrap, useClient, type Schemas } from '../../api/api';
import { useCommand, useLoad } from '../../api/hooks';
import { useSession } from '../../auth/session';
import { useVersion } from '../../live/LiveProvider';
import { isStale } from '../../shell/AutoDoctor';
import { Load } from '../common';
import { areaOf, areaOrder, isProblem, severityStatus } from './areas';
import { DOCTOR_WORDS as W } from './doctorWords';
import { asksFirst, canFix, useFixes, type Finding } from './fixClient';
import { LeftoverPane, useLeftovers } from './Leftovers';
import { checkScope } from './ManualFold';
import { ProblemTable, type ProblemActions } from './ProblemTable';
import { doctorProblemPath, problemsOf } from './problems';
import { openTarget } from './serverLinks';

type Run = Schemas['DoctorRun'];

export { areaOf, severityStatus, openTarget };

/** How often a running run is asked again when no live event came. */
export const POLL_MS = 3000;
/** While a run reports its progress, it is asked this often (a live event makes it faster still). */
export const LIVE_POLL_MS = 700;
/** A check that has run this long is slow: the page names it as what the run waits for. */
export const SLOW_MS = 5000;

/**
 * The run as the checking state needs it (LOOK-doctor-checking): how many checks are done, and the plan, one entry a check
 * with its own state. The findings of the finished checks arrive in `findings` as they end. `cancelled` is a run the person
 * stopped. The server's DoctorRun has to carry these (port list in the report).
 */
interface PlanItem {
  check: string;
  subject_id: string;
  name: string;
  area: string;
  item: string;
  state: 'pending' | 'running' | 'done';
  running_ms?: number;
}
type LiveRun = Omit<Run, 'state'> & {
  state: Run['state'] | 'cancelled';
  progress?: { done: number; total: number };
  checks?: PlanItem[];
};

/** One row of the checking table: the check with its own state and the result it shows now (new, or the old one dimmed). */
interface LiveRow {
  key: string;
  area: string;
  what: string;
  item: string;
  state: PlanItem['state'];
  /** The new result when the check is done, else the one of the last run. */
  f?: Finding | undefined;
  slow: boolean;
}

const secs = (ms: number) => Math.round(ms / 1000);

const clockOf = (iso: string | undefined): string =>
  iso ? formatTime(Date.parse(iso)) : '';

const RANK: Record<string, number> = { fail: 0, warn: 1, info: 2, skip: 3, ok: 4 };
const keyOf = (f: Finding): string => f.finding_id ?? `${f.check}:${f.subject.id}`;

/** One check as a row of the Checks table. */
interface CheckRow {
  f: Finding;
  area: string;
  what: string;
  item: string;
  /** The id of the issue this check feeds, when it failed. */
  issue?: string | undefined;
}

const checkRow = (f: Finding): CheckRow => {
  const area = areaOf(f);
  const name = f.fix.target ?? f.subject.name;
  const item = name === area || name === f.subject.kind ? '-' : name;
  // LOOK410 (D753): the check's own name, never its result or the issue's cause.
  const title = f.check_name ?? f.title;
  const what =
    item !== '-' && title.startsWith(`${item}: `) ? title.slice(item.length + 2) : title;
  return { f, area, what, item, issue: isProblem(f) ? keyOf(f) : undefined };
};

const checkColumns: Column<CheckRow>[] = [
  {
    id: 'state',
    header: W.colStatus,
    cell: (r) => {
      const s = severityStatus(r.f.severity);
      const word =
        r.f.severity === 'ok'
          ? W.pass
          : r.f.severity === 'warn'
            ? W.warn
            : r.f.severity === 'fail'
              ? W.fail
              : s.word;
      return <Status kind={s.kind} word={word} />;
    },
    sort: (r) => RANK[r.f.severity] ?? 9,
  },
  { id: 'area', header: W.colArea, cell: (r) => r.area, sort: (r) => r.area },
  { id: 'what', header: W.check, grow: 3, cell: (r) => r.what, sort: (r) => r.what },
  { id: 'item', header: W.colItem, grow: 2, cell: (r) => r.item, sort: (r) => r.item },
  {
    id: 'fact',
    header: W.fact,
    grow: 3,
    cell: (r) => r.f.result ?? r.f.detail ?? r.f.subject.name,
    line: 2,
  },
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
      const f = r.f;
      if (!f) return <Status kind="off" word={W.noResultYet} />;
      const s = severityStatus(f.severity);
      return (
        <Status
          kind={s.kind}
          word={
            f.severity === 'ok'
              ? W.pass
              : f.severity === 'warn'
                ? W.warn
                : f.severity === 'fail'
                  ? W.fail
                  : s.word
          }
        />
      );
    },
  },
  { id: 'area', header: W.colArea, cell: (r) => r.area },
  { id: 'what', header: W.check, grow: 3, cell: (r) => r.what },
  { id: 'item', header: W.colItem, grow: 2, cell: (r) => r.item },
  {
    id: 'fact',
    header: W.fact,
    grow: 3,
    cell: (r) => {
      const text = r.f ? (r.f.result ?? r.f.detail ?? r.f.subject.name) : '';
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
  const [run, setRun] = useState<LiveRun | undefined>(undefined);
  const [stopping, setStopping] = useState(false);
  const start = useCommand(async (scope?: Schemas['DoctorScope']) => {
    setStopping(false);
    const r = await unwrap(
      client.POST('/api/v1/doctor/runs', { body: scope ? { scope } : {} }),
    );
    setRun(r as LiveRun);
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
  const stop = useCallback(() => {
    if (!run) return;
    setStopping(true);
    void fetch(`/api/v1/doctor/runs/${run.id}/cancel`, { method: 'POST' }).catch(() =>
      setStopping(false),
    );
  }, [run]);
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

  // The run's own state is read from the server: on every live doctor event, and on a slow poll as a fallback.
  const runId = run?.id;
  useEffect(() => {
    if (!runId || !running) return;
    let live = true;
    const ask = () =>
      unwrap(client.GET('/api/v1/doctor/runs/{runId}', { params: { path: { runId } } }))
        .then((r) => {
          if (!live) return;
          setRun(r as LiveRun);
          if (r.state !== 'running') reload();
        })
        .catch(() => undefined);
    void ask();
    const timer = setInterval(() => void ask(), run?.progress ? LIVE_POLL_MS : POLL_MS);
    return () => {
      live = false;
      clearInterval(timer);
    };
    // `v` makes a live doctor event ask again at once.
  }, [runId, running, v, client]);

  const checkAgain = useCallback((f: Finding) => start.run(checkScope(f)), [start]);
  const leftoversChecked = useCallback(
    () => void start.run({ checks: ['machine.runner_leftovers'] }),
    [start],
  );
  const lo = useLeftovers(items, leftoversChecked);
  const act: ProblemActions = {
    fixes,
    check: checkAgain,
    leftovers: lo,
    changed: reload,
  };

  const checking = running || start.busy;
  // The checking state (LOOK-doctor-checking): the count, the plan with each check's own state, and what a slow check waits on.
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
  // LOOK410 (D750): one issue can come from several failed checks; `problemsOf` is the one grouping rule of every issues list.
  const problems = problemsOf(items);
  const safe = problems
    .map((p) => p.f)
    .filter(
      (f) =>
        canFix(f) && !asksFirst(f) && fixes.states[findingKey(f)]?.phase !== 'running',
    );
  const busyFixes = Object.values(fixes.states).filter(
    (s) => s.phase === 'running',
  ).length;
  const at = clockOf(data?.last_run_at);
  const planKey = (f: Finding) => `${f.check}:${f.subject.id}`;
  const oldBy = new Map(items.map((f) => [planKey(f), f]));
  const newBy = new Map((run?.findings ?? []).map((f) => [planKey(f), f]));
  const liveRows: LiveRow[] = plan
    .map((p) => {
      const key = `${p.check}:${p.subject_id}`;
      const f = p.state === 'done' ? (newBy.get(key) ?? oldBy.get(key)) : oldBy.get(key);
      return {
        key,
        area: p.area,
        what: p.name,
        item: p.item === p.area || p.item === p.name ? '-' : p.item,
        state: p.state,
        f,
        slow: p.state === 'running' && (p.running_ms ?? 0) >= SLOW_MS,
      };
    })
    .sort((x, y) => Number(y.slow) - Number(x.slow));
  const showLive = checking && liveRows.length > 0 && (noRun || tab === 'checks');
  const justDone = !checking && run?.state === 'done' && run.progress;
  const justStopped = !checking && run?.state === 'cancelled' && run.progress;
  // LOOK493: a check links to the ROW of its issue, which is the shared row when many objects have the same problem.
  const issueRow = new Map<string, string>();
  for (const p of problems)
    for (const m of p.members ?? [p])
      for (const c of m.checks) issueRow.set(keyOf(c), p.id);
  const rows = items
    .map(checkRow)
    .map((r) => (r.issue ? { ...r, issue: issueRow.get(r.issue) ?? r.issue } : r))
    .sort(
      (x, y) =>
        (RANK[x.f.severity] ?? 9) - (RANK[y.f.severity] ?? 9) ||
        areaOrder(x.area, y.area) ||
        x.what.localeCompare(y.what),
    );
  // LOOK493: every header count is the count of its tab: To fix counts issues (one row a problem), the other tabs count checks.
  const toFix = problems.length;
  const failing = items.filter((f) => f.severity === 'fail').length;
  const checkWarnings = items.filter((f) => f.severity === 'warn').length;
  const passing = items.filter((f) => f.severity === 'ok').length;
  const tabRows = (t: Tab): CheckRow[] =>
    t === 'failed'
      ? rows.filter((r) => r.f.severity === 'fail')
      : t === 'warnings'
        ? rows.filter((r) => r.f.severity === 'warn')
        : t === 'ok'
          ? rows.filter((r) => r.f.severity === 'ok')
          : rows;

  // Fix all is the action bar's primary while two or more safe fixes wait or fixes run.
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
              ]
            : undefined
        }
        live={
          data && !noRun && at
            ? { at, text: `${W.status(toFix, failing, checkWarnings, passing)} · ${at}` }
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
                  run.progress.total,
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
                    tone: problems.length > 0 ? 'problem' : undefined,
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
              <Stale on={checking}>
                {problems.length === 0 ? (
                  <Text tone="muted">{W.nothingToFix}</Text>
                ) : (
                  <ProblemTable findings={items} caption={W.toFix} act={act} />
                )}
                {lo.phase !== 'idle' ? (
                  <LeftoverPane
                    lo={lo}
                    findings={items}
                    admin={admin}
                    viewerReason={W.viewer}
                  />
                ) : null}
              </Stale>
            )}
            {noRun || tab === 'issues' || showLive ? null : (
              <Stale on={checking}>
                <Text tone="muted">
                  {tab === 'failed'
                    ? W.failedTabNote
                    : tab === 'warnings'
                      ? W.warningsTabNote
                      : tab === 'ok'
                        ? W.okTabNote
                        : W.checksTabNote}
                </Text>
                <Text>
                  {W.checksCounts(failing, checkWarnings, passing)} · {W.lastRun(at)}
                </Text>
                {tabRows(tab).length === 0 ? (
                  <Text tone="muted">
                    {tab === 'failed'
                      ? W.noneFailed
                      : tab === 'warnings'
                        ? W.noneWarning
                        : W.noneOk}
                  </Text>
                ) : (
                  <Table<CheckRow>
                    caption={
                      tab === 'failed'
                        ? W.tabFailed(failing)
                        : tab === 'warnings'
                          ? W.tabWarnings(checkWarnings)
                          : tab === 'ok'
                            ? W.tabOk(passing)
                            : W.checksCaption
                    }
                    columns={checkColumns}
                    rows={tabRows(tab)}
                    rowKey={(r) => `${r.f.check}:${r.f.subject.id}`}
                    compact
                    oneLine
                  />
                )}
              </Stale>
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
      // primary, in the action bar (UX-4, UX-71); the Passing pane carries Run checks again only beside a Fix all bar.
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

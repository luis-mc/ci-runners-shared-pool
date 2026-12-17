// Doctor (CRSP745, port of the prototype's LOOK214 Doctor; owner 07 Dec: "lack of focus on fixing stuff"): built around
// fixing. The title line carries the counts and the live mark; the To fix table has one row a problem with its Fix
// button on the row (`ProblemTable`, the one problem list); Fix all in the action bar runs the safe fixes; the passing
// checks are one folded table per area with Run checks again; More keeps the last check and the webhook. The busy state
// of a fix and of a run is the server's, not a timer (UX-13, UX-19). Fixing is for admins; a viewer sees why.
import {
  ActionBar,
  Button,
  Disclosure,
  FactGrid,
  Message,
  MoreSection,
  Page,
  PageHeader,
  Pane,
  Status,
  Table,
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
import { asksFirst, canFix, useFixes, type Finding } from './fixClient';
import { LeftoverPane, useLeftovers } from './Leftovers';
import { checkScope } from './ManualFold';
import { ProblemTable, type ProblemActions } from './ProblemTable';
import { openTarget } from './serverLinks';

type Run = Schemas['DoctorRun'];

export { areaOf, severityStatus, openTarget };

/** How often a running run is asked again when no live event came. */
export const POLL_MS = 3000;

/** The prototype's suggestions page, in Analytics. */
export const SUGGESTIONS_PATH = '/analytics/suggestions';

const clockOf = (iso: string | undefined): string =>
  iso ? formatTime(Date.parse(iso)) : '';

const CHECK_COLUMNS: Column<Finding>[] = [
  {
    id: 'state',
    header: W.severity,
    cell: (c) => {
      const s = severityStatus(c.severity);
      return (
        <Status kind={s.kind} word={c.severity === 'ok' ? 'pass' : s.word} iconOnly />
      );
    },
  },
  { id: 'name', header: W.check, grow: 3, cell: (c) => c.title },
  {
    id: 'fact',
    header: W.fact,
    grow: 3,
    cell: (c) => c.detail ?? c.subject.name,
    secondary: true,
  },
];

function webhookMode(state: Schemas['AppWebhook']['state'] | undefined): string {
  if (state === 'on') return W.webhookOn;
  if (state === 'failing') return W.webhookFailing;
  return W.webhookOff;
}

/** The webhook facts of More: read only by an admin (the address is an admin's setting). */
function WebhookFacts({ lastCheck }: { lastCheck: string }) {
  const client = useClient();
  const { result } = useLoad(() => unwrap(client.GET('/api/v1/app/webhook')), []);
  const hook = result.state === 'ready' ? result.data : undefined;
  return (
    <FactGrid
      dense
      items={[
        { name: W.lastCheck, value: lastCheck },
        {
          name: W.webhookAddress,
          value: hook?.address ? <code>{hook.address}</code> : W.notSet,
        },
        { name: W.webhookMode, value: webhookMode(hook?.state) },
      ]}
    />
  );
}

/** "N suggestions could save M min a week", from Analytics; nothing while there are none. */
function SuggestionsLine() {
  const client = useClient();
  const { result } = useLoad(() => unwrap(client.GET('/api/v1/insights/summary')), []);
  if (result.state !== 'ready' || result.data.open <= 0) return null;
  return (
    <Text tone="muted">
      <TextLink to={SUGGESTIONS_PATH}>
        {W.suggestionsLine(result.data.open, result.data.minutes_saved_week)}
      </TextLink>
    </Text>
  );
}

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
  const start = useCommand(async (scope?: Schemas['DoctorScope']) => {
    const r = await unwrap(
      client.POST('/api/v1/doctor/runs', { body: scope ? { scope } : {} }),
    );
    setRun(r);
    return r;
  });
  const fixes = useFixes(reload);
  const running = run?.state === 'running';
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
          setRun(r);
          if (r.state !== 'running') reload();
        })
        .catch(() => undefined);
    void ask();
    const timer = setInterval(() => void ask(), POLL_MS);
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
  // CRSP763 (D410, prototype LOOK214 `ReadyWizard`): "Get this machine ready" opens inside Doctor. The machine and the
  // wizard's job live in the address (`?ready=<machine>&job=<id>`), so a reload shows where the job is or how it ended.
  const [params, setParams] = useSearchParams();
  const readyId = params.get('ready') ?? undefined;
  const setReady = useCallback(
    (machineId: string | undefined, job?: string) =>
      setParams(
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
    [setParams],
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
  const noRun = data !== undefined && !data.last_run_at && items.length === 0;
  const problems = items.filter(isProblem);
  const pass = items.filter((f) => !isProblem(f));
  // D756: "to fix" counts the red issues; the warnings are listed below them and counted on their own.
  const toFix = problems.filter((f) => f.severity === 'fail').length;
  const warnings = problems.length - toFix;
  const safe = problems.filter(
    (f) => canFix(f) && !asksFirst(f) && fixes.states[findingKey(f)]?.phase !== 'running',
  );
  const busyFixes = Object.values(fixes.states).filter(
    (s) => s.phase === 'running',
  ).length;
  const at = clockOf(data?.last_run_at);
  const areas = [...new Set(pass.map((f) => areaOf(f.check)))].sort(areaOrder);

  // Fix all is the action bar's primary while two or more safe fixes wait or fixes run.
  const fixBar = safe.length >= 2 || busyFixes > 0 || fixes.all.running;

  const runButton = (word: string) => (
    <Button
      busy={checking}
      busyLabel={W.checking}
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
        lead={noRun ? W.noRun : undefined}
        facts={
          data && !noRun
            ? [
                {
                  count: toFix,
                  word: W.toFixCount,
                  tone: toFix > 0 ? 'danger' : undefined,
                },
                ...(warnings > 0
                  ? [{ count: warnings, word: W.warningCount(warnings) }]
                  : []),
                { count: pass.length, word: W.passCount },
              ]
            : undefined
        }
        live={
          data && !noRun && at
            ? { at, text: `${W.status(toFix, pass.length, warnings)} · ${at}` }
            : undefined
        }
      />
      <Load result={result} what="the doctor findings" reload={reload}>
        {() => (
          <>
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
            {noRun || problems.length === 0 ? null : (
              <Pane title={W.toFix} count={toFix} tone="problem">
                <ProblemTable findings={items} caption={W.toFix} act={act} />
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
                jobId={params.get('job') ?? undefined}
                doneLabel={W.readyDone}
                onDone={() => {
                  setReady(undefined);
                  void start.run();
                }}
                onLeave={() => setReady(undefined)}
                onJob={(job) => setReady(readyId, job)}
              />
            ) : null}
            {/* CRSP763 (D410, prototype LOOK214): once the removal is done the pane goes; the done line above stays. */}
            {lo.phase !== 'idle' && !(lo.phase === 'gone' && lo.error === undefined) ? (
              <LeftoverPane
                lo={lo}
                findings={items}
                admin={admin}
                viewerReason={W.viewer}
              />
            ) : null}
            {noRun ? null : (
              <Pane
                title={W.passing}
                count={pass.length}
                actions={fixBar ? runButton(W.runAgain) : undefined}
              >
                {areas.map((g) => {
                  const mine = pass.filter((f) => areaOf(f.check) === g);
                  return (
                    <Disclosure key={g} summary={W.groupPass(g, mine.length)}>
                      <Table<Finding>
                        caption={g}
                        columns={CHECK_COLUMNS}
                        rows={mine}
                        rowKey={(f) => `${f.check}:${f.subject.id}`}
                        compact
                        oneLine
                      />
                    </Disclosure>
                  );
                })}
                <SuggestionsLine />
              </Pane>
            )}
          </>
        )}
      </Load>
      <MoreSection title={W.more}>
        {admin ? (
          <WebhookFacts lastCheck={at || W.notSet} />
        ) : (
          <FactGrid dense items={[{ name: W.lastCheck, value: at || W.notSet }]} />
        )}
      </MoreSection>
      {fixBar ? (
        <ActionBar
          label={W.title}
          status={
            busyFixes > 0 || fixes.all.running
              ? W.fixing(Math.max(busyFixes, 1))
              : W.safe(safe.length)
          }
          primary={
            <Button
              kind="primary"
              busy={fixes.all.running || (busyFixes > 0 && safe.length === 0)}
              busyLabel={W.fixing(Math.max(busyFixes, 1))}
              disabled={!admin || safe.length === 0}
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
          primary={
            <Button
              kind="primary"
              busy={checking}
              busyLabel={W.checking}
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

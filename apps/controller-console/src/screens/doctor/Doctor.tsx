// Doctor (LOOK171, port P23; web-console 4.8): one "Needs you" list where every problem crsp can fix has "Fix it"
// first (UX-116), the steps to do by hand folded under it, a Checks pane and "Fix all N" as the one primary of the
// action bar (UX-71). The busy state of a fix and of a run is the server's, not a timer (UX-13, UX-19). Admin only.
import {
  ActionBar,
  Button,
  Empty,
  Message,
  Page,
  PageHeader,
  Pane,
  Progress,
  Stack,
  Text,
  formatCount,
} from '@crsp/ui';
import { useCallback, useEffect, useRef, useState } from 'react';
import { unwrap, useClient, type Schemas } from '../../api/api';
import { useCommand, useLoad } from '../../api/hooks';
import { useSession } from '../../auth/session';
import { useVersion } from '../../live/LiveProvider';
import { isStale } from '../../shell/AutoDoctor';
import { Load } from '../common';
import { areaOf, areaOrder, isProblem, severityStatus } from './areas';
import { DoctorChecks } from './DoctorChecks';
import { FindingRow, leftoverText, resultText } from './FixIt';
import { canFix, asksFirst, useFixes, type Finding } from './fixClient';
import { LeftoversPane } from './Leftovers';
import { checkScope } from './ManualFold';
import { openTarget } from './serverLinks';

type Run = Schemas['DoctorRun'];
type Severity = Schemas['Severity'];
type LeftoverResult = Schemas['RemoveRunnerLeftoversResult']['results'][number];

export { areaOf, severityStatus, leftoverText, openTarget };

/** How often a running run is asked again when no live event came. */
export const POLL_MS = 3000;

export interface AreaChecks {
  area: string;
  total: number;
  problems: number;
  worst: Severity;
}

/** One line per area: how many checks ran and how many are not ok. */
export function areaChecks(items: readonly Finding[]): AreaChecks[] {
  const by = new Map<string, AreaChecks>();
  for (const f of items) {
    const area = areaOf(f.check);
    const row = by.get(area) ?? { area, total: 0, problems: 0, worst: 'ok' as Severity };
    row.total += 1;
    if (isProblem(f)) {
      row.problems += 1;
      if (f.severity === 'fail' || row.worst !== 'fail') row.worst = f.severity;
    }
    by.set(area, row);
  }
  return [...by.values()].sort((a, b) => areaOrder(a.area, b.area));
}

export function groupFindings(
  items: readonly Finding[],
): { area: string; items: Finding[] }[] {
  const groups = new Map<string, Finding[]>();
  for (const f of items) {
    if (f.severity === 'ok') continue;
    const area = areaOf(f.check);
    groups.set(area, [...(groups.get(area) ?? []), f]);
  }
  return [...groups.entries()]
    .sort(([a], [b]) => areaOrder(a, b))
    .map(([area, list]) => ({ area, items: list }));
}

/** The live lead under the title: what needs the person and how many checks pass. */
export function doctorLead(problems: number, total: number): string {
  const pass = total - problems;
  if (problems === 0) return `Nothing needs you. All ${total} checks pass.`;
  const needs = problems === 1 ? '1 thing needs you.' : `${problems} things need you.`;
  return `${needs} ${pass} of ${total} checks pass.`;
}

export function DoctorScreen() {
  const client = useClient();
  const session = useSession();
  const v = useVersion('doctor');
  const admin = session.can('admin');
  const why = session.whyNot('admin');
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
  // The result of each removal of runner leftovers, by machine, until the next removal on that machine.
  const [removals, setRemovals] = useState<
    Record<string, { name: string; results: LeftoverResult[] }>
  >({});
  const running = run?.state === 'running';
  const hasRun = result.state === 'ready' && Boolean(result.data.last_run_at);

  // Open with a fresh run when the last one is old or there is none (CRSP665): the screen never says "no checks".
  const autoStarted = useRef(false);
  const lastRunAt = result.state === 'ready' ? result.data.last_run_at : undefined;
  const loadedOnce = result.state === 'ready';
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

  const onCheck = useCallback((f: Finding) => start.run(checkScope(f)), [start]);
  const onRemoved = useCallback(
    (check: string, machineId?: string) =>
      void start.run(
        machineId
          ? { machines: [machineId], checks: ['machine.runner_leftovers'] }
          : { checks: [check] },
      ),
    [start],
  );
  const onResults = useCallback(
    (m: string, name: string, results: LeftoverResult[]) =>
      setRemovals((prev) => ({ ...prev, [m]: { name, results } })),
    [],
  );
  const onLeftoversRemoved = useCallback(
    () => void start.run({ checks: ['machine.runner_leftovers'] }),
    [start],
  );
  const busyRun = running || start.busy;

  const data = result.state === 'ready' ? result.data : undefined;
  const problemsAll = data?.items.filter(isProblem) ?? [];
  const fixable = problemsAll.filter((f) => canFix(f) && !asksFirst(f));
  const empty = data !== undefined && data.items.length === 0 && !data.last_run_at;
  // The bar's one primary (UX-4, UX-71): Run checks while nothing was read or crsp has no fix of its own to offer,
  // else Fix it / Fix all N. A screen that offers an action has exactly one primary.
  const check = !data || empty || (!fixes.all.running && fixable.length === 0);
  const runWord = hasRun ? 'Run checks again' : 'Run checks';
  return (
    <Page>
      <PageHeader
        title="Doctor"
        lead={
          data && !empty ? doctorLead(problemsAll.length, data.items.length) : undefined
        }
      />
      <Load result={result} what="the doctor findings" reload={reload}>
        {(data) => {
          const problems = data.items.filter(isProblem);
          // Runner leftovers have their own pane (LOOK180): one Remove for the pool, a result per item.
          const needsYou = problems.filter(
            (f) => f.action?.id !== 'remove_runner_leftovers',
          );
          return (
            <Stack>
              {start.error ? (
                <Message tone="problem">
                  Could not run the doctor. {start.error} Try again.
                </Message>
              ) : null}
              {running ? (
                <Stack gap="tight">
                  <Text>
                    Running the doctor.{' '}
                    {formatCount(
                      Object.values(run?.counts ?? {}).reduce((a, b) => a + b, 0),
                      'check',
                    )}{' '}
                    done so far.
                  </Text>
                  <Progress label="Running the doctor" />
                </Stack>
              ) : null}
              {run?.state === 'failed' ? (
                <Message tone="problem">
                  The doctor run failed. Run the doctor again. If it fails again, look at
                  the controller log.
                </Message>
              ) : null}
              {empty ? (
                <Pane title="Findings">
                  <Empty
                    title={
                      busyRun
                        ? 'The doctor is looking at the pool now.'
                        : 'No checks have run yet. Use Run checks below to look for problems.'
                    }
                  />
                </Pane>
              ) : problems.length === 0 ? (
                <Message tone="done">Nothing to fix. Every check passes.</Message>
              ) : null}
              {fixes.all.stoppedAt ? (
                <Message tone="problem">
                  {`Fix all stopped at ${fixes.all.stoppedAt.title}. ${fixes.all.stoppedAt.message}`}
                </Message>
              ) : fixes.all.finished && fixes.all.total > 0 ? (
                <Message tone="done">
                  {`Fixed ${fixes.all.done} of ${fixes.all.total}.`}
                </Message>
              ) : null}
              {Object.entries(removals)
                .filter(
                  ([m]) =>
                    !data.items.some((f) => f.subject.id === m && f.action !== undefined),
                )
                .map(([m, { name, results }]) => (
                  <Message key={m} tone="done">
                    {`Runner leftovers on ${name}: ${results.map(resultText).join(', ')}.`}
                  </Message>
                ))}
              <LeftoversPane
                findings={data.items}
                admin={admin}
                why={why}
                onRemoved={onLeftoversRemoved}
              />
              {needsYou.length > 0 ? (
                <Pane title="Needs you" count={needsYou.length}>
                  <ul className="ds-plain-list">
                    {needsYou.map((f) => (
                      <FindingRow
                        key={`${f.check}:${f.subject.id}`}
                        f={f}
                        fix={fixes.states[f.finding_id ?? `${f.check}:${f.subject.id}`]}
                        locked={fixes.busy}
                        removals={removals[f.subject.id]?.results ?? []}
                        onFix={fixes.start}
                        onCheck={onCheck}
                        onResults={onResults}
                        onRemoved={onRemoved}
                      />
                    ))}
                  </ul>
                </Pane>
              ) : null}
              {!empty ? (
                <DoctorChecks
                  items={data.items}
                  hasRun={hasRun}
                  busy={busyRun}
                  disabled={!admin}
                  reason={why}
                  onRun={() => void start.run()}
                  withRun={!check}
                />
              ) : null}
            </Stack>
          );
        }}
      </Load>
      <ActionBar
        status={
          fixes.all.running
            ? `Fixing ${fixes.all.done + 1} of ${fixes.all.total}.`
            : fixable.length > 0
              ? `${formatCount(fixable.length, 'problem')} crsp can fix for you.`
              : undefined
        }
        primary={
          <Button
            kind="primary"
            busy={check ? busyRun : fixes.all.running}
            busyLabel={
              check ? 'Checking' : `Fixing ${fixes.all.done + 1} of ${fixes.all.total}`
            }
            disabled={!admin || (!check && fixes.busy)}
            reason={!admin ? why : undefined}
            onPress={() => (check ? void start.run() : void fixes.startAll(fixable))}
          >
            {check
              ? runWord
              : fixable.length === 1
                ? 'Fix it'
                : `Fix all ${fixable.length}`}
          </Button>
        }
      />
    </Page>
  );
}

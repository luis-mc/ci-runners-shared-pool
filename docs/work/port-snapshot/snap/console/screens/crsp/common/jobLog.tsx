// LOOK201 / LOOK211 / LOOK212, ported by CRSP724 WP0: the job log of the run page, the job page and the runner's Now. The
// view is the shared `JobLog` part (packages/ui); this file turns the controller's log into its data. The controller serves
// one step's lines per call, so the steps arrive as `loaded: false` rows and a step's lines are fetched when it opens
// (`onOpenStep`), the failed or running step first (the part opens it at once). A search of this job's log loads the
// steps that are not read yet, then finds the lines. `##[group]` lines become the groups of the part.
import {
  Empty,
  Message,
  Pane,
  RowTimeline,
  Stack,
  Text,
  type JobLogFocus,
  type JobLogItem,
  type JobLogLine,
  type JobLogStepData,
  type StatusKind,
  type TLItem,
} from '@snap/ui';
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { ApiError, unwrap, useClient, type Schemas } from '../../../api/api';
import { useLoad } from '../../../api/hooks';
import { GrantGuide } from '../../GrantGuide';
import { Load } from '../../common';
import { dur } from './format';
import { jobPath } from './links';
import { JobStepsTimeline, jobLogTimeline } from './jobTimeline';
import { useNowSeconds } from './model/hooks';
import type { JobState, JobView, StepState } from './model/types';
import { noLogWord } from './words';

export type LogFocus = JobLogFocus;

type ApiLog = Schemas['JobLog'];
type ApiLine = Schemas['JobLogLine'];

/** The permission the log needs, in the name the grant flow uses. */
export const LOG_PERMISSION = ['actions_read'] as const;

const STEP_KIND: Record<StepState, StatusKind> = {
  pending: 'off',
  running: 'running',
  passed: 'ok',
  failed: 'failed',
  skipped: 'off',
  cancelled: 'off',
};
const JOB_KIND: Record<JobState, StatusKind> = {
  waiting: 'waiting',
  running: 'running',
  passed: 'ok',
  failed: 'failed',
  'timed out': 'failed',
  skipped: 'off',
  cancelled: 'off',
  upcoming: 'off',
};
const STEP_OF_API: Record<Schemas['JobLogStep']['state'], StepState> = {
  queued: 'pending',
  running: 'running',
  passed: 'passed',
  failed: 'failed',
  skipped: 'skipped',
  cancelled: 'cancelled',
};

/** The job in words beside its name: "failed in 2 min 13 s". */
export function jobWord(job: JobView): string {
  if (job.state === 'waiting') return `waiting ${dur(job.waited)}`;
  if (job.state === 'upcoming') return 'not queued yet';
  if (job.state === 'skipped') return 'skipped';
  if (job.state === 'cancelled')
    return job.elapsed ? `cancelled after ${dur(job.elapsed)}` : 'cancelled';
  if (job.state === 'running') return `running, ${dur(job.elapsed)}`;
  return `${job.state} in ${dur(job.elapsed)}`;
}

// ------------------------------------------------------------------------------------------ the lines

/** The kind of a line of the part from the controller's mark and the text. */
function kindOf(l: ApiLine): JobLogLine['kind'] {
  if (l.text.startsWith('##[error]')) return 'error';
  if (l.text.startsWith('##[warning]')) return 'warning';
  if (l.text.startsWith('##[notice]')) return 'notice';
  if (l.kind === 'error') return 'error';
  if (l.kind === 'warning') return 'warning';
  if (l.kind === 'command') return 'command';
  return 'plain';
}

/** The text without GitHub's `##[...]` mark. */
const clean = (t: string): string =>
  t.replace(/^##\[(?:group|error|warning|notice|command|endgroup)\]/, '');

/** One step's lines as the part's items: `##[group]` opens a group that `##[endgroup]` closes. */
export function itemsOf(lines: readonly ApiLine[]): {
  items: JobLogItem[];
  errorNo: number | undefined;
} {
  const items: JobLogItem[] = [];
  let group: { id: number; head: JobLogLine; lines: JobLogLine[] } | undefined;
  let errorNo: number | undefined;
  for (const l of lines) {
    const ts = l.at ?? '';
    if (l.text.startsWith('##[endgroup]')) {
      if (group) items.push({ type: 'group', group: group });
      group = undefined;
      continue;
    }
    const isGroup = l.text.startsWith('##[group]') || l.kind === 'group';
    if (isGroup) {
      if (group) items.push({ type: 'group', group: group });
      group = {
        id: l.n,
        head: { no: l.n, ts, kind: 'group', text: clean(l.text) },
        lines: [],
      };
      continue;
    }
    const line: JobLogLine = { no: l.n, ts, kind: kindOf(l), text: clean(l.text) };
    if (line.kind === 'error' && errorNo === undefined) errorNo = l.n;
    if (group) group.lines.push(line);
    else items.push({ type: 'line', line });
  }
  if (group) items.push({ type: 'group', group: group });
  return { items, errorNo };
}

const countOf = (items: readonly JobLogItem[]): number =>
  items.reduce((n, it) => n + (it.type === 'line' ? 1 : 1 + it.group.lines.length), 0);

// ------------------------------------------------------------------------------------------ the hook

/** What the log knows: the steps (head only), or why there is none, or the grant to ask for. */
export type LogHead =
  | { kind: 'steps'; head: ApiLog }
  | { kind: 'none'; reason: NonNullable<ApiLog['reason']> | 'unknown' }
  | { kind: 'grant' };

/** The pages of one step, until the controller sends no `next_from`. */
async function readStep(
  read: (step: number, from: number | undefined) => Promise<ApiLog>,
  step: number,
  first: ApiLog | undefined,
): Promise<{ lines: ApiLine[]; truncated: boolean }> {
  let page = first ?? (await read(step, undefined));
  const lines = [...page.lines];
  let truncated = page.truncated === true;
  for (let n = 0; page.next_from !== undefined && n < 50; n += 1) {
    page = await read(step, page.next_from);
    lines.push(...page.lines);
    truncated = truncated || page.truncated === true;
  }
  return { lines, truncated };
}

/** LOOK296: the lines a step row shows: a failed step's first error and up to 4 lines before it, a running step's last 3.
 * `undefined` while the lines load. */
export function useStepSample(
  jobId: number,
  step: number,
  failed: boolean,
): { text: string; error?: boolean }[] | undefined {
  const client = useClient();
  const got = useLoad<{ text: string; error?: boolean }[]>(
    async (signal) => {
      try {
        const page = await unwrap(
          client.GET('/api/v1/jobs/{jobId}/log', {
            params: { path: { jobId }, query: { step } },
            signal,
          }),
        );
        const all = page.lines
          .filter((l) => !l.text.startsWith('##[endgroup]'))
          .map((l) => ({ text: clean(l.text), error: kindOf(l) === 'error' }));
        if (!failed) return all.slice(-3);
        const at = all.findIndex((l) => l.error);
        const end = at >= 0 ? at + 1 : all.length;
        return all.slice(Math.max(0, end - 5), end);
      } catch {
        return [];
      }
    },
    [jobId, step, failed],
    [],
  );
  return got.result.state === 'ready' ? got.result.data : undefined;
}

/** The log of a job: the head at once, each step's lines when asked. */
export function useLazyJobLog(jobId: number, state: string, enabled: boolean) {
  const client = useClient();
  const read = useCallback(
    (step: number | undefined, from: number | undefined, signal?: AbortSignal) =>
      unwrap(
        client.GET('/api/v1/jobs/{jobId}/log', {
          params: {
            path: { jobId },
            query: {
              ...(step !== undefined ? { step } : {}),
              ...(from !== undefined ? { from } : {}),
            },
          },
          ...(signal ? { signal } : {}),
        }),
      ),
    [client, jobId],
  );
  const head = useLoad<LogHead>(
    async (signal) => {
      if (!enabled) return { kind: 'none', reason: 'unknown' };
      try {
        const h = await read(undefined, undefined, signal);
        if (!h.available) return { kind: 'none', reason: h.reason ?? 'unknown' };
        return { kind: 'steps', head: h };
      } catch (e) {
        if (e instanceof ApiError && e.code === 'needs_permission')
          return { kind: 'grant' };
        throw e;
      }
    },
    [jobId, enabled],
    [state],
  );
  const [lines, setLines] = useState<ReadonlyMap<number, readonly ApiLine[]>>(new Map());
  const [loading, setLoading] = useState<ReadonlySet<number>>(new Set());
  const [truncated, setTruncated] = useState(false);
  const asked = useRef(new Set<number>());
  // A new job or a new attempt starts with nothing read.
  useEffect(() => {
    asked.current = new Set();
    setLines(new Map());
    setLoading(new Set());
    setTruncated(false);
  }, [jobId]);
  const headData =
    head.result.state === 'ready' || head.result.state === 'failed'
      ? head.result.data
      : undefined;
  const first = headData?.kind === 'steps' ? headData.head : undefined;
  const openStep = useCallback(
    (n: number) => {
      if (asked.current.has(n)) return;
      asked.current.add(n);
      setLoading((s) => new Set(s).add(n));
      void readStep(
        (step, from) => read(step, from),
        n,
        first && first.step === n ? first : undefined,
      )
        .then((got) => {
          setLines((m) => new Map(m).set(n, got.lines));
          if (got.truncated) setTruncated(true);
        })
        .catch(() => {
          // A step that could not be read stays closed and can be asked again.
          asked.current.delete(n);
        })
        .finally(() =>
          setLoading((s) => {
            const x = new Set(s);
            x.delete(n);
            return x;
          }),
        );
    },
    [read, first],
  );
  // While the job runs, the head asks again with the job's state and the open running step reads again.
  return { head, lines, loading, truncated, openStep, first };
}

/** The steps of the part: a step with lines to read is `loaded: false` until its lines are here. */
export function stepsData(
  first: ApiLog,
  lines: ReadonlyMap<number, readonly ApiLine[]>,
  loading: ReadonlySet<number>,
): JobLogStepData[] {
  return first.steps.map((s) => {
    const state = STEP_OF_API[s.state];
    const got = lines.get(s.number);
    const parsed = got ? itemsOf(got) : undefined;
    const has = (s.lines ?? 0) > 0;
    return {
      n: s.number,
      name: s.name,
      kind: STEP_KIND[state],
      stateWord: state === 'pending' ? 'not started' : state,
      time:
        state === 'pending'
          ? 'not started'
          : state === 'skipped'
            ? 'skipped'
            : s.seconds !== undefined
              ? dur(s.seconds)
              : '',
      items: parsed?.items ?? [],
      lineCount: parsed ? countOf(parsed.items) : 0,
      errorNo: parsed?.errorNo,
      ...(has && !got ? { loaded: false as const } : {}),
      ...(loading.has(s.number) ? { loading: true } : {}),
    };
  });
}

const NONE_WORDS: Record<Extract<LogHead, { kind: 'none' }>['reason'], string> = {
  running: 'The log is ready when the job ends.',
  expired: 'GitHub no longer keeps the log of this job.',
  missing_permission: 'crsp may not read the log yet.',
  not_found: 'GitHub has no log for this job.',
  unknown: 'The log is not there.',
};

/**
 * The log of one job as the part draws it. `search` `own`: a box for this job's log. `none`: the page searches and
 * `highlight` marks its text. `focus` asks the part to show a line (a result of the run's search).
 */
export function JobLogViewer({
  job,
  focus,
  heading,
  onPickStep,
  picked,
}: {
  /** LOOK297: the step the address picked (`?step=`), tinted in the rows. */
  picked?: number | undefined;
  job: JobView;
  focus?: LogFocus | undefined;
  /** LOOK292: the log's heading, "Steps and log": it reads "<heading> · <job name>". */
  heading?: string | undefined;
  /** LOOK294: the person opened a step in the log. */
  onPickStep?: ((n: number) => void) | undefined;
}) {
  const noLog = noLogWord(job);
  const enabled = noLog === undefined;
  const now = useNowSeconds();
  // LOOK297: with no log to read the Steps frame still draws the step rows; the reason sits under them.
  const stepsPane = (children: ReactNode) => (
    <Pane title={heading ?? 'Steps'} plain>
      <Stack>
        <JobStepsTimeline job={job} t={now} picked={picked} />
        {children}
      </Stack>
    </Pane>
  );
  const log = useLazyJobLog(job.def.id, job.state, enabled);
  const reload = log.head.reload;
  return (
    <Load result={log.head.result} what="the log" reload={reload}>
      {(a) => {
        if (!enabled)
          return (
            stepsPane(job.state === 'waiting' ? null : <Empty title={noLog ?? ''} />)
          );
        if (
          a.kind === 'grant' ||
          (a.kind === 'none' && a.reason === 'missing_permission')
        )
          return (
            stepsPane(
              <>
                <Message tone="note">
                  crsp needs the GitHub permission to read job logs. Give it once; the log
                  shows right after.
                </Message>
                <GrantGuide permissions={LOG_PERMISSION} onReady={reload} />
              </>,
            )
          );
        if (a.kind === 'none')
          return (
            stepsPane(
              <>
                <Empty title={NONE_WORDS[a.reason]} />
                {a.reason === 'running' ? (
                  <Text tone="muted">
                    GitHub gives out the log of a job only when it has ended. This page
                    reads it as soon as it does.
                  </Text>
                ) : null}
              </>,
            )
          );
        return (
          <LoadedLog
            job={job}
            head={a.head}
            log={log}
            focus={focus}
            heading={heading}
            onPickStep={onPickStep}
            picked={picked}
          />
        );
      }}
    </Load>
  );
}

function LoadedLog({
  job,
  head,
  log,
  focus,
  heading,
  onPickStep,
  picked,
}: {
  picked: number | undefined;
  job: JobView;
  head: ApiLog;
  log: ReturnType<typeof useLazyJobLog>;
  focus: LogFocus | undefined;
  heading: string | undefined;
  onPickStep: ((n: number) => void) | undefined;
}) {
  const steps = useMemo(
    () => stepsData(head, log.lines, log.loading),
    [head, log.lines, log.loading],
  );
  const now = useNowSeconds();
  // The rows are the job's timeline rows (state, name, bar, time); a step the log knows opens to its lines.
  const tl = jobLogTimeline(job, now, picked);
  const items: TLItem[] = [
    ...tl.lead,
    ...tl.order.flatMap((n): TLItem[] => {
      const row = tl.rows.get(n);
      if (!row) return [];
      const st = steps.find((x) => x.n === n);
      return [
        st
          ? {
              ...row,
              logKey: n,
              log: {
                items: st.items,
                lineCount: st.lineCount,
                errorNo: st.errorNo,
                loaded: st.loaded,
                loading: st.loading,
              },
            }
          : row,
      ];
    }),
  ];
  const noLine = !steps.some((s) => s.lineCount > 0 || s.loaded === false);
  return (
    <Pane title={heading ?? 'Steps'} plain>
      <Stack>
        <RowTimeline
          label={tl.label}
          groups={[{ id: `steps-${job.def.id}`, items }]}
          from={tl.from}
          to={tl.to}
          now={tl.now}
          tick={tl.tick}
          emptyText={tl.emptyText}
          legend={tl.legend}
          logs={{
            id: job.def.id,
            focus,
            onPick: onPickStep,
            onOpen: log.openStep,
            onSearch: (unread) => queueMicrotask(() => unread.forEach(log.openStep)),
          }}
        />
        {noLine && job.state !== 'waiting' ? (
          <Text tone="muted">{noLogWord(job) ?? `No log yet: ${jobWord(job)}.`}</Text>
        ) : null}
        {log.truncated ? (
          <Text tone="muted">
            The log is long: crsp shows the part GitHub sent. Open the job on GitHub for the
            rest.
          </Text>
        ) : null}
      </Stack>
    </Pane>
  );
}

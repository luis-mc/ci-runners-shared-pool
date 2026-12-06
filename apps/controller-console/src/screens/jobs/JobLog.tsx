// The "Steps and log" pane of the job page (port LOOK179, prototype runs7 `LogViewer`). It reads the job's log from
// GitHub through the controller, step by step, and hands the steps to the shared log viewer. While the job runs GitHub
// has no log yet: the pane says "The log is ready when the job ends" (Q-X6, option b). Data in; the viewer draws.
import { Empty, LogViewer, Message, Pane, Text } from '@crsp/ui';
import { useSearchParams } from 'react-router-dom';
import { ApiError, unwrap, useClient, type Schemas } from '../../api/api';
import { useLoad, type Loaded } from '../../api/hooks';
import { GrantGuide } from '../GrantGuide';
import { Load } from '../common';
import { logSteps } from './jobWords';
import type { LogStep } from '@crsp/ui';

type JobLog = Schemas['JobLog'];
type Line = Schemas['JobLogLine'];

/** What the pane knows: the log with its lines, or why there is none, or the grant to ask for. */
export type LogAnswer =
  | { kind: 'steps'; steps: LogStep[]; truncated: boolean }
  | { kind: 'none'; reason: NonNullable<JobLog['reason']> | 'unknown' }
  | { kind: 'grant'; grant: Schemas['GithubGrant'] | undefined };

/** The permission the log needs, in the name the grant flow uses. */
export const LOG_PERMISSION = ['actions_read'] as const;

/** One step at a time, page after page, until the controller sends no `next_from`. */
async function readStep(
  read: (step: number, from: number | undefined) => Promise<JobLog>,
  step: number,
  first: JobLog | undefined,
): Promise<{ lines: Line[]; truncated: boolean }> {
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

export function useJobLog(jobId: number, state: string, enabled: boolean) {
  const client = useClient();
  return useLoad<LogAnswer>(
    async (signal) => {
      const read = (step: number | undefined, from: number | undefined) =>
        unwrap(
          client.GET('/api/v1/jobs/{jobId}/log', {
            params: {
              path: { jobId },
              query: {
                ...(step !== undefined ? { step } : {}),
                ...(from !== undefined ? { from } : {}),
              },
            },
            signal,
          }),
        );
      try {
        const head = await read(undefined, undefined);
        if (!head.available) return { kind: 'none', reason: head.reason ?? 'unknown' };
        const lines = new Map<number, Line[]>();
        let truncated = false;
        const firstStep = head.step;
        await Promise.all(
          head.steps
            .filter((s) => (s.lines ?? 0) > 0)
            .map(async (s) => {
              const got = await readStep(
                (n, from) => read(n, from),
                s.number,
                s.number === firstStep ? head : undefined,
              );
              lines.set(s.number, got.lines);
              truncated = truncated || got.truncated;
            }),
        );
        return { kind: 'steps', steps: logSteps(head, lines), truncated };
      } catch (e) {
        if (e instanceof ApiError && e.code === 'needs_permission')
          return { kind: 'grant', grant: undefined };
        throw e;
      }
    },
    [jobId, enabled],
    [state],
  );
}

const NONE_WORDS: Record<Extract<LogAnswer, { kind: 'none' }>['reason'], string> = {
  running: 'The log is ready when the job ends.',
  expired: 'GitHub no longer keeps the log of this job.',
  missing_permission: 'crsp may not read the log yet.',
  not_found: 'GitHub has no log for this job.',
  unknown: 'The log is not there.',
};

export function JobLog({
  result,
  reload,
}: {
  result: Loaded<LogAnswer>;
  reload: () => void;
}) {
  const [sp] = useSearchParams();
  return (
    <Load result={result} what="the log" reload={reload}>
      {(a) => {
        if (
          a.kind === 'grant' ||
          (a.kind === 'none' && a.reason === 'missing_permission')
        )
          return (
            <Pane title="Steps and log">
              <Message tone="note">
                crsp needs the GitHub permission to read job logs. Give it once; the log
                shows right after.
              </Message>
              <GrantGuide permissions={LOG_PERMISSION} onReady={reload} />
            </Pane>
          );
        if (a.kind === 'none')
          return (
            <Pane title="Steps and log">
              <Empty title={NONE_WORDS[a.reason]} />
              {a.reason === 'running' ? (
                <Text tone="muted">
                  GitHub gives out the log of a job only when it has ended. This page
                  reads it as soon as it does.
                </Text>
              ) : null}
            </Pane>
          );
        return (
          <>
            <LogViewer steps={a.steps} target={sp.get('line') ?? ''} />
            {a.truncated ? (
              <Text tone="muted">
                The log is long: crsp shows the part GitHub sent. Open the job on GitHub
                for the rest.
              </Text>
            ) : null}
          </>
        );
      }}
    </Load>
  );
}

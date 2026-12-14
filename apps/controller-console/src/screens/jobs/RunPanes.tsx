// The panes of the run page that read more than the run (LOOK178): what went wrong (the log of the failed step),
// the annotations and the artifacts. Each asks its own endpoint; none of them blocks the page. An answer that says
// `available: false` shows the grant card, a failed call says "not available", never an empty box.
import {
  Button,
  CodeLines,
  Disclosure,
  Pane,
  Stack,
  Status,
  Text,
  TextLink,
} from '@crsp/ui';
import type { Schemas } from '../../api/api';
import { ApiError, unwrap, useClient } from '../../api/api';
import { useLoad } from '../../api/hooks';
import { GrantGuide } from '../GrantGuide';
import {
  ANNOTATION_RANK,
  ANNOTATION_STATUS,
  DOWNLOAD_NOTE,
  NOT_AVAILABLE,
  annotationSummary,
  artifactLine,
  artifactSummary,
  jobPath,
  tailOf,
} from './runWords';

type RunItem = Schemas['RunItem'];

/** "What went wrong": the error lines of the first failed step, and its last lines folded under them. */
export function WhatWentWrong({ job }: { job: RunItem['jobs'][number] }) {
  const client = useClient();
  const { result } = useLoad(
    () =>
      unwrap(
        client.GET('/api/v1/jobs/{jobId}/log', { params: { path: { jobId: job.id } } }),
      ),
    [job.id],
  );
  if (result.state === 'loading') return null;
  if (result.state === 'failed')
    return refused(result.error) ? (
      <Pane title="What went wrong">
        <GrantGuide permissions={['actions_read']} />
      </Pane>
    ) : null;
  const log = result.data;
  if (!log.available) {
    if (log.reason === 'missing_permission')
      return (
        <Pane title="What went wrong">
          <GrantGuide
            permissions={
              log.missing_permission ? [log.missing_permission] : ['actions_read']
            }
          />
        </Pane>
      );
    return null;
  }
  const errors = log.lines.filter((l) => l.kind === 'error');
  const tail = tailOf(log.lines);
  if (errors.length === 0 && tail.length === 0) return null;
  return (
    <Pane title="What went wrong" count={errors.length}>
      <Stack>
        {errors.length > 0 ? (
          <CodeLines text={errors.map((l) => l.text).join('\n')} />
        ) : (
          <Text tone="muted">The step wrote no line marked as an error.</Text>
        )}
        {tail.length > 0 ? (
          <Disclosure summary={`Last ${tail.length} lines of the step`}>
            <CodeLines text={tail.map((l) => l.text).join('\n')} />
          </Disclosure>
        ) : null}
      </Stack>
    </Pane>
  );
}

const refused = (e: unknown): boolean =>
  e instanceof ApiError && e.code === 'needs_permission';

/** The annotations the jobs wrote, grouped by file, errors first. Folded; open when there is an error. */
export function AnnotationsPane({ runId }: { runId: number }) {
  const client = useClient();
  const { result, reload } = useLoad(
    () =>
      unwrap(
        client.GET('/api/v1/runs/{runId}/annotations', {
          params: { path: { runId: String(runId) } },
        }),
      ),
    [runId],
  );
  if (result.state === 'loading') return null;
  if (result.state === 'failed')
    return (
      <Pane title="Annotations" fold={{ summary: 'Not available' }}>
        <Text tone="muted">{NOT_AVAILABLE('Annotations')}</Text>
      </Pane>
    );
  const d = result.data;
  if (!d.available)
    return (
      <Pane title="Annotations" fold={{ summary: 'Not available', open: true }}>
        <Stack>
          <Text tone="muted">{NOT_AVAILABLE('Annotations', d.missing_permission)}</Text>
          {d.missing_permission ? (
            <GrantGuide permissions={[d.missing_permission]} onReady={reload} />
          ) : null}
        </Stack>
      </Pane>
    );
  const files = [...new Set(d.items.map((a) => a.path ?? 'The run'))];
  return (
    <Pane
      title="Annotations"
      count={d.items.length}
      fold={{
        summary: annotationSummary(d.items),
        open: d.items.some((a) => a.level === 'error'),
      }}
    >
      <Stack>
        {files.map((f) => (
          <Stack key={f}>
            <Text>
              <strong>{f}</strong>
            </Text>
            {d.items
              .filter((a) => (a.path ?? 'The run') === f)
              .sort(
                (a, b) =>
                  ANNOTATION_RANK[a.level] - ANNOTATION_RANK[b.level] ||
                  (a.start_line ?? 0) - (b.start_line ?? 0),
              )
              .map((a, i) => (
                <Text key={`${a.level}${a.start_line ?? 0}${i}`}>
                  <Status kind={ANNOTATION_STATUS[a.level]} word={a.level} />
                  {a.start_line ? ` line ${a.start_line}: ` : ' '}
                  {a.title ? `${a.title}. ` : ''}
                  {a.message}{' '}
                  {a.job_id ? (
                    <TextLink to={jobPath(runId, a.job_id)}>
                      {a.job_name ?? 'the job'}
                    </TextLink>
                  ) : null}
                </Text>
              ))}
          </Stack>
        ))}
      </Stack>
    </Pane>
  );
}

/** The files the run saved, each with its size, its expiry and a Download that GitHub answers. */
export function ArtifactsPane({
  runId,
  hideEmpty = false,
}: {
  runId: number;
  /** LOOK349: the run page draws nothing for a run that saved no files. */
  hideEmpty?: boolean;
}) {
  const client = useClient();
  const { result, reload } = useLoad(
    () =>
      unwrap(
        client.GET('/api/v1/runs/{runId}/artifacts', {
          params: { path: { runId: String(runId) } },
        }),
      ),
    [runId],
  );
  if (result.state === 'loading') return null;
  if (result.state === 'failed')
    return (
      <Pane title="Artifacts" fold={{ summary: 'Not available' }}>
        <Text tone="muted">{NOT_AVAILABLE('Artifacts')}</Text>
      </Pane>
    );
  const d = result.data;
  if (!d.available)
    return (
      <Pane title="Artifacts" fold={{ summary: 'Not available', open: true }}>
        <Stack>
          <Text tone="muted">{NOT_AVAILABLE('Artifacts', d.missing_permission)}</Text>
          {d.missing_permission ? (
            <GrantGuide permissions={[d.missing_permission]} onReady={reload} />
          ) : null}
        </Stack>
      </Pane>
    );
  if (hideEmpty && d.items.length === 0) return null;
  return (
    <Pane
      title="Artifacts"
      count={d.items.length}
      fold={{ summary: artifactSummary(d.items) }}
    >
      <Stack>
        {d.items.map((a) => (
          <Stack key={a.id}>
            <Text>
              <strong>{a.name}</strong>, {artifactLine(a)}
            </Text>
            {a.expired || !a.download_url ? null : (
              <Button
                onPress={() => {
                  window.location.assign(a.download_url ?? '');
                }}
              >
                Download
              </Button>
            )}
          </Stack>
        ))}
        {d.items.length > 0 ? <Text tone="muted">{DOWNLOAD_NOTE}</Text> : null}
      </Stack>
    </Pane>
  );
}

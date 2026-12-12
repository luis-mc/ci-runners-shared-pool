// The artifacts pane of the run page (LOOK178). It asks its own endpoint and does not block the page. (What went wrong and
// Annotations are gone from the run page: LOOK306, the Problem banner and the failed job's log say it.) An answer that says
// `available: false` shows the grant card, a failed call says "not available", never an empty box.
import { Button, Pane, Stack, Text } from '@snap/ui';
import { unwrap, useClient } from '../../api/api';
import { useLoad } from '../../api/hooks';
import { GrantGuide } from '../GrantGuide';
import { DOWNLOAD_NOTE, NOT_AVAILABLE, artifactLine, artifactSummary } from './runWords';

/** The files the run saved, each with its size, its expiry and a Download that GitHub answers. */
export function ArtifactsPane({
  runId,
  hideEmpty = false,
}: {
  runId: number;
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

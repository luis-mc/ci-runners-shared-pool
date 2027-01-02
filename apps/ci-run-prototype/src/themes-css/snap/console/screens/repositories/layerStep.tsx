// The next step of a need whose jobs need a pool layer the pool lacks (CRSP522, runners R5.32, R5.44): one button that
// adds it (route files) or rebuilds the image with it (route image), the line under the button, the other choice
// "Always add what jobs need", and the progress the server reports. The Needs part of every wizard and the repository
// page draw it, and so does a run that waits for the layer. It never says Ready itself: the row turns Ready only when
// the server says so. The words are in content.md, "Layers from job needs words (CRSP522)" (CORE-1 to CORE-7, UX-13, UX-38).
import { Button, Message, Progress, Stack, Text, formatDuration } from '@snap/ui';
import { useState } from 'react';
import { unwrap, useClient, type Schemas } from '../../api/api';
import { useCommand } from '../../api/hooks';
import { useSession } from '../../auth/session';

export type NeedLayer = Schemas['RepositoryNeedLayer'];
export type LayerResult = Schemas['RepositoryNeedLayerResult'];

/** What the part reads of a layer: a need's layer or a waiting job's. */
export type LayerView = Pick<NeedLayer, 'id' | 'route' | 'state'> &
  Partial<Pick<NeedLayer, 'reason' | 'runners_restarted' | 'runners_total' | 'build'>>;

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** The words of the layer step, from content.md. `layer` is the layer id, such as browsers. */
export const LAYER_WORDS = {
  add: (layer: string) => `Add ${layer} layer`,
  adding: (layer: string) => `Adding ${layer} layer`,
  noAction: 'No action needed: crsp is adding it.',
  missing: (layer: string) =>
    `Jobs of this repository need ${layer} layer, which this pool lacks.`,
  rebuild: (layer: string) => `Rebuild the image with ${layer} layer`,
  rebuilding: 'Starting the rebuild',
  always: 'Always add what jobs need',
  underFiles:
    'No rebuild: crsp adds the files to the pool and restarts each runner after its job, one at a time.',
  underImage:
    'crsp rebuilds the pool image. Runners switch to it when they are idle; no job is stopped.',
  progress: (layer: string, done: number, total: number) =>
    `Adding ${layer} layer: ${done} of ${total} runners restarted.`,
  checking: 'Checking that a browser starts.',
  done: (layer: string) => `${cap(layer)} layer is on and a browser started.`,
  rebuildStarted:
    'The image rebuild started. The row turns Ready when the runners use the new image.',
  checkFailed: (layer: string, why: string) =>
    `${cap(layer)} layer is in place, but the launch check failed: ${why}. Press Try again, or rebuild the image from Setup, Size and backends.`,
  refused: (layer: string, why: string) => `Could not add ${layer} layer. ${why}`,
  waitsIdle: 'Switching when idle: the pool moves to the new image when no job runs.',
  retry: 'Try again',
  automatic: 'Layers from job needs is now Automatic. Change it in Settings, Pool.',
  gettingReady: (layer: string) =>
    `crsp is adding the ${layer} layer; jobs that need it wait until it is ready.`,
  buildStep: (layer: string, step: number, total: number) =>
    `Building the image with ${layer} layer: step ${step} of ${total}`,
  buildTime: (seconds: number) => `Usually takes about ${formatDuration(seconds)}.`,
  buildFailed: (layer: string, why: string) =>
    `The image build with ${layer} layer failed: ${why}`,
  waitsFor: (layer: string) => `Waits for: ${layer} layer`,
  runNeeds: (layer: string) =>
    `A job of this run needs ${layer} layer, which this pool lacks.`,
} as const;

/** True while the server installs the layer or checks it: the page asks the needs again. */
export const layerBusy = (l: { state: NeedLayer['state'] } | undefined): boolean =>
  l?.state === 'adding' || l?.state === 'checking';

export function LayerStep({
  repositoryId,
  needId,
  layer,
  blocked,
  onNeeds,
  onStart,
  onEnd,
}: {
  repositoryId: number;
  needId: string;
  layer: LayerView;
  /** Why this step cannot start now (another fix runs), shown beside the button (UX-38). */
  blocked?: string | undefined;
  /** The server answered with the needs as they are now. */
  onNeeds?: ((needs: Schemas['RepositoryNeeds']) => void) | undefined;
  /** A press started or ended: the Needs part locks its other buttons meanwhile. */
  onStart?: (() => void) | undefined;
  onEnd?: (() => void) | undefined;
}) {
  const client = useClient();
  const session = useSession();
  const admin = session.can('admin');
  const [answer, setAnswer] = useState<LayerResult | undefined>(undefined);
  const [pressed, setPressed] = useState<'add' | 'always' | undefined>(undefined);
  const add = useCommand(async (always: boolean) => {
    setPressed(always ? 'always' : 'add');
    setAnswer(undefined);
    onStart?.();
    try {
      const out = await unwrap(
        client.POST('/api/v1/repositories/{repositoryId}/needs/{needId}/add-layer', {
          params: { path: { repositoryId, needId } },
          body: { always },
        }),
      );
      setAnswer(out);
      onNeeds?.(out.needs);
    } finally {
      onEnd?.();
    }
  });
  const name = layer.id;
  const image = layer.route === 'image';
  const working = layerBusy(layer) || answer?.outcome === 'adding';
  const why = admin ? blocked : session.whyNot('admin');
  const off = layer.state === 'off' || layer.state === 'check_failed';
  const retry = layer.state === 'check_failed';
  const failed =
    layer.state === 'check_failed' ? (layer.reason ?? answer?.reason) : undefined;
  const lock = why ?? (add.busy ? 'Another step is running.' : undefined);
  return (
    <Stack>
      {working && layer.state !== 'checking' ? (
        <Text>
          {layer.runners_total !== undefined
            ? LAYER_WORDS.progress(
                name,
                layer.runners_restarted ?? 0,
                layer.runners_total,
              )
            : LAYER_WORDS.gettingReady(name)}
        </Text>
      ) : null}
      {working && layer.build ? (
        <Stack>
          <Progress
            label={LAYER_WORDS.buildStep(name, layer.build.step, layer.build.steps_total)}
            value={layer.build.step}
            max={layer.build.steps_total}
          />
          {layer.build.typical_seconds ? (
            <Text tone="muted">{LAYER_WORDS.buildTime(layer.build.typical_seconds)}</Text>
          ) : null}
        </Stack>
      ) : null}
      {layer.state === 'checking' ? <Text>{LAYER_WORDS.checking}</Text> : null}
      {working ? <Text tone="muted">{LAYER_WORDS.noAction}</Text> : null}
      {layer.state === 'on' ? <Text>{LAYER_WORDS.done(name)}</Text> : null}
      {layer.state === 'waits_idle' ? <Text>{LAYER_WORDS.waitsIdle}</Text> : null}
      {failed !== undefined && image ? (
        <Message tone="problem">{LAYER_WORDS.buildFailed(name, failed)}</Message>
      ) : null}
      {failed !== undefined && !image ? (
        <Message tone="needs-you">{LAYER_WORDS.checkFailed(name, failed)}</Message>
      ) : null}
      {answer?.outcome === 'refused' ? (
        <Message tone="problem">
          {LAYER_WORDS.refused(name, answer.reason ?? 'Nothing changed.')}
        </Message>
      ) : null}
      {answer?.outcome === 'rebuild_started' ? (
        <Text>{LAYER_WORDS.rebuildStarted}</Text>
      ) : null}
      {pressed === 'always' && answer && answer.outcome !== 'refused' ? (
        <Message tone="note">{LAYER_WORDS.automatic}</Message>
      ) : null}
      {add.error ? (
        <Message tone="problem">{LAYER_WORDS.refused(name, add.error)}</Message>
      ) : null}
      {off && answer?.outcome !== 'rebuild_started' ? (
        <Stack>
          <Button
            onPress={() => void add.run(false)}
            busy={add.busy && pressed === 'add'}
            busyLabel={image ? LAYER_WORDS.rebuilding : LAYER_WORDS.adding(name)}
            disabled={lock !== undefined}
            reason={lock}
          >
            {retry
              ? LAYER_WORDS.retry
              : image
                ? LAYER_WORDS.rebuild(name)
                : LAYER_WORDS.add(name)}
          </Button>
          <Text tone="muted">
            {image ? LAYER_WORDS.underImage : LAYER_WORDS.underFiles}
          </Text>
          {retry ? null : (
            <Button
              onPress={() => void add.run(true)}
              busy={add.busy && pressed === 'always'}
              busyLabel={LAYER_WORDS.adding(name)}
              disabled={lock !== undefined}
              reason={lock}
            >
              {LAYER_WORDS.always}
            </Button>
          )}
        </Stack>
      ) : null}
    </Stack>
  );
}

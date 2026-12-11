// The Builds tab of the Images page (CRSP768, prototype `BuildsTab`): every image build with its step, time, machine,
// reason and failure class; a row opens its facts and log tail. Build again rebuilds the machine's image. Below, the
// image of each machine with Rebuild now, the console's existing action (LOOK187), on the tab of the builds.
import {
  Code,
  CodeBlock,
  Empty,
  FactGrid,
  Pane,
  Status,
  Table,
  formatDuration,
  formatPast,
  formatSize,
  useNow,
  type Column,
  type RowPress,
} from '@snap/ui';
import { unwrap, useClient, type Schemas } from '../../../api/api';
import { useLoad } from '../../../api/hooks';
import { useSession } from '../../../auth/session';
import { useVersion } from '../../../live/LiveProvider';
import { Load } from '../../common';
import { imageState } from '../imageState';
import { BUILD_KIND, BUILD_REASON } from '../imagesWords';
import { imageTitle } from '../labels';
import { useRebuilds, type RebuildWord } from '../rebuild';

type Build = Schemas['ImageBuild'];
type Image = Schemas['Image'];

const OFFLINE = 'The machine is offline or its agent is too old to do this.';

export function BuildsTab({
  images,
  nameOf,
  onChanged,
}: {
  images: readonly Image[];
  nameOf: (id: string) => string;
  onChanged: () => void;
}) {
  const client = useClient();
  const v = useVersion('registry');
  const { result, reload } = useLoad(
    (signal) => unwrap(client.GET('/api/v1/registry/builds', { signal })),
    [],
    [v],
  );
  const done = () => {
    reload();
    onChanged();
  };
  const rebuild = useRebuilds(nameOf, done);
  const session = useSession();
  const admin = session.can('admin');
  /** The press of a row that rebuilds the image of a machine, or null when that machine has none. */
  const press = (image: Image | undefined, word: RebuildWord): RowPress | null => {
    if (!image) return null;
    return {
      onPress: () => rebuild.start(image, word),
      busy: rebuild.busyFor(image.id) || image.state === 'rebuilding',
      busyLabel: word === 'Build again' ? 'Building' : 'Rebuilding',
      disabled: !admin || image.state === 'not_built' || image.can_act === false,
      reason: !admin
        ? session.whyNot('admin')
        : image.can_act === false
          ? OFFLINE
          : 'Built when its first runner starts.',
    };
  };
  const imageOf = (machineId: string) => images.find((i) => i.machine_id === machineId);
  return (
    <>
      <Load result={result} what="the builds" reload={reload}>
        {(list) => (
          <BuildsTable
            builds={list.items}
            press={(b) =>
              b.state === 'building' || b.state === 'queued'
                ? null
                : press(imageOf(b.machine_id), 'Build again')
            }
          />
        )}
      </Load>
      <MachineImages
        images={images}
        nameOf={nameOf}
        press={(i) => press(i, 'Rebuild now')}
        errorFor={rebuild.errorFor}
      />
      {rebuild.dialog}
    </>
  );
}

function BuildsTable({
  builds,
  press,
}: {
  builds: readonly Build[];
  press: (b: Build) => RowPress | null;
}) {
  const now = useNow();
  if (builds.length === 0)
    return (
      <Pane title="Builds" count={0}>
        <Empty title="No builds yet. A machine builds its image when its first runner starts." />
      </Pane>
    );
  const cols: Column<Build>[] = [
    {
      id: 'image',
      header: 'Image',
      grow: 3,
      cell: (b) => b.profile ?? b.key,
      title: (b) => `${b.profile ?? ''} ${b.key}`.trim(),
      sort: (b) => b.profile ?? b.key,
      line: 1,
    },
    {
      id: 'state',
      header: 'State',
      cell: (b) => <Status kind={BUILD_KIND[b.state]} word={b.state} />,
      sort: (b) => b.state,
      line: 1,
    },
    {
      id: 'step',
      header: 'Step',
      cell: (b) => `${b.step} of ${b.steps_total}`,
      line: 2,
    },
    {
      id: 'time',
      header: 'Time',
      cell: (b) => timeOf(b),
      line: 2,
      wrap: true,
    },
    {
      id: 'machine',
      header: 'Machine',
      cell: (b) => b.machine_name ?? b.machine_id,
      secondary: true,
      wrap: true,
    },
    {
      id: 'when',
      header: 'When',
      cell: (b) => formatPast(b.finished_at ?? b.started_at ?? b.queued_at, now),
      sort: (b) => b.queued_at,
      secondary: true,
      wrap: true,
    },
  ];
  return (
    <Pane title="Builds" count={builds.length}>
      <Table
        caption="Builds"
        columns={cols}
        rows={builds}
        rowKey={(b) => b.id}
        fold="lines"
        rowLabel={(b) => b.profile ?? b.key}
        detail={{ label: 'Details', render: (b) => <BuildDetail b={b} /> }}
        action={{
          label: 'Build again',
          wide: true,
          name: (b) => b.profile ?? b.key,
          press,
        }}
      />
    </Pane>
  );
}

/** "4m 10s, typical 5m": the time of a build against its typical time. */
function timeOf(b: Build): string {
  const end = b.finished_at ? Date.parse(b.finished_at) : Date.now();
  const took = b.started_at ? Math.max(0, (end - Date.parse(b.started_at)) / 1000) : 0;
  const typical =
    b.typical_seconds !== undefined
      ? `, typical ${formatDuration(b.typical_seconds)}`
      : '';
  return b.started_at ? `${formatDuration(took)}${typical}` : `—${typical}`;
}

function BuildDetail({ b }: { b: Build }) {
  return (
    <>
      <FactGrid
        dense
        items={[
          { name: 'Image', value: b.profile ?? '—' },
          { name: 'Key', value: <Code>{b.key}</Code> },
          { name: 'Machine', value: b.machine_name ?? b.machine_id },
          { name: 'Reason', value: b.reason ? BUILD_REASON[b.reason] : '—' },
          {
            name: 'Step',
            value: `${b.step} of ${b.steps_total}${b.step_name ? `: ${b.step_name}` : ''}`,
          },
          {
            name: 'Failure class',
            value: b.failure
              ? `${b.failure.class} at ${b.failure.step}: ${b.failure.why}`
              : 'none',
          },
          ...(b.size_bytes !== undefined
            ? [{ name: 'Size', value: formatSize(b.size_bytes) }]
            : []),
        ]}
      />
      {b.log_tail ? <CodeBlock label="Log tail" text={b.log_tail} /> : null}
    </>
  );
}

function MachineImages({
  images,
  nameOf,
  press,
  errorFor,
}: {
  images: readonly Image[];
  nameOf: (id: string) => string;
  press: (i: Image) => RowPress | null;
  errorFor: (id: string) => string | undefined;
}) {
  const now = useNow();
  const cols: Column<Image>[] = [
    {
      id: 'machine',
      header: 'Machine',
      grow: 2,
      cell: (i) => imageTitle(nameOf(i.machine_id), i),
      sort: (i) => nameOf(i.machine_id),
      line: 1,
    },
    {
      id: 'state',
      header: 'State',
      wrap: true,
      cell: (i) => {
        const e = errorFor(i.id);
        return e ? `Could not rebuild. ${e}` : <Status {...imageState(i)} />;
      },
      line: 1,
    },
    { id: 'base', header: 'Base', cell: (i) => i.base, line: 2 },
    {
      id: 'size',
      header: 'Size',
      cell: (i) => (i.state === 'not_built' ? '—' : formatSize(i.size_bytes)),
      sort: (i) => i.size_bytes,
      line: 2,
    },
    {
      id: 'built',
      header: 'Built',
      cell: (i) => (i.built_at ? formatPast(i.built_at, now) : '—'),
      secondary: true,
    },
  ];
  return (
    <Pane title="Image of each machine" count={images.length}>
      {images.length === 0 ? (
        <Empty title="No images yet. A machine shows one here once it can run container jobs." />
      ) : (
        <Table
          caption="Image of each machine"
          columns={cols}
          rows={images}
          rowKey={(i) => i.id}
          fold="lines"
          action={{
            label: 'Rebuild now',
            wide: true,
            name: (i) => imageTitle(nameOf(i.machine_id), i),
            press,
          }}
        />
      )}
    </Pane>
  );
}

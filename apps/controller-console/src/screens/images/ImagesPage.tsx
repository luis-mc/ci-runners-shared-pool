// Setup > Shared services > Images and caches (LOOK187, prototype `ImagesScreen`, `ImageProblems`, `ImageFolds`).
// One page, no tab row: what needs you first, then Images (grouped by system) beside Caches, then four folds:
// Image for each repository, Cache use, Registry, Downloads. Owner question Q-S7 follows its recommendation: one
// row per machine image as before, grouped by system, with the prototype's row words. The page passes data; the
// shared parts draw it. The route is wired by the Setup switch task (P38); this file only exports the element.
import {
  ActionBar,
  Breadcrumbs,
  Button,
  ChoiceField,
  Empty,
  FactGrid,
  LinkButton,
  Message,
  Page,
  PageHeader,
  Pane,
  PaneColumns,
  ProblemRow,
  Stack,
  StatusRow,
  StatusRows,
  Text,
  TextField,
  formatNumber,
  formatPast,
  formatSize,
  useNow,
  type StatusKind,
} from '@crsp/ui';
import { useEffect, useMemo, useState } from 'react';
import { unwrap, useClient, type Schemas } from '../../api/api';
import { useCommand, useLoad } from '../../api/hooks';
import { useSession } from '../../auth/session';
import { useLiveStore, useVersion } from '../../live/LiveProvider';
import { TIMING } from '../../timing';
import { Ask, Load } from '../common';
import { DownloadsTab } from '../dependencies/Downloads';
import { useAskFirst } from './askFirst';
import { CacheHub, hitRate } from './CacheHub';
import { cacheName, imageTitle } from './labels';

type Image = Schemas['Image'];
type Cache = Schemas['Cache'];

export const SHARED_PATH = '/setup/shared';
export const REGISTRY_PATH = '/setup/shared/registry';

const SYSTEMS: readonly { os: Image['os']; name: string }[] = [
  { os: 'linux', name: 'Linux' },
  { os: 'macos', name: 'macOS' },
  { os: 'windows', name: 'Windows' },
];

/** The word and glyph of one image (UX-58): the word is always there. */
export function imageState(i: Image): { kind: StatusKind; word: string } {
  switch (i.state) {
    case 'failed':
      return { kind: 'failed', word: 'build failed' };
    case 'rebuilding':
      return { kind: 'running', word: 'rebuilding' };
    case 'not_built':
      return { kind: 'waiting', word: 'not built yet' };
    default:
      return i.needs_rebuild
        ? { kind: 'waiting', word: 'needs a rebuild' }
        : { kind: 'ok', word: 'up to date' };
  }
}

export function ImagesPage() {
  const client = useClient();
  const imagesV = useVersion('images');
  const machinesV = useVersion('machines');
  const { result, reload } = useLoad(
    (signal) =>
      Promise.all([
        unwrap(client.GET('/api/v1/images', { signal })),
        unwrap(client.GET('/api/v1/machines', { signal })),
      ]),
    [],
    [imagesV, machinesV],
  );
  return (
    <Page>
      <Breadcrumbs
        trail={[
          { to: SHARED_PATH, label: 'Shared services' },
          { label: 'Images and caches' },
        ]}
      />
      <PageHeader
        title="Images and caches"
        lead="Each machine keeps an image, built and kept up to date by crsp. Caches make jobs start warm. Nothing here needs a click to work; the buttons are for when you want it now."
      />
      <Load result={result} what="images" reload={reload}>
        {([images, machines]) => {
          const names = new Map(machines.items.map((m) => [m.id, m.name]));
          return (
            <ImagesBody
              images={images.items}
              nameOf={(id) => names.get(id) ?? id}
              onChanged={reload}
            />
          );
        }}
      </Load>
      <Folds />
    </Page>
  );
}

function ImagesBody({
  images,
  nameOf,
  onChanged,
}: {
  images: readonly Image[];
  nameOf: (id: string) => string;
  onChanged: () => void;
}) {
  const failed = images.filter((i) => i.state === 'failed');
  return (
    <Stack>
      {failed.length > 0 ? (
        <Pane title="Needs you" count={failed.length} tone="problem">
          <StatusRows label="Images that need you">
            {failed.map((i) => (
              <FailedImage
                key={i.id}
                image={i}
                machine={nameOf(i.machine_id)}
                onChanged={onChanged}
              />
            ))}
          </StatusRows>
        </Pane>
      ) : null}
      <PaneColumns>
        <Pane title="Images" count={images.length}>
          <Stack>
            <Text tone="muted">
              {foundLayers(images)} crsp rebuilds when one changes.
            </Text>
            {images.length === 0 ? (
              <Empty title="No images yet. A machine shows one here once it can run container jobs." />
            ) : (
              SYSTEMS.map((sys) => {
                const rows = images.filter((i) => i.os === sys.os);
                return rows.length === 0 ? null : (
                  <Pane key={sys.os} title={sys.name} count={rows.length} level={3}>
                    <StatusRows label={`${sys.name} images`}>
                      {rows.map((i) => (
                        <ImageRow
                          key={i.id}
                          image={i}
                          machine={nameOf(i.machine_id)}
                          onChanged={onChanged}
                        />
                      ))}
                    </StatusRows>
                  </Pane>
                );
              })
            )}
          </Stack>
        </Pane>
        <CachesPane nameOf={nameOf} />
      </PaneColumns>
    </Stack>
  );
}

/** The sentence that names what crsp found in the workflows. */
function foundLayers(images: readonly Image[]): string {
  const names = [
    ...new Set(
      images.flatMap((i) => i.layers.filter((l) => l.enabled).map((l) => l.name)),
    ),
  ];
  return names.length === 0
    ? 'crsp found no extra layers in your workflows.'
    : `crsp found these layers in your workflows: ${names.join(', ')}.`;
}

/** Rebuild one image: ask the server what it touches first (UX-62), then do it. */
function useRebuild(image: Image, machine: string, onChanged: () => void) {
  const client = useClient();
  const title = imageTitle(machine, image);
  return useAskFirst({
    probe: () =>
      unwrap(
        client.POST('/api/v1/images/{imageId}/rebuild', {
          params: { path: { imageId: image.id } },
        }),
      ),
    commit: () =>
      unwrap(
        client.POST('/api/v1/images/{imageId}/rebuild', {
          params: { path: { imageId: image.id }, query: { confirm: true } },
        }),
      ),
    fallback: () => [`Image of ${title}`],
    onDone: onChanged,
  });
}

function FailedImage({
  image,
  machine,
  onChanged,
}: {
  image: Image;
  machine: string;
  onChanged: () => void;
}) {
  const session = useSession();
  const now = useNow();
  const title = imageTitle(machine, image);
  const { ask, probe } = useRebuild(image, machine, onChanged);
  const admin = session.can('admin');
  return (
    <ProblemRow
      kind="failed"
      word="build failed"
      title={title}
      detail={`The build on ${machine} stopped${image.error ? `: ${image.error}` : '.'} ${
        image.built_at
          ? `The last good image, from ${formatPast(image.built_at, now)}, is still used.`
          : 'No good image exists yet.'
      }`}
      fix={{
        label: 'Build again',
        busyLabel: 'Building',
        busy: probe.busy,
        disabled: !admin || image.can_act === false,
        onPress: () => void probe.run(),
      }}
      below={
        <>
          {probe.error ? (
            <Message tone="problem">{`Could not build. ${probe.error}`}</Message>
          ) : null}
          <Ask
            title={`Rebuild the image of ${title}?`}
            action="Build again"
            busyLabel="Building"
            q={ask.question}
            busy={ask.busy}
            error={ask.error}
            onCancel={ask.cancel}
            onConfirm={() => void ask.confirm()}
          />
        </>
      }
    />
  );
}

function ImageRow({
  image,
  machine,
  onChanged,
}: {
  image: Image;
  machine: string;
  onChanged: () => void;
}) {
  const session = useSession();
  const now = useNow();
  const { ask, probe } = useRebuild(image, machine, onChanged);
  const admin = session.can('admin');
  const state = imageState(image);
  const rebuilding = image.state === 'rebuilding';
  const extra = image.layers.filter((l) => l.enabled).length;
  const title = imageTitle(machine, image);
  const notes = [
    `${image.base}${extra > 0 ? ` with ${extra} extra ${extra === 1 ? 'layer' : 'layers'}` : ', base only'}.`,
    image.state === 'not_built'
      ? 'Built when its first runner starts.'
      : `${formatSize(image.size_bytes)}${image.built_at ? `, built ${formatPast(image.built_at, now)}` : ''}.`,
  ].join(' ');
  return (
    <>
      <StatusRow
        kind={state.kind}
        word={state.word}
        title={title}
        detail={notes}
        actions={
          <Button
            onPress={() => void probe.run()}
            busy={probe.busy || rebuilding}
            busyLabel="Rebuilding"
            disabled={!admin || image.state === 'not_built' || image.can_act === false}
            reason={
              !admin
                ? session.whyNot('admin')
                : image.can_act === false
                  ? 'The machine is offline or its agent is too old to do this.'
                  : 'Built when its first runner starts.'
            }
            reasonQuiet
          >
            Rebuild now
          </Button>
        }
      />
      {probe.error ? (
        <Message tone="problem">{`Could not rebuild ${title}. ${probe.error}`}</Message>
      ) : null}
      <Ask
        title={`Rebuild the image of ${title}?`}
        action="Rebuild now"
        busyLabel="Rebuilding"
        q={ask.question}
        busy={ask.busy}
        error={ask.error}
        onCancel={ask.cancel}
        onConfirm={() => void ask.confirm()}
      />
    </>
  );
}

// ---------------------------------------------------------------------------------------------- caches

function CachesPane({ nameOf }: { nameOf: (id: string) => string }) {
  const client = useClient();
  const live = useLiveStore();
  const v = useVersion('caches');
  const { result, reload } = useLoad(
    (signal) =>
      Promise.all([
        unwrap(client.GET('/api/v1/caches', { signal })),
        unwrap(client.GET('/api/v1/caches/hub', { signal })),
      ]),
    [],
    [v],
  );
  const items = result.state === 'ready' ? result.data[0].items : undefined;
  const anyWiping = items?.some((c) => c.state === 'wiping') ?? false;
  // The list reads the server's state (UX-19); a wipe in progress is asked again until it ends.
  useEffect(() => {
    for (const c of items ?? []) live.trackCache(c);
  }, [items, live]);
  useEffect(() => {
    if (!anyWiping) return;
    const t = setInterval(reload, TIMING.cachePollMs);
    return () => clearInterval(t);
  }, [anyWiping, reload]);
  return (
    <Load result={result} what="caches" reload={reload}>
      {([list, hub]) => {
        // The hub's kinds show in the "Cache use" fold, not again per machine.
        const own = list.items.filter((c) => !HUB_KINDS.has(c.kind));
        return (
          <Pane title="Caches" count={own.length}>
            <Stack>
              {own.length === 0 ? (
                <Empty title="No caches yet. Caches show here when a runner has been added." />
              ) : (
                <StatusRows label="Caches">
                  {own.map((c) => (
                    <CacheRow
                      key={c.id}
                      cache={c}
                      machine={nameOf(c.machine_id)}
                      onChanged={reload}
                    />
                  ))}
                </StatusRows>
              )}
              <Text tone="muted">
                {`${formatSize(hub.used_bytes)} of ${formatSize(hub.budget_bytes)}. crsp clears the oldest entries by itself when a machine runs low on disk.`}
              </Text>
            </Stack>
          </Pane>
        );
      }}
    </Load>
  );
}

const HUB_KINDS: ReadonlySet<string> = new Set([
  'actions_cache',
  'git_mirror',
  'registry_mirror',
]);

function CacheRow({
  cache,
  machine,
  onChanged,
}: {
  cache: Cache;
  machine: string;
  onChanged: () => void;
}) {
  const client = useClient();
  const session = useSession();
  const live = useLiveStore();
  const admin = session.can('admin');
  const wiping = cache.state === 'wiping';
  const name = cacheName(cache);
  const { ask, probe } = useAskFirst({
    probe: async () => {
      live.trackCache(
        await unwrap(
          client.POST('/api/v1/caches/{cacheId}/wipe', {
            params: { path: { cacheId: cache.id } },
          }),
        ),
      );
    },
    commit: async () => {
      live.trackCache(
        await unwrap(
          client.POST('/api/v1/caches/{cacheId}/wipe', {
            params: { path: { cacheId: cache.id }, query: { confirm: true } },
          }),
        ),
      );
    },
    fallback: () => [`${name}, ${formatSize(cache.size_bytes)}`],
    onDone: onChanged,
  });
  return (
    <>
      <StatusRow
        kind={wiping ? 'running' : cache.error ? 'failed' : 'info'}
        word={wiping ? 'clearing' : cache.error ? 'not cleared' : 'kept'}
        title={`${name}: ${formatSize(cache.size_bytes)}`}
        detail={`On ${machine}.${cache.error ? ` Could not clear it. ${cache.error}` : ''}`}
        actions={
          <Button
            onPress={() => void probe.run()}
            busy={probe.busy || wiping}
            busyLabel="Clearing"
            disabled={!admin}
            reason={session.whyNot('admin')}
          >
            Clear
          </Button>
        }
      />
      {probe.error ? (
        <Message tone="problem">{`Could not clear ${name}. ${probe.error}`}</Message>
      ) : null}
      <Ask
        title={`Clear ${name}?`}
        action="Clear"
        busyLabel="Clearing"
        q={ask.question}
        busy={ask.busy}
        error={ask.error}
        onCancel={ask.cancel}
        onConfirm={() => void ask.confirm()}
      />
    </>
  );
}

// ---------------------------------------------------------------------------------------------- folds

function Folds() {
  const client = useClient();
  const v = useVersion('caches');
  const hub = useLoad(
    (signal) => unwrap(client.GET('/api/v1/caches/hub', { signal })),
    [],
    [v],
  );
  const rate =
    hub.result.state === 'ready'
      ? hitRate(hub.result.data.hits, hub.result.data.misses)
      : undefined;
  const used =
    hub.result.state === 'ready'
      ? `${formatSize(hub.result.data.used_bytes)} of ${formatSize(hub.result.data.budget_bytes)}`
      : undefined;
  return (
    <Stack>
      <Pane
        title="Image for each repository"
        fold={{ summary: 'Detected from the workflows; add packages here' }}
      >
        <RepositoryPackages />
      </Pane>
      <Pane
        title="Cache use"
        fold={{
          summary:
            rate !== undefined && used !== undefined
              ? `Hit rate ${rate}%; ${used} of the shared budget`
              : 'The shared cache and its budget',
        }}
      >
        <CacheHub />
      </Pane>
      <Pane title="Registry" fold={{ summary: 'The mirror of the images jobs pull' }}>
        <RegistryFold />
      </Pane>
      <Pane title="Downloads" fold={{ summary: 'Files for a machine without internet' }}>
        <DownloadsTab />
      </Pane>
    </Stack>
  );
}

function RepositoryPackages() {
  const client = useClient();
  const session = useSession();
  const { result, reload } = useLoad(
    (signal) => unwrap(client.GET('/api/v1/github/repositories', { signal })),
    [],
  );
  return (
    <Load result={result} what="repositories" reload={reload}>
      {(data) =>
        data.items.length === 0 ? (
          <Empty title="No repository yet. Add one to choose its extra packages." />
        ) : (
          <PackagesForm
            repos={data.items.map((r) => ({ id: r.id, name: r.full_name }))}
            admin={session.can('admin')}
            why={session.whyNot('admin')}
          />
        )
      }
    </Load>
  );
}

function PackagesForm({
  repos,
  admin,
  why,
}: {
  repos: readonly { id: string | number; name: string }[];
  admin: boolean;
  why: string | undefined;
}) {
  const client = useClient();
  const [repoId, setRepoId] = useState(String(repos[0]?.id ?? ''));
  const repo = useMemo(() => repos.find((r) => String(r.id) === repoId), [repos, repoId]);
  const { result } = useLoad(
    (signal) =>
      unwrap(
        client.GET('/api/v1/repositories/{repositoryId}/extra-packages', {
          params: { path: { repositoryId: Number(repoId) } },
          signal,
        }),
      ),
    [repoId],
  );
  const saved = result.state === 'ready' ? result.data.text : '';
  const [text, setText] = useState<string | undefined>(undefined);
  const [keep, setKeep] = useState<string | undefined>(undefined);
  useEffect(() => {
    setText(undefined);
    setKeep(undefined);
  }, [repoId]);
  const shown = text ?? keep ?? saved;
  const base = keep ?? saved;
  const save = useCommand(async () => {
    const list = await unwrap(
      client.PUT('/api/v1/repositories/{repositoryId}/extra-packages', {
        params: { path: { repositoryId: Number(repoId) } },
        body: { text: shown },
      }),
    );
    setKeep(list.text);
    setText(undefined);
  });
  return (
    <Stack>
      <ChoiceField
        label="Repository"
        value={repoId}
        onChange={setRepoId}
        choices={repos.map((r) => ({ value: String(r.id), label: r.name }))}
      />
      <Text tone="muted">
        {`Detected: the layers in the workflows of ${repo?.name ?? 'this repository'}. Add packages only when a job needs one the workflows do not install.`}
      </Text>
      <TextField
        label="Extra packages"
        value={shown}
        onChange={setText}
        help="System packages, one for each line, for example ffmpeg."
      />
      <ActionBar
        label="Extra packages"
        status={
          save.busy
            ? 'Saving'
            : shown === base
              ? 'Nothing changed yet.'
              : 'Unsaved change'
        }
        primary={
          <Button
            kind="primary"
            onPress={() => void save.run()}
            busy={save.busy}
            busyLabel="Saving"
            disabled={!admin || shown === base}
            reason={admin ? 'Nothing changed yet.' : why}
            reasonQuiet
          >
            Save packages
          </Button>
        }
      />
      {save.error ? (
        <Message tone="problem">{`Could not save the packages. ${save.error}`}</Message>
      ) : null}
    </Stack>
  );
}

function RegistryFold() {
  const client = useClient();
  const v = useVersion('registry');
  const { result, reload } = useLoad(
    (signal) => unwrap(client.GET('/api/v1/registry/overview', { signal })),
    [],
    [v],
  );
  return (
    <Load result={result} what="the registry" reload={reload}>
      {(o) => {
        const used = o.budgets.reduce((n, b) => n + b.used_bytes, 0);
        const limit = o.budgets.reduce((n, b) => n + b.limit_bytes, 0);
        return (
          <Stack>
            <FactGrid
              items={[
                {
                  name: 'Mirror',
                  value: o.where.running
                    ? 'On: pulls come from the pool first'
                    : (o.where.why_not ?? 'Off'),
                },
                { name: 'Budget', value: `${formatSize(used)} of ${formatSize(limit)}` },
                {
                  name: 'Pulls, 7 days',
                  value: formatNumber(o.last_7_days.pulls),
                },
                {
                  name: 'Pulled from the internet',
                  value: formatSize(o.last_7_days.bytes_pulled),
                },
              ]}
            />
            <LinkButton to={REGISTRY_PATH}>Open the registry</LinkButton>
          </Stack>
        );
      }}
    </Load>
  );
}

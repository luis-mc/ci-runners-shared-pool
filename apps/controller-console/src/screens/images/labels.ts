// The words of the images and caches screen and of its activity strip entry (content.md).
import type { Schemas } from '../../api/api';

const KIND: Record<Schemas['CacheKind'], string> = {
  tool_cache: 'Tool cache',
  rust_cache: 'Rust build cache',
  actions_cache: 'Actions cache',
  git_mirror: 'Git mirror',
  registry_mirror: 'Registry mirror',
  dependency_cache: 'Dependency cache',
};

export const cacheKindLabel = (k: Schemas['CacheKind']): string => KIND[k];

/** The name of one cache: its kind, and the runner it belongs to. */
export function cacheName(c: Pick<Schemas['Cache'], 'kind' | 'runner_name'>): string {
  return c.runner_name
    ? `${cacheKindLabel(c.kind)} of ${c.runner_name}`
    : cacheKindLabel(c.kind);
}

/** The activity strip line of a wiping cache (UX-34): what it wipes and what it waits for. */
export function wipingLabel(c: Schemas['Cache']): string {
  const waits = c.waiting_for ?? [];
  return waits.length > 0
    ? `Wiping ${cacheName(c)}, waiting for ${waits.join(', ')}`
    : `Wiping ${cacheName(c)}`;
}

const OS_NAME: Record<Schemas['OS'], string> = {
  linux: 'Linux',
  windows: 'Windows',
  macos: 'macOS',
};

/** The heading of an image: its machine and the name of its OS. */
export const imageTitle = (machine: string, i: Pick<Schemas['Image'], 'os'>): string =>
  `${machine}, ${OS_NAME[i.os]}`;

/** The layers a repository needs that the given choice lacks, and the repositories that need them. */
export function missingOf(
  i: Schemas['Image'],
  chosen?: readonly string[],
): { layers: Schemas['ImageLayer'][]; repos: string[] } {
  const on = new Set(chosen ?? i.layers.filter((l) => l.enabled).map((l) => l.id));
  const layers = i.layers.filter((l) => l.needed_by.count > 0 && !on.has(l.id));
  const repos = [...new Set(layers.flatMap((l) => l.needed_by.repositories))];
  return { layers, repos };
}

/** The repositories that use an image: those that need a layer or set extra packages. */
export const usedBy = (i: Schemas['Image']): string[] => [
  ...new Set([
    ...i.layers.flatMap((l) => l.needed_by.repositories),
    ...i.extra_packages.map((e) => e.repository),
  ]),
];

// ---------------------------------------------------------------------------------------------- built images (IMG9)

type Built = Schemas['ImageBuilt'];
type BuiltState = Built['state'];

/** The status word of one image on a machine (content.md, Images on a machine words). */
export function builtWord(b: Built, now: number): string {
  switch (b.state) {
    case 'in_use':
      return 'In use';
    case 'building':
      return b.building_since
        ? `Building · ${elapsedWord(now - new Date(b.building_since).getTime())}`
        : 'Building';
    case 'ready':
      return b.switches_when_idle ? 'Ready · switches when idle' : 'Ready';
    case 'cached':
      return 'Cached';
    case 'stale':
      return 'Stale';
    case 'failed':
      return 'Failed';
  }
}

/** A build that runs for "4 min 12 s"; never negative, whole seconds. */
function elapsedWord(ms: number): string {
  const total = Math.max(0, Math.round(ms / 1000));
  const m = Math.floor(total / 60);
  return m === 0 ? `${total} s` : `${m} min ${total % 60} s`;
}

export const BUILT_KIND: Record<
  BuiltState,
  'ok' | 'waiting' | 'failed' | 'running' | 'off'
> = {
  in_use: 'running',
  building: 'running',
  ready: 'ok',
  cached: 'off',
  stale: 'waiting',
  failed: 'failed',
};

/** The layers of an image in words; an image with none is the base only. */
export function builtLayers(b: Built, names: Map<string, string>): string {
  return b.layers.length === 0
    ? 'base only'
    : b.layers.map((l) => names.get(l) ?? l).join(', ');
}

/** Whether Delete unused has something to delete: an image that is not in use and not the newest ready one. */
export const hasUnused = (items: readonly Built[]): boolean =>
  items.some((b) => b.state === 'cached' || b.state === 'stale');

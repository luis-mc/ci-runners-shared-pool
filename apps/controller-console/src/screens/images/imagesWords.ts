// The words of the Images page (CRSP768, prototype LOOK145-review-1207 `ImagesScreen`, D346). Every one is listed in
// docs/design-system/next-version/content.md, "Images page words (CRSP768)".
import { formatPast, type StatusKind } from '@crsp/ui';
import type { Schemas } from '../../api/api';

/** The tabs of the Images page, in the prototype's order; each is its own address (`?tab=`). */
export const IMAGE_TABS = [
  'images',
  'builds',
  'profiles',
  'caches',
  'mirror',
  'retention',
  'scans',
  'settings',
] as const;
export type ImageTab = (typeof IMAGE_TABS)[number];

export const IMAGE_TAB_LABEL: Record<ImageTab, string> = {
  images: 'Images',
  builds: 'Builds',
  profiles: 'Profiles',
  caches: 'Caches',
  mirror: 'Mirror',
  retention: 'Retention',
  scans: 'Scans',
  settings: 'Settings',
};

/** The address of one tab of the Images page; the first tab has no query. */
export const imagesTabPath = (tab: ImageTab): string =>
  tab === 'images'
    ? '/pool/configuration/images'
    : `/pool/configuration/images?tab=${tab}`;

type Build = Schemas['ImageBuild'];
type Summary = Schemas['RegistryImageSummary'];

export const BUILD_KIND: Record<Build['state'], StatusKind> = {
  queued: 'waiting',
  building: 'running',
  done: 'ok',
  failed: 'failed',
  cancelled: 'off',
};

export const BUILD_REASON: Record<NonNullable<Build['reason']>, string> = {
  first_runner: 'first runner',
  layers_changed: 'layers changed',
  pin_updated: 'pin updated',
  base_updated: 'base updated',
  asked: 'asked',
  stack_changed: 'stack changed',
  not_in_registry: 'not in the registry',
};

/** The build cell of an image version: building now, failed, or when it was last built (D346). */
export function buildWord(
  b: Build | undefined,
  now: number,
): { kind: StatusKind; word: string } | undefined {
  if (!b) return undefined;
  if (b.state === 'building' || b.state === 'queued')
    return {
      kind: 'running',
      word: b.state === 'queued' ? 'queued' : `building ${b.step} of ${b.steps_total}`,
    };
  if (b.state === 'failed') return { kind: 'failed', word: 'build failed' };
  if (b.state === 'cancelled') return { kind: 'off', word: 'cancelled' };
  return {
    kind: 'ok',
    word: b.finished_at ? `built ${formatPast(b.finished_at, now)}` : 'built',
  };
}

export const SCAN_WORD: Record<
  Summary['scan_state'],
  { kind: StatusKind; word: string }
> = {
  not_scanned: { kind: 'off', word: 'not scanned yet' },
  queued: { kind: 'waiting', word: 'queued' },
  scanning: { kind: 'running', word: 'scanning' },
  done: { kind: 'ok', word: 'scanned' },
  failed: { kind: 'failed', word: 'scan failed' },
};

const WEEKDAY = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
];

/** "Sunday 03:00": the weekly cleanup time of the registry settings. */
export const cleanupWhen = (s: Schemas['RegistryStoreSettings']): string =>
  `${WEEKDAY[s.cleanup_weekday] ?? WEEKDAY[0]} ${String(s.cleanup_hour).padStart(2, '0')}:00`;

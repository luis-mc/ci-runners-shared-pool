// LOOK407 (owner D735 to D745): the data of the Where jobs run tab and of the GitHub-hosted runners tab that hangs from it. The
// answer is built from the controller's settings (see `placesFrom`); the prototype's fake controller is `demo/proto/places.ts`.
// The last answer is kept here, so the tab row of Pool configuration can tell which place is off.
import type { ApiClient } from '@crsp/contract';
import { useEffect, useSyncExternalStore } from 'react';
import { unwrap, useClient, type Schemas } from '../../../../api/api';

export type PlaceId = 'hosted' | 'aws' | 'other';
export type PlaceSystem = 'linux' | 'windows' | 'macos';

export interface Place {
  id: PlaceId;
  enabled: boolean;
  systems: PlaceSystem[];
  /** Dollars a month; 0 means no limit. */
  limit_usd: number;
  spent_usd: number;
  /** Minutes used this month, shown as information. */
  spent_minutes: number;
  /** Other runners by label only. */
  label: string;
  price_usd_per_minute: number;
}
export interface Triggers {
  no_machine: { on: boolean; minutes: number };
  waited: { on: boolean; minutes: number };
}
export type MissingSystem = 'fail' | 'send';
export interface GoingRow {
  repo: string;
  kind: 'sent' | 'fail';
  goes_to: string;
  why: string;
}
export interface PlacesAnswer {
  triggers: Triggers;
  missing_system: MissingSystem;
  order: PlaceId[];
  /** In `order`. */
  places: Place[];
  hosted_labels: Record<PlaceSystem, string>;
  machines: { count: number; slots: number };
  going: GoingRow[];
}
export interface PlacesPut {
  triggers?: Triggers;
  missing_system?: MissingSystem;
  order?: PlaceId[];
  places?: Partial<Record<PlaceId, Partial<Place>>>;
  hosted_labels?: Partial<Record<PlaceSystem, string>>;
}

/** What crsp starts with, as the reset line of each setting says it. The timing is crsp's own (D773, `scheduling.DefaultTiming`
    in the controller): the page shows no minutes. */
export const PLACES_DEFAULTS = {
  noMachine: { on: true, minutes: 3 },
  waited: { on: true, minutes: 10 },
  missing: 'fail' as MissingSystem,
} as const;

type Target = Schemas['OverflowTarget'];
type Settings = Schemas['Settings'];
const ALL: readonly PlaceSystem[] = ['linux', 'windows', 'macos'];
const KIND: Record<'hosted' | 'aws', Target['kind']> = {
  hosted: 'github_hosted',
  aws: 'aws_ec2',
};

let last: PlacesAnswer | undefined;
const listeners = new Set<() => void>();
const keep = (a: PlacesAnswer): PlacesAnswer => {
  last = a;
  listeners.forEach((f) => f());
  return a;
};

// LOOK428: the places are the console's own view of the settings the controller already has (`overflow_targets`, with the money
// they cost this month in `overflow_usage`), so no new route is needed. "Other runners by label", the rule for a system no machine
// offers, the labels of each system and the list of where jobs go now have nothing behind them in the contract yet; the
// answer carries them empty and the pages do not show them.
const place = (id: 'hosted' | 'aws', s: Settings): Place => {
  const kind = KIND[id];
  const t = (s.overflow_targets ?? []).find((x) => x.kind === kind);
  const u = (s.overflow_usage ?? []).find((x) => x.kind === kind);
  return {
    id,
    enabled: t?.enabled === true,
    systems: t?.systems?.length
      ? [...t.systems]
      : id === 'hosted' && !t
        ? ['linux', 'windows']
        : [...ALL],
    limit_usd: t?.budget_usd ?? 0,
    spent_usd: u?.used_usd ?? 0,
    spent_minutes: u?.used_minutes ?? 0,
    label: t?.label ?? '',
    price_usd_per_minute: t?.price_usd_per_minute ?? 0,
  };
};
const other: Place = {
  id: 'other',
  enabled: false,
  systems: ['linux'],
  limit_usd: 0,
  spent_usd: 0,
  spent_minutes: 0,
  label: '',
  price_usd_per_minute: 0,
};

export const placesFrom = (
  s: Settings,
  machines: { count: number; slots: number },
): PlacesAnswer => {
  const have = (s.overflow_targets ?? []).map(
    (t) => (t.kind === 'github_hosted' ? 'hosted' : 'aws') as PlaceId,
  );
  const order: PlaceId[] = [...new Set<PlaceId>([...have, 'hosted', 'aws'])];
  return {
    triggers: {
      no_machine: { on: true, minutes: PLACES_DEFAULTS.noMachine.minutes },
      waited: { on: true, minutes: PLACES_DEFAULTS.waited.minutes },
    },
    missing_system: PLACES_DEFAULTS.missing,
    order,
    places: order.map((id) => (id === 'other' ? other : place(id, s))),
    hosted_labels: { linux: '', windows: '', macos: '' },
    machines,
    going: [],
  };
};

const machinesOf = async (
  client: ApiClient,
): Promise<{ count: number; slots: number }> => {
  try {
    const m = await unwrap(client.GET('/api/v1/machines'));
    return {
      count: m.items.length,
      slots: m.items.reduce((n, x) => n + x.settings.job_slots, 0),
    };
  } catch {
    return { count: 0, slots: 0 };
  }
};

export const placesGet = async (client: ApiClient): Promise<PlacesAnswer> =>
  keep(
    placesFrom(await unwrap(client.GET('/api/v1/settings')), await machinesOf(client)),
  );

/** Saves the GitHub-hosted place into `overflow_targets` and leaves every other target as it was. */
export const placesPut = async (
  client: ApiClient,
  body: PlacesPut,
): Promise<PlacesAnswer> => {
  const s = await unwrap(client.GET('/api/v1/settings'));
  const targets: Target[] = [...(s.overflow_targets ?? [])];
  const patch = body.places?.hosted;
  if (patch) {
    const i = targets.findIndex((t) => t.kind === 'github_hosted');
    const was: Target = targets[i] ?? { kind: 'github_hosted', enabled: false };
    const next: Target = { ...was };
    if (patch.enabled !== undefined) next.enabled = patch.enabled;
    if (patch.systems) next.systems = [...patch.systems];
    if (patch.limit_usd !== undefined) next.budget_usd = patch.limit_usd;
    if (i >= 0) targets[i] = next;
    else targets.unshift(next);
  }
  await unwrap(client.PATCH('/api/v1/settings', { body: { overflow_targets: targets } }));
  return placesGet(client);
};

/** The last answer; it loads once when nothing is kept yet. */
export function usePlaces(): PlacesAnswer | undefined {
  const client = useClient();
  const v = useSyncExternalStore(
    (f) => {
      listeners.add(f);
      return () => listeners.delete(f);
    },
    () => last,
  );
  useEffect(() => {
    if (!last) void placesGet(client).catch(() => undefined);
  }, [client]);
  return v;
}

export const placeOf = (a: PlacesAnswer, id: PlaceId): Place =>
  a.places.find((p) => p.id === id) as Place;

export const PLACE_NAME: Record<PlaceId, string> = {
  hosted: 'GitHub-hosted runners',
  aws: 'AWS',
  other: 'Other runners by label',
};
export const SYSTEM_NAME: Record<PlaceSystem, string> = {
  linux: 'Linux',
  windows: 'Windows',
  macos: 'macOS',
};
export const SYSTEMS: readonly PlaceSystem[] = ['linux', 'windows', 'macos'];
export const money = (n: number): string => `$${n.toFixed(2)}`;

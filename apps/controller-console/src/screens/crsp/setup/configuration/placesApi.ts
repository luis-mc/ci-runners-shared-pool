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
  /** Minutes a month for one repository, and for all together; 0 means no limit (the AWS tab edits them). */
  cap_minutes: number;
  total_cap_minutes: number;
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
const KIND: Record<PlaceId, Target['kind']> = {
  hosted: 'github_hosted',
  aws: 'aws_ec2',
  other: 'labeled',
};
const IDS: readonly PlaceId[] = ['hosted', 'aws', 'other'];
const idOf = (k: Target['kind']): PlaceId =>
  k === 'github_hosted' ? 'hosted' : k === 'labeled' ? 'other' : 'aws';
const labelsOf = (t: Target | undefined): Record<PlaceSystem, string> => ({
  linux: t?.system_labels?.linux ?? '',
  windows: t?.system_labels?.windows ?? '',
  macos: t?.system_labels?.macos ?? '',
});

let last: PlacesAnswer | undefined;
const listeners = new Set<() => void>();
const keep = (a: PlacesAnswer): PlacesAnswer => {
  last = a;
  listeners.forEach((f) => f());
  return a;
};

// LOOK445: the places are the console's own view of the settings the controller keeps: `overflow_targets` (GitHub-hosted runners,
// AWS and Other runners by label, with the money they cost this month in `overflow_usage`), `overflow_missing_system` (the rule
// for a system no machine offers) and `overflow_going` (where jobs go now). No other route is needed.
const place = (id: PlaceId, s: Settings): Place => {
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
        : id === 'other' && !t
          ? ['linux']
          : [...ALL],
    limit_usd: t?.budget_usd ?? 0,
    spent_usd: u?.used_usd ?? 0,
    spent_minutes: u?.used_minutes ?? 0,
    label: t?.label ?? '',
    price_usd_per_minute: t?.price_usd_per_minute ?? 0,
    cap_minutes: t?.cap_minutes ?? 0,
    total_cap_minutes: t?.total_cap_minutes ?? 0,
  };
};
export const placesFrom = (
  s: Settings,
  machines: { count: number; slots: number },
): PlacesAnswer => {
  const have = (s.overflow_targets ?? []).map((t) => idOf(t.kind));
  const order: PlaceId[] = [...new Set<PlaceId>([...have, ...IDS])];
  return {
    triggers: {
      no_machine: { on: true, minutes: PLACES_DEFAULTS.noMachine.minutes },
      waited: { on: true, minutes: PLACES_DEFAULTS.waited.minutes },
    },
    missing_system:
      s.overflow_missing_system === 'send' ? 'send' : PLACES_DEFAULTS.missing,
    order,
    places: order.map((id) => place(id, s)),
    hosted_labels: labelsOf(
      (s.overflow_targets ?? []).find((t) => t.kind === KIND.hosted),
    ),
    machines,
    going: (s.overflow_going ?? []).map((g) => ({
      repo: g.repo,
      kind: g.kind,
      goes_to: g.goes_to,
      why: g.why,
    })),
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

const START_SYSTEMS: Record<PlaceId, PlaceSystem[]> = {
  hosted: ['linux', 'windows'],
  aws: [...ALL],
  other: ['linux'],
};

/** The targets in the given order of places; a place with no target yet gets an off one. Targets the order does not name keep their place after. */
export const orderTargets = (
  targets: readonly Target[],
  order: readonly PlaceId[],
): Target[] => {
  const out: Target[] = [];
  for (const id of order) {
    const t = targets.find((x) => x.kind === KIND[id]);
    out.push(t ?? { kind: KIND[id], enabled: false, systems: [...START_SYSTEMS[id]] });
  }
  for (const t of targets) if (!out.includes(t)) out.push(t);
  return out;
};

/** Saves the places into `overflow_targets` and the rule for a missing system; every target the body does not name stays as it was. */
export const placesPut = async (
  client: ApiClient,
  body: PlacesPut,
): Promise<PlacesAnswer> => {
  const s = await unwrap(client.GET('/api/v1/settings'));
  const targets: Target[] = [...(s.overflow_targets ?? [])];
  const patches: Partial<Record<PlaceId, Partial<Place>>> = { ...body.places };
  const labels = body.hosted_labels;
  if (labels && !patches.hosted) patches.hosted = {};
  for (const id of IDS) {
    const patch = patches[id];
    if (!patch) continue;
    const i = targets.findIndex((t) => t.kind === KIND[id]);
    const was: Target = targets[i] ?? { kind: KIND[id], enabled: false };
    const next: Target = { ...was };
    if (patch.enabled !== undefined) next.enabled = patch.enabled;
    if (patch.systems) next.systems = [...patch.systems];
    if (patch.limit_usd !== undefined) next.budget_usd = patch.limit_usd;
    if (patch.label !== undefined) next.label = patch.label;
    if (patch.price_usd_per_minute !== undefined)
      next.price_usd_per_minute = patch.price_usd_per_minute;
    if (patch.cap_minutes !== undefined) next.cap_minutes = patch.cap_minutes;
    if (patch.total_cap_minutes !== undefined)
      next.total_cap_minutes = patch.total_cap_minutes;
    if (id === 'hosted' && labels) {
      const merged = { ...labelsOf(was), ...labels };
      const given = SYSTEMS.filter((x) => merged[x] !== '');
      if (given.length)
        next.system_labels = Object.fromEntries(given.map((x) => [x, merged[x]]));
      else delete next.system_labels;
    }
    if (i >= 0) targets[i] = next;
    else if (id === 'hosted') targets.unshift(next);
    else targets.push(next);
  }
  // The order of the places is the order of `overflow_targets`, first first. A place that has no target yet is created off
  // (with the systems it shows by default) so its position is kept.
  const sorted = body.order ? orderTargets(targets, body.order) : targets;
  await unwrap(
    client.PATCH('/api/v1/settings', {
      body: {
        overflow_targets: sorted,
        ...(body.missing_system ? { overflow_missing_system: body.missing_system } : {}),
      },
    }),
  );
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

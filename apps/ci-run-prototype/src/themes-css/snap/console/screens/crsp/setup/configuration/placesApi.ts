// LOOK407 (owner D735 to D745): the data of the one Where jobs run tab and of the two tabs that hang from it (GitHub-hosted runners,
// AWS). None of these paths is in the contract yet, so the calls go through an untyped view of the client (as awsApi.ts does);
// the fake controller is `demo/proto/places.ts`. The last answer is kept here, so the tab row of Pool configuration shows
// at once which place is off.
import type { ApiClient } from '@snap/contract';
import { useEffect, useSyncExternalStore } from 'react';
import { unwrap, useClient } from '../../../../api/api';

export type PlaceId = 'hosted' | 'aws' | 'other';
export type PlaceSystem = 'linux' | 'windows' | 'macos';

export interface Place {
  id: PlaceId;
  enabled: boolean;
  systems: PlaceSystem[];
  /** Dollars a month; 0 means no limit. */
  limit_usd: number;
  /** Minutes a month for one repository, and for all together; 0 means no limit. */
  cap_minutes?: number;
  total_cap_minutes?: number;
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

/** What crsp starts with, as the reset line of each setting says it. */
export const PLACES_DEFAULTS = {
  noMachine: { on: true, minutes: 3 },
  waited: { on: true, minutes: 10 },
  missing: 'fail' as MissingSystem,
} as const;

type Loose = {
  GET: (path: string) => never;
  PUT: (path: string, init?: unknown) => never;
};
const loose = (c: ApiClient) => c as unknown as Loose;

let last: PlacesAnswer | undefined;
const listeners = new Set<() => void>();
const keep = (a: PlacesAnswer): PlacesAnswer => {
  last = a;
  listeners.forEach((f) => f());
  return a;
};

export const placesGet = async (client: ApiClient): Promise<PlacesAnswer> =>
  keep(await unwrap<PlacesAnswer>(loose(client).GET('/api/v1/places')));
export const placesPut = async (
  client: ApiClient,
  body: PlacesPut,
): Promise<PlacesAnswer> =>
  keep(await unwrap<PlacesAnswer>(loose(client).PUT('/api/v1/places', { body })));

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

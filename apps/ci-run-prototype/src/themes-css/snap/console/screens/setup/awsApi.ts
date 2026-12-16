// LOOK380 (D669): the controller answers the two AWS ways need. None of these paths is in the contract yet, so the
// calls go through an untyped view of the client (as LOOK368 did); remove the cast once the contract has them. The
// fake controller is `demo/proto/aws.ts`.
import type { ApiClient } from '@snap/contract';
import { useEffect, useSyncExternalStore } from 'react';
import { unwrap, useClient } from '../../api/api';

export interface AwsType {
  id: string;
  cpus: number;
  gb: number;
  arch: 'x64' | 'arm64';
  usd_per_hour: number;
}
export interface AwsCatalog {
  regions: { id: string; name: string }[];
  images: { id: string; name: string; os: 'linux' | 'windows'; arch: 'x64' | 'arm64' }[];
  types: AwsType[];
  connected: boolean;
  default_region: string;
}
export type OverflowSize = 'small' | 'medium' | 'large';
export interface AwsOverflowSettings {
  region: string;
  types: Record<OverflowSize, string>;
  max_instances: number;
}
export interface AwsInstance {
  id: string;
  job: string;
  size: OverflowSize;
  instance_type: string;
  state: 'starting' | 'running' | 'ending';
  age_seconds: number;
  cost_usd: number;
}
export interface AwsOverflow {
  connected: boolean;
  external_id: string;
  role_name: string;
  role_arn?: string;
  account_id?: string;
  connected_at?: string;
  settings: AwsOverflowSettings;
  spent_usd: number;
  instances: AwsInstance[];
}
export interface AwsLaunch {
  id: string;
  state: 'launching' | 'connecting' | 'runners' | 'ready' | 'stopped';
  region: string;
  image: string;
  instance_type: string;
  count: number;
  instance_ids: string[];
  names: string[];
  os: 'linux' | 'windows';
  arch: 'x64' | 'arm64';
  cpus: number;
  gb: number;
  usd_per_hour: number;
  launched_at: string;
}

type Loose = {
  GET: (path: string, init?: unknown) => never;
  PUT: (path: string, init?: unknown) => never;
  POST: (path: string, init?: unknown) => never;
  DELETE: (path: string, init?: unknown) => never;
};
const loose = (c: ApiClient) => c as unknown as Loose;

export const awsGet = <T>(client: ApiClient, path: string) =>
  unwrap<T>(loose(client).GET(path));
export const awsPut = <T>(client: ApiClient, path: string, body: unknown) =>
  unwrap<T>(loose(client).PUT(path, { body }));
export const awsPost = <T>(client: ApiClient, path: string, body?: unknown) =>
  unwrap<T>(loose(client).POST(path, body === undefined ? undefined : { body }));
export const awsDelete = <T>(client: ApiClient, path: string) =>
  unwrap<T>(loose(client).DELETE(path));

// LOOK408 (D746): whether an AWS account is connected, as the pages last read it. Pool configuration's AWS tab is open while an
// account is connected, even with AWS off as a place, so the tab row reads this; a connect or a disconnect (here or in Add a
// machine) keeps the new answer and the tab row follows.
let connectedNow: boolean | undefined;
const connectedListeners = new Set<() => void>();
export const keepAwsConnected = (v: boolean): void => {
  if (connectedNow === v) return;
  connectedNow = v;
  connectedListeners.forEach((f) => f());
};
/** True when an account is connected; undefined until the first read. */
export function useAwsConnected(): boolean | undefined {
  const client = useClient();
  const v = useSyncExternalStore(
    (f) => {
      connectedListeners.add(f);
      return () => connectedListeners.delete(f);
    },
    () => connectedNow,
  );
  useEffect(() => {
    if (connectedNow === undefined)
      void awsGet<AwsCatalog>(client, '/api/v1/aws/catalog')
        .then((c) => keepAwsConnected(c.connected))
        .catch(() => undefined);
  }, [client]);
  return v;
}

/** One price in words: "$0.18 an hour". */
export const perHour = (usd: number) => `$${usd.toFixed(2)} an hour`;
/** An instance type in words: "c7i.xlarge (4 CPUs, 8 GB, $0.18 an hour)". */
export const typeWords = (t: AwsType) =>
  `${t.id} (${t.cpus} CPUs, ${t.gb} GB, ${perHour(t.usd_per_hour)})`;

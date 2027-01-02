// CRSP906 (owner 31 Dec): the fake controller side of the optional S3 cache of the AWS setup. Off by default. When on, the git
// mirrors, the downloaded dependencies and the build caches of AWS machines live in a bucket in the owner's account: a machine
// copies them in when it starts and copies changes back when its job ends (docs/features/aws-overflow, "S3 cache (DECIDED,
// opt-in)"). None of these paths is in the contract yet (the API asks are in the PORT-LEDGER CRSP906 section).
//   GET  /api/v1/aws/cache          the switch, the bucket, its size by part, the last copy in and the last copy back
//   PUT  /api/v1/aws/cache          { enabled, cap_gb, expire_days }  turning on makes the bucket (state `making`, then `ready`)
//   POST /api/v1/aws/cache/empty    deletes the files in the bucket (state `emptying`, then `ready`); the bucket stays
// Review switch `?s3=on` (on, with files), `?s3=new` (on, the bucket made, nothing copied back yet), `?s3=kept` (off, the bucket
// still holds files); the default is off, never turned on. Kept in sessionStorage for this tab; `?s3=off` goes back to the default.
import { awsBucketFacts } from './aws';
import type { Mock } from '../fixtures';

const KEY = 'crsp-proto-s3';
type Mode = 'off' | 'on' | 'new' | 'kept';
const asked = new URL(window.location.href).searchParams.get('s3');
try {
  if (asked === 'on' || asked === 'new' || asked === 'kept')
    window.sessionStorage.setItem(KEY, asked);
  else if (asked === 'off') window.sessionStorage.removeItem(KEY);
} catch {
  // No storage: the switch then holds for this load only.
}
function mode(): Mode {
  try {
    const kept = window.sessionStorage.getItem(KEY);
    return kept === 'on' || kept === 'new' || kept === 'kept' ? kept : 'off';
  } catch {
    return asked === 'on' || asked === 'new' || asked === 'kept' ? asked : 'off';
  }
}

const GB = 1024 ** 3;
const real = (): number => performance.now();
const ago = (minutes: number): string =>
  new Date(Date.now() - minutes * 60000).toISOString();

export interface CachePart {
  name: string;
  bytes: number;
}
export interface AwsCache {
  enabled: boolean;
  state: 'off' | 'making' | 'ready' | 'emptying';
  /** The bucket name, once it exists (or would be made): crsp-cache-<account>-<region>, in the connected account and region. */
  bucket: string;
  region: string;
  cap_gb: number;
  expire_days: number;
  size_bytes: number;
  parts: CachePart[];
  /** When a machine last copied changes back into the bucket; undefined until one did. */
  last_push_at?: string;
  /** When a machine last copied from the bucket when it started. */
  last_pull_at?: string;
}

interface Inner {
  enabled: boolean;
  made: boolean;
  cap_gb: number;
  expire_days: number;
  parts: CachePart[];
  push?: string;
  pull?: string;
  makingAt?: number | undefined;
  emptyAt?: number | undefined;
}
const FILLED: CachePart[] = [
  { name: 'Git copies', bytes: 1.3 * GB },
  { name: 'Downloaded dependencies', bytes: 2.4 * GB },
  { name: 'Build caches', bytes: 0.9 * GB },
];
const EMPTY: CachePart[] = FILLED.map((p) => ({ name: p.name, bytes: 0 }));

let s: Inner | undefined;
function inner(): Inner {
  if (s) return s;
  const m = mode();
  s = {
    enabled: m === 'on' || m === 'new',
    made: m !== 'off',
    cap_gb: 20,
    expire_days: 30,
    parts: m === 'on' || m === 'kept' ? FILLED : EMPTY,
    ...(m === 'on' ? { push: ago(52), pull: ago(9) } : {}),
    ...(m === 'kept' ? { push: ago(60 * 26), pull: ago(60 * 26) } : {}),
  };
  return s;
}

function view(): AwsCache {
  const x = inner();
  const { account, region } = awsBucketFacts();
  let state: AwsCache['state'] = x.enabled || x.made ? 'ready' : 'off';
  if (x.makingAt !== undefined) {
    if (real() - x.makingAt < 4000) state = 'making';
    else {
      x.makingAt = undefined;
      x.made = true;
    }
  }
  if (x.emptyAt !== undefined) {
    if (real() - x.emptyAt < 3000) state = 'emptying';
    else {
      x.emptyAt = undefined;
      x.parts = EMPTY;
    }
  }
  if (!x.enabled && state === 'ready') state = 'off';
  return {
    enabled: x.enabled,
    state,
    bucket: `crsp-cache-${account}-${region}`,
    region,
    cap_gb: x.cap_gb,
    expire_days: x.expire_days,
    size_bytes: state === 'making' ? 0 : x.parts.reduce((t, p) => t + p.bytes, 0),
    parts: x.parts,
    ...(x.push ? { last_push_at: x.push } : {}),
    ...(x.pull ? { last_pull_at: x.pull } : {}),
  };
}

export function installAwsCache(mock: Mock): void {
  mock
    .on('GET', '/api/v1/aws/cache', () => view())
    .on(
      'PUT',
      '/api/v1/aws/cache',
      (c: { body?: { enabled?: boolean; cap_gb?: number; expire_days?: number } }) => {
        const x = inner();
        const b = c.body ?? {};
        if (typeof b.cap_gb === 'number') x.cap_gb = b.cap_gb;
        if (typeof b.expire_days === 'number') x.expire_days = b.expire_days;
        if (typeof b.enabled === 'boolean') {
          if (b.enabled && !x.made) x.makingAt = real();
          x.enabled = b.enabled;
        }
        return view();
      },
    )
    .on('POST', '/api/v1/aws/cache/empty', () => {
      inner().emptyAt = real();
      return view();
    });
}

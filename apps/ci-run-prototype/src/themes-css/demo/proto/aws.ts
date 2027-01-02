// LOOK380 (owner decision D669, 14 Dec): the fake controller side of the two ways AWS machines can work, drawn so the
// owner can pick one after seeing both.
//   A. Overflow (per job, docs/features/aws-overflow): one EC2 instance for one waiting job, gone when the job ends.
//   B. Cloud machine (long-lived): Add a machine starts an EC2 instance that joins the pool and stays until stopped.
// None of these paths is in the contract yet (the API asks are in the PORT-LEDGER LOOK380 section). Every id, account
// number and external id is built at run time; no literal secret is written here.
//
// Paths:
//   GET    /api/v1/aws/catalog                 regions, OS images, instance types with their hourly price
//   GET    /api/v1/aws/overflow                connection, settings, month spend, the live overflow instances
//   PUT    /api/v1/aws/overflow                settings (region, types per size, most at once); LOOK407: the money limit and the order are the place's, in /api/v1/places
//   POST   /api/v1/aws/overflow/connect        { role_arn }   DELETE the same path disconnects
//   POST   /api/v1/aws/machines                { region, image, type, count } starts the cloud machine
//   GET    /api/v1/aws/machines/:id            launch progress; DELETE stops and terminates it
// Review switch `?aws=new` shows AWS not connected, `?aws=none` connected with no instance running (kept in
// sessionStorage for this tab); `?aws=all` goes back to connected with instances.
import type { Mock } from '../fixtures';

const KEY = 'crsp-proto-aws';
type Mode = 'all' | 'new' | 'none';

/** The switch is read once, when the page loads: a later in-app move keeps the address, and must not reset the review. */
const asked = new URL(window.location.href).searchParams.get('aws');
try {
  if (asked === 'new' || asked === 'none') window.sessionStorage.setItem(KEY, asked);
  else if (asked === 'all') window.sessionStorage.removeItem(KEY);
  if (asked) window.sessionStorage.removeItem('crsp-proto-aws-role');
} catch {
  // No storage: the switch then holds for this load only.
}

function mode(): Mode {
  try {
    const kept = window.sessionStorage.getItem(KEY);
    return kept === 'new' || kept === 'none' ? kept : 'all';
  } catch {
    return asked === 'new' || asked === 'none' ? asked : 'all';
  }
}

export interface AwsType {
  id: string;
  cpus: number;
  gb: number;
  arch: 'x64' | 'arm64';
  usd_per_hour: number;
}
export const AWS_TYPES: readonly AwsType[] = [
  { id: 'c7i.large', cpus: 2, gb: 4, arch: 'x64', usd_per_hour: 0.09 },
  { id: 'c7i.xlarge', cpus: 4, gb: 8, arch: 'x64', usd_per_hour: 0.18 },
  { id: 'c7i.2xlarge', cpus: 8, gb: 16, arch: 'x64', usd_per_hour: 0.36 },
  { id: 'c7i.4xlarge', cpus: 16, gb: 32, arch: 'x64', usd_per_hour: 0.71 },
  { id: 'c7g.xlarge', cpus: 4, gb: 8, arch: 'arm64', usd_per_hour: 0.15 },
  { id: 'c7g.2xlarge', cpus: 8, gb: 16, arch: 'arm64', usd_per_hour: 0.29 },
];
export const AWS_REGIONS = [
  { id: 'us-east-1', name: 'US East (N. Virginia)' },
  { id: 'us-east-2', name: 'US East (Ohio)' },
  { id: 'us-west-2', name: 'US West (Oregon)' },
  { id: 'eu-west-1', name: 'Europe (Ireland)' },
  { id: 'eu-central-1', name: 'Europe (Frankfurt)' },
  { id: 'ap-southeast-1', name: 'Asia Pacific (Singapore)' },
] as const;
export const AWS_IMAGES = [
  { id: 'ubuntu-24.04-x64', name: 'Ubuntu 24.04 LTS', os: 'linux', arch: 'x64' },
  { id: 'ubuntu-24.04-arm64', name: 'Ubuntu 24.04 LTS', os: 'linux', arch: 'arm64' },
  { id: 'al2023-x64', name: 'Amazon Linux 2023', os: 'linux', arch: 'x64' },
  { id: 'win2022-x64', name: 'Windows Server 2022', os: 'windows', arch: 'x64' },
] as const;

const hex = (n: number): string =>
  Array.from({ length: n }, () => Math.floor(Math.random() * 16).toString(16)).join('');
const digits = (n: number): string =>
  Array.from({ length: n }, () => Math.floor(Math.random() * 10)).join('');
const typeOf = (id: string): AwsType => AWS_TYPES.find((t) => t.id === id) ?? AWS_TYPES[0]!;

/** Kept for the tab, so a reload keeps the connection the review made (the ids are built once, at run time). */
function kept(key: string, make: () => string): string {
  try {
    const have = window.sessionStorage.getItem(key);
    if (have) return have;
    const v = make();
    window.sessionStorage.setItem(key, v);
    return v;
  } catch {
    return make();
  }
}
const externalId = kept('crsp-proto-aws-ext', () => `crsp-${hex(24)}`);
const account = kept('crsp-proto-aws-acct', () => digits(12));
const ROLE = 'crsp-proto-aws-role';
const keep = (v: string | undefined): void => {
  try {
    window.sessionStorage.setItem(ROLE, v ?? '-');
  } catch {
    // Not kept: the review then starts from the switch again.
  }
};

interface Settings {
  region: string;
  types: { small: string; medium: string; large: string };
  max_instances: number;
}
let settings: Settings = {
  region: 'eu-west-1',
  types: { small: 'c7i.large', medium: 'c7i.xlarge', large: 'c7i.2xlarge' },
  max_instances: 4,
};
let roleArn: string | undefined;
let connectedAt = 0;
let started = false;

function sync(): void {
  if (started) return;
  started = true;
  let had: string | null = null;
  try {
    had = window.sessionStorage.getItem(ROLE);
  } catch {
    had = null;
  }
  if (had && had !== '-') {
    roleArn = had;
    connectedAt = Date.now() - 60000;
  } else if (!had && mode() !== 'new') {
    roleArn = `arn:aws:iam::${account}:role/crsp-overflow`;
    connectedAt = Date.now() - 3 * 86400000;
  }
}

/** The overflow instances seen now: each loops through its life (starting, running, ending), so the list stays alive. */
const SEED = [
  { job: 'luis-mc/padevia: build', size: 'large', life: 540, shift: 400 },
  { job: 'luis-mc/lan-link: test (linux)', size: 'medium', life: 300, shift: 130 },
  { job: 'luis-mc/padevia: e2e', size: 'medium', life: 420, shift: 20 },
] as const;
/** The page's own clock (the sim clock moves with the Review bar; the age of a machine must not jump back). */
const real = (): number => performance.now();
const idOf = (n: number) => `i-${hex(8)}${n}`.slice(0, 12);
const ids = SEED.map((_, i) => idOf(i));

function instances() {
  if (mode() === 'none' || !roleArn) return [];
  const t = 600 + real() / 1000;
  return SEED.map((s, i) => {
    const age = (t + s.shift) % s.life;
    const state = age < 45 ? 'starting' : age > s.life - 25 ? 'ending' : 'running';
    const type = typeOf(settings.types[s.size]);
    return {
      id: ids[i] as string,
      job: s.job,
      size: s.size,
      instance_type: type.id,
      state,
      age_seconds: Math.floor(age),
      cost_usd: Number(((type.usd_per_hour * age) / 3600).toFixed(4)),
    };
  });
}

function overflow() {
  sync();
  const list = instances();
  return {
    connected: Boolean(roleArn),
    external_id: externalId,
    role_name: 'crsp-overflow',
    ...(roleArn ? { role_arn: roleArn, account_id: account, connected_at: new Date(connectedAt).toISOString() } : {}),
    settings,
    spent_usd: roleArn ? (mode() === 'none' ? 0 : 11.37) : 0,
    instances: list,
  };
}

interface Launch {
  id: string;
  at: number;
  region: string;
  image: string;
  type: string;
  count: number;
  stopped: boolean;
  instance_ids: string[];
}
const launches = new Map<string, Launch>();

function launchOf(l: Launch) {
  const s = (real() - l.at) / 1000;
  const state = l.stopped
    ? 'stopped'
    : s < 4
      ? 'launching'
      : s < 8
        ? 'connecting'
        : s < 11
          ? 'runners'
          : 'ready';
  const type = typeOf(l.type);
  const image = AWS_IMAGES.find((i) => i.id === l.image) ?? AWS_IMAGES[0];
  return {
    id: l.id,
    state,
    region: l.region,
    image: l.image,
    instance_type: l.type,
    count: l.count,
    instance_ids: l.instance_ids,
    names: l.instance_ids.map((x) => `aws-${l.region}-${x.slice(2, 8)}`),
    os: image.os,
    arch: image.arch,
    cpus: type.cpus,
    gb: type.gb,
    usd_per_hour: Number((type.usd_per_hour * l.count).toFixed(2)),
    launched_at: new Date(Date.now() - (real() - l.at)).toISOString(),
  };
}

type P = Record<string, string>;
type Body<T> = { body?: T };

/** CRSP906: the account number and the region the S3 cache bucket is named from (`awscache.ts`). */
export function awsBucketFacts(): { account: string; region: string } {
  return { account, region: settings.region };
}

export function installAws(mock: Mock): void {
  mock
    .on('GET', '/api/v1/aws/catalog', () => ({
      regions: AWS_REGIONS,
      images: AWS_IMAGES,
      types: AWS_TYPES,
      connected: (sync(), Boolean(roleArn)),
      default_region: settings.region,
    }))
    .on('GET', '/api/v1/aws/overflow', () => overflow())
    .on('PUT', '/api/v1/aws/overflow', (c: Body<Partial<Settings>>) => {
      settings = { ...settings, ...(c.body ?? {}) };
      return overflow();
    })
    .on('POST', '/api/v1/aws/overflow/connect', (c: Body<{ role_arn?: string }>) => {
      const arn = (c.body?.role_arn ?? '').trim();
      if (!/^arn:aws:iam::\d{12}:role\/[\w+=,.@/-]+$/.test(arn))
        return {
          status: 400,
          error: {
            code: 'invalid',
            message: 'That is not a role ARN. It looks like arn:aws:iam::<12 digits>:role/<name>.',
          },
        };
      roleArn = arn;
      keep(arn);
      connectedAt = Date.now();
      return overflow();
    })
    .on('DELETE', '/api/v1/aws/overflow/connect', () => {
      roleArn = undefined;
      keep(undefined);
      return overflow();
    })
    .on('POST', '/api/v1/aws/machines', (c: Body<{ region: string; image: string; type: string; count: number }>) => {
      sync();
      if (!roleArn)
        return { status: 409, error: { code: 'not_connected', message: 'AWS is not connected.' } };
      const b = c.body;
      const count = Math.max(1, Math.min(10, Number(b?.count ?? 1)));
      const l: Launch = {
        id: `awsm-${hex(8)}`,
        at: real(),
        region: b?.region ?? settings.region,
        image: b?.image ?? AWS_IMAGES[0].id,
        type: b?.type ?? AWS_TYPES[0]!.id,
        count,
        stopped: false,
        instance_ids: Array.from({ length: count }, () => `i-${hex(17)}`),
      };
      launches.set(l.id, l);
      return launchOf(l);
    })
    .on('GET', '/api/v1/aws/machines/:id', (_c: unknown, p: P) => {
      const l = launches.get(p.id ?? '');
      return l ? launchOf(l) : { status: 404, error: { code: 'not_found', message: 'No such launch' } };
    })
    .on('DELETE', '/api/v1/aws/machines/:id', (_c: unknown, p: P) => {
      const l = launches.get(p.id ?? '');
      if (l) l.stopped = true;
      return undefined;
    });
}

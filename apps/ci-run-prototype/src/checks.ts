// LOOK141: the check list as the server sends it. The console's Doctor gets about 70 checks (webhook, repo variables,
// fallback, orphan runners, registrations, logon, crash files, cache, VM, KVM, base image, workflow labels); the
// prototype had a fixed 14. This builds the same kind of list from the demo pool: grouped, each check with its fact
// and, for a problem, its detail, target, fix command and whether it needs an admin. Demo data only.
import { MACHINES, REPOS, repoShort } from './data';

export type CheckGroup =
  | 'Pool'
  | 'GitHub and webhook'
  | 'Repositories'
  | 'Machines'
  | 'Runners'
  | 'Images and caches';

export const CHECK_GROUPS: readonly CheckGroup[] = [
  'Pool',
  'GitHub and webhook',
  'Repositories',
  'Machines',
  'Runners',
  'Images and caches',
];

export interface ServerCheck {
  id: string;
  group: CheckGroup;
  name: string;
  ok: boolean;
  fact: string;
  /** For a problem: what is wrong in a sentence. */
  detail?: string;
  /** What the check looked at: a machine, a repository, a setting. */
  target?: string;
  /** The command crsp runs for the fix, or the one the person runs. */
  command?: string;
  /** The fix needs an administrator on the machine. */
  admin?: boolean;
}

/** The demo's webhook: healthy by default, failing when the `webhook` flag is on. */
export function webhookCheck(failing: boolean): ServerCheck {
  return failing
    ? {
        id: 'webhook',
        group: 'GitHub and webhook',
        name: 'Webhook deliveries',
        ok: false,
        fact: 'last delivery 3 h 12 min ago; the last 2 got no answer',
        detail:
          'GitHub sends job events to crsp. The last two deliveries were not answered, so crsp learns of new jobs from polling, up to 15 s late instead of about 2 s.',
        target: 'GitHub App webhook of luis-mc',
        command: 'crsp webhook test --redeliver last-2',
        admin: false,
      }
    : {
        id: 'webhook',
        group: 'GitHub and webhook',
        name: 'Webhook deliveries',
        ok: true,
        fact: 'last delivery 12 s ago (workflow_job), answered 200 in 41 ms',
        target: 'GitHub App webhook of luis-mc',
      };
}

/** The server's list for the demo pool, without the checks Doctor computes live from the clock. */
export function serverChecks(): ServerCheck[] {
  const out: ServerCheck[] = [];
  const add = (c: Omit<ServerCheck, 'ok'> & { ok?: boolean }) =>
    out.push({ ...c, ok: c.ok ?? true });

  // GitHub and webhook (the webhook check itself is added by the page, with its failing state).
  add({
    id: 'app-perm',
    group: 'GitHub and webhook',
    name: 'GitHub App can read Actions and write workflow files',
    fact: 'yes, on all 5 repositories',
    target: 'GitHub App luis-mc/crsp',
  });
  add({
    id: 'app-key',
    group: 'GitHub and webhook',
    name: 'GitHub App key valid',
    fact: 'added 14 Oct, no expiry',
  });
  add({
    id: 'rate',
    group: 'GitHub and webhook',
    name: 'GitHub rate limit',
    fact: '4,310 of 5,000 requests left this hour',
  });
  add({
    id: 'public-addr',
    group: 'GitHub and webhook',
    name: 'Public address reachable from GitHub',
    fact: 'answers in 63 ms',
    target: 'https://crsp.example.net/webhook',
  });
  add({
    id: 'polling',
    group: 'GitHub and webhook',
    name: 'Polling fallback ready',
    fact: 'would take over within 15 s if the webhook stopped',
  });
  add({
    id: 'real-hooks',
    group: 'GitHub and webhook',
    name: 'Real webhooks turned on',
    fact: 'on',
  });
  add({
    id: 'signin-cb',
    group: 'GitHub and webhook',
    name: 'Sign-in callback address',
    fact: 'matches the App',
  });

  // Repositories: variables, labels, fallback, per repo.
  for (const repo of REPOS) {
    const name = repoShort(repo);
    add({
      id: `vars-${name}`,
      group: 'Repositories',
      name: `${name}: repository variables`,
      fact: 'CRSP_RUNS_ON_LINUX and 2 more set',
      target: repo,
    });
    add({
      id: `labels-${name}`,
      group: 'Repositories',
      name: `${name}: every runs-on line has a runner`,
      fact: 'all labels matched',
      target: repo,
    });
    add({
      id: `fallback-${name}`,
      group: 'Repositories',
      name: `${name}: hosted fallback`,
      fact: name === 'moobable' ? 'on after 30 min' : 'off',
      target: repo,
    });
    add({
      id: `webhook-${name}`,
      group: 'Repositories',
      name: `${name}: last event seen`,
      fact: 'under 2 h ago',
      target: repo,
    });
  }
  add({
    id: 'stuck-runs',
    group: 'Repositories',
    name: 'Runs stuck in queued',
    fact: 'none older than 10 min',
  });

  // Machines: per machine.
  for (const m of MACHINES) {
    add({
      id: `hb-${m.id}`,
      group: 'Machines',
      name: `${m.name}: heartbeat`,
      fact: 'under 5 s',
      target: m.name,
    });
    add({
      id: `ver-${m.id}`,
      group: 'Machines',
      name: `${m.name}: agent version`,
      fact: 'v0.1.28, current',
      target: m.name,
    });
    add({
      id: `logon-${m.id}`,
      group: 'Machines',
      name: `${m.name}: runner service sign-in`,
      fact: m.os === 'windows' ? 'service account valid' : 'not needed on this system',
      target: m.name,
    });
    add({
      id: `crash-${m.id}`,
      group: 'Machines',
      name: `${m.name}: crash files`,
      fact: 'none in 7 days',
      target: m.name,
    });
    add({
      id: `clock-${m.id}`,
      group: 'Machines',
      name: `${m.name}: clock`,
      fact: 'within 1 s',
      target: m.name,
    });
    if (m.os === 'linux' && m.arch !== 'arm64')
      add({
        id: `kvm-${m.id}`,
        group: 'Machines',
        name: `${m.name}: KVM available`,
        fact: '/dev/kvm present, user may use it',
        target: m.name,
      });
    if (m.os === 'macos')
      add({
        id: `vm-${m.id}`,
        group: 'Machines',
        name: `${m.name}: Tart VM limit`,
        fact: '2 of 2 VMs allowed (an Apple limit)',
        target: m.name,
      });
  }

  // Runners.
  add({
    id: 'reg',
    group: 'Runners',
    name: 'Every crsp runner is registered on GitHub',
    fact: '17 of 17',
  });
  add({
    id: 'listener',
    group: 'Runners',
    name: 'Runner listeners answer',
    fact: '17 of 17 under 2 s',
  });
  add({
    id: 'labels-ok',
    group: 'Runners',
    name: 'Runner labels match the workflows',
    fact: 'self-hosted, crsp-pool and the system labels on every runner',
  });
  add({
    id: 'version-gate',
    group: 'Runners',
    name: 'Runner program version',
    fact: '2.325.0 on every runner',
  });

  // Images and caches.
  add({
    id: 'base-image',
    group: 'Images and caches',
    name: 'Base image built',
    fact: 'Linux and macOS images up to date, built 4 Dec 07:40',
  });
  add({
    id: 'cache-hit',
    group: 'Images and caches',
    name: 'Cache hit rate',
    fact: '71% over 7 days',
  });
  add({
    id: 'registry',
    group: 'Images and caches',
    name: 'Image registry budget',
    fact: '38 GB of 60 GB',
  });
  add({
    id: 'vm-disk',
    group: 'Images and caches',
    name: 'Disk for VM images',
    fact: '212 GB free on Mac mini',
  });
  return out;
}

// The rows of Settings (LOOK130; owner decisions of 04 Dec 2026, D194): one definition for each setting, in the order
// of the list. A row has its group, its name, why it matters, what Save does, the form that changes it and how the
// list shows its value. Every word is in content.md "Settings rows words". There is no Update channel row.
import type { ReactNode } from 'react';
import { unwrap, useClient } from '../../api/api';
import { useLifecycle } from '../../api/lifecycle';
import { useLoad } from '../../api/hooks';
import { useLook } from '../../shell/lookPreferences';
import { Cluster, LAYOUT_WORDS, LinkButton, Section, Stack, Text } from '@crsp/ui';
import { NIGHT_FROM, NIGHT_UNTIL, lw } from '@crsp/ui/lifecycle';
import {
  AppKeySettings,
  BackupsSettings,
  LookPageSettings,
  UsersSettings,
} from './Settings';
import { BudgetsSettings } from './Budgets';
import { CliTokensSettings } from './CliTokens';
import { ConfigExportSettings } from './AuditLog';
import { ConfigAsCodeSettings } from './ConfigAsCode';
import { InsightsUpdateSettings } from './InsightsUpdate';
import { SavingsRatesSettings } from '../savings/SavingsRates';
import { MetricsSettings } from './MetricsSettings';
import { NetworkSettings } from './ListenAddress';
import { NotificationsSettings } from './Notifications';
import { OverflowSettings } from './Overflow';
import { PublicRepositoriesSettings } from './PublicRepositoriesSettings';
import {
  JobTimeoutSetting,
  PoolShareSetting,
  QueueOrderSetting,
  RetentionSetting,
  updateChoiceOf,
  queueChoiceOf,
} from './SettingFields';
import { SignInLengthSettings } from './SignInLength';
import { TrayLinksSettings } from './TrayLinks';
import { WebhooksSettings } from './Webhooks';
import { later } from '../lazy';

const UpdatesSettings = later(
  () => import('./UpdatesLifecycle').then((m) => m.UpdatesSettings),
  { loading: 'Loading the update status' },
);

/** The installers page is a wizard of its own (Import agent installers): the setting's page links to it. */
function AgentInstallersBody() {
  return (
    <Section title="Agent installers">
      <Stack>
        <Text>The installers a new machine downloads from this controller.</Text>
        <Cluster>
          <LinkButton to="/settings/updates/agent-installers/import">
            Import agent installers
          </LinkButton>
        </Cluster>
      </Stack>
    </Section>
  );
}

export type SettingGroup = 'Pool' | 'You' | 'System' | 'Advanced';
export const GROUPS: readonly SettingGroup[] = ['Pool', 'You', 'System', 'Advanced'];

/** What the list shows, by key: the value form of each row (content.md). */
export type Values = Record<string, string>;

export interface SettingRow {
  key: string;
  /** The id of the page's section, for an address with a # and for the tests. */
  anchor: string;
  group: SettingGroup;
  name: string;
  why: string;
  effect: string;
  /** The end word of the row: Change for a value, Open for a page without one value. */
  aside: 'Change' | 'Open';
  /** The value form when no value could be read. */
  fallback: string;
  /** The form of the page; `reload` re-reads the list values after a save. */
  form: (reload: () => void) => ReactNode;
  /** Where the row opens when it is not `/settings/<key>`: Cloud overflow lives in Setup > Shared services. */
  to?: string;
  /** Every choice saves at once (Look): the page shows no Save bar and no Change it frame (CRSP658). */
  savesAtOnce?: boolean;
}

export const SETTING_ROWS: readonly SettingRow[] = [
  {
    key: 'memory',
    anchor: 'pool-memory',
    group: 'Pool',
    name: 'Memory jobs may use',
    why: "The share of each machine's memory that CI jobs may fill. At the limit, new jobs wait for a job to end.",
    effect: 'New jobs start only while a machine is under this share.',
    aside: 'Change',
    fallback: 'Open to see',
    form: (r) => <PoolShareSetting which="memory" onSaved={r} />,
  },
  {
    key: 'cpu',
    anchor: 'pool-cpu',
    group: 'Pool',
    name: 'CPU jobs may use',
    why: "The share of each machine's processor that CI jobs may use. At the limit, new jobs wait.",
    effect: 'Takes effect for the next job that starts; jobs already running keep going.',
    aside: 'Change',
    fallback: 'Open to see',
    form: (r) => <PoolShareSetting which="cpu" onSaved={r} />,
  },
  {
    key: 'public',
    anchor: 'public-repositories',
    group: 'Pool',
    name: 'Public repositories',
    why: 'Code from strangers can run on your machines in a public repository. The pool serves private repositories only unless you turn this on.',
    effect: 'Public repositories may or may not send jobs to the pool.',
    aside: 'Change',
    fallback: 'Off',
    form: () => <PublicRepositoriesSettings />,
  },
  {
    key: 'look',
    anchor: 'appearance',
    group: 'You',
    name: 'Look',
    why: 'The colours of this console on this computer.',
    effect: 'The console changes at once for you only.',
    aside: 'Change',
    fallback: 'Radar, dark',
    form: () => <LookPageSettings />,
    savesAtOnce: true,
  },
  {
    key: 'sign-in',
    anchor: 'sign-in',
    group: 'You',
    name: 'Stay signed in',
    why: 'How long this browser stays signed in before crsp asks for your sign-in again.',
    effect: 'Applies from your next sign-in.',
    aside: 'Change',
    fallback: 'Open to see',
    form: () => <SignInLengthSettings />,
  },
  {
    key: 'updates',
    anchor: 'updates',
    group: 'System',
    name: 'Update window',
    why: 'When crsp installs a new version. It waits for running jobs to end first.',
    effect: 'The next version installs inside this window.',
    aside: 'Change',
    fallback: 'Open to see',
    form: () => <UpdatesSettings />,
  },
  {
    key: 'notices',
    anchor: 'notifications',
    group: 'System',
    name: 'Notices',
    why: 'Where a failed job or an offline machine is told to you.',
    effect: 'Notices go to the place you pick.',
    aside: 'Change',
    fallback: 'Open to see',
    form: () => <NotificationsSettings />,
  },
  {
    key: 'history',
    anchor: 'retention',
    group: 'System',
    name: 'Keep job history',
    why: 'How many days of finished jobs crsp keeps. Older jobs are removed; Analytics cannot reach back further.',
    effect: 'Jobs older than this are removed in the next nightly clean-up.',
    aside: 'Change',
    fallback: 'Open to see',
    form: (r) => (
      <Stack gap="section">
        <RetentionSetting which="history" onSaved={r} />
        <div id="insights-update">
          <InsightsUpdateSettings />
        </div>
      </Stack>
    ),
  },
  {
    key: 'users',
    anchor: 'users',
    group: 'System',
    name: 'Users',
    why: 'Who may open this console. One person per line, a GitHub login each.',
    effect: 'Only these people can sign in.',
    aside: 'Change',
    fallback: 'Open to see',
    form: () => <UsersSettings />,
  },
  {
    key: 'signin-address',
    anchor: 'network',
    group: 'System',
    name: 'Sign-in address',
    why: 'The address people type to open this console from outside this network.',
    effect: 'The sign-in link and the tray links use the new address.',
    aside: 'Change',
    fallback: 'Not set',
    form: () => <NetworkSettings />,
  },
  {
    key: 'backups',
    anchor: 'backups',
    group: 'System',
    name: 'Backups',
    why: "A copy of crsp's own data, kept so a machine can be rebuilt. Back up now makes one at once.",
    effect: 'The next daily backup keeps this many copies.',
    aside: 'Open',
    fallback: 'No backup yet',
    form: () => <BackupsSettings />,
  },
  {
    key: 'export',
    anchor: 'config-export',
    group: 'System',
    name: 'Config export',
    why: "The pool's settings as one file, to keep or to set up another controller. It holds no secrets.",
    effect: 'Nothing changes; the file is made when you press Export.',
    aside: 'Open',
    fallback: 'Export',
    form: () => (
      <Stack gap="section">
        <ConfigExportSettings />
        <div id="config-as-code">
          <ConfigAsCodeSettings />
        </div>
      </Stack>
    ),
  },
  {
    key: 'agent-installers',
    anchor: 'agent-installers',
    group: 'System',
    name: 'Agent installers',
    why: 'The installers a new machine downloads from this controller.',
    effect: 'New machines get the installers you chose.',
    aside: 'Open',
    fallback: 'Open to see',
    form: () => <AgentInstallersBody />,
  },
  {
    key: 'timeout',
    anchor: 'job-timeout',
    group: 'Advanced',
    name: 'Job timeout',
    why: 'A job that runs longer than this is stopped, so a stuck job cannot hold a slot for ever.',
    effect: 'Applies to jobs that start after you save.',
    aside: 'Change',
    fallback: 'Open to see',
    form: (r) => <JobTimeoutSetting onSaved={r} />,
  },
  {
    key: 'logs',
    anchor: 'log-retention',
    group: 'Advanced',
    name: 'Log retention',
    why: 'How long the full log of a job is kept. The summary line stays as long as the job history.',
    effect: 'Older logs are removed in the next clean-up.',
    aside: 'Change',
    fallback: 'Open to see',
    form: (r) => <RetentionSetting which="logs" onSaved={r} />,
  },
  {
    key: 'order',
    anchor: 'queue-order',
    group: 'Advanced',
    name: 'Queue order',
    why: 'Which waiting job gets the next free slot when several wait.',
    effect: 'Applies to the jobs that wait from now on.',
    aside: 'Change',
    fallback: 'Oldest first',
    form: (r) => <QueueOrderSetting shortest onSaved={r} />,
  },
  {
    key: 'cloud',
    anchor: 'overflow',
    group: 'Advanced',
    name: 'Cloud overflow',
    why: 'When a job waits very long, crsp can let GitHub-hosted runners take it (this costs money per minute). Off keeps every job on your machines.',
    effect: 'Jobs that wait longer than this go to GitHub-hosted runners.',
    aside: 'Change',
    fallback: 'Off, never',
    to: '/setup/shared/cloud',
    form: () => <OverflowSettings />,
  },
  {
    key: 'port',
    anchor: 'network',
    group: 'Advanced',
    name: 'Network ports',
    why: 'The port this console listens on. The machines connect to the agent port, 8444, set in the installer.',
    effect: 'The console restarts on the new port; the address in your browser changes.',
    aside: 'Change',
    fallback: 'Open to see',
    form: () => <NetworkSettings />,
  },
  {
    key: 'budgets',
    anchor: 'budgets',
    group: 'Advanced',
    name: 'Budgets',
    why: 'The defaults a new machine starts with: how many jobs run at once and the longest a job waits for a slot.',
    effect:
      'Applies to machines added after you save; a machine keeps its own on its page.',
    aside: 'Change',
    fallback: 'Open to see',
    form: () => (
      <Stack gap="section">
        <BudgetsSettings />
        <div id="savings-rates">
          <SavingsRatesSettings />
        </div>
      </Stack>
    ),
  },
  {
    key: 'cli-tokens',
    anchor: 'cli-tokens',
    group: 'Advanced',
    name: 'CLI tokens',
    why: 'The tokens the crsp command line uses to sign in. Each has a name and an end date.',
    effect: 'A new token is shown once; a revoked token stops working at once.',
    aside: 'Open',
    fallback: 'Open to see',
    form: (r) => <CliTokensSettings onChanged={r} />,
  },
  {
    key: 'tray-links',
    anchor: 'tray-links',
    group: 'Advanced',
    name: 'Tray links',
    why: 'The trays that may open this console as a user.',
    effect: 'An unlinked tray can no longer run actions.',
    aside: 'Open',
    fallback: 'Open to see',
    form: () => <TrayLinksSettings />,
  },
  {
    key: 'webhooks',
    anchor: 'webhooks',
    group: 'Advanced',
    name: 'Webhooks',
    why: 'How GitHub tells crsp about a job the moment it is queued. Without it crsp asks GitHub every 15 seconds.',
    effect: 'The webhook is changed at GitHub and tested first.',
    aside: 'Change',
    fallback: 'Open to see',
    form: () => <WebhooksSettings />,
  },
  {
    key: 'app-key',
    anchor: 'github-app',
    group: 'Advanced',
    name: 'GitHub App key',
    why: 'The private key of the crsp GitHub App. Replace it when GitHub gave you a new one.',
    effect: 'The old key stays in use until GitHub accepts the new one.',
    aside: 'Change',
    fallback: 'Open to see',
    form: () => <AppKeySettings />,
  },
  {
    key: 'metrics',
    anchor: 'metrics',
    group: 'Advanced',
    name: 'Metrics',
    why: 'Where Prometheus-style numbers of the pool can be read.',
    effect: 'The address starts or stops answering.',
    aside: 'Change',
    fallback: 'Open to see',
    form: () => <MetricsSettings />,
  },
];

export const rowOf = (key: string): SettingRow | undefined =>
  SETTING_ROWS.find((r) => r.key === key);

const days = (n: number | undefined, fallback: string) =>
  n === undefined ? fallback : `${n} days`;
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
/** The Look row and the page's Now say the same words: the layout's name and the mode (CRSP658). */
export const lookLine = (slug: string, mode: string) =>
  `${LAYOUT_WORDS[slug]?.name ?? cap(slug)}, ${mode}`;

/** The agent port is fixed in the installer (the Network ports row says so). */
const AGENT_PORT = 8444;
const portOf = (addr: string) => addr.slice(addr.lastIndexOf(':') + 1);
/** The host of a listen address when it is one people can reach from outside; loopback and wildcard say nothing. */
const hostOf = (addr: string): string => {
  const host = addr.slice(0, addr.lastIndexOf(':'));
  return ['', '127.0.0.1', 'localhost', '0.0.0.0', '[::]', '[::1]'].includes(host)
    ? ''
    : host;
};
const NOTICE_WORDS: Record<string, string> = {
  desktop: 'Tray icon',
  email: 'email',
  webhook: 'webhook',
};
/** Where notices go, in the prototype's words: "Tray icon", "Tray icon and email", "Nowhere (I look here)". */
const noticesLine = (kinds: readonly string[]): string => {
  if (kinds.length === 0) return 'Nowhere (I look here)';
  const words = ['desktop', 'email', 'webhook']
    .filter((k) => kinds.includes(k))
    .map((k) => NOTICE_WORDS[k] ?? k);
  return words.length > 1
    ? `${words.slice(0, -1).join(', ')} and ${words[words.length - 1]}`
    : (words[0] ?? 'Nowhere (I look here)');
};

/** The value form of every row, read from the API that owns each; a value that could not be read keeps its fallback. */
export function useSettingValues(): { values: Values; reload: () => void } {
  const client = useClient();
  const lifecycle = useLifecycle();
  const look = useLook();
  const { result, reload } = useLoad(async () => {
    const [
      pool,
      queue,
      settings,
      signIn,
      status,
      pub,
      backups,
      tokens,
      trays,
      metrics,
      timers,
      users,
      audit,
      channels,
      listen,
      webhook,
      setup,
    ] = await Promise.allSettled([
      unwrap(client.GET('/api/v1/settings/pool')),
      unwrap(client.GET('/api/v1/settings/queue')),
      unwrap(client.GET('/api/v1/settings')),
      unwrap(client.GET('/api/v1/settings/sign-in')),
      lifecycle.status(),
      unwrap(client.GET('/api/v1/settings/public-repositories')),
      unwrap(client.GET('/api/v1/backups')),
      unwrap(client.GET('/api/v1/auth/cli/tokens')),
      unwrap(client.GET('/api/v1/auth/tray-links')),
      unwrap(client.GET('/api/v1/settings/metrics')),
      unwrap(client.GET('/api/v1/timer-settings')),
      unwrap(client.GET('/api/v1/users')),
      unwrap(
        client.GET('/api/v1/audit', { params: { query: { limit: 1, kind: 'person' } } }),
      ),
      unwrap(client.GET('/api/v1/notification-channels')),
      unwrap(client.GET('/api/v1/settings/listen-address')),
      unwrap(client.GET('/api/v1/app/webhook')),
      unwrap(client.GET('/api/v1/setup')),
    ]);
    const v: Values = {};
    const ok = <T,>(r: PromiseSettledResult<T>) =>
      r.status === 'fulfilled' ? r.value : undefined;
    const p = ok(pool);
    if (p) {
      v['memory'] = `${p.budget_memory_pct}% of each machine`;
      v['cpu'] = `${p.budget_cpu_pct}% of each machine`;
      v['budgets'] =
        `Job slots ${p.default_job_slots}, longest wait ${ok(queue)?.no_runner_wait_minutes ?? '?'} min`;
    }
    const q = ok(queue);
    if (q) {
      const c = queueChoiceOf(q);
      v['order'] =
        c === 'short' ? 'Shortest first' : c === 'fair' ? 'Fair share' : 'Oldest first';
    }
    const s = ok(settings);
    if (s) {
      v['history'] = `${days(s.retention_job_history_days, '90 days')}, backup daily`;
      v['logs'] = days(s.retention_logs_days, '14 days');
    }
    const si = ok(signIn);
    if (si) {
      const h = si.idle_minutes / 60;
      v['sign-in'] =
        h >= 48 ? `${Math.round(h / 24)} days` : `${Math.round(h * 100) / 100} hours`;
    }
    const st = ok(status);
    if (st) {
      const c = updateChoiceOf(st);
      v['updates'] =
        c === 'night'
          ? lw('policy.night', {
              from: st.window?.start ?? NIGHT_FROM,
              until: st.window?.end ?? NIGHT_UNTIL,
            })
          : c === 'idle'
            ? lw('policy.idle')
            : lw('policy.manual');
    }
    const pr = ok(pub);
    if (pr) v['public'] = pr.enabled ? 'On' : 'Off';
    const b = ok(backups);
    if (b)
      v['backups'] = b.items[0]
        ? `Last backup ${b.items[0].created_at.slice(0, 16).replace('T', ' ')}`
        : 'No backup yet';
    const tk = ok(tokens);
    if (tk) v['cli-tokens'] = `${tk.items.filter((t) => !t.revoked_at).length} tokens`;
    const tl = ok(trays);
    if (tl) v['tray-links'] = `${tl.items.length} trays linked`;
    const m = ok(metrics);
    if (m) v['metrics'] = m.running ? `On, ${m.address ?? ''}`.trim() : 'Off';
    const t = ok(timers);
    if (t) v['timeout'] = `${t.job_minutes} minutes`;
    const u = ok(users);
    if (u) {
      const admins = u.items.filter((x) => x.role !== 'viewer');
      v['users'] =
        `${admins.length} admin${admins.length === 1 ? '' : 's'}: ${admins.map((x) => x.login).join(', ')}`;
    }
    // The last change is a person's, said as the audit sentence (settings6.tsx: the first `person` entry).
    const last = ok(audit)?.items.find((x) => x.kind === 'person');
    if (last) v['last-change'] = last.sentence;
    const ch = ok(channels);
    if (ch)
      v['notices'] = noticesLine(ch.items.filter((c) => c.enabled).map((c) => c.kind));
    if (s && s.overflow_after_minutes !== undefined)
      v['cloud'] =
        s.overflow_after_minutes > 0
          ? `After ${s.overflow_after_minutes} minutes of waiting`
          : 'Off, never';
    const l = ok(listen);
    if (l) {
      v['port'] = `Console ${portOf(l.running)}, agents ${AGENT_PORT}`;
      const chosen = hostOf(l.stored || l.running);
      if (chosen) v['signin-address'] = chosen;
    }
    const w = ok(webhook);
    if (w)
      v['webhooks'] =
        w.state === 'off'
          ? 'Off, crsp asks GitHub every 15 seconds'
          : `${w.state === 'failing' ? 'Failing' : 'On'}${w.address ? `, ${w.address}` : ''}`;
    const app = ok(setup)?.app;
    if (app) v['app-key'] = `App ${app.slug}, key in use`;
    return v;
  }, []);
  const values: Values = {
    look: lookLine(look.layout.slug, look.mode),
    ...(result.state === 'ready' ? result.data : {}),
  };
  return { values, reload };
}

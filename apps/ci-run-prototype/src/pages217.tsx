// LOOK217 part B: the GitHub App, Images and Cloud connectors pages under Setup > Shared services, in the pattern of the
// Image registry page: one live status line, a Message for what needs the owner (each with its one action), tabs where
// they apply, and in each tab a Table (row detail, row action), SettingRows for every changeable option and FactGrid for
// read-only facts. Shared parts only. Specs: github-integration R5.6 to R5.126, registry IMG1 and IMG3, caches,
// aws-overflow.
import { useState } from 'react';
import {
  Button,
  Dialog,
  FactGrid,
  Message,
  NumberField,
  Page,
  PageHeader,
  Pane,
  RowDetail,
  SelectField,
  SettingRow,
  SettingRows,
  Status,
  Switch,
  Table,
  Tabs,
  TextField,
  TextLink,
  type Column,
  type StatusKind,
} from '@crsp/ui';
import { clock, repoShort } from './data';
import { allRepos, problemsOn, repoIsOff, usePoolProblems } from './elements9';
import { repositoryPath } from './places';
import { ProblemsPane } from './doctor214';
import { Live } from './pages5';
import { SETTING_DEFS, runFix, saveSetting, useStore, type Store } from './store';
import { useSim } from './sim';
import {
  ImagesTab,
  MirrorTab,
  RetentionTab,
  ScansTab,
  SettingsTab,
  registryNeeds,
  useServiceCrumbs,
  useTab,
} from './services217';
import { pullNow, useRegistry } from './registry217';
import { gb, imageRows, imagesSummary } from './images218';
import {
  CACHE_BUDGET_DEFAULT,
  CLOUD_DEFAULTS,
  GH_DEFAULTS,
  GH_EMPTY,
  HOSTED_PER_MIN,
  PROFILES,
  VIEWER,
  addPerson,
  buildAgain,
  cacheUsedGb,
  deliveries,
  grantPerm,
  importDownload,
  rateUsed,
  removePerson,
  revokeToken,
  rotateKey,
  sentNow,
  setCacheBudget,
  setGh,
  setPolling,
  setNever,
  setProfileFor,
  setRule,
  stepNow,
  switchToWebhooks,
  useServices,
  wipeCache,
  type Build,
  type Cache,
  type Delivery,
  type Download,
  type Perm,
  type Person,
  type Profile,
  type Result,
  type Sent,
  type SvcStore,
  type Token,
} from './services217data';
import { REGISTRY_WORDS as R, SERVICES_B_WORDS as W, SERVICE_WORDS as S } from './words';

const lock = { disabled: VIEWER, reason: S.viewer } as const;
const locked = VIEWER ? S.viewer : undefined;
const usd = (n: number) => `$${n.toFixed(2)}`;
const num = (n: number) => n.toLocaleString('en-US');
const dur = (secs: number) =>
  secs < 60
    ? `${secs}s`
    : `${Math.floor(secs / 60)}m${secs % 60 ? ` ${secs % 60}s` : ''}`;
const pct = (a: number, b: number) =>
  a + b ? `${Math.round((a / (a + b)) * 100)}%` : '—';

/** One Message with the one action that fixes it. */
function Need({
  tone = 'problem',
  text,
  label,
  busy,
  busyLabel,
  onPress,
}: {
  tone?: 'problem' | 'needs-you';
  text: string;
  label: string;
  busy: boolean;
  busyLabel: string;
  onPress: () => void;
}) {
  return (
    <Message
      tone={tone}
      action={
        <Button busy={busy} busyLabel={busyLabel} {...lock} onPress={onPress}>
          {label}
        </Button>
      }
    >
      {text}
    </Message>
  );
}

// ---------------------------------------------------------------------------------------------------------------
// Setting rows (every changeable option, with its default)

function SwitchRow({
  label,
  on,
  def,
  onChange,
}: {
  label: string;
  on: boolean;
  def: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <SettingRow
      name={label}
      control={
        <Switch label={label} on={on} disabledReason={locked} onChange={onChange} />
      }
      scope={W.defaultScope}
      defaultText={def ? W.on : W.off}
      same={on === def}
      onUseDefault={() => onChange(def)}
    />
  );
}
function NumRow({
  label,
  unit,
  value,
  def,
  min,
  max,
  onChange,
}: {
  label: string;
  unit: string;
  value: number;
  def: number;
  min: number;
  max: number;
  onChange: (n: number) => void;
}) {
  return (
    <SettingRow
      name={label}
      control={
        <NumberField
          label={label}
          value={value}
          unit={unit}
          min={min}
          max={max}
          onChange={onChange}
        />
      }
      scope={W.defaultScope}
      defaultText={`${def} ${unit}`}
      same={value === def}
      onUseDefault={() => onChange(def)}
    />
  );
}
function PickRow({
  label,
  value,
  def,
  defText,
  choices,
  onChange,
}: {
  label: string;
  value: string;
  def: string;
  defText: string;
  choices: readonly { value: string; label: string }[];
  onChange: (v: string) => void;
}) {
  return (
    <SettingRow
      name={label}
      control={
        <SelectField label={label} value={value} choices={choices} onChange={onChange} />
      }
      scope={W.defaultScope}
      defaultText={defText}
      same={value === def}
      onUseDefault={() => onChange(def)}
    />
  );
}

// ===============================================================================================================
// GitHub App

const GH_TABS = [
  'repositories',
  'webhooks',
  'permissions',
  'people',
  'settings',
] as const;
type GhTab = (typeof GH_TABS)[number];
const GH_TAB_LABEL: Record<GhTab, string> = {
  repositories: W.tabRepositories,
  webhooks: W.tabWebhooks,
  permissions: W.tabPermissions,
  people: W.tabPeople,
  settings: W.tabSettings,
};
const RESULT_KIND: Record<Result, StatusKind> = {
  ok: 'ok',
  failed: 'failed',
  missed: 'waiting',
};

/** D347: what the App knows of one repository. Read-only: pool on/off and its rules live on the repository's page. */
interface RepoRow {
  repo: string;
  /** The App is installed on the repository (all repositories of luis-mc). */
  sees: boolean;
  /** The App's permissions this repository lacks, from the one problem list (Doctor, the repository page). */
  lacks: string[];
  result: Result;
  fails: number;
  ago: string;
  vars: boolean;
}

export function GithubAppScreen() {
  useServiceCrumbs(W.githubTitle);
  const s = useStore();
  const v = useServices();
  const { t } = useSim();
  const [tab, setTab] = useTab(GH_TABS);
  const pool = usePoolProblems().filter((p) => p.at?.some((x) => x.kind === 'pool'));
  const repos = GH_EMPTY ? [] : allRepos(s);
  const down = pool.some((p) => p.id === 'webhook') || (v.polling && !s.fixed.webhook);
  const ownHook = down && !pool.some((p) => p.id === 'webhook');
  const missing = v.perms.filter((p) => !p.granted);
  const word = down || missing.length ? W.needsYou : W.working;
  return (
    <Page>
      <PageHeader title={W.githubTitle} />
      <Live
        text={`${word} · ${W.installedOn} luis-mc · ${repos.length} ${W.repositories} · ${W.webhook} ${down ? W.notAnswered : W.answers} · ${W.rate} ${num(rateUsed(t))} ${W.of} 5,000 ${W.thisHour} (${clock(t)})`}
      />
      <ProblemsPane problems={pool} />
      {ownHook ? (
        <Need
          tone="needs-you"
          text={W.hookDown}
          label={W.sendTest}
          busy={Boolean(s.busy.webhook)}
          busyLabel={W.sending}
          onPress={() =>
            runFix('webhook', 1800, {
              kind: 'person',
              who: 'luis-mc',
              text: 'luis-mc redelivered the last 2 webhook events; GitHub answered 200.',
              code: 'github.redeliver count=2 actor=luis-mc',
            })
          }
        />
      ) : null}
      {missing.map((p) => (
        <Need
          key={p.id}
          text={`${p.name} (${p.access}) ${W.isMissing}. ${p.use}: ${W.blocked}`}
          label={W.grant}
          busy={Boolean(v.busy[`grant-${p.id}`])}
          busyLabel={W.granting}
          onPress={() => grantPerm(p.id)}
        />
      ))}
      {GH_EMPTY ? <Message tone="note">{W.noRepos}</Message> : null}
      <Tabs
        label={`${W.githubTitle} ${S.tabs}`}
        tabs={GH_TABS.map((id) => ({ id, label: GH_TAB_LABEL[id] }))}
        current={tab}
        onChange={setTab}
      />
      {tab === 'repositories' ? (
        <RepositoriesTab s={s} v={v} repos={repos} down={down} />
      ) : null}
      {tab === 'webhooks' ? <WebhooksTab v={v} repos={repos} down={down} t={t} /> : null}
      {tab === 'permissions' ? <PermissionsTab v={v} /> : null}
      {tab === 'people' ? <PeopleTab v={v} /> : null}
      {tab === 'settings' ? <GhSettingsTab s={s} v={v} t={t} /> : null}
    </Page>
  );
}

function RepositoriesTab({
  s,
  v,
  repos,
  down,
}: {
  s: Store;
  v: SvcStore;
  repos: readonly string[];
  down: boolean;
}) {
  // One source (D347): a repository's state here is the state of the problem list and the pool store that Setup >
  // Repositories and Doctor read, so padevia shows the same missing permission on every page.
  const problems = usePoolProblems();
  const varsOk = v.perms.find((p) => p.id === 'variables')?.granted ?? true;
  const rows: RepoRow[] = repos.map((repo, i) => {
    const bad = down ? i % 3 : 0;
    const lacks = problemsOn(problems, { kind: 'repo', repo })
      .filter((p) => p.id.startsWith('perm-'))
      .map(() => W.actionsRead);
    return {
      repo,
      sees: true,
      lacks,
      result: bad === 1 ? 'failed' : bad === 2 ? 'missed' : 'ok',
      fails: bad === 1 ? 3 : bad === 2 ? 1 : 0,
      ago: down && bad ? '3 h ago' : `${((i * 3) % 14) + 1} min ago`,
      vars: !repoIsOff(repo, s) && varsOk && !lacks.length,
    };
  });
  const cols: Column<RepoRow>[] = [
    {
      id: 'r',
      header: W.repository,
      grow: 3,
      cell: (r) => <TextLink to={repositoryPath(r.repo)}>{repoShort(r.repo)}</TextLink>,
      title: (r) => r.repo,
      sort: (r) => r.repo,
      line: 1,
    },
    {
      id: 'a',
      header: W.appSees,
      cell: (r) => (
        <Status kind={r.sees ? 'ok' : 'failed'} word={r.sees ? W.yes : W.no} />
      ),
      sort: (r) => Number(r.sees),
      line: 2,
    },
    {
      id: 'p',
      header: W.permissions,
      cell: (r) =>
        r.lacks.length ? (
          <Status kind="failed" word={`${W.missing}: ${r.lacks.join(', ')}`} />
        ) : (
          <Status kind="ok" word={W.permsOkShort} />
        ),
      sort: (r) => r.lacks.length,
      line: 1,
      wrap: true,
    },
    {
      id: 'w',
      header: W.lastDelivery,
      cell: (r) => (
        <>
          <Status
            kind={RESULT_KIND[r.result]}
            word={r.fails > 1 ? `${r.result} ×${r.fails}` : r.result}
          />{' '}
          {r.ago}
        </>
      ),
      sort: (r) => r.result,
      line: 2,
    },
    {
      id: 'v',
      header: W.variables,
      cell: (r) => <Status kind={r.vars ? 'ok' : 'off'} word={r.vars ? W.yes : W.no} />,
      sort: (r) => Number(r.vars),
      secondary: true,
    },
  ];
  if (!rows.length) return <p className="p-empty">{W.noRepos}</p>;
  return (
    <>
      <p className="p-fold-line">{W.reposReadOnly}</p>
      <Table
        caption={W.tabRepositories}
        columns={cols}
        rows={rows}
        rowKey={(r) => r.repo}
        fold="lines"
      />
    </>
  );
}

function WebhooksTab({
  v,
  repos,
  down,
  t,
}: {
  v: SvcStore;
  repos: readonly string[];
  down: boolean;
  t: number;
}) {
  const rows = deliveries(t, repos, down);
  const cols: Column<Delivery>[] = [
    { id: 't', header: W.time, cell: (d) => clock(d.at), sort: (d) => d.at, line: 1 },
    { id: 'e', header: W.event, cell: (d) => <code>{d.event}</code>, line: 1 },
    {
      id: 'r',
      header: W.repository,
      grow: 2,
      cell: (d) => repoShort(d.repo),
      title: (d) => d.repo,
      line: 2,
    },
    {
      id: 's',
      header: W.result,
      cell: (d) => <Status kind={RESULT_KIND[d.result]} word={d.result} />,
      sort: (d) => d.result,
      line: 2,
    },
    {
      id: 'm',
      header: W.ms,
      cell: (d) => (d.ms === null ? '—' : `${d.ms} ms`),
      sort: (d) => d.ms ?? 1e9,
      line: 2,
    },
  ];
  const mins = Math.floor((((t % 300) + 300) % 300) / 60);
  return (
    <>
      <FactGrid
        dense
        items={[
          { name: W.mode, value: down ? W.polling : W.webhooks },
          { name: W.reconcile, value: `${W.every5} (${mins} min ${W.ago})` },
          {
            name: W.failuresRow,
            value: String(down ? Math.min(rows.length, 3) : 0),
          },
          {
            name: W.lastOk,
            value: down ? '3 h ago' : rows[0] ? `${clock(rows[0].at)}` : W.never,
          },
        ]}
      />
      <span>
        <Button
          kind="default"
          busy={Boolean(v.busy.webhooks)}
          busyLabel={W.switching}
          disabled={VIEWER || !down}
          reason={VIEWER ? S.viewer : W.alreadyHooks}
          onPress={switchToWebhooks}
        >
          {W.switchBack}
        </Button>
      </span>
      {rows.length ? (
        <Table
          caption={W.tabWebhooks}
          columns={cols}
          rows={rows}
          rowKey={(d) => d.id}
          fold="lines"
        />
      ) : (
        <p className="p-empty">{W.noDeliveries}</p>
      )}
    </>
  );
}

function PermissionsTab({ v }: { v: SvcStore }) {
  const cols: Column<Perm>[] = [
    { id: 'l', header: W.level, cell: (p) => p.level, line: 2 },
    { id: 'n', header: W.permission, cell: (p) => p.name, sort: (p) => p.name, line: 1 },
    { id: 'a', header: W.access, cell: (p) => p.access, line: 2 },
    { id: 'u', header: W.usedFor, grow: 3, cell: (p) => p.use, secondary: true },
    {
      id: 's',
      header: W.state,
      cell: (p) => (
        <Status
          kind={p.granted ? 'ok' : 'failed'}
          word={p.granted ? W.granted : W.missing}
        />
      ),
      sort: (p) => Number(p.granted),
      line: 1,
    },
  ];
  return (
    <Table
      caption={W.tabPermissions}
      columns={cols}
      rows={v.perms}
      rowKey={(p) => p.id}
      fold="lines"
      action={{
        label: W.grant,
        name: (p) => p.name,
        press: (p) =>
          p.granted
            ? null
            : {
                onPress: () => grantPerm(p.id),
                busy: Boolean(v.busy[`grant-${p.id}`]),
                busyLabel: W.granting,
                ...lock,
              },
      }}
    />
  );
}

function AddPerson({ v }: { v: SvcStore }) {
  const [login, setLogin] = useState('');
  const [role, setRole] = useState<'admin' | 'viewer'>('viewer');
  const taken = v.people.some((p) => p.login === login.trim());
  return (
    <Pane title={W.addPerson}>
      <TextField
        label={W.login}
        value={login}
        onChange={setLogin}
        width="short"
        readOnly={VIEWER}
      />
      <SelectField
        label={W.role}
        value={role}
        choices={[
          { value: 'viewer', label: W.viewerRole },
          { value: 'admin', label: W.adminRole },
        ]}
        onChange={(x) => setRole(x === 'admin' ? 'admin' : 'viewer')}
      />
      <span>
        <Button
          busy={Boolean(v.busy['add-person'])}
          busyLabel={W.adding}
          disabled={VIEWER || !login.trim() || taken}
          reason={VIEWER ? S.viewer : taken ? W.alreadyAllowed : W.typeLogin}
          reasonQuiet={!VIEWER && !taken}
          onPress={() => {
            addPerson(login, role);
            setLogin('');
          }}
        >
          {W.add}
        </Button>
      </span>
    </Pane>
  );
}

function PeopleTab({ v }: { v: SvcStore }) {
  const people: Column<Person>[] = [
    { id: 'l', header: W.login, cell: (p) => p.login, sort: (p) => p.login, line: 1 },
    { id: 'r', header: W.role, cell: (p) => p.role, sort: (p) => p.role, line: 1 },
    { id: 'a', header: W.added, cell: (p) => p.added, line: 2 },
    { id: 's', header: W.lastSeen, cell: (p) => p.seen, line: 2 },
  ];
  const tokens: Column<Token>[] = [
    { id: 'l', header: W.login, cell: (x) => x.login, line: 1 },
    { id: 'r', header: W.role, cell: (x) => x.role, line: 1 },
    { id: 'm', header: W.made, cell: (x) => x.made, line: 2 },
    { id: 'e', header: W.expires, cell: (x) => x.expires, line: 2 },
  ];
  return (
    <>
      <Table
        caption={W.allowedUsers}
        title={W.allowedUsers}
        columns={people}
        rows={v.people}
        rowKey={(p) => p.login}
        fold="lines"
        action={{
          label: W.remove,
          name: (p) => p.login,
          press: (p) =>
            p.role === 'owner'
              ? null
              : {
                  kind: 'danger',
                  onPress: () => removePerson(p.login),
                  busy: Boolean(v.busy[`rm-${p.login}`]),
                  busyLabel: W.removing,
                  ...lock,
                },
        }}
      />
      <AddPerson v={v} />
      {v.tokens.length ? (
        <Table
          caption={W.cliTokens}
          title={W.cliTokens}
          columns={tokens}
          rows={v.tokens}
          rowKey={(x) => x.id}
          fold="lines"
          action={{
            label: W.revoke,
            name: (x) => `${x.login} ${x.made}`,
            press: (x) => ({
              kind: 'danger',
              onPress: () => revokeToken(x.id),
              busy: Boolean(v.busy[`tok-${x.id}`]),
              busyLabel: W.revoking,
              ...lock,
            }),
          }}
        />
      ) : (
        <Pane title={W.cliTokens} count={0}>
          <p className="p-empty">{W.noTokens}</p>
        </Pane>
      )}
    </>
  );
}

function GhSettingsTab({ s, v, t }: { s: Store; v: SvcStore; t: number }) {
  const [ask, setAsk] = useState(false);
  const g = v.gh;
  const checked = Math.floor((((t % 3600) + 3600) % 3600) / 60);
  return (
    <>
      <FactGrid
        dense
        items={[
          { name: W.appId, value: '1024817' },
          { name: W.keyRotated, value: v.rotated },
          { name: W.health, value: `${W.hourly}, ${W.last} ${checked} min ${W.ago}` },
          { name: W.poolName, value: s.poolName },
        ]}
      />
      <span>
        <Button
          busy={Boolean(v.busy.rotate)}
          busyLabel={W.rotating}
          {...lock}
          onPress={() => setAsk(true)}
        >
          {W.rotateKey}
        </Button>
      </span>
      {VIEWER ? (
        <FactGrid
          dense
          items={[
            { name: W.jobsArrive, value: v.polling ? W.polling : W.webhooks },
            { name: W.hostedFallback, value: g.hostedFallback ? W.on : W.off },
            { name: W.runsOnHow, value: g.runsOn === 'pr' ? W.byPr : W.byCopy },
          ]}
        />
      ) : (
        <SettingRows>
          <PickRow
            label={W.jobsArrive}
            value={v.polling ? 'polling' : 'webhooks'}
            def="webhooks"
            defText={W.webhooks}
            choices={[
              { value: 'webhooks', label: W.webhooks },
              { value: 'polling', label: W.polling },
            ]}
            onChange={(x) => setPolling(x === 'polling')}
          />
          <SwitchRow
            label={W.hostedFallback}
            on={g.hostedFallback}
            def={GH_DEFAULTS.hostedFallback}
            onChange={(x) => setGh('hostedFallback', x)}
          />
          <PickRow
            label={W.runsOnHow}
            value={g.runsOn}
            def={GH_DEFAULTS.runsOn}
            defText={W.byPr}
            choices={[
              { value: 'pr', label: W.byPr },
              { value: 'copy', label: W.byCopy },
            ]}
            onChange={(x) => setGh('runsOn', x === 'copy' ? 'copy' : 'pr')}
          />
        </SettingRows>
      )}
      {ask ? (
        <Dialog
          title={W.rotateQ}
          onClose={() => setAsk(false)}
          primary={{
            label: W.rotateKey,
            onPress: () => {
              setAsk(false);
              rotateKey();
            },
          }}
        >
          <FactGrid
            dense
            items={[
              { name: W.keyRotated, value: v.rotated },
              { name: W.afterRotate, value: W.rotateText },
            ]}
          />
        </Dialog>
      ) : null}
    </>
  );
}

// ===============================================================================================================
// Images

// D346: one Images page. The stored image versions (the registry) and their builds are one list; the registry's
// Mirror, Retention, Scans and Settings and the builds' Builds, Profiles and Caches are its tabs. Downloads (the
// offline packages) sit under Mirror: both are what crsp fetches from outside.
const IM_TABS = [
  'images',
  'builds',
  'profiles',
  'caches',
  'mirror',
  'retention',
  'scans',
  'settings',
] as const;
type ImTab = (typeof IM_TABS)[number];
const IM_TAB_LABEL: Record<ImTab, string> = {
  images: R.tabImages,
  builds: W.tabBuilds,
  profiles: W.tabProfiles,
  caches: W.tabCaches,
  mirror: R.tabMirror,
  retention: R.tabRetention,
  scans: R.tabScans,
  settings: R.tabSettings,
};
const BUILD_KIND: Record<Build['state'], StatusKind> = {
  done: 'ok',
  running: 'running',
  failed: 'failed',
};

export function ImagesScreen() {
  useServiceCrumbs(W.imagesTitle);
  const v = useServices();
  const r = useRegistry();
  const { t } = useSim();
  const [tab, setTab] = useTab(IM_TABS);
  const rows = imageRows(r, v, t);
  const sum = imagesSummary(r, v, t);
  const failed = v.builds.filter((b) => b.state === 'failed');
  const lead = registryNeeds(r);
  const word = r.busy.clean
    ? R.readOnly
    : failed.length || lead.length
      ? W.needsYou
      : W.working;
  const pull = pullNow(r, t);
  return (
    <Page>
      <PageHeader title={W.imagesTitle} />
      <Live
        text={`${word} · ${sum.ok} ${W.of} ${sum.all} ${W.imagesUpToDate} · ${W.registry} ${gb(sum.regUsed)} ${W.of} ${sum.regBudget} GB · ${W.caches} ${gb(sum.cacheUsed)} ${W.of} ${sum.cacheBudget} GB${sum.running ? ` · ${W.buildRunning}: ${sum.running.image} ${W.step.toLowerCase()} ${sum.running.step} ${W.of} ${sum.running.of}` : ''}${pull ? ` · ${W.pulling} ${pull.image.profile} ${W.to} ${pull.machine}, ${pull.done} ${W.of} ${pull.of} GB` : ''} (${clock(t)})`}
      />
      {failed.map((b) => (
        <Need
          key={b.id}
          text={`${W.buildFailed}: ${b.image}. ${b.why ?? ''}`}
          label={W.buildAgain}
          busy={Boolean(v.busy[`build-${b.id}`])}
          busyLabel={W.building}
          onPress={() => buildAgain(b.id)}
        />
      ))}
      {lead.map((n) => (
        <Message
          key={n.id}
          tone={n.tone}
          action={
            n.act && 'tab' in n.act ? (
              <Button
                onPress={() => setTab(n.act && 'tab' in n.act ? n.act.tab : 'images')}
              >
                {n.act.label}
              </Button>
            ) : n.act ? (
              <Button
                busy={Boolean(r.busy[n.act.busyKey])}
                busyLabel={n.act.busy}
                {...lock}
                onPress={n.act.on}
              >
                {n.act.label}
              </Button>
            ) : undefined
          }
        >
          {n.text}
        </Message>
      ))}
      <Tabs
        label={`${W.imagesTitle} ${S.tabs}`}
        tabs={IM_TABS.map((id) => ({ id, label: IM_TAB_LABEL[id] }))}
        current={tab}
        onChange={setTab}
      />
      {tab === 'images' ? <ImagesTab s={r} rows={rows} t={t} /> : null}
      {tab === 'builds' ? <BuildsTab v={v} t={t} /> : null}
      {tab === 'profiles' ? <ProfilesTab v={v} /> : null}
      {tab === 'caches' ? <CachesTab v={v} /> : null}
      {tab === 'mirror' ? (
        <>
          <MirrorTab s={r} />
          <DownloadsTab v={v} />
        </>
      ) : null}
      {tab === 'retention' ? <RetentionTab s={r} /> : null}
      {tab === 'scans' ? <ScansTab s={r} /> : null}
      {tab === 'settings' ? <SettingsTab s={r} /> : null}
    </Page>
  );
}

function BuildDetail({ b, v }: { b: Build; v: SvcStore }) {
  const failAt = b.at ?? 0;
  const stepState = (i: number) =>
    b.state === 'failed'
      ? i + 1 < failAt
        ? W.done
        : i + 1 === failAt
          ? W.failedWord
          : W.notRun
      : b.state === 'running'
        ? W.stepsLive
        : W.done;
  const steps = b.steps.map((name, i) => ({ name, state: stepState(i), n: i + 1 }));
  return (
    <RowDetail>
      <FactGrid
        dense
        items={[
          { name: W.image, value: b.image },
          { name: W.profile, value: b.profile },
          { name: W.machine, value: b.machine },
          { name: W.reason, value: <code>{b.reason}</code> },
          { name: W.failureClass, value: b.failure ? <code>{b.failure}</code> : W.none },
        ]}
      />
      <Table
        caption={`${W.steps}: ${b.image}`}
        columns={[
          { id: 'n', header: '#', cell: (x: (typeof steps)[number]) => String(x.n) },
          {
            id: 's',
            header: W.step,
            grow: 3,
            cell: (x: (typeof steps)[number]) => x.name,
          },
          { id: 'st', header: W.state, cell: (x: (typeof steps)[number]) => x.state },
        ]}
        rows={steps}
        rowKey={(x) => String(x.n)}
        compact
      />
      <Table
        caption={W.logTail}
        columns={[
          {
            id: 'l',
            header: W.logTail,
            grow: 3,
            cell: (x: { line: string }) => <code>{x.line}</code>,
          },
        ]}
        rows={b.tail.map((line, i) => ({ line, i }))}
        rowKey={(x) => String(x.i)}
        compact
      />
      {b.state === 'running' ? null : (
        <span>
          <Button
            busy={Boolean(v.busy[`build-${b.id}`])}
            busyLabel={W.building}
            {...lock}
            onPress={() => buildAgain(b.id)}
          >
            {W.buildAgain}
          </Button>
        </span>
      )}
    </RowDetail>
  );
}

function BuildsTab({ v, t }: { v: SvcStore; t: number }) {
  const live = (b: Build) => (b.state === 'running' ? stepNow(b, t) : null);
  const cols: Column<Build>[] = [
    {
      id: 'i',
      header: W.image,
      grow: 3,
      cell: (b) => b.image.replace(/^crsp\/custom\/[^-]+-[^-]+-/, ''),
      title: (b) => b.image,
      sort: (b) => b.image,
      line: 1,
    },
    {
      id: 's',
      header: W.state,
      cell: (b) => <Status kind={BUILD_KIND[b.state]} word={b.state} />,
      sort: (b) => b.state,
      line: 1,
    },
    {
      id: 'p',
      header: W.step,
      cell: (b) => {
        const l = live(b);
        return `${l ? l.step : (b.at ?? b.of)} ${W.of} ${b.of}`;
      },
      line: 2,
    },
    {
      id: 't',
      header: W.time,
      cell: (b) => {
        const l = live(b);
        return `${dur(l ? l.secs : b.secs)} ${W.typical} ${dur(b.typical)}`;
      },
      line: 2,
    },
    { id: 'm', header: W.machine, cell: (b) => b.machine, secondary: true },
    { id: 'r', header: W.reason, cell: (b) => <code>{b.reason}</code>, secondary: true },
    {
      id: 'f',
      header: W.failureClass,
      cell: (b) => (b.failure ? <code>{b.failure}</code> : '—'),
      secondary: true,
    },
    { id: 'w', header: W.when, cell: (b) => b.when, secondary: true },
  ];
  return (
    <Table
      caption={W.tabBuilds}
      columns={cols}
      rows={v.builds}
      rowKey={(b) => b.id}
      fold="lines"
      rowLabel={(b) => b.image}
      detail={{ label: W.details, render: (b) => <BuildDetail b={b} v={v} /> }}
      action={{
        label: W.buildAgain,
        wide: true,
        name: (b) => b.image,
        press: (b) =>
          b.state === 'running'
            ? null
            : {
                onPress: () => buildAgain(b.id),
                busy: Boolean(v.busy[`build-${b.id}`]),
                busyLabel: W.building,
                ...lock,
              },
      }}
    />
  );
}

function ProfilesTab({ v }: { v: SvcStore }) {
  const s = useStore();
  const repos = allRepos(s);
  const cols: Column<Profile>[] = [
    {
      id: 'n',
      header: W.profile,
      grow: 2,
      cell: (p) => p.name,
      sort: (p) => p.name,
      line: 1,
    },
    { id: 'b', header: W.base, cell: (p) => p.base, line: 1 },
    {
      id: 'l',
      header: W.layers,
      cell: (p) => (p.layers.length ? p.layers.join(', ') : W.none),
      line: 2,
    },
    {
      id: 't',
      header: W.toolchains,
      grow: 2,
      cell: (p) => p.toolchains.join(', '),
      line: 2,
    },
    {
      id: 'r',
      header: W.usedBy,
      grow: 2,
      cell: (p) => p.repos.map(repoShort).join(', '),
      secondary: true,
    },
    {
      id: 'x',
      header: W.labels,
      grow: 2,
      cell: (p) => p.labels.join(', '),
      secondary: true,
    },
  ];
  const choices = [
    { value: '', label: W.letCrspDecide },
    ...PROFILES.map((p) => ({ value: p.id, label: p.name })),
  ];
  return (
    <>
      <Table
        caption={W.tabProfiles}
        columns={cols}
        rows={PROFILES}
        rowKey={(p) => p.id}
        fold="lines"
        rowLabel={(p) => p.name}
        detail={{
          label: W.details,
          render: (p) => (
            <RowDetail>
              <FactGrid
                dense
                items={[
                  { name: W.profile, value: p.name },
                  { name: W.base, value: p.base },
                  {
                    name: W.layers,
                    value: p.layers.length ? p.layers.join(', ') : W.none,
                  },
                  { name: W.toolchains, value: p.toolchains.join(', ') },
                  { name: W.labels, value: p.labels.join(', ') },
                  { name: W.usedBy, value: p.repos.map(repoShort).join(', ') },
                ]}
              />
            </RowDetail>
          ),
        }}
      />
      <Pane title={W.profilePerRepo} count={repos.length}>
        {VIEWER ? (
          <FactGrid
            dense
            items={repos.map((r) => ({
              name: repoShort(r),
              value:
                PROFILES.find((p) => p.id === v.profileFor[r])?.name ?? W.letCrspDecide,
            }))}
          />
        ) : (
          <SettingRows>
            {repos.map((r) => (
              <PickRow
                key={r}
                label={repoShort(r)}
                value={v.profileFor[r] ?? ''}
                def=""
                defText={W.letCrspDecide}
                choices={choices}
                onChange={(x) => setProfileFor(r, x)}
              />
            ))}
          </SettingRows>
        )}
      </Pane>
    </>
  );
}

function CachesTab({ v }: { v: SvcStore }) {
  const [ask, setAsk] = useState<Cache | null>(null);
  const hits = v.caches.reduce((n, c) => n + c.hits, 0);
  const misses = v.caches.reduce((n, c) => n + c.misses, 0);
  const cols: Column<Cache>[] = [
    {
      id: 'n',
      header: W.cache,
      grow: 2,
      cell: (c) => c.name,
      sort: (c) => c.name,
      line: 1,
    },
    { id: 's', header: W.size, cell: (c) => gb(c.gb), sort: (c) => c.gb, line: 1 },
    {
      id: 'e',
      header: W.entries,
      cell: (c) => num(c.entries),
      sort: (c) => c.entries,
      line: 2,
    },
    {
      id: 'h',
      header: W.hitsMisses,
      cell: (c) => `${num(c.hits)} / ${num(c.misses)}`,
      line: 2,
    },
    { id: 'v', header: W.lastEviction, cell: (c) => c.evicted, secondary: true },
  ];
  return (
    <>
      <FactGrid
        dense
        items={[
          { name: W.used, value: `${gb(cacheUsedGb(v))} ${W.of} ${v.cacheBudget} GB` },
          { name: W.hitRate, value: pct(hits, misses) },
        ]}
      />
      {VIEWER ? (
        <FactGrid dense items={[{ name: W.cacheBudget, value: `${v.cacheBudget} GB` }]} />
      ) : (
        <SettingRows>
          <NumRow
            label={W.cacheBudget}
            unit="GB"
            value={v.cacheBudget}
            def={CACHE_BUDGET_DEFAULT}
            min={5}
            max={500}
            onChange={setCacheBudget}
          />
        </SettingRows>
      )}
      <Table
        caption={W.tabCaches}
        columns={cols}
        rows={v.caches}
        rowKey={(c) => c.id}
        fold="lines"
        action={{
          label: W.wipe,
          name: (c) => c.name,
          press: (c) => ({
            kind: 'danger',
            onPress: () => setAsk(c),
            busy: Boolean(v.busy[`wipe-${c.id}`]),
            busyLabel: W.wiping,
            disabled: VIEWER || c.gb === 0,
            reason: VIEWER ? S.viewer : W.emptyAlready,
          }),
        }}
      />
      {ask ? (
        <Dialog
          title={`${W.wipeQ} ${ask.name}?`}
          onClose={() => setAsk(null)}
          primary={{
            label: W.wipe,
            kind: 'danger',
            onPress: () => {
              const id = ask.id;
              setAsk(null);
              wipeCache(id);
            },
          }}
        >
          <FactGrid
            dense
            items={[
              { name: W.cache, value: ask.name },
              {
                name: W.frees,
                value: `${gb(ask.gb)}, ${num(ask.entries)} ${W.entries.toLowerCase()}`,
              },
              { name: W.afterWipe, value: W.wipeText },
            ]}
          />
        </Dialog>
      ) : null}
    </>
  );
}

function DownloadsTab({ v }: { v: SvcStore }) {
  const cols: Column<Download>[] = [
    {
      id: 'n',
      header: W.download,
      grow: 3,
      cell: (d) => d.name,
      sort: (d) => d.name,
      line: 1,
    },
    { id: 'v', header: W.version, cell: (d) => d.version, line: 2 },
    { id: 'm', header: W.size, cell: (d) => `${d.mb} MB`, sort: (d) => d.mb, line: 2 },
    {
      id: 's',
      header: W.state,
      cell: (d) => (
        <Status
          kind={d.state === 'imported' ? 'ok' : 'waiting'}
          word={d.state === 'imported' ? W.imported : W.missing}
        />
      ),
      sort: (d) => d.state,
      line: 1,
    },
  ];
  return (
    <Table
      caption={W.tabDownloads}
      columns={cols}
      rows={v.downloads}
      rowKey={(d) => d.id}
      fold="lines"
      action={{
        label: W.import,
        name: (d) => d.name,
        press: (d) =>
          d.state === 'imported'
            ? null
            : {
                onPress: () => importDownload(d.id),
                busy: Boolean(v.busy[`import-${d.id}`]),
                busyLabel: W.importing,
                ...lock,
              },
      }}
    />
  );
}

// ===============================================================================================================
// Cloud connectors

const CL_TABS = ['connectors', 'rules', 'history'] as const;
type ClTab = (typeof CL_TABS)[number];
const CL_TAB_LABEL: Record<ClTab, string> = {
  connectors: W.tabConnectors,
  rules: W.tabRules,
  history: W.tabHistory,
};

export function CloudPageScreen() {
  useServiceCrumbs(W.cloudTitle);
  const s = useStore();
  const v = useServices();
  const { t } = useSim();
  const [tab, setTab] = useTab(CL_TABS);
  const after = s.settings.cloud ?? 'off';
  const on = after !== 'off';
  const sent = sentNow(v, t);
  const near = on && sent.spent >= v.rules.limit * 0.9;
  return (
    <Page>
      <PageHeader title={W.cloudTitle} />
      <Live
        text={`${near ? W.needsYou : on ? W.on : W.off} · ${W.moneyMonth} ${usd(sent.spent)} ${W.of} ${usd(v.rules.limit)} ${W.limit} · ${sent.today} ${W.sentToday} (${clock(t)})`}
      />
      {near ? (
        <Message
          tone="needs-you"
          action={
            <Button {...lock} onPress={() => setRule('limit', v.rules.limit * 2)}>
              {`${W.raiseTo} ${usd(v.rules.limit * 2)}`}
            </Button>
          }
        >
          {`${usd(sent.spent)} ${W.of} ${usd(v.rules.limit)} ${W.limitNear}`}
        </Message>
      ) : null}
      <Tabs
        label={`${W.cloudTitle} ${S.tabs}`}
        tabs={CL_TABS.map((id) => ({ id, label: CL_TAB_LABEL[id] }))}
        current={tab}
        onChange={setTab}
      />
      {tab === 'connectors' ? <ConnectorsTab after={after} sent={sent.rows} /> : null}
      {tab === 'rules' ? <RulesTab s={s} v={v} after={after} /> : null}
      {tab === 'history' ? <HistoryTab rows={sent.rows} /> : null}
    </Page>
  );
}

interface Conn {
  id: string;
  name: string;
  built: boolean;
  on: boolean;
  jobs: number;
  minutes: number;
  cost: number;
}

function ConnectorsTab({ after, sent }: { after: string; sent: readonly Sent[] }) {
  const rows: Conn[] = [
    {
      id: 'hosted',
      name: W.hosted,
      built: true,
      on: after !== 'off',
      jobs: sent.length,
      minutes: sent.reduce((n, x) => n + x.minutes, 0),
      cost: sent.reduce((n, x) => n + x.cost, 0),
    },
    { id: 'aws', name: W.aws, built: false, on: false, jobs: 0, minutes: 0, cost: 0 },
  ];
  const cols: Column<Conn>[] = [
    { id: 'n', header: W.connector, grow: 2, cell: (c) => c.name, line: 1 },
    {
      id: 'b',
      header: W.built,
      cell: (c) => (
        <Status
          kind={c.built ? 'ok' : 'off'}
          word={c.built ? W.builtYes : W.comingLater}
        />
      ),
      line: 1,
    },
    {
      id: 's',
      header: W.state,
      cell: (c) => <Status kind={c.on ? 'ok' : 'off'} word={c.on ? W.on : W.off} />,
      line: 1,
    },
    { id: 'j', header: W.jobs7, cell: (c) => String(c.jobs), line: 2 },
    { id: 'm', header: W.minutes, cell: (c) => String(c.minutes), line: 2 },
    { id: 'c', header: W.cost, cell: (c) => usd(c.cost), line: 2 },
  ];
  return (
    <Table
      caption={W.tabConnectors}
      columns={cols}
      rows={rows}
      rowKey={(c) => c.id}
      fold="lines"
      rowLabel={(c) => c.name}
      detail={{
        label: W.details,
        render: (c) => (
          <RowDetail>
            <FactGrid
              dense
              items={
                c.built
                  ? [
                      { name: W.billedBy, value: W.billedByGithub },
                      { name: W.price, value: `${usd(HOSTED_PER_MIN)} ${W.perMinute}` },
                      { name: W.whichJobs, value: W.whichJobsText },
                      {
                        name: W.rule,
                        value: after === 'off' ? W.off : `${W.after} ${after} min`,
                      },
                    ]
                  : [
                      { name: W.billedBy, value: W.billedByAws },
                      { name: W.state, value: W.comingLater },
                    ]
              }
            />
          </RowDetail>
        ),
      }}
      action={{
        label: W.turnOn,
        name: (c) => c.name,
        press: (c) =>
          c.built
            ? {
                label: c.on ? W.turnOff : W.turnOn,
                onPress: () => saveSetting('cloud', c.on ? 'off' : '30'),
                ...lock,
              }
            : {
                label: W.turnOn,
                onPress: () => undefined,
                disabled: true,
                reason: W.comingLater,
              },
      }}
    />
  );
}

function RulesTab({ s, v, after }: { s: Store; v: SvcStore; after: string }) {
  const d = SETTING_DEFS.find((x) => x.key === 'cloud');
  const options = d && d.field.t === 'choice' ? d.field.options : [];
  const repos = allRepos(s);
  const r = v.rules;
  const cols: Column<string>[] = [
    {
      id: 'r',
      header: W.repository,
      grow: 3,
      cell: (x) => repoShort(x),
      title: (x) => x,
      line: 1,
    },
    {
      id: 'o',
      header: W.mayGoAway,
      cell: (x) => (
        <Switch
          label={`${W.mayGoAway} ${repoShort(x)}`}
          on={!v.never[x]}
          disabledReason={locked}
          onChange={(on) => setNever(x, !on)}
        />
      ),
      line: 1,
    },
  ];
  return (
    <>
      {VIEWER ? (
        <FactGrid
          dense
          items={[
            {
              name: W.sendAfter,
              value: options.find((o) => o.value === after)?.label ?? after,
            },
            { name: W.monthlyLimit, value: usd(r.limit) },
            { name: W.most, value: String(r.most) },
            { name: W.longest, value: `${r.longest} min` },
          ]}
        />
      ) : (
        <SettingRows>
          <PickRow
            label={W.sendAfter}
            value={after}
            def={d?.value ?? 'off'}
            defText={options.find((o) => o.value === (d?.value ?? 'off'))?.label ?? W.off}
            choices={options}
            onChange={(x) => saveSetting('cloud', x)}
          />
          <NumRow
            label={W.monthlyLimit}
            unit="USD"
            value={r.limit}
            def={CLOUD_DEFAULTS.limit}
            min={1}
            max={1000}
            onChange={(n) => setRule('limit', n)}
          />
          <NumRow
            label={W.most}
            unit={W.runnersUnit}
            value={r.most}
            def={CLOUD_DEFAULTS.most}
            min={1}
            max={20}
            onChange={(n) => setRule('most', n)}
          />
          <NumRow
            label={W.longest}
            unit="min"
            value={r.longest}
            def={CLOUD_DEFAULTS.longest}
            min={5}
            max={360}
            onChange={(n) => setRule('longest', n)}
          />
        </SettingRows>
      )}
      <Table
        caption={W.exceptions}
        title={W.exceptions}
        columns={cols}
        rows={repos}
        rowKey={(x) => x}
        fold="lines"
      />
    </>
  );
}

function HistoryTab({ rows }: { rows: readonly Sent[] }) {
  const cols: Column<Sent>[] = [
    {
      id: 't',
      header: W.time,
      cell: (x) => (x.at === null ? x.when : clock(x.at)),
      line: 1,
    },
    {
      id: 'r',
      header: W.repository,
      grow: 2,
      cell: (x) => repoShort(x.repo),
      title: (x) => x.repo,
      line: 1,
    },
    { id: 'j', header: W.job, grow: 2, cell: (x) => x.job, line: 1 },
    { id: 'w', header: W.waited, cell: (x) => `${x.waited} min`, line: 2 },
    { id: 'o', header: W.ranOn, cell: (x) => x.ranOn, secondary: true },
    { id: 'm', header: W.minutes, cell: (x) => String(x.minutes), line: 2 },
    { id: 'c', header: W.cost, cell: (x) => usd(x.cost), line: 2 },
  ];
  if (!rows.length) return <p className="p-empty">{W.noneSent}</p>;
  return (
    <Table
      caption={W.tabHistory}
      columns={cols}
      rows={rows}
      rowKey={(x) => x.id}
      fold="lines"
    />
  );
}

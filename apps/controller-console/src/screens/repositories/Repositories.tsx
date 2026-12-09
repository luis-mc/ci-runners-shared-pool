// Repositories (web-console 4.3, R5.21): list with search and filters, selection, turn the pool on or off,
// and the policy of one repository.
import {
  ActionBar,
  Button,
  CheckRow,
  Cluster,
  Empty,
  ErrorSummary,
  Facts,
  FactGrid,
  ChoiceField,
  LinkButton,
  Message,
  NumberField,
  Page,
  PageHeader,
  Pane,
  Stack,
  Status,
  Text,
  TextAreaField,
  TextField,
  TextLink,
  formatPast,
  useNow,
  type StatusKind,
  EditBar,
  ExternalButton,
} from '@crsp/ui';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { signInUrl } from '../../auth/session';
import { ApiError, unwrap, useClient, type Schemas } from '../../api/api';
import { useCommand, useLoad, useQuestion, withDeadline } from '../../api/hooks';
import { TIMING } from '../../timing';
import { useSession } from '../../auth/session';
import { RunsOnPrPane } from './RunsOnPr';
import { ImageProfilePane } from './ImageProfile';
import { RolloutPane } from './Rollout';
import { useVersion } from '../../live/LiveProvider';
import { Ask, Load } from '../common';
import { later } from '../lazy';
import {
  ANY_RUNNER_WARNING,
  NO_CAPACITY,
  kindChoices,
  kindSelection,
  runnerKindText,
  type KindSelection,
} from './runnerKinds';
import {
  FALLBACK_COST_ITEMS,
  WhereJobsGo,
  hostedBody,
  hostedChanged,
  hostedMistakes,
  hostedStart,
  routingWhy,
  turnsFallbackOn,
  type HostedState,
} from './fallback';
import { RepoCloud } from './RepoCloud';
import { InstallAppButton } from './InstallApp';
import { idsOf } from './planSummary';
import { useGitHubRefresh } from './useGitHubRefresh';
import { CiChecksPane, GuardrailsPane, JobSlotsPane } from '../insights/RepositoryPanes';
import { MissingPermissionsGuide } from '../GrantGuide';
import { OrgPools } from './OrgPools';
import { PoolGroup, PoolHealth, groupsOf } from './PoolGroups';
import {
  needNotMet,
  needsPath,
  needsWord,
  useHashScroll,
  type RepositoryNeeds,
} from './needs';
import { NeedsPane, openFix, type NeedsReport } from './check';

// Job sizes is below the fold: it loads with the page, so the first JavaScript stays within its budget (R6.12).
const JobSizesPane = later(() => import('./JobSizes').then((m) => m.JobSizesPane), {
  loading: 'Loading job sizes',
});
import { allRepositories, applyChanges, type Repository } from './plans';
import {
  PUBLIC_OFF_REASON,
  PUBLIC_SETTING_PATH,
  mayTry,
  publicWhileOff,
  usePublicRepositories,
  usePublicSwitch,
} from './publicRepositories';
import {
  DeliveryWhen,
  POLLING_SENTENCE,
  PollingNotice,
  deliveryStatus,
  learnedBy,
  noWebhook,
} from './webhookHealth';

/** Why the list is the last copy, with what GitHub really said (UX-28). */
function staleWhy(s: {
  reason?: 'session_expired' | 'permission_missing' | 'unreachable' | 'github_error';
  status?: number;
  message?: string;
}): string {
  switch (s.reason) {
    case 'session_expired':
      return 'Your GitHub sign-in ended. Sign in with GitHub again to refresh the list.';
    case 'unreachable':
      return 'GitHub could not be reached.';
    case 'permission_missing':
      return `GitHub refused (${s.status ?? 403}): ${s.message ?? 'a permission is missing'}. Grant the permission in the guide below.`;
    case 'github_error':
      return `GitHub answered ${s.status ?? 'with an error'}: ${s.message ?? 'no message'}.`;
    case undefined:
      return 'Reading the list from GitHub.';
    default:
      return 'The list could not be refreshed.';
  }
}

/** Why the pool is off, when the controller turned it off (github-integration R5.22). */
export function poolOffWhy(r: Repository): string | undefined {
  return r.pool_off_reason === 'left_installation'
    ? "This repository left the GitHub App's installation, so its pool was turned off."
    : undefined;
}

/**
 * Every variable a need of the repository names (CI_RUNS_ON and the like, CRSP512 D), and whether its labels are
 * wrong: a need that reads it waits for the variable to be set or repaired.
 */
export function needVariables(
  needs: Pick<RepositoryNeeds, 'items'> | undefined,
): { name: string; wrong: boolean }[] {
  const out = new Map<string, boolean>();
  for (const n of needs?.items ?? []) {
    const name = n.fix?.variable ?? n.variable;
    if (!name) continue;
    const wrong =
      n.status === 'needs_fix' &&
      (n.action === 'set_variable' || n.action === 'fix_variables');
    out.set(name, (out.get(name) ?? false) || wrong);
  }
  return [...out].map(([name, wrong]) => ({ name, wrong }));
}

export function variableStatus(
  r: Repository,
  needs?: Pick<RepositoryNeeds, 'items'>,
): { kind: StatusKind; word: string } {
  if (!r.pool_on) return { kind: 'off', word: 'not used' };
  const bad = r.variables.find((v) => v.status === 'missing' || v.status === 'wrong');
  if (bad)
    return {
      kind: 'failed',
      word: `${bad.status === 'missing' ? 'missing' : 'wrong'} variable`,
    };
  if (needVariables(needs).some((v) => v.wrong))
    return { kind: 'failed', word: 'wrong variable' };
  if (r.variables.some((v) => v.status === 'not_managed'))
    return { kind: 'info', word: 'not managed' };
  // One meaning per word (CRSP514): never "variables ok" next to a need that waits for a fix.
  const waits = needs
    ? needs.items.some(openFix)
    : r.needs_status === 'needs_fix' || r.needs_status === 'needs_runner';
  if (waits) return { kind: 'info', word: 'saved' };
  return { kind: 'ok', word: 'variables ok' };
}

type JobGroupRow = Schemas['JobGroupRow'];

/** The label the repository's jobs use on GitHub-hosted runners while no machine can take them (R5.42), or none. */
export function fallbackLabel(r: Pick<Repository, 'policy' | 'pool_on'>): string {
  if (!r.pool_on || !r.policy.hosted_fallback) return '—';
  const labels = r.policy.hosted_labels ?? {};
  const set = Object.values(labels).filter((x) => x);
  return set.length > 0 ? set.join(', ') : 'default hosted labels';
}

/** Running and queued jobs of a repository, as the Jobs now column says them. */
export function jobsNowText(
  g: Pick<JobGroupRow, 'running' | 'queued'> | undefined,
): string {
  const n = g ? g.running + g.queued : 0;
  return `${n} ${n === 1 ? 'job' : 'jobs'}`;
}

/** The "GitHub App" pane (LOOK64): the App, whether its webhooks deliver, and the owners whose repositories it sees. */
export function GithubAppPane({ items }: { items: readonly Repository[] }) {
  const on = items.filter((r) => r.pool_on);
  const bad = on.filter((r) => deliveryStatus(r).kind === 'failed').length;
  const owners = [...new Set(items.map((r) => r.owner))].sort();
  return (
    <Pane title="GitHub App">
      <Facts
        items={[
          { name: 'App', value: <Status kind="ok" word="installed" /> },
          {
            name: 'Webhooks',
            value: noWebhook(items) ? (
              POLLING_SENTENCE
            ) : bad > 0 ? (
              <Status
                kind="failed"
                word={`${bad} ${bad === 1 ? 'repository' : 'repositories'} missed a delivery`}
              />
            ) : (
              <Status kind="ok" word="delivering" />
            ),
          },
          { name: 'Owners', value: owners.join(', ') },
        ]}
      />
    </Pane>
  );
}

/** `embedded`: the list without its own page, for the More section of Setup > Repositories (CRSP734). */
export function RepositoriesList({ embedded = false }: { embedded?: boolean } = {}) {
  const location = useLocation();
  const client = useClient();
  const session = useSession();
  const navigate = useNavigate();
  const now = useNow();
  const v = useVersion('plans');
  const { result: loaded, reload } = useLoad(
    (signal) => allRepositories(client, {}, signal),
    [],
    [v],
  );
  // CRSP497 C: the list reads itself again when the person comes back from GitHub; the newest read wins.
  const [fresh, setFresh] = useState<
    { data: Awaited<ReturnType<typeof allRepositories>>; loadedAt: number } | undefined
  >(undefined);
  useEffect(() => setFresh(undefined), [loaded]);
  const result: typeof loaded = fresh ? { state: 'ready', ...fresh } : loaded;
  const github = useGitHubRefresh(
    async () => {
      const data = await withDeadline((signal) => allRepositories(client, {}, signal));
      setFresh({ data, loadedAt: Date.now() });
      return idsOf(data.items);
    },
    { current: result.state === 'ready' ? idsOf(result.data.items) : undefined },
  );
  const { enabled } = usePublicRepositories();
  const [picked, setPicked] = useState<Set<number>>(new Set());
  const admin = session.can('admin');
  // GitHub's return from the App's install page carries setup_action (install, update or request).
  const [params, setParams] = useSearchParams();
  const [returned] = useState(() => params.get('setup_action') ?? undefined);
  useEffect(() => {
    if (!params.has('setup_action') && !params.has('installation_id')) return;
    const next = new URLSearchParams(params);
    next.delete('setup_action');
    next.delete('installation_id');
    setParams(next, { replace: true });
    reload();
    // Read once on arrival: the address is cleaned and the list is read again.
  }, []);

  const items =
    result.state === 'loading'
      ? undefined
      : (result as { data?: Awaited<ReturnType<typeof allRepositories>> }).data;
  const broken = (r: Repository) => variableStatus(r).kind === 'failed';
  // The cards of Needs you start ticked: the one action there is Repair.
  const seeded = useRef(false);
  useEffect(() => {
    if (seeded.current || !items) return;
    seeded.current = true;
    // Added to what is ticked already: a tick made before this runs is kept.
    const start = items.items.filter((r) => r.pool_on && broken(r)).map((r) => r.id);
    setPicked((p) => new Set([...p, ...start]));
  }, [items]);
  const stale = items?.stale.stale === true;
  // Stale without a reason: the controller's GitHub sync is still running (CRSP657). The list answered at once from
  // what is stored; it reads again until the sync has ended.
  const syncing = stale && items?.stale.reason === undefined;
  useEffect(() => {
    if (!syncing) return;
    const t = setTimeout(reload, TIMING.repoSyncPollMs);
    return () => clearTimeout(t);
  }, [syncing, items, reload]);
  const why = (r: Repository): string | undefined => {
    if (r.pool_on) return undefined;
    // While the list is the last copy the admin flag is unknown, not "no": the plan checks it again (CRSP148, R5.19).
    if (!stale && !mayTry(r))
      return 'You need admin rights on this repository in GitHub.';
    if (publicWhileOff(r, enabled))
      return 'Public repositories are off. Turn them on in Settings first.';
    return undefined;
  };
  const blocked = admin ? undefined : session.whyNot('admin');
  const go = (to: 'on' | 'off' | 'repair', rows: Repository[]) =>
    void navigate(
      `/pool/repositories/change?to=${to}&${rows.map((r) => `repo=${r.id}`).join('&')}`,
    );
  const build = (data: NonNullable<typeof items>) => {
    // Only repositories of an active type are listed (LOOK D16); the rest are counted in a note.
    const unlisted = data.items.filter((r) => publicWhileOff(r, enabled));
    const listed = data.items.filter((r) => !publicWhileOff(r, enabled));
    const g = groupsOf(listed, broken);
    const mainBad = g.bad.length > 0;
    const mainRows = mainBad ? g.bad : g.not;
    const mainPicked = mainRows.filter((r) => picked.has(r.id));
    // The bar counts every ticked row, a row of Using the pool too (CRSP514, P finding 8).
    const allPicked = listed.filter((r) => picked.has(r.id)).length;
    const mainWord = mainBad ? 'Repair' : 'Turn on';
    if (data.items.length === 0 && syncing)
      return {
        empty: (
          <Pane title="Repositories">
            <Empty title="Reading the list from GitHub." />
          </Pane>
        ),
      };
    if (data.items.length === 0)
      return {
        empty: (
          <Pane title="Repositories">
            <Empty
              title="No repositories yet. Install the App on a repository to start."
              action={<InstallAppButton label="Add a repository" onOpen={github.watch} />}
            />
          </Pane>
        ),
      };
    const slots = {
      health: <PoolHealth all={data.items} listed={listed} needsYou={g.bad.length} />,
      listNotes: (
        <>
          {data.stale.stale ? (
            <Message
              tone="needs-you"
              action={
                data.stale.reason === 'session_expired' ? (
                  <Button
                    onPress={() =>
                      window.location.assign(
                        signInUrl(`${location.pathname}${location.search}`),
                      )
                    }
                  >
                    Sign in with GitHub again
                  </Button>
                ) : undefined
              }
            >
              {staleWhy(data.stale)}
              {data.stale.as_of
                ? ` The list is the last copy, from ${formatPast(data.stale.as_of, now)}.`
                : ' The list is the last copy.'}
            </Message>
          ) : null}
          {unlisted.length > 0 ? (
            <Message
              tone="note"
              action={<LinkButton to={PUBLIC_SETTING_PATH}>Open the setting</LinkButton>}
            >
              {`${unlisted.length} public ${unlisted.length === 1 ? 'repository is' : 'repositories are'} not listed: the pool serves private repositories only.`}
            </Message>
          ) : null}
        </>
      ),
      needsYou:
        g.bad.length > 0 ? (
          <PoolGroup
            title="Needs you"
            rows={g.bad}
            picked={picked}
            setPicked={setPicked}
            why={why}
            aside={(r) => ({
              word: variableStatus(r).word,
              needsYou: true,
              to: needsPath(r.full_name),
            })}
            onAct={(rows) => go('repair', rows)}
          />
        ) : null,
      using: (
        <PoolGroup
          title="Using the pool"
          cli="crsp repo list --pool on"
          empty="No repository uses the pool yet. Tick one under Not using the pool, then press Turn on."
          rows={g.good}
          picked={picked}
          setPicked={setPicked}
          action={(n) => (n === 0 ? 'Turn off' : `Turn off ${n}`)}
          blocked={blocked}
          why={why}
          aside={(r) => ({
            word: needsWord(r.needs_status).word,
            needsYou: r.needs_status !== 'ready',
            ...(needNotMet(r) ? { to: needsPath(r.full_name) } : {}),
          })}
          saysWhy
          onAct={(rows) => go('off', rows)}
        />
      ),
      notUsing: (
        <PoolGroup
          title="Not using the pool"
          cli="crsp repo list --pool off"
          empty="Every repository uses the pool."
          rows={g.not}
          picked={picked}
          setPicked={setPicked}
          {...(mainBad
            ? { action: (n: number) => (n === 0 ? 'Turn on' : `Turn on ${n}`) }
            : {})}
          blocked={blocked}
          why={why}
          aside={(r) =>
            r.pool_off_reason === 'left_installation'
              ? { word: 'left the installation', needsYou: false }
              : undefined
          }
          onAct={(rows) => go('on', rows)}
        />
      ),
      actionBar: embedded ? (
        // The page that holds this list has its own action bar and its one primary (UX-4): here the same buttons sit in a row.
        <Cluster>
          <Text tone="muted">
            {allPicked === 0 ? 'Nothing selected' : `${allPicked} selected`}
          </Text>
          <InstallAppButton label="Install the App on more" onOpen={github.watch} />
          <Button
            disabled={mainPicked.length === 0 || blocked !== undefined}
            reason={
              blocked ??
              (allPicked > 0
                ? 'The ticked repositories use the pool already. Turn them off in Using the pool.'
                : 'Tick at least one repository.')
            }
            onPress={() => go(mainBad ? 'repair' : 'on', mainPicked)}
          >
            {mainPicked.length === 0 ? mainWord : `${mainWord} ${mainPicked.length}`}
          </Button>
        </Cluster>
      ) : (
        <ActionBar
          status={allPicked === 0 ? 'Nothing selected' : `${allPicked} selected`}
          secondary={<InstallAppButton label="Add a repository" onOpen={github.watch} />}
          primary={
            <Button
              kind="primary"
              disabled={mainPicked.length === 0 || blocked !== undefined}
              reason={
                blocked ??
                (allPicked > 0
                  ? 'The ticked repositories use the pool already. Turn them off in Using the pool.'
                  : 'Tick at least one repository.')
              }
              onPress={() => go(mainBad ? 'repair' : 'on', mainPicked)}
            >
              {mainPicked.length === 0 ? mainWord : `${mainWord} ${mainPicked.length}`}
            </Button>
          }
        />
      ),
    };
    return { slots };
  };
  const githubApp =
    items && items.items.length > 0 ? <GithubAppPane items={items.items} /> : null;
  const more = (
    <>
      <MissingPermissionsGuide onReady={reload} />
      <OrgPools version={v} />
    </>
  );
  const runsOnPr = items?.items.some((r) => r.pool_on) ? <RunsOnPrPane /> : null;
  const notices = (
    <>
      {returned ? (
        <Message
          tone={returned === 'request' ? 'needs-you' : 'done'}
          action={
            returned === 'request' ? undefined : (
              <LinkButton to="/pool/repositories">Pool setup</LinkButton>
            )
          }
        >
          {returned === 'request'
            ? 'GitHub sent the install request to an owner of the account. The repositories show here when they approve it.'
            : 'GitHub saved the App installation. The list below is read again. Tick the repositories you want and press Turn on.'}
        </Message>
      ) : null}
      {github.checking ? (
        <Text tone="muted">Checking GitHub for your repositories...</Text>
      ) : null}
      {github.gaveUp ? (
        <Message tone="note" action={<Button onPress={github.check}>Try again</Button>}>
          No new repository showed up in 5 minutes. If you added one on GitHub, press Try
          again.
        </Message>
      ) : null}
    </>
  );
  const body = (
    <>
      {notices}
      <Load result={result} what="repositories" reload={reload}>
        {(data) => {
          const b = build(data);
          // The page that holds this list says so itself when there is nothing to list.
          if (b.empty) return embedded ? null : b.empty;
          const sl = b.slots;
          return (
            <Stack>
              {sl.health}
              {sl.listNotes}
              {sl.needsYou}
              {sl.using}
              {sl.notUsing}
              {sl.actionBar}
            </Stack>
          );
        }}
      </Load>
      {githubApp}
      {more}
      {runsOnPr}
    </>
  );
  return embedded ? body : <Page>{body}</Page>;
}

/** What a page that lays the repository out itself gets: the head (title, problem, needs) and the rest (every other part). */
export interface RepositoryParts {
  /** The pieces of `head`, one by one, for a page that draws its own head (LOOK233). */
  heads: RepositoryHeadParts;
  head: ReactNode;
  rest: ReactNode;
  r: Repository;
  /** The parts of `rest`, one by one, for a page that places them in tabs (CRSP772). */
  parts: RepositoryRestParts;
}

export interface RepositoryHeadParts {
  /** Stop using pool, or Use pool. */
  poolButton: ReactNode;
  /** The repository's own problem with its actions, the public-repositories switch and its notes. */
  problem: ReactNode;
  /** The needs table with Scan again and the next step of each need. */
  needs: ReactNode;
}

export interface RepositoryRestParts {
  /** The webhook or polling notice (nothing while deliveries work). */
  notice: ReactNode;
  policy: ReactNode;
  cloud: ReactNode;
  packages: ReactNode;
  imageProfile: ReactNode;
  ciChecks: ReactNode;
  guardrails: ReactNode;
  jobSlots: ReactNode;
  rollout: ReactNode;
  runsOnPr: ReactNode;
  jobSizes: ReactNode;
  /** Wraps the fields in the one form that saves them all. */
  form: (children: ReactNode) => ReactNode;
  /** The saved or failed message and the edit bar. */
  bar: ReactNode;
  /** The questions Save and Turn off can ask. */
  dialogs: ReactNode;
}

export function RepositoryDetail({
  compose,
}: {
  /** Setup > Repositories > one repository (CRSP734) places the parts in the prototype's order. */
  compose?: ((parts: RepositoryParts) => ReactNode) | undefined;
} = {}) {
  const { owner = '', name = '' } = useParams();
  const client = useClient();
  const v = useVersion('plans');
  const { result, reload } = useLoad(async () => {
    const list = await unwrap(
      client.GET('/api/v1/github/repositories', {
        params: { query: { q: name, limit: 100 } },
      }),
    );
    const hit = list.items.find((r) => r.owner === owner && r.name === name);
    if (!hit)
      throw new ApiError(
        'not_found',
        `${owner}/${name} is not listed. Install the App on it.`,
        404,
      );
    return unwrap(
      client.GET('/api/v1/repositories/{repositoryId}', {
        params: { path: { repositoryId: hit.id } },
      }),
    );
  }, [owner, name, v]);
  return (
    <Page>
      {result.state === 'loading' ||
      (result.state === 'failed' && result.data === undefined) ? (
        <PageHeader title={`${owner}/${name}`} />
      ) : null}
      <Load result={result} what="the repository" reload={reload}>
        {(r) => <RepositoryBody r={r} onChanged={reload} compose={compose} />}
      </Load>
    </Page>
  );
}

function RepositoryBody({
  r,
  onChanged,
  compose,
}: {
  r: Repository;
  onChanged: () => void;
  compose?: ((parts: RepositoryParts) => ReactNode) | undefined;
}) {
  const client = useClient();
  const session = useSession();
  const navigate = useNavigate();
  const admin = session.can('admin');
  const p = r.policy;
  const [labels, setLabels] = useState(p.labels.join(', '));
  const [groups, setGroups] = useState(p.runner_groups.join(', '));
  const [max, setMax] = useState(p.max_parallel_jobs);
  const [priority, setPriority] = useState(p.priority);
  const [forks, setForks] = useState(p.allow_fork_pull_requests);
  const [jobDb, setJobDb] = useState(p.job_database ?? false);
  const [kinds, setKinds] = useState<KindSelection>(kindSelection(p));
  const [hosted, setHosted] = useState<HostedState>(() => hostedStart(r));
  const startPackages = (p.extra_packages ?? []).join('\n');
  const [packages, setPackages] = useState(startPackages);
  const [errors, setErrors] = useState<string[]>([]);
  const [saved, setSaved] = useState<string | undefined>(undefined);

  const split = (s: string) =>
    s
      .split(',')
      .map((x) => x.trim())
      .filter(Boolean);
  const body = useMemo(
    () => ({
      labels: split(labels),
      runner_groups: split(groups),
      max_parallel_jobs: max,
      priority,
      allow_fork_pull_requests: forks,
      ...(jobDb !== (p.job_database ?? false) ? { job_database: jobDb } : {}),
      ...(kinds !== kindSelection(p) ? { runner_kinds: kinds } : {}),
    }),
    [labels, groups, max, priority, forks, jobDb, kinds, p],
  );
  const diff = {
    labels: labels !== p.labels.join(', '),
    groups: groups !== p.runner_groups.join(', '),
    max: max !== p.max_parallel_jobs,
    priority: priority !== p.priority,
    forks: forks !== p.allow_fork_pull_requests,
    jobDb: jobDb !== (p.job_database ?? false),
    kinds: kinds !== kindSelection(p),
    hosted: hostedChanged(hosted, hostedStart(r)),
    packages: packages !== startPackages,
  };
  const policyChanged =
    diff.labels ||
    diff.groups ||
    diff.max ||
    diff.priority ||
    diff.forks ||
    diff.jobDb ||
    diff.kinds ||
    diff.hosted;
  const packagesChanged = diff.packages;
  const changeCount = Object.values(diff).filter(Boolean).length;
  /** Cancel: the form goes back to what is saved. */
  const cancel = () => {
    setLabels(p.labels.join(', '));
    setGroups(p.runner_groups.join(', '));
    setMax(p.max_parallel_jobs);
    setPriority(p.priority);
    setForks(p.allow_fork_pull_requests);
    setJobDb(p.job_database ?? false);
    setKinds(kindSelection(p));
    setHosted(hostedStart(r));
    setPackages(startPackages);
    setErrors([]);
    setSaved(undefined);
  };
  const forkRisk = forks && !p.allow_fork_pull_requests;
  const costRisk = turnsFallbackOn(r, hosted);
  // A public repository on Any runner lets its jobs reach a persistent runner (github-integration R5.60).
  const anyRisk = diff.kinds && r.visibility === 'public' && kinds === 'any_runner';

  /** One request for the policy and the hosted fallback, one for the packages: only what changed. */
  const send = async (confirm: { fork?: boolean; cost?: boolean }) => {
    if (policyChanged)
      await unwrap(
        client.PATCH('/api/v1/repositories/{repositoryId}/policy', {
          params: { path: { repositoryId: r.id } },
          body: {
            ...body,
            ...hostedBody(hosted),
            ...(confirm.fork ? { confirm_fork_risk: true } : {}),
            ...(confirm.cost ? { confirm_fallback_cost: true } : {}),
          },
        }),
      );
    if (packagesChanged) {
      const list = await unwrap(
        client.PUT('/api/v1/repositories/{repositoryId}/extra-packages', {
          params: { path: { repositoryId: r.id } },
          body: { text: packages },
        }),
      );
      setPackages(list.text);
    }
    setSaved(policyChanged || packagesChanged ? 'Saved.' : 'Nothing changed.');
    onChanged();
  };
  const riskQ = useQuestion(
    () => send({ fork: forkRisk, cost: costRisk }),
    () => undefined,
  );
  const save = useCommand(async () => {
    setSaved(undefined);
    const problems: string[] = [];
    if (max < 1) problems.push('Maximum parallel jobs must be at least 1.');
    if (split(labels).length === 0) problems.push('Add at least one label.');
    problems.push(...hostedMistakes(hosted), ...packageMistakes(packages));
    setErrors(problems);
    if (problems.length) return;
    if (forkRisk || costRisk || anyRisk) {
      riskQ.ask([
        ...(anyRisk ? [ANY_RUNNER_WARNING] : []),
        ...(forkRisk
          ? [
              'Jobs from public forks run on your machines with your repository variables in reach.',
            ]
          : []),
        ...(costRisk ? FALLBACK_COST_ITEMS(r.full_name) : []),
      ]);
      return;
    }
    await send({});
  });
  const risks = [forkRisk, costRisk, anyRisk].filter(Boolean).length;
  const riskTitle =
    risks > 1
      ? 'Save these changes?'
      : anyRisk
        ? 'Let public jobs use persistent runners?'
        : costRisk
          ? 'Run on GitHub-hosted runners?'
          : 'Allow jobs from public forks?';

  const offQ = useQuestion(async () => {
    const plan = await applyChanges(client, [
      { repository_id: r.id, pool: 'off' as const },
    ]);
    if (plan.state !== 'done') throw new Error('The pool was not turned off.');
  }, onChanged);

  const { setting, enabled, reload: reloadSetting } = usePublicRepositories();
  const sw = usePublicSwitch(setting, () => {
    reloadSetting();
    onChanged();
  });
  const publicOff = publicWhileOff(r, enabled);
  const [needs, setNeeds] = useState<NeedsReport | undefined>(undefined);
  const vs = variableStatus(r, needs?.needs);
  const managed = new Set<string>(r.variables.map((x) => x.name));
  const named = needVariables(needs?.needs).filter((x) => !managed.has(x.name));
  // The Switch to crsp runners pane moves up, under the needs, when a need asks for it (CRSP512 G).
  const switchUp =
    needs?.needs?.items.some((n) => n.action === 'change_workflow') ?? false;
  useHashScroll(true);
  const problemNotice = (
    <>
      {r.problem ? (
        <Message
          tone="problem"
          action={
            <Cluster>
              {r.problem.actions.map((a) =>
                a.id === 'open_org_actions_settings' ? (
                  a.url ? (
                    <ExternalButton key={a.id} href={a.url}>
                      {a.label}
                    </ExternalButton>
                  ) : null
                ) : a.id === 'repair_pool' ? (
                  <LinkButton
                    key={a.id}
                    to={`/pool/repositories/change?to=repair&repo=${r.id}`}
                  >
                    {a.label}
                  </LinkButton>
                ) : a.id === 'turn_on_public_repositories' ? (
                  <Button
                    key={a.id}
                    onPress={() => sw.ask(true)}
                    disabled={!session.can('owner')}
                    reason={session.whyNot('owner')}
                  >
                    {a.label}
                  </Button>
                ) : (
                  <Button
                    key={a.id}
                    kind="danger"
                    disabled={!admin}
                    reason={session.whyNot('admin')}
                    onPress={() =>
                      offQ.ask([
                        `${r.full_name}: pool off`,
                        ...r.variables.map((x) => `Variable ${x.name}`),
                      ])
                    }
                  >
                    {a.label}
                  </Button>
                ),
              )}
            </Cluster>
          }
        >
          {r.problem.text}
        </Message>
      ) : null}
      {sw.error ? (
        <Message tone="problem">
          Could not save Enable for public repositories. {sw.error}
        </Message>
      ) : null}
      {sw.dialog}
      {publicOff && !r.problem ? (
        <Message tone="note">
          {PUBLIC_OFF_REASON}{' '}
          <TextLink to={PUBLIC_SETTING_PATH}>Turn on public repositories</TextLink>
        </Message>
      ) : null}
    </>
  );
  const needsPane = (
    <NeedsPane
      repositoryId={r.id}
      fullName={r.full_name}
      onScanned={onChanged}
      onNeeds={setNeeds}
    />
  );
  const poolButton = r.pool_on ? (
    <Button
      disabled={!admin}
      reason={session.whyNot('admin')}
      onPress={() => void navigate(`/pool/repositories/${r.full_name}/remove`)}
    >
      Stop using pool
    </Button>
  ) : (
    <Button
      disabled={!admin || !mayTry(r) || publicOff}
      reason={
        !admin
          ? session.whyNot('admin')
          : !mayTry(r)
            ? 'You need admin rights on this repository in GitHub.'
            : publicOff
              ? 'Public repositories are off. Turn them on in Settings first.'
              : undefined
      }
      onPress={() => void navigate(`/pool/repositories/add?repo=${r.id}`)}
    >
      Use pool
    </Button>
  );
  const head = (
    <>
      <PageHeader
        title={r.full_name}
        lead={`${r.visibility} repository`}
        action={poolButton}
      />
      {problemNotice}
      {/* What the repository needs comes first: it holds the next step (CRSP514, P finding 7). */}
      {needsPane}
      <Pane title="State">
        <FactGrid
          items={[
            {
              name: 'Pool',
              value: (
                <Status
                  kind={r.pool_on ? 'ok' : 'off'}
                  word={r.pool_on ? 'pool on' : 'pool off'}
                />
              ),
            },
            ...(poolOffWhy(r) ? [{ name: 'Why it is off', value: poolOffWhy(r) }] : []),
            { name: 'Variables', value: <Status kind={vs.kind} word={vs.word} /> },
            ...(r.pool_on
              ? [
                  {
                    name: 'Jobs can run',
                    value: <Status {...needsWord(r.needs_status)} />,
                  },
                ]
              : []),
            { name: 'Jobs go to', value: <WhereJobsGo r={r} /> },
            { name: 'Runner type', value: runnerKindText(r.policy) },
            { name: 'Why', value: routingWhy(r) },
            ...(r.pool_on
              ? [
                  { name: 'Last webhook delivery', value: <DeliveryWhen r={r} /> },
                  {
                    name: 'Jobs are learned by',
                    value: learnedBy(r),
                  },
                ]
              : []),
            ...(r.routing && r.policy.hosted_fallback
              ? [
                  {
                    name: 'Hosted minutes this month',
                    value: String(r.routing.used_minutes),
                  },
                ]
              : []),
            ...r.variables.map((x) => ({
              name: x.name,
              value: x.status.replace('_', ' '),
            })),
            ...named.map((x) => ({
              name: x.name,
              value: x.wrong ? 'wrong' : 'ok',
            })),
          ]}
        />
      </Pane>
    </>
  );
  const policyPane = (
    <Pane title="Policy">
      <Stack>
        <TextField
          label="Labels"
          help="Separate labels with commas."
          value={labels}
          changed={diff.labels}
          onChange={setLabels}
          width="full"
        />
        <TextField
          label="Runner groups"
          optional
          value={groups}
          changed={diff.groups}
          onChange={setGroups}
          width="full"
        />
        <Cluster>
          <NumberField
            label="Maximum parallel jobs"
            value={max}
            changed={diff.max}
            min={1}
            max={64}
            onChange={setMax}
          />
          <NumberField
            label="Priority"
            value={priority}
            changed={diff.priority}
            min={0}
            max={100}
            onChange={setPriority}
          />
        </Cluster>
        <CheckRow
          label="Run jobs from public forks"
          checked={forks}
          changed={diff.forks}
          onChange={setForks}
        />
        <CheckRow
          label="A database for each job"
          help="crsp starts a database for each job of this repository and writes the old pool's db.env. The database is removed when the job ends."
          checked={jobDb}
          changed={diff.jobDb}
          onChange={setJobDb}
        />
        <ChoiceField
          label="Runner type"
          help="Which runners take this repository's jobs."
          value={kinds}
          changed={diff.kinds}
          onChange={(v) => setKinds(v as KindSelection)}
          choices={kindChoices(r)}
        />
        {kinds === 'any_runner' && r.visibility === 'public' ? (
          <Message tone="needs-you">{ANY_RUNNER_WARNING}</Message>
        ) : null}
        {r.pool_on && r.ephemeral_capacity === false ? (
          <Message
            tone="needs-you"
            action={<LinkButton to="/pool/runners/add">Add runners</LinkButton>}
          >
            {NO_CAPACITY}
          </Message>
        ) : null}
        {forks ? (
          <Message tone="needs-you">
            Jobs from public forks run code you did not write. Save asks once more before
            this takes effect.
          </Message>
        ) : null}
      </Stack>
    </Pane>
  );
  const packagesPane = (
    <Pane title="Extra packages">
      <Stack>
        <TextAreaField
          label="Extra packages"
          help="Distribution packages added to the pool image, one name per line."
          value={packages}
          changed={diff.packages}
          onChange={setPackages}
          rows={6}
          width="full"
          mono
          optional
          error={packageMistakes(packages)[0]}
        />
        <Message tone="note">
          A changed list builds a new image aside. Running jobs keep the old image until
          they end.
        </Message>
      </Stack>
    </Pane>
  );
  const parts: RepositoryRestParts = {
    notice: r.pool_on ? <PollingNotice r={r} onChanged={onChanged} /> : null,
    policy: policyPane,
    cloud: <RepoCloud r={r} value={hosted} onChange={setHosted} />,
    packages: packagesPane,
    imageProfile: <ImageProfilePane repositoryId={r.id} />,
    ciChecks: <CiChecksPane repositoryId={r.id} />,
    guardrails: <GuardrailsPane fullName={r.full_name} />,
    jobSlots: <JobSlotsPane repositoryId={r.id} />,
    rollout: r.pool_on ? (
      <RolloutPane repositoryId={r.id} fullName={r.full_name} poolOn={r.pool_on} />
    ) : null,
    runsOnPr: r.pool_on && !switchUp ? <RunsOnPrPane repositoryId={r.id} /> : null,
    jobSizes: <JobSizesPane fullName={r.full_name} />,
    form: (children) => (
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void save.run();
        }}
      >
        <Stack>
          <ErrorSummary errors={errors} />
          {children}
        </Stack>
      </form>
    ),
    bar: (
      <>
        {saved ? <Message tone="done">{saved}</Message> : null}
        {save.error ? (
          <Message tone="problem">Could not save. {save.error}</Message>
        ) : null}
        <EditBar
          changes={changeCount}
          submit={false}
          onSave={() => void save.run()}
          onCancel={cancel}
          busy={save.busy}
          blocked={!admin}
          why={session.whyNot('admin')}
        />
      </>
    ),
    dialogs: (
      <>
        <Ask
          title={riskTitle}
          action={risks > 1 ? 'Save' : costRisk ? 'Turn on' : 'Allow'}
          busyLabel="Saving"
          q={riskQ.question}
          busy={riskQ.busy}
          error={riskQ.error}
          onCancel={riskQ.cancel}
          onConfirm={() => void riskQ.confirm()}
        />
        <Ask
          title={`Turn off ${r.full_name}?`}
          action="Turn off"
          busyLabel="Turning off"
          q={offQ.question}
          busy={offQ.busy}
          error={offQ.error}
          onCancel={offQ.cancel}
          onConfirm={() => void offQ.confirm()}
        />
      </>
    ),
  };
  const rest = (
    <>
      {parts.notice}
      {parts.form(
        <>
          {parts.policy}
          {parts.cloud}
          {parts.packages}
        </>,
      )}
      {parts.imageProfile}
      {parts.ciChecks}
      {parts.guardrails}
      {parts.jobSlots}
      {parts.rollout}
      {parts.runsOnPr}
      {parts.jobSizes}
      {parts.bar}
      {parts.dialogs}
    </>
  );
  return compose ? (
    compose({
      head,
      rest,
      r,
      parts,
      heads: { poolButton, problem: problemNotice, needs: needsPane },
    })
  ) : (
    <>
      {head}
      {rest}
    </>
  );
}

const PACKAGE_NAME = /^[A-Za-z0-9][A-Za-z0-9+.-]*$/;

/** The first mistake of a package list, with its line number, as the controller words it (runners R5.51). */
export function packageMistakes(text: string): string[] {
  const out: string[] = [];
  text
    .replace(/\r\n/g, '\n')
    .split('\n')
    .forEach((raw, i) => {
      const line = raw.trim();
      if (line === '' || line.startsWith('#') || PACKAGE_NAME.test(line)) return;
      out.push(
        `Line ${i + 1}: ${line} is not a package name. Use letters, digits and + - . only, and do not start with -.`,
      );
    });
  return out;
}

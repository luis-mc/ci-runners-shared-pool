// CRSP734 (prototype `elements9.RepositoriesScreen`): Setup > Repositories. One table of the repositories the crsp App
// sees: its state, where its jobs run, and one button for each state: Fix, Turn on or a quiet Turn off (which opens the
// short Turn off wizard). LOOK327 (owner): no Jobs today column; Setup is the pool's management, not what runs.
// LOOK328: the quiet GitHub access link under the list. LOOK331: the search, the filter and the list share the frame
// of the Pool views. LOOK357 (D608, D612, D665): no More section and no Add a repository button, exactly the prototype; a repository is
// added only through the GitHub App (the empty list says so, and the quiet link under the list opens GitHub). The notice
// after an install ("GitHub saved the App installation...") is at the top of this page. LOOK367 (prototype LOOK366), LOOK473 (LOOK408): three tabs, Private N, Public N and Issues N, each at
// its own address (like Machines); the "Repository issues" box is the Issues tab.
import {
  ActionBar,
  Button,
  Empty,
  FilterBar,
  LinkButton,
  Message,
  Page,
  PageHeader,
  Pane,
  RowPressAction,
  Status,
  Table,
  Text,
  TextLink,
  ViewFrame,
  useQueryFilters,
  type Column,
  type FilterDef,
  type StatusKind,
} from '@snap/ui';
import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { TIMING } from '../../../../timing';
import { unwrap, useClient } from '../../../../api/api';
import { useLoad } from '../../../../api/hooks';
import { useSession } from '../../../../auth/session';
import { useVersion } from '../../../../live/LiveProvider';
import { Load } from '../../../common';
import { InstallAppButton } from '../../../repositories/InstallApp';
import { needNotMet, needsPath } from '../../../repositories/needs';
import { allRepositories, type Repository } from '../../../repositories/plans';
import {
  PUBLIC_SETTING_PATH,
  PUBLIC_WORDS,
  publicWhileOff,
  usePublicRepositories,
} from '../../../repositories/publicRepositories';
import { runnerKindText } from '../../../repositories/runnerKinds';
import { repoShort } from '../../common/format';
import { PageTabs, usePageTab, type PageTab } from '../../common/pageTabs';
import {
  REPOSITORIES_ISSUES_PATH,
  REPOSITORIES_PATH,
  REPOSITORY_CHANGE_PATH,
  repositoryPath,
  withQuery,
} from '../../common/links';
import { WORDS } from '../../common/words';
import { FRAME_WORDS } from '../../common/listParts';
import { whyNotRemove } from './operation';
import { RepositoryIssues, useRepositoryIssueCount } from './RepositoryIssues';
import { SETUP_WORDS as W } from './words';

type Filter = '' | 'needs' | 'using' | 'off';
interface Row {
  repo: Repository;
  name: string;
  kind: StatusKind;
  word: string;
  filter: Exclude<Filter, ''>;
  runsOn: string;
  needsYou: boolean;
  /** LOOK473 (LOOK408, D747): a public repository the pool does not serve because Public repositories is Off. It cannot be turned on. */
  publicOff: boolean;
}

/** One row of the table: the state in words, and whether the repository needs the person. */
export function rowOf(r: Repository, publicEnabled?: boolean): Row {
  const needsYou = r.pool_on && (r.problem !== undefined || needNotMet(r));
  const publicOff = !r.pool_on && publicWhileOff(r, publicEnabled);
  const filter = needsYou ? 'needs' : r.pool_on ? 'using' : 'off';
  return {
    repo: r,
    name: repoShort(r.full_name),
    needsYou,
    publicOff,
    filter,
    kind: needsYou ? 'failed' : r.pool_on ? 'ok' : 'off',
    word: needsYou
      ? W.stateNeeds
      : r.pool_on
        ? W.stateUsing
        : publicOff
          ? W.statePublicOff
          : W.stateOff,
    runsOn: r.pool_on ? runnerKindText(r.policy) : 'GitHub-hosted',
  };
}

/** The rows in the page's order: the ones that need the person first, then by name. */
export const sortRows = (rows: Row[]): Row[] =>
  [...rows].sort(
    (a, b) => Number(b.needsYou) - Number(a.needsYou) || a.name.localeCompare(b.name),
  );

const FILTERS = [
  { value: 'needs', label: W.stateNeeds },
  { value: 'using', label: W.stateUsing },
  { value: 'off', label: W.stateOff },
] as const;

/** LOOK328: the quiet link under the list. It opens the GitHub App's repository access on GitHub (the address the add
 * wizard's "Install the App on more" opens); the list is read again when the person comes back to this tab. */
function AccessLink({ admin, onReturn }: { admin: boolean; onReturn: () => void }) {
  const client = useClient();
  const { result } = useLoad(() => unwrap(client.GET('/api/v1/github/install-url')), []);
  useEffect(() => {
    const back = () => {
      if (document.visibilityState !== 'hidden') onReturn();
    };
    window.addEventListener('focus', back);
    return () => window.removeEventListener('focus', back);
  }, [onReturn]);
  const url = result.state === 'ready' ? result.data.url : undefined;
  return (
    <Text>
      {admin && url ? (
        <TextLink to={url} external>
          {W.accessLink}
        </TextLink>
      ) : (
        W.accessLink
      )}
      {'. '}
      <Text tone="muted">{W.accessHint}</Text>
    </Text>
  );
}

export function RepositoriesPage() {
  const client = useClient();
  const session = useSession();
  const navigate = useNavigate();
  const v = useVersion('plans');
  const { result, reload } = useLoad(
    (signal) => allRepositories(client, {}, signal),
    [],
    [v],
  );
  // Stale without a reason: the controller's first GitHub sync is running (CRSP657). Read again until it ends.
  const data0 = result.state === 'ready' ? result.data : undefined;
  const syncing = data0?.stale.stale === true && data0.stale.reason === undefined;
  useEffect(() => {
    if (!syncing) return;
    const t = setTimeout(reload, TIMING.repoSyncPollMs);
    return () => clearTimeout(t);
  }, [syncing, data0, reload]);
  const [fv, setFv] = useQueryFilters(['q', 'state']);
  const q = (fv.q ?? '').trim().toLowerCase();
  const f = (fv.state ?? '') as Filter;
  const admin = session.can('admin');
  // D665: GitHub's return from the App's install page carries setup_action (install, update or request): told once at
  // the top of the page, the address is cleaned and the list is read again.
  const [params, setParams] = useSearchParams();
  const [returned] = useState(() => params.get('setup_action') ?? undefined);
  useEffect(() => {
    if (!params.has('setup_action') && !params.has('installation_id')) return;
    const next = new URLSearchParams(params);
    next.delete('setup_action');
    next.delete('installation_id');
    setParams(next, { replace: true });
    reload();
    // Read once on arrival.
  }, []);
  const { enabled: publicEnabled } = usePublicRepositories();
  const issueCount = useRepositoryIssueCount();
  // LOOK370 (compare 112): several repositories at once. A row that does not use the pool has a tick; the bar's one Turn on
  // opens the Turn on wizard at Review with every ticked repository (?repo= once for each).
  const [picked, setPicked] = useState<ReadonlySet<string>>(new Set());
  const all = result.state === 'ready' ? result.data.items : undefined;
  const nPublic = all?.filter((r) => r.visibility === 'public').length;
  const nPrivate = all && nPublic !== undefined ? all.length - nPublic : undefined;
  const count = (label: string, n: number | undefined) =>
    n === undefined ? label : `${label} ${n}`;
  const tabs: PageTab[] = [
    { id: 'private', label: count(W.tabPrivate, nPrivate), to: REPOSITORIES_PATH },
    {
      id: 'public',
      label: count(W.tabPublic, nPublic),
      to: `${REPOSITORIES_PATH}?tab=public`,
    },
    {
      id: 'issues',
      label: issueCount > 0 ? `Issues ${issueCount}` : 'Issues',
      to: REPOSITORIES_ISSUES_PATH,
      tone: issueCount > 0 ? 'problem' : undefined,
    },
  ];
  const tab = usePageTab(tabs);
  return (
    <Page>
      {returned ? (
        <Message tone={returned === 'request' ? 'needs-you' : 'done'}>
          {returned === 'request' ? W.installRequested : W.installSaved}
        </Message>
      ) : null}
      {result.state === 'ready' ? null : <PageHeader title={W.listTitle} />}
      <Load result={result} what="repositories" reload={reload}>
        {(data) => {
          const everyRow = sortRows(data.items.map((r) => rowOf(r, publicEnabled)));
          // LOOK473 (LOOK408, owner 16 Dec): Private and Public are two tabs; each has its own list and filters.
          const rows = everyRow.filter(
            (r) => (r.repo.visibility === 'public') === (tab === 'public'),
          );
          const tickable = (r: Row) => !r.repo.pool_on && !r.publicOff;
          const canTick = rows.some(tickable);
          const ticked = rows.filter((r) => tickable(r) && picked.has(r.repo.full_name));
          const publicOffTab = tab === 'public' && publicEnabled === false;
          const need = everyRow.filter((r) => r.needsYou).length;
          const using = everyRow.filter((r) => r.repo.pool_on).length;
          const shown = rows.filter(
            (r) => (!f || r.filter === f) && r.name.toLowerCase().includes(q),
          );
          const filterDefs: FilterDef[] = [
            {
              id: 'state',
              label: 'State',
              kind: 'chips',
              allLabel: 'All',
              value: f,
              options: FILTERS,
            },
          ];
          const columns: Column<Row>[] = [
            {
              id: 'name',
              header: WORDS.repo,
              cell: (r) => (
                <TextLink to={repositoryPath(r.repo.full_name)}>{r.name}</TextLink>
              ),
              sort: (r) => r.name,
              grow: 2,
            },
            {
              id: 'state',
              header: 'State',
              cell: (r) => <Status kind={r.kind} word={r.word} />,
              sort: (r) => r.word,
            },
            {
              id: 'runs',
              header: 'Runs on',
              cell: (r) => r.runsOn,
              sort: (r) => r.runsOn,
            },
            {
              id: 'action',
              header: 'Action',
              // LOOK328: one button for each state. Not using the pool: Turn on. On the pool: Turn off (quiet, never the danger fill:
              // the pool can turn it on again), and Fix first when it needs you (CRSP936). The rest is on the repository page.
              cell: (r) =>
                r.publicOff ? (
                  // LOOK473 (LOOK408, D747): not offered while Public repositories is Off: the shared disabled-with-reason button; the reason is
                  // read out, not drawn, so the row stays one line. The one visible line and the link sit above the Public list.
                  <Button
                    disabled
                    reason={PUBLIC_WORDS.reason}
                    reasonQuiet
                    title={`${W.turnOn}: ${r.name}. ${PUBLIC_WORDS.reason}`}
                  >
                    {W.turnOn}
                  </Button>
                ) : !r.repo.pool_on ? (
                  <LinkButton
                    to={withQuery(REPOSITORY_CHANGE_PATH, { to: 'on', repo: r.repo.id })}
                  >
                    {W.turnOn}
                  </LinkButton>
                ) : (
                  // CRSP936: every repository that is on has a quiet Turn off, whatever its state. Needs you adds Fix before it.
                  <>
                    {r.needsYou ? (
                      <LinkButton to={needsPath(r.repo.full_name)}>{W.fix}</LinkButton>
                    ) : null}
                    <RowPressAction
                      label={W.turnOff}
                      name={r.name}
                      press={{
                        onPress: () =>
                          void navigate(`${repositoryPath(r.repo.full_name)}/remove`),
                        kind: 'default',
                        disabled: !admin || whyNotRemove(r.repo) !== undefined,
                        reason: session.whyNot('admin') ?? whyNotRemove(r.repo),
                      }}
                    />
                  </>
                ),
            },
          ];
          return (
            <>
              <PageHeader
                title={W.listTitle}
                lead={`${using} ${using === 1 ? 'repository uses' : 'repositories use'} the pool.${need ? ` ${need} ${need === 1 ? 'needs' : 'need'} you.` : ''}`}
                cli="crsp repo list"
              />
              <PageTabs label="Repositories sections" tabs={tabs} />
              {tab === 'issues' ? (
                <RepositoryIssues />
              ) : (
                <>
                  {publicOffTab ? (
                    <Text>
                      {W.publicOffLine}{' '}
                      <TextLink to={PUBLIC_SETTING_PATH}>{PUBLIC_WORDS.change}</TextLink>
                    </Text>
                  ) : null}
                  {rows.length === 0 && syncing ? (
                    <Pane title={W.listTitle}>
                      <Empty title="Reading the list from GitHub." />
                    </Pane>
                  ) : rows.length === 0 && everyRow.length > 0 ? (
                    <Pane title={W.listTitle}>
                      <Empty title={tab === 'public' ? W.noPublic : W.noPrivate} />
                    </Pane>
                  ) : rows.length === 0 ? (
                    <Pane title={W.listTitle}>
                      <Empty
                        title="No repositories yet. Install the App on a repository to start."
                        action={
                          <InstallAppButton label={W.accessLink} onReturn={reload} />
                        }
                      />
                    </Pane>
                  ) : (
                    <ViewFrame
                      fullScreen={false}
                      title={W.listTitle}
                      count={shown.length}
                      filters={filterDefs}
                      words={FRAME_WORDS}
                      controls={
                        <FilterBar
                          label={W.listTitle}
                          search={{
                            value: fv.q ?? '',
                            onChange: (x) => setFv('q', x),
                            label: W.search,
                          }}
                          filters={filterDefs}
                          onChange={(_id, x) => setFv('state', x)}
                          fold={false}
                          // UX-12: where rows can be ticked, Select all N and Clear sit in the toolbar.
                          extra={
                            canTick ? (
                              <>
                                <Button
                                  onPress={() =>
                                    setPicked(
                                      new Set(
                                        shown
                                          .filter(tickable)
                                          .map((r) => r.repo.full_name),
                                      ),
                                    )
                                  }
                                  disabled={!shown.some(tickable)}
                                  title="Nothing here can be ticked."
                                >
                                  {W.selectAll(shown.filter(tickable).length)}
                                </Button>
                                <Button
                                  onPress={() => setPicked(new Set())}
                                  disabled={ticked.length === 0}
                                  title="Nothing is ticked."
                                >
                                  {W.clearTicks}
                                </Button>
                              </>
                            ) : undefined
                          }
                          count={`${shown.length} ${shown.length === 1 ? 'repository' : 'repositories'}`}
                        />
                      }
                    >
                      <Table
                        caption={W.listTitle}
                        columns={columns}
                        rows={shown}
                        rowKey={(r) => r.repo.full_name}
                        {...(canTick
                          ? {
                              selected: picked,
                              onToggle: (k: string) =>
                                setPicked((p) => {
                                  const n = new Set(p);
                                  if (!n.delete(k)) n.add(k);
                                  return n;
                                }),
                              pickable: tickable,
                              toggleLabel: (r: Row) => W.tickTo(r.name),
                            }
                          : {})}
                      />
                    </ViewFrame>
                  )}
                  <AccessLink admin={admin} onReturn={reload} />
                  {canTick ? (
                    <ActionBar
                      label={W.listTitle}
                      status={W.selected(ticked.length)}
                      primary={
                        <Button
                          kind="primary"
                          disabled={!admin || ticked.length === 0}
                          reason={session.whyNot('admin') ?? W.turnOnReason}
                          onPress={() =>
                            void navigate(
                              `${REPOSITORY_CHANGE_PATH}?to=on&${ticked.map((r) => `repo=${r.repo.id}`).join('&')}`,
                            )
                          }
                        >
                          {W.turnOnN(ticked.length)}
                        </Button>
                      }
                    />
                  ) : null}
                </>
              )}
            </>
          );
        }}
      </Load>
    </Page>
  );
}

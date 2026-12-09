// CRSP734 (prototype `elements9.RepositoriesScreen`): Setup > Repositories. One table of the repositories the crsp App
// sees: its state, where its jobs run, its jobs today (when the controller reports them), Fix or Turn on, and Remove
// (which opens the short Remove wizard). The console's own list (turn several on or off at once, repair, the App,
// organisation pools, runs-on pull requests, the GitHub sync notes) is kept in the one More section at the end.
import { ElementProblems, ofKinds } from '../../../doctor/ElementProblems';
import {
  ActionBar,
  Empty,
  FilterBar,
  LinkButton,
  MoreSection,
  Page,
  PageHeader,
  Pane,
  RowPressAction,
  Status,
  Table,
  TextLink,
  useQueryFilters,
  type Column,
  type StatusKind,
} from '@snap/ui';
import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { TIMING } from '../../../../timing';
import { useClient } from '../../../../api/api';
import { useLoad } from '../../../../api/hooks';
import { useSession } from '../../../../auth/session';
import { useVersion } from '../../../../live/LiveProvider';
import { Load } from '../../../common';
import { InstallAppButton } from '../../../repositories/InstallApp';
import { RepositoriesList } from '../../../repositories/Repositories';
import { needNotMet, needsPath } from '../../../repositories/needs';
import { allRepositories, type Repository } from '../../../repositories/plans';
import { runnerKindText } from '../../../repositories/runnerKinds';
import { repoShort } from '../../common/format';
import {
  REPOSITORY_ADD_PATH,
  REPOSITORY_CHANGE_PATH,
  repositoryPath,
  withQuery,
} from '../../common/links';
import { useRepoActivity } from '../../common/model/seams';
import { WORDS } from '../../common/words';
import { whyNotRemove } from './operation';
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
}

/** One row of the table: the state in words, and whether the repository needs the person. */
export function rowOf(r: Repository): Row {
  const needsYou = r.pool_on && (r.problem !== undefined || needNotMet(r));
  const filter = needsYou ? 'needs' : r.pool_on ? 'using' : 'off';
  return {
    repo: r,
    name: repoShort(r.full_name),
    needsYou,
    filter,
    kind: needsYou ? 'failed' : r.pool_on ? 'ok' : 'off',
    word: needsYou ? W.stateNeeds : r.pool_on ? W.stateUsing : W.stateOff,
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
  const activity = useRepoActivity();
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
  const jobsToday = (full: string): number | undefined => {
    const a = activity?.find((x) => x.repo === full);
    return a ? a.running + a.waiting + a.finished : undefined;
  };
  return (
    <Page>
      {result.state === 'ready' ? null : <PageHeader title={W.listTitle} />}
      <Load result={result} what="repositories" reload={reload}>
        {(data) => {
          const rows = sortRows(data.items.map(rowOf));
          const need = rows.filter((r) => r.needsYou).length;
          const using = rows.filter((r) => r.repo.pool_on).length;
          const shown = rows.filter(
            (r) => (!f || r.filter === f) && r.name.toLowerCase().includes(q),
          );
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
            ...(activity
              ? [
                  {
                    id: 'jobs',
                    header: 'Jobs today',
                    cell: (r: Row) => String(jobsToday(r.repo.full_name) ?? 0),
                    sort: (r: Row) => jobsToday(r.repo.full_name) ?? 0,
                  },
                ]
              : []),
            {
              id: 'action',
              header: 'Action',
              cell: (r) =>
                r.needsYou ? (
                  <LinkButton to={needsPath(r.repo.full_name)}>{W.fix}</LinkButton>
                ) : !r.repo.pool_on ? (
                  <LinkButton
                    to={withQuery(REPOSITORY_CHANGE_PATH, { to: 'on', repo: r.repo.id })}
                  >
                    {W.turnOn}
                  </LinkButton>
                ) : null,
            },
            {
              id: 'remove',
              header: W.remove,
              cell: (r) =>
                r.repo.pool_on ? (
                  <RowPressAction
                    label={W.remove}
                    name={r.name}
                    press={{
                      onPress: () =>
                        void navigate(`${repositoryPath(r.repo.full_name)}/remove`),
                      kind: 'danger',
                      disabled: !admin || whyNotRemove(r.repo) !== undefined,
                      reason: session.whyNot('admin') ?? whyNotRemove(r.repo),
                    }}
                  />
                ) : null,
            },
          ];
          return (
            <>
              <PageHeader
                title={W.listTitle}
                lead={`${using} ${using === 1 ? 'repository uses' : 'repositories use'} the pool.${need ? ` ${need} ${need === 1 ? 'needs' : 'need'} you.` : ''}`}
                cli="crsp repo list"
              />
              <FilterBar
                label={W.listTitle}
                search={{
                  value: fv.q ?? '',
                  onChange: (x) => setFv('q', x),
                  label: W.search,
                }}
                filters={[
                  {
                    id: 'state',
                    label: 'State',
                    kind: 'chips',
                    allLabel: 'All',
                    value: f,
                    options: FILTERS,
                  },
                ]}
                onChange={(_id, x) => setFv('state', x)}
                count={`${shown.length} ${shown.length === 1 ? 'repository' : 'repositories'}`}
              />
              {rows.length === 0 && syncing ? (
                <Pane title={W.listTitle}>
                  <Empty title="Reading the list from GitHub." />
                </Pane>
              ) : rows.length === 0 ? (
                <Pane title={W.listTitle}>
                  <Empty
                    title="No repositories yet. Install the App on a repository to start."
                    action={<InstallAppButton label={W.addTitle} onReturn={reload} />}
                  />
                </Pane>
              ) : (
                <Pane title={W.listTitle} count={rows.length}>
                  <Table
                    caption={W.listTitle}
                    columns={columns}
                    rows={shown}
                    rowKey={(r) => r.repo.full_name}
                  />
                </Pane>
              )}
              <ElementProblems
                match={ofKinds('repository')}
                title="Repository issues"
                emptyText="No repository has an issue."
              />
              <ActionBar
                label={W.listTitle}
                primary={
                  <LinkButton kind="primary" to={REPOSITORY_ADD_PATH}>
                    {W.addTitle}
                  </LinkButton>
                }
              />
            </>
          );
        }}
      </Load>
      {result.state === 'ready' && result.data.items.length > 0 ? (
        <MoreSection title={WORDS.more}>
          <RepositoriesList embedded />
        </MoreSection>
      ) : null}
    </Page>
  );
}

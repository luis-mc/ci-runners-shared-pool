// The checks of one commit (prototype Checks7Screen, LOOK166; Q-R2). Required checks and failed ones first; each
// check names its app, state and time and links to crsp's own run or job. When GitHub lets crsp read none of them
// the page shows the grant card (GrantGuide). The page passes data only: every part is from @crsp/ui.
import {
  ActionBar,
  Button,
  ExternalButton,
  LinkButton,
  Message,
  Page,
  PageHeader,
  Stack,
  Status,
  Table,
  Text,
  TextLink,
  formatDuration,
  type Column,
} from '@snap/ui';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { ApiError, unwrap, useClient } from '../../api/api';
import { useLoad } from '../../api/hooks';
import { checksKey } from '../../api/cache';
import { Load } from '../common';
import { GrantGuide } from '../GrantGuide';
import { RunsOnChips } from '../crsp/common/runsOn';
import { RUNS_ON_WORDS } from '../crsp/common/words';
import { repoShort } from '../crsp/common/format';
import { useNoCrumbs } from '../crsp/common/listParts';
import {
  CHECKS_PERMISSIONS,
  CHECK_RANK,
  STATE_KIND,
  STATE_WORDS,
  checkLink,
  firstFailedLink,
  leadLine,
  problemLine,
  resultLine,
  shortSha,
  sortChecks,
  statusLine,
  waitingCount,
  countOf,
  type CommitCheck,
  type CommitChecks,
} from './checksWords';

const columns: Column<CommitCheck>[] = [
  {
    id: 'state',
    header: 'Result',
    cell: (c) => <Status kind={STATE_KIND[c.state]} word={STATE_WORDS[c.state]} />,
    sort: (c) => CHECK_RANK[c.state],
  },
  {
    id: 'name',
    header: 'Name',
    grow: 2,
    cell: (c) => {
      const to = checkLink(c);
      return to ? <TextLink to={to}>{c.name}</TextLink> : c.name;
    },
    title: (c) => c.name,
  },
  {
    id: 'note',
    header: 'What happened',
    grow: 3,
    cell: (c) => c.note ?? '',
    title: (c) => c.note ?? '',
  },
  {
    id: 'where',
    header: RUNS_ON_WORDS.runsOn,
    cell: (c) => (c.runs_on ? <RunsOnChips on={[c.runs_on]} /> : (c.where ?? '')),
  },
  {
    id: 'req',
    header: 'Needed to merge',
    secondary: true,
    cell: (c) => (c.required ? 'Yes' : 'No'),
  },
  {
    id: 'secs',
    header: 'Time',
    secondary: true,
    cell: (c) => (c.seconds ? formatDuration(c.seconds * 1000) : ''),
  },
];

export function ChecksPage() {
  // LOOK358 (D544, LOOK310): no page of the console draws a breadcrumb, as the prototype's checks page.
  useNoCrumbs();
  const { sha = '' } = useParams();
  const [params] = useSearchParams();
  const repository = params.get('repository') ?? undefined;
  const client = useClient();
  const { result, reload } = useLoad(
    () =>
      unwrap(
        client.GET('/api/v1/commits/{sha}/checks', {
          params: {
            path: { sha },
            ...(repository ? { query: { repository } } : {}),
          },
        }),
      ),
    [sha, repository],
    [],
    { cache: checksKey(sha, repository) },
  );
  const refused =
    result.state === 'failed' &&
    result.error instanceof ApiError &&
    result.error.code === 'needs_permission';
  return (
    <Page>
      {refused ? (
        <>
          <PageHeader title={`Checks of ${shortSha(sha)}`} />
          <GrantGuide permissions={CHECKS_PERMISSIONS} onReady={reload} />
        </>
      ) : result.state === 'loading' || (result.state === 'failed' && !result.data) ? (
        <>
          <PageHeader title={`Checks of ${shortSha(sha)}`} />
          <Load result={result} what="the checks" reload={reload}>
            {(d) => <ChecksBody d={d} reload={reload} />}
          </Load>
        </>
      ) : (
        <Load result={result} what="the checks" reload={reload}>
          {(d) => <ChecksBody d={d} reload={reload} />}
        </Load>
      )}
    </Page>
  );
}

function ChecksBody({ d, reload }: { d: CommitChecks; reload: () => void }) {
  const nav = useNavigate();
  const rows = sortChecks(d.items);
  const problem = problemLine(rows);
  const failedTo = firstFailedLink(rows);
  const missing = d.missing_permissions ?? [];
  const cancelled = countOf(rows, 'cancelled') > 0;
  const failed = rows.some((c) => c.state === 'failed');
  return (
    <Stack>
      <PageHeader
        title={[d.message ?? `Commit ${shortSha(d.sha)}`, repoShort(d.repository)].join(
          ' · ',
        )}
        lead={leadLine(d)}
      />
      {missing.length > 0 ? <GrantGuide permissions={missing} onReady={reload} /> : null}
      {rows.length > 0 ? (
        <Text>
          <Status
            kind={
              failed
                ? 'failed'
                : waitingCount(rows)
                  ? 'waiting'
                  : cancelled
                    ? 'off'
                    : 'ok'
            }
            word={
              failed
                ? 'not ready to merge'
                : waitingCount(rows)
                  ? 'not finished'
                  : cancelled
                    ? 'cancelled'
                    : 'ready to merge'
            }
          />{' '}
          {resultLine(rows)}
        </Text>
      ) : null}
      {problem ? (
        <Message
          tone="problem"
          action={
            failedTo ? (
              <Button onPress={() => void nav(failedTo)}>Open the failed step</Button>
            ) : undefined
          }
        >
          {problem}
        </Message>
      ) : null}
      <Table
        title="Checks"
        caption="Every check of this commit, failed ones first"
        columns={columns}
        rows={rows}
        rowKey={(c) => `${c.name}:${c.run_id ?? 0}:${c.job_id ?? 0}`}
        fold="lines"
        oneLine
      />
      <ActionBar
        status={statusLine(rows)}
        secondary={
          d.pull_request?.url?.startsWith('https://') ? (
            <ExternalButton href={d.pull_request.url}>
              Open the pull request
            </ExternalButton>
          ) : undefined
        }
        primary={
          failedTo ? (
            <LinkButton kind="primary" to={failedTo}>
              Open the failed step
            </LinkButton>
          ) : undefined
        }
      />
    </Stack>
  );
}

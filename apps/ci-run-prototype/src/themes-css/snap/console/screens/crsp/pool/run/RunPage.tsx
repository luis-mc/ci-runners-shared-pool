// CRSP733 WP-B (prototype LOOK119, LOOK201, LOOK207, LOOK212 `RunScreen`): the run page. Title and lead, the failure line, the
// run's facts, its jobs on one clock (a job line picks that job's log, each job name is a link to its page), the log of the
// picked job, one search over every job's log, the actions, and ONE collapsed "More" section that keeps what the console
// shipped and the prototype has no place for. The page passes data only: every part is from @crsp/ui or `crsp/common`.
import {
  FactGrid,
  Message,
  MoreSection,
  Page,
  PageHeader,
  Pane,
  SearchBar,
  Stack,
  Table,
  Button,
  Text,
  type Column,
} from '@snap/ui';
import { useMemo, useState } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { useSession } from '../../../../auth/session';
import { Load } from '../../../common';
import { RunActionBar } from '../../common/actions';
import { RunLead, runCrumbs, usePageCrumbs } from '../../common/crumbs';
import { FailureNote } from '../../common/failure';
import { runFacts } from '../../common/facts';
import { JobLogViewer, Marked, type LogFocus } from '../../common/jobLog';
import { useNowSeconds } from '../../common/model/hooks';
import { useRunPage, type RunPageData } from '../../common/model/pages';
import { useRunLogSearch, type RunLogHit } from '../../common/model/seams';
import type { RunDef, RunView } from '../../common/model/types';
import { RUN_WORDS } from '../../common/runPageWords';
import { WORDS } from '../../common/words';
import { RunFlowView, RunJobsView } from '../../common/runFlow';
import { RunsTimeline } from '../../common/runsTimeline';
import { runLabel } from '../../common/words';
import { RunMore } from './RunMore';

export function RunPage() {
  const { runId = '' } = useParams();
  const [params, setParams] = useSearchParams();
  const attempt = Number(params.get('attempt')) || undefined;
  const { result, reload } = useRunPage(Number(runId), attempt);
  return (
    <Page>
      <Load result={result} what="the run" reload={reload} heading={WORDS.run}>
        {(d) => (
          <RunBody
            key={`${d.view.def.id}-${d.view.def.attempt}`}
            data={d}
            onAttempt={(a) => setParams({ attempt: String(a) })}
            onChanged={reload}
          />
        )}
      </Load>
    </Page>
  );
}

/** What the lead does not say: the attempt. */
function attemptWords(d: RunDef): string {
  if (d.attempts <= 1) return '';
  return RUN_WORDS.attemptOf(d.attempt, d.attempts, d.actor || 'someone');
}

function RunBody({
  data,
  onAttempt,
  onChanged,
}: {
  data: RunPageData;
  onAttempt: (a: number) => void;
  onChanged: () => void;
}) {
  const run = data.view;
  const def = run.def;
  const session = useSession();
  const now = useNowSeconds();
  usePageCrumbs(runCrumbs(run));
  const fail = run.jobs.find((j) => j.state === 'failed' || j.state === 'timed out');
  return (
    <Stack>
      <PageHeader title={runLabel(def)} />
      <RunLead run={def} extra={attemptWords(def) || undefined} />
      {fail?.failedStep ? <FailureNote job={fail} step={fail.failedStep} /> : null}
      {run.state === 'cancelled' && def.note ? (
        <Message tone="note">{def.note}</Message>
      ) : null}
      <Pane title="Run">
        <FactGrid dense items={runFacts(run, 'page')} />
      </Pane>
      <RunLogs run={run} now={now} />
      <MoreSection title={RUN_WORDS.moreTitle}>
        <Text tone="muted">{RUN_WORDS.moreRun}</Text>
        <RunMore data={data} onAttempt={onAttempt} onChanged={onChanged} />
      </MoreSection>
      <RunActionBar
        run={run}
        canChange={session.can('admin')}
        whyNot={session.whyNot('admin')}
        onChanged={onChanged}
      />
    </Stack>
  );
}

interface ResultRow {
  hit: RunLogHit;
  job: string;
}

/**
 * The run as GitHub shows it: its jobs on one clock (a job line picks that job; its name opens the job page), the picked
 * job's log, and one search over the logs of every job. The search needs the controller's run-wide search (a seam, CRSP728):
 * while it is not there the box is not drawn and the job's log has its own search.
 */
function RunLogs({ run, now }: { run: RunView; now: number }) {
  const [params, setParams] = useSearchParams();
  const [q, setQ] = useState('');
  const [results, setResults] = useState(true);
  const [focus, setFocus] = useState<LogFocus | undefined>(undefined);
  const wanted = run.jobs.find((j) => String(j.def.id) === params.get('job'));
  const first =
    run.jobs.find((j) => j.state === 'failed' || j.state === 'timed out') ??
    run.jobs.find((j) => j.state === 'running') ??
    run.jobs[0];
  const job = wanted ?? first;
  const searching = q.trim().length >= 2;
  const found = useRunLogSearch(run.def.id, searching ? q : '');
  const select = (id: number) => {
    const next = new URLSearchParams(params);
    next.set('job', String(id));
    setParams(next, { replace: true });
    setFocus(undefined);
  };
  const rows: ResultRow[] = useMemo(
    () =>
      (found ?? []).map((hit) => ({
        hit,
        job: run.jobs.find((j) => j.def.id === hit.jobId)?.def.name ?? `Job ${hit.jobId}`,
      })),
    [found, run],
  );
  const columns: Column<ResultRow>[] = [
    { id: 'job', header: 'Job', cell: (r) => r.job, grow: 1 },
    { id: 'step', header: 'Step', cell: (r) => `Step ${r.hit.step}`, secondary: true },
    { id: 'line', header: 'Line', cell: (r) => String(r.hit.no), secondary: true },
    {
      id: 'text',
      header: 'Text',
      cell: (r) => <Marked text={r.hit.text} query={q} />,
      grow: 3,
    },
  ];
  const pick = (r: ResultRow) => {
    select(r.hit.jobId);
    setResults(false);
    setFocus({ step: r.hit.step, no: r.hit.no, token: Date.now() });
  };
  if (!job) return null;
  const showResults = found !== undefined && searching && results;
  const body = showResults ? (
    rows.length > 0 ? (
      <Table
        caption={RUN_WORDS.searchResults}
        columns={columns}
        rows={rows}
        rowKey={(r) => `${r.hit.jobId}-${r.hit.step}-${r.hit.no}`}
        oneLine
        action={{
          label: 'Open',
          press: (r) => ({ onPress: () => pick(r) }),
          name: (r) => `${r.job}, step ${r.hit.step}, line ${r.hit.no}`,
        }}
        onPick={pick}
      />
    ) : (
      <Text tone="muted">{RUN_WORDS.noLogLine(q.trim())}</Text>
    )
  ) : (
    <Stack>
      {found !== undefined && searching ? (
        <Text>
          {RUN_WORDS.matches(rows.length)}{' '}
          <Button onPress={() => setResults(true)}>{RUN_WORDS.backToResults}</Button>
        </Text>
      ) : null}
      <JobLogViewer
        key={job.def.id}
        job={job}
        search={found === undefined ? 'own' : 'none'}
        highlight={found !== undefined && searching ? q : ''}
        focus={focus}
        pageLink
      />
    </Stack>
  );
  return (
    <>
      <Pane title={RUN_WORDS.timeline} count={run.jobs.length}>
        <RunsTimeline runs={[run]} t={now} header="summary" />
      </Pane>
      <Pane title={WORDS.runsViewFlow} count={run.jobs.length}>
        <RunFlowView run={run} />
      </Pane>
      <Pane title={WORDS.flowAllJobs} count={run.jobs.length}>
        <RunJobsView run={run} currentId={job.def.id} />
      </Pane>
      {found !== undefined ? (
        <SearchBar
          value={q}
          onChange={(v) => {
            setQ(v);
            setResults(true);
          }}
          label={RUN_WORDS.searchLogs}
          placeholder={RUN_WORDS.searchLogsPlaceholder}
        />
      ) : null}
      {body}
    </>
  );
}

// CRSP770 (prototype LOOK216 `reporting11.JobsIssues`, owner 08 Dec): the Jobs Issues tab. Stuck jobs first (no free
// slot will take them: they need the owner), with why each waits; then the jobs that failed or timed out in the last
// hour, and a link to every failed job in History. A pane with problems takes the problem tone.
import { Empty, Loading, Pane, TextLink } from '@snap/ui';
import { JOBS_HISTORY, listPath } from '../../common/links';
import { JobsByRun } from '../../common/runJobs';
import { TAB_WORDS } from '../../common/words';
import { useJobIssues } from './jobsTop';

/** The Failed state of Jobs (D514): the jobs that are stuck, and the ones that failed in the last hour. */
export function JobIssuesPanes() {
  const issues = useJobIssues();
  return (
    <>
      {!issues ? (
        <Loading what="Loading the jobs" />
      ) : (
        <>
          <Pane
            title={TAB_WORDS.stuck}
            count={issues.stuck.length}
            tone={issues.stuck.length ? 'problem' : undefined}
          >
            {issues.stuck.length === 0 ? (
              <Empty title={TAB_WORDS.stuckEmpty} />
            ) : (
              <JobsByRun caption={TAB_WORDS.stuck} jobs={issues.stuck} time="live" why />
            )}
          </Pane>
          <Pane
            title={TAB_WORDS.failedHour}
            count={issues.failed.length}
            tone={issues.failed.length ? 'problem' : undefined}
          >
            {issues.failed.length === 0 ? (
              <Empty title={TAB_WORDS.failedHourEmpty} />
            ) : (
              <JobsByRun
                caption={TAB_WORDS.failedHour}
                jobs={issues.failed}
                time="history"
              />
            )}
            <TextLink to={listPath(JOBS_HISTORY, { result: 'failed' })}>
              {TAB_WORDS.allFailed}
            </TextLink>
          </Pane>
        </>
      )}
    </>
  );
}

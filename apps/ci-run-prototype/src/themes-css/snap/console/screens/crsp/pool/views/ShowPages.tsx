// LOOK304 (owner decisions D532, D533, D534): Timeline, Board and History are Pool pages. Each shows what the Runs tab's view
// showed, or with `?show=jobs` what the Jobs tab's view showed. The pages below only pick the view; each keeps its own
// content, filters and parts.
import { useShow } from '../../common/showSwitch';
import { JobsHistoryPage } from '../jobs/JobsHistoryPage';
import { JobsLivePage } from '../jobs/JobsLivePage';
import { RunsHistoryPage } from '../runs/RunsHistoryPage';
import { RunsLivePage } from '../runs/RunsLivePage';

export function TimelinePage() {
  return useShow() === 'jobs' ? (
    <JobsLivePage view="timeline" />
  ) : (
    <RunsLivePage view="timeline" />
  );
}

export function BoardPage() {
  return useShow() === 'jobs' ? (
    <JobsLivePage view="board" />
  ) : (
    <RunsLivePage view="board" />
  );
}

export function HistoryPage() {
  return useShow() === 'jobs' ? <JobsHistoryPage /> : <RunsHistoryPage />;
}

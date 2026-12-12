// LOOK304 (owner decisions D532, D533, D534): Timeline, Board and History are Pool pages. Each shows what the Runs tab's view
// showed, or with `?show=jobs` what the Jobs tab's view showed. The pages below only pick the view; each keeps its own
// content, filters and parts.
import { useShow } from '../../common/showSwitch';
import { JobsHistoryView } from './JobsHistory';
import { JobsLiveView } from './JobsLive';
import { RunsHistoryView } from './RunsHistory';
import { RunsLiveView } from './RunsLive';

export function TimelinePage() {
  return useShow() === 'jobs' ? (
    <JobsLiveView view="timeline" />
  ) : (
    <RunsLiveView view="timeline" />
  );
}

export function BoardPage() {
  return useShow() === 'jobs' ? (
    <JobsLiveView view="board" />
  ) : (
    <RunsLiveView view="board" />
  );
}

export function HistoryPage() {
  return useShow() === 'jobs' ? <JobsHistoryView /> : <RunsHistoryView />;
}

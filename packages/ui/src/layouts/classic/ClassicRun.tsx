// LOOK90: the Classic arrangement of a run (the approved prototype): the Pool tabs in the section line, the title
// "Run" with its one line, one status line and the step board of this run's jobs in a numbered pane. The prototype shows
// the board only; the console's own head, facts, graph, savings, timeline and jobs table stay one fold below, a
// deliberate difference. Every part is shared (Tabs, PageHeader, Pane, StepBoard, Disclosure); the page passes data.
import { useId, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { LinkButton } from '../../components/Button';
import { Segmented, Tabs } from '../../components/Controls';
import { LiveMark, LiveProvider, useLive } from '../../components/Live';
import { Cluster, PageHeader } from '../../components/layout';
import { Pane } from '../../components/Pane';
import { Disclosure } from '../../components/Rows';
import { StepBoard } from '../../components/StepBoard';
import { STEP_VIEWS, type StepView } from '../../components/StepBoard.model';
import type { RunScreenData, RunTemplateProps } from '../registry';
import { RUN_WORDS, STEP_WORDS, runStatus, runStepJobs } from '../bulletin/overview/Run';

const POOL_TABS = [
  { id: 'overview', label: 'Overview', to: '/pool' },
  { id: 'live', label: 'Live', to: '/pool/live' },
  { id: 'queue', label: 'Queue Analysis', to: '/pool/queue' },
  { id: 'jobs', label: 'Jobs', to: '/pool/jobs' },
  { id: 'machines', label: 'Machines', to: '/pool/machines' },
] as const;

/** The board of the run: the view switch and the live mark with Pause; Pause holds the picture, the data keeps coming. */
function RunPane({ data }: { data: RunScreenData }) {
  const id = useId();
  const live = useLive();
  const held = useRef(data);
  if (!live.paused) held.current = data;
  const shown = held.current;
  const jobs = useMemo(() => runStepJobs(shown.jobs), [shown]);
  const [view, setView] = useState<StepView>('board');
  const [sel, setSel] = useState<string | null>(null);
  return (
    <Pane title={STEP_WORDS.title} number={1}>
      <Cluster>
        <Segmented<StepView>
          label={STEP_WORDS.views}
          options={STEP_VIEWS.map((v) => ({ value: v, label: STEP_WORDS.view[v] }))}
          value={view}
          onChange={(v) => v && setView(v)}
          allLabel={null}
        />
        <LiveMark />
      </Cluster>
      <p role="status">{runStatus(shown)}</p>
      <StepBoard
        jobs={jobs}
        words={STEP_WORDS}
        bare
        view={view}
        selected={sel}
        onSelect={setSel}
        id={`${id}-steps`}
        action={(job) => (
          <LinkButton to={`/pool/jobs/${job.id}`} kind="primary">
            {RUN_WORDS.open} ›
          </LinkButton>
        )}
      />
    </Pane>
  );
}

export function ClassicRun({ data, slots }: RunTemplateProps) {
  const navigate = useNavigate();
  return (
    <>
      <Tabs
        label="Pool sections"
        section
        tabs={POOL_TABS}
        current="jobs"
        onChange={(t) => void navigate(POOL_TABS.find((x) => x.id === t)?.to ?? '/pool')}
      />
      <PageHeader title={RUN_WORDS.title} lead={RUN_WORDS.lead} />
      {data ? (
        <LiveProvider>
          <RunPane data={data} />
        </LiveProvider>
      ) : null}
      <Disclosure summary={RUN_WORDS.details}>
        {slots.head}
        {slots.details}
      </Disclosure>
    </>
  );
}

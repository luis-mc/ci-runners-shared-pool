// LOOK201 (LOOK211: shared UI `ds-job-log`), reduced by LOOK297: a log that is not a job's timeline (the repository
// wizard's operation log) is the shared RowTimeline in its flat form: one row per step, each opening to its numbered
// lines, with the timeline's own log tools. This file keeps the data types and the line part (`LogLines.tsx`) under their
// old names and the small wrapper (icon, name, result) around the flat timeline; it has no step list of its own.
import { Link } from 'react-router-dom';
import {
  JobLogIcon,
  type JobLogFocus,
  type JobLogHit,
  type JobLogStepData,
} from './LogLines';
import { RowTimeline, type TLItem } from './RowTimeline';
import type { StatusKind } from './Status';

export * from './LogLines';

export interface JobLogProps {
  jobId: number;
  name: string;
  kind: StatusKind;
  stateWord: string;
  /** The result in words next to the name: "failed in 2 min 13 s". */
  sub: string;
  steps: readonly JobLogStepData[];
  /** Shown instead of the steps when no step has a line yet. */
  emptyText: string;
  focus?: JobLogFocus | undefined;
  /** `own` (the default): the timeline's tools carry a search box for this log (hits from `searchHits`, else the lines read so far). `none`: the page searches and `highlight` marks its text. */
  search?: 'own' | 'none' | undefined;
  searchHits?: ((query: string) => readonly JobLogHit[]) | undefined;
  highlight?: string | undefined;
  /** The job's own page, linked once in the header (the run page shows one job's log at a time). */
  pageLink?: string | undefined;
  onPickStep?: ((n: number) => void) | undefined;
  onOpenStep?: ((n: number) => void) | undefined;
  loadingText?: string | undefined;
}

export function JobLog({
  jobId,
  name,
  kind,
  stateWord,
  sub,
  steps,
  emptyText,
  focus,
  search = 'own',
  searchHits,
  highlight = '',
  pageLink,
  onPickStep,
  onOpenStep,
  loadingText,
}: JobLogProps) {
  const hasLines = steps.some((s) => s.lineCount > 0 || s.loaded === false);
  const items: TLItem[] = steps.map((s) => ({
    id: `${jobId}-${s.n}`,
    label: s.name,
    status: s.kind,
    start: 0,
    end: 0,
    waiting: true,
    value: s.time,
    words: `${s.name}: ${s.stateWord}`,
    log: {
      items: s.items,
      lineCount: s.lineCount,
      errorNo: s.errorNo,
      loaded: s.loaded,
      loading: s.loading,
    },
    logKey: s.n,
  }));
  return (
    <section className="ds-job-log" aria-label={`Log of ${name}`}>
      <header className="ds-job-log__head">
        <JobLogIcon kind={kind} word={stateWord} />
        <h3 className="ds-job-log__title">{name}</h3>
        <span className="ds-job-log__sub">{sub}</span>
        {pageLink ? (
          <Link className="ds-link ds-job-log__page" to={pageLink}>
            Open job page →
          </Link>
        ) : null}
      </header>
      {hasLines ? (
        <RowTimeline
          flat
          label={`Steps of ${name}`}
          groups={[{ id: `steps-${jobId}`, items }]}
          from={0}
          to={1}
          tick={() => ''}
          emptyText={emptyText}
          logs={{
            id: jobId,
            focus,
            onPick: onPickStep,
            onOpen: onOpenStep,
            loadingText,
            search,
            highlight,
            searchHits,
          }}
        />
      ) : (
        <p className="ds-job-log__empty">{emptyText}</p>
      )}
    </section>
  );
}

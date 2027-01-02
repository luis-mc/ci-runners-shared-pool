// "Where the jobs are" on the Radar Overview (CRSP508): the six steps of a job as columns, a row for each repository,
// one chip for each job. The Tree and Table views are the shared Step board (component 97) over the same jobs. The
// jobs come from the orbit model, so the board and the map always say the same.
import { useId, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { LinkButton } from '../../components/Button';
import { Segmented } from '../../components/Controls';
import { formatDuration } from '../../components/format';
import {
  STEP_BOARD_WORDS,
  StepBoard,
  type StepBoardWords,
} from '../../components/StepBoard';
import type { StepJob, StepView } from '../../components/StepBoard.model';
import {
  STEP_IDS,
  indexOrbit,
  openTarget,
  reasonShort,
  type OrbitJob,
  type OrbitModel,
  type StepId,
} from './orbitData';
import { STEP_HINTS, STEP_NAMES, WORDS } from './overviewWords';

/** The glyph of a chip's tone, as the prototype's Step board draws it. */
const TONE_GLYPH: Readonly<Record<OrbitJob['tone'], string>> = {
  ok: '✓',
  info: '●',
  warn: '◷',
  problem: '✕',
  off: '○',
  time: '◔',
};

/** Chips drawn in one cell before the rest becomes a count. */
const CHIPS = 4;
const BOARD_STORE = 'crsp.radar.overview.board';

function initial(): StepView {
  try {
    const v = window.localStorage.getItem(BOARD_STORE);
    if (v === 'board' || v === 'tree' || v === 'table') return v;
  } catch {
    // Storage may be blocked; the board is the default.
  }
  return 'board';
}

/** The one line of what a job is doing now. */
export function updateOf(model: OrbitModel, job: OrbitJob): string {
  if (job.step === 'finished') {
    const a = job.startedAt ? Date.parse(job.startedAt) : NaN;
    const b = job.endedAt ? Date.parse(job.endedAt) : NaN;
    return WORDS.board.finishedAfter(
      job.reason,
      Number.isNaN(a) || Number.isNaN(b) ? '' : formatDuration((b - a) / 1000),
    );
  }
  if (job.running) {
    const machine = job.machineId
      ? indexOrbit(model).machine.get(job.machineId)?.name
      : undefined;
    const t = job.startedAt ? Date.parse(job.startedAt) : NaN;
    const time = Number.isNaN(t) ? '' : formatDuration((model.asOf - t) / 1000);
    return time ? WORDS.board.runningFor(time, machine) : (machine ?? '');
  }
  return job.reason ? reasonShort(job.reason) : WORDS.board.joined;
}

export function stepJobs(model: OrbitModel): StepJob[] {
  return model.jobs.map((j) => ({
    id: j.id,
    name: j.name,
    step: j.step,
    tone: j.tone,
    update: updateOf(model, j),
    tag: j.repository,
  }));
}

const BOARD_WORDS: StepBoardWords = {
  title: WORDS.board.title,
  views: WORDS.board.view.label,
  view: {
    board: WORDS.board.view.board,
    tree: WORDS.board.view.tree,
    table: WORDS.board.view.table,
  },
  steps: STEP_NAMES,
  empty: WORDS.board.empty,
  more: WORDS.board.more,
  moreName: STEP_BOARD_WORDS.moreName,
  fewer: STEP_BOARD_WORDS.fewer,
  fewerName: STEP_BOARD_WORDS.fewerName,
  laneName: STEP_BOARD_WORDS.laneName,
  columns: WORDS.board.columns,
  pane: { close: WORDS.pane.close },
};

/** `cards`: a card for each job in its step, the finished ones too (the runner and machine boards), not chips. */
export function Board({ model, cards }: { model: OrbitModel; cards?: boolean }) {
  const id = useId();
  const [view, setView] = useState<StepView>(initial);
  const [sel, setSel] = useState<string | null>(null);
  const idx = useMemo(() => indexOrbit(model), [model]);
  const jobs = useMemo(() => stepJobs(model), [model]);
  const running = model.jobs.filter((j) => j.running).length;
  const waiting = model.jobs.length - running;
  const doneOf = (repoId: string) =>
    cards ? (model.done ?? []).filter((j) => j.repoId === repoId) : [];
  const finished = cards
    ? (model.done ?? []).length
    : model.repos.reduce((n, r) => n + r.finished, 0);

  const total = (step: StepId) =>
    step === 'finished' ? finished : model.jobs.filter((j) => j.step === step).length;

  return (
    <section className="rdr-board" aria-labelledby={`${id}-h`}>
      <header className="rdr-board__bar">
        <h2 id={`${id}-h`} className="rdr-board__title">
          {WORDS.board.title}
        </h2>
        <Segmented<StepView>
          label={WORDS.board.view.label}
          options={(['board', 'tree', 'table'] as const).map((v) => ({
            value: v,
            label: WORDS.board.view[v],
          }))}
          value={view}
          allLabel={null}
          onChange={(v) => {
            if (v === '') return;
            try {
              window.localStorage.setItem(BOARD_STORE, v);
            } catch {
              // The choice still applies for this visit.
            }
            setView(v);
          }}
        />
      </header>
      <p className="rdr-board__status" role="status">
        {WORDS.board.status(running, waiting, finished)}
      </p>
      {view === 'board' ? (
        <div className="rdr-sb" data-scope="overview">
          <ol className="rdr-sb__heads">
            {STEP_IDS.map((step) => (
              <li key={step} data-step={step} title={STEP_HINTS[step]}>
                <span>{STEP_NAMES[step]}</span> <strong>{total(step)}</strong>
              </li>
            ))}
          </ol>
          {model.repos.map((repo) => {
            const own = model.jobs.filter((j) => j.repoId === repo.id);
            const target = openTarget(model, repo.id);
            const gone = doneOf(repo.id);
            const finishedN = cards ? gone.length : repo.finished;
            const empty = own.length === 0 && finishedN === 0;
            if (empty)
              return (
                <div key={repo.id} className="rdr-sb__lane" data-empty="true">
                  <h3 className="rdr-sb__lanetitle">{repo.name}</h3>
                </div>
              );
            return (
              <div key={repo.id} className="rdr-sb__lane">
                <h3 className="rdr-sb__lanetitle">
                  {target ? <Link to={target}>{repo.name}</Link> : repo.name}{' '}
                  <span className="rdr-dim">
                    {WORDS.board.jobs(own.length + finishedN)}
                  </span>
                </h3>
                <ul className="rdr-sb__cells">
                  {STEP_IDS.map((step) => {
                    if (step === 'finished' && !cards)
                      return (
                        <li
                          key={step}
                          className="rdr-sb__cell"
                          data-step={step}
                          data-n={repo.finished > 0 ? 'some' : 'none'}
                        >
                          <p className="rdr-sb__cellhead">
                            {STEP_NAMES[step]} <strong>{repo.finished}</strong>
                          </p>
                          {repo.finished > 0 ? (
                            <span className="rdr-sb__count">
                              <span aria-hidden="true">{TONE_GLYPH.ok}</span>{' '}
                              {repo.finished}
                            </span>
                          ) : null}
                        </li>
                      );
                    const here = (cards ? [...own, ...gone] : own).filter(
                      (j) => j.step === step,
                    );
                    const limit = cards ? 5 : CHIPS;
                    const shown = here.length > limit + 1 ? here.slice(0, limit) : here;
                    const rest = here.length - shown.length;
                    return (
                      <li
                        key={step}
                        className="rdr-sb__cell"
                        data-step={step}
                        data-n={here.length > 0 ? 'some' : 'none'}
                      >
                        <p className="rdr-sb__cellhead">
                          {STEP_NAMES[step]} <strong>{here.length}</strong>
                        </p>
                        {here.length > 0 ? (
                          <div className="rdr-sb__chips">
                            {shown.map((j) =>
                              cards ? (
                                <Link
                                  key={j.id}
                                  className="ds-stepboard__card"
                                  data-tone={j.tone}
                                  to={`/pool/jobs/${j.jobId}`}
                                  title={updateOf(model, j)}
                                >
                                  <span className="ds-stepboard__l1">
                                    <span
                                      className="ds-stepboard__glyph"
                                      aria-hidden="true"
                                    >
                                      {TONE_GLYPH[j.tone]}
                                    </span>
                                    <span className="ds-stepboard__name">{j.name}</span>
                                  </span>
                                  <span className="ds-stepboard__l2">
                                    {updateOf(model, j)}
                                  </span>
                                </Link>
                              ) : (
                                <Link
                                  key={j.id}
                                  className="rdr-chip"
                                  data-tone={j.tone}
                                  to={`/pool/jobs/${j.jobId}`}
                                  title={`${j.name}: ${updateOf(model, j)}`}
                                >
                                  <span aria-hidden="true">{TONE_GLYPH[j.tone]}</span>{' '}
                                  {j.name}
                                </Link>
                              ),
                            )}
                            {rest > 0 ? (
                              <span
                                className="rdr-chip rdr-chip--more"
                                title={WORDS.board.jobs(here.length)}
                              >
                                {WORDS.board.more(rest)}
                              </span>
                            ) : null}
                          </div>
                        ) : null}
                      </li>
                    );
                  })}
                </ul>
              </div>
            );
          })}
        </div>
      ) : (
        <StepBoard
          jobs={jobs}
          words={BOARD_WORDS}
          bare
          view={view}
          selected={sel}
          onSelect={setSel}
          id={`${id}-steps`}
          action={(job) => {
            const target = idx.job.get(job.id) ? openTarget(model, job.id) : null;
            return target ? (
              <LinkButton to={target} kind="primary">
                {WORDS.pane.open} ›
              </LinkButton>
            ) : null;
          }}
        />
      )}
    </section>
  );
}

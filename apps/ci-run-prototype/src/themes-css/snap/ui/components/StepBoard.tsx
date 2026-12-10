// Component 97: the Step board. Where every job is in its six steps. Board (six lanes of job cards), tree (the steps
// as a nested list) and table views of the same jobs; a selected card opens the detail pane (104). The part reads
// `--ds-*` tokens and the type scale (UX-111), so the Text size choice moves it. It takes its jobs and its words from
// the page and holds no app copy; the page passes data only (UX-110). Cards do not slide under reduced motion
// (UX-106, in the CSS of the part).
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { DetailPane, type DetailPaneWords, DETAIL_PANE_WORDS } from './DetailPane';
import { Segmented } from './Controls';
import { LiveMark, useLiveOptional, type LiveWords } from './Live';
import {
  CHIP_LIMIT,
  STEP_TONE_GLYPH,
  STEP_VIEWS,
  chipsOf,
  lanesOf,
  movedJobs,
  stepsOf,
  type StepId,
  type StepJob,
  type StepView,
} from './StepBoard.model';

export interface StepBoardWords {
  title: string;
  /** The label of the view switch. */
  views: string;
  view: Record<StepView, string>;
  steps: Record<StepId, string>;
  /** A lane with nothing in it. */
  empty: string;
  /** `+3 more`: the rest of a crowded cell, a button on a rich board. */
  more: (n: number) => string;
  moreName: (n: number, step: string, group: string) => string;
  fewer: string;
  fewerName: (step: string, group: string) => string;
  /** A lane header (a repository) folds and opens its columns. */
  laneName: (group: string, open: boolean) => string;
  columns: { job: string; step: string; update: string };
  pane: DetailPaneWords;
}

export const STEP_BOARD_WORDS: StepBoardWords = {
  title: 'Steps',
  views: 'View',
  view: { board: 'Board', tree: 'Tree', table: 'Table' },
  steps: {
    queued: 'Queued',
    finding: 'Finding',
    room: 'Room',
    starting: 'Starting',
    running: 'Running',
    finished: 'Finished',
  },
  empty: 'Nothing here',
  more: (n) => `+${n} more`,
  moreName: (n, step, group) =>
    `Show ${n} more ${step} jobs${group ? ` of ${group}` : ''}`,
  fewer: 'Show fewer',
  fewerName: (step, group) => `Show fewer ${step} jobs${group ? ` of ${group}` : ''}`,
  laneName: (group, open) => `${open ? 'Fold' : 'Open'} ${group}`,
  columns: { job: 'Job', step: 'Step', update: 'Update' },
  pane: DETAIL_PANE_WORDS,
};

export interface StepBoardProps {
  jobs: readonly StepJob[];
  words?: StepBoardWords;
  liveWords?: LiveWords;
  /** The heading level of the title; a page has an h1, so the default is 2. */
  headingLevel?: 2 | 3;
  /** Hide the title and the view switch (a layout that draws its own frame). */
  bare?: boolean;
  /** The page picked the view (Runs > Steps shows the Board only): the Board / Tree / Table switch is not drawn. */
  noSwitch?: boolean;
  /** LOOK276 (D512): cards carry their own info and a link (`action`), one lane per `group`, no detail pane. */
  rich?: boolean;
  /** Prefix of the element ids; give each board on a page its own. */
  id?: string;
  view?: StepView;
  defaultView?: StepView;
  onViewChange?: (v: StepView) => void;
  /** The view is kept in this storage key (per user, per browser); omit to keep nothing. */
  storeKey?: string;
  selected?: string | null;
  onSelect?: (id: string | null) => void;
  /** The one action of a selected job, for the detail pane. */
  action?: (job: StepJob) => ReactNode;
  /** Chips in one cell before the rest becomes a count. */
  chipLimit?: number;
}

function readView(key: string | undefined, fallback: StepView): StepView {
  if (!key) return fallback;
  try {
    const v = window.localStorage.getItem(key);
    return STEP_VIEWS.find((x) => x === v) ?? fallback;
  } catch {
    return fallback;
  }
}
function keepView(key: string | undefined, v: StepView): void {
  if (!key) return;
  try {
    window.localStorage.setItem(key, v);
  } catch {
    /* a private window: the board works without it */
  }
}

function Card({
  job,
  selected,
  moved,
  onPick,
}: {
  job: StepJob;
  selected: boolean;
  moved: boolean;
  onPick: (id: string) => void;
}) {
  return (
    <button
      type="button"
      className="ds-stepboard__card"
      data-tone={job.tone}
      data-moved={moved ? 'true' : undefined}
      aria-pressed={selected}
      title={job.update}
      onClick={() => onPick(job.id)}
    >
      <span className="ds-stepboard__l1">
        <span className="ds-stepboard__glyph" aria-hidden="true">
          {STEP_TONE_GLYPH[job.tone]}
        </span>
        <span className="ds-stepboard__name">{job.name}</span>
        {job.tag ? <span className="ds-stepboard__tag">{job.tag}</span> : null}
      </span>
      <span className="ds-stepboard__l2">{job.update}</span>
    </button>
  );
}

/** A card that carries its info and its link itself (D512): no detail box. */
function RichCard({
  job,
  moved,
  action,
}: {
  job: StepJob;
  moved: boolean;
  action?: ReactNode;
}) {
  return (
    <article
      className="ds-stepboard__card"
      data-rich="true"
      data-tone={job.tone}
      data-moved={moved ? 'true' : undefined}
    >
      <span className="ds-stepboard__l1">
        <span className="ds-stepboard__glyph" aria-hidden="true">
          {STEP_TONE_GLYPH[job.tone]}
        </span>
        <span className="ds-stepboard__name">{job.name}</span>
      </span>
      <span className="ds-stepboard__l2">{job.update}</span>
      {(job.lines ?? []).map((l) => (
        <span key={l} className="ds-stepboard__l3">
          {l}
        </span>
      ))}
      {action ? <span className="ds-stepboard__act">{action}</span> : null}
    </article>
  );
}

export function StepBoard({
  jobs,
  words = STEP_BOARD_WORDS,
  liveWords,
  headingLevel = 2,
  bare = false,
  noSwitch = false,
  rich = false,
  id = 'stepboard',
  view: viewProp,
  defaultView = 'board',
  onViewChange,
  storeKey,
  selected: selectedProp,
  onSelect,
  action,
  chipLimit = CHIP_LIMIT,
}: StepBoardProps) {
  const [ownView, setOwnView] = useState<StepView>(() => readView(storeKey, defaultView));
  const view = viewProp ?? ownView;
  const [ownSel, setOwnSel] = useState<string | null>(null);
  const selId = selectedProp === undefined ? ownSel : selectedProp;
  const live = useLiveOptional();
  const [wide, setWide] = useState<ReadonlySet<string>>(new Set());
  const [shut, setShut] = useState<ReadonlySet<string>>(new Set());
  const flip = (set: ReadonlySet<string>, k: string): Set<string> => {
    const n = new Set(set);
    if (n.has(k)) n.delete(k);
    else n.add(k);
    return n;
  };

  const prev = useRef<ReadonlyMap<string, StepId>>(new Map());
  const moved = useMemo(() => movedJobs(prev.current, jobs), [jobs]);
  useEffect(() => {
    prev.current = stepsOf(jobs);
  }, [jobs]);

  const lanes = useMemo(() => lanesOf(jobs), [jobs]);
  const chosen = jobs.find((j) => j.id === selId) ?? null;
  const pick = (jid: string | null) => {
    if (selectedProp === undefined) setOwnSel(jid);
    onSelect?.(jid);
  };
  const setView = (v: StepView | '') => {
    if (v === '') return;
    if (viewProp === undefined) setOwnView(v);
    keepView(storeKey, v);
    onViewChange?.(v);
  };
  const H = `h${headingLevel}` as const;
  const cardOf = (j: StepJob) => (
    <Card
      key={j.id}
      job={j}
      selected={j.id === selId}
      moved={moved.has(j.id)}
      onPick={(x) => pick(x === selId ? null : x)}
    />
  );

  return (
    <section
      className="ds-stepboard"
      data-view={view}
      data-live={live ? (live.paused ? 'paused' : 'live') : undefined}
      aria-labelledby={bare ? undefined : `${id}-title`}
      aria-label={bare ? words.title : undefined}
    >
      {bare ? null : (
        <div className="ds-stepboard__head">
          <H id={`${id}-title`} className="ds-stepboard__title">
            {words.title}
          </H>
          {live ? <LiveMark {...(liveWords ? { words: liveWords } : {})} /> : null}
          {noSwitch ? null : (
            <Segmented<StepView>
              label={words.views}
              options={STEP_VIEWS.map((v) => ({ value: v, label: words.view[v] }))}
              value={view}
              onChange={setView}
              allLabel={null}
            />
          )}
        </div>
      )}
      <div className="ds-stepboard__body">
        {view === 'board' && rich ? (
          <div className="ds-stepboard__lanes">
            <div className="ds-stepboard__cols" aria-hidden="true">
              {lanes.map((lane) => (
                <h4 key={lane.step} className="ds-stepboard__cellhead">
                  {words.steps[lane.step]} <span>{lane.jobs.length}</span>
                </h4>
              ))}
            </div>
            {[...new Set(jobs.map((j) => j.group ?? ''))].map((group) => {
              const mine = jobs.filter((j) => (j.group ?? '') === group);
              const isOpen = !shut.has(group);
              return (
                <section key={group} className="ds-stepboard__lane" data-open={isOpen}>
                  {group ? (
                    <h3 className="ds-stepboard__lanehead">
                      <button
                        type="button"
                        aria-expanded={isOpen}
                        aria-label={words.laneName(group, isOpen)}
                        onClick={() => setShut((s) => flip(s, group))}
                      >
                        <span aria-hidden="true">{isOpen ? '▾' : '▸'}</span>
                        <span className="ds-stepboard__lanename">{group}</span>
                        <span className="ds-stepboard__lanecount">
                          {lanesOf(mine)
                            .filter((l) => l.jobs.length > 0)
                            .map(
                              (l) =>
                                `${l.jobs.length} ${words.steps[l.step].toLowerCase()}`,
                            )
                            .join(' · ')}
                        </span>
                      </button>
                    </h3>
                  ) : null}
                  {isOpen ? (
                    <div className="ds-stepboard__cells">
                      {lanesOf(mine).map((lane) => {
                        const key = `${group}|${lane.step}`;
                        const all = wide.has(key);
                        const { shown, more } = chipsOf(lane.jobs, chipLimit);
                        const list = all ? lane.jobs : shown;
                        return (
                          <div
                            key={lane.step}
                            className="ds-stepboard__cell"
                            data-step={lane.step}
                            data-n={lane.jobs.length === 0 ? 'none' : 'some'}
                          >
                            <h4 className="ds-stepboard__cellhead ds-stepboard__cellhead--phone">
                              {words.steps[lane.step]} <span>{lane.jobs.length}</span>
                            </h4>
                            {list.map((j) => (
                              <RichCard
                                key={j.id}
                                job={j}
                                moved={moved.has(j.id)}
                                action={action?.(j)}
                              />
                            ))}
                            {more > 0 ? (
                              <button
                                type="button"
                                className="ds-stepboard__more"
                                aria-expanded={all}
                                aria-label={
                                  all
                                    ? words.fewerName(words.steps[lane.step], group)
                                    : words.moreName(more, words.steps[lane.step], group)
                                }
                                onClick={() => setWide((s) => flip(s, key))}
                              >
                                {all ? words.fewer : words.more(more)}
                              </button>
                            ) : null}
                          </div>
                        );
                      })}
                    </div>
                  ) : null}
                </section>
              );
            })}
          </div>
        ) : null}
        {view === 'board' && !rich ? (
          <div className="ds-stepboard__cells">
            {lanes.map((lane) => (
              <div
                key={lane.step}
                className="ds-stepboard__cell"
                data-step={lane.step}
                data-n={lane.jobs.length === 0 ? 'none' : 'some'}
              >
                <h4 className="ds-stepboard__cellhead">
                  {words.steps[lane.step]} <span>{lane.jobs.length}</span>
                </h4>
                {lane.jobs.length === 0 ? (
                  <p className="ds-stepboard__empty">{words.empty}</p>
                ) : (
                  <>
                    {chipsOf(lane.jobs, chipLimit).shown.map(cardOf)}
                    {chipsOf(lane.jobs, chipLimit).more > 0 ? (
                      <span className="ds-stepboard__more">
                        {words.more(chipsOf(lane.jobs, chipLimit).more)}
                      </span>
                    ) : null}
                  </>
                )}
              </div>
            ))}
          </div>
        ) : null}
        {view === 'tree' ? (
          <ul className="ds-stepboard__tree">
            {lanes.map((lane) => (
              <li key={lane.step} data-step={lane.step}>
                <span className="ds-stepboard__cellhead">
                  {words.steps[lane.step]} <span>{lane.jobs.length}</span>
                </span>
                {lane.jobs.length > 0 ? <div>{lane.jobs.map(cardOf)}</div> : null}
              </li>
            ))}
          </ul>
        ) : null}
        {view === 'table' ? (
          <table className="ds-stepboard__table">
            <thead>
              <tr>
                <th scope="col">{words.columns.job}</th>
                <th scope="col">{words.columns.step}</th>
                <th scope="col">{words.columns.update}</th>
              </tr>
            </thead>
            <tbody>
              {jobs.map((j) => (
                <tr key={j.id} data-tone={j.tone} aria-selected={j.id === selId}>
                  <th scope="row">
                    <button
                      type="button"
                      className="ds-stepboard__rowbtn"
                      aria-pressed={j.id === selId}
                      onClick={() => pick(j.id === selId ? null : j.id)}
                    >
                      <span aria-hidden="true">{STEP_TONE_GLYPH[j.tone]}</span> {j.name}
                    </button>
                  </th>
                  <td data-label={words.columns.step}>{words.steps[j.step]}</td>
                  <td data-label={words.columns.update}>{j.update}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : null}
        {chosen && !rich ? (
          <DetailPane
            title={chosen.name}
            tone={chosen.tone}
            facts={[
              [words.columns.step, words.steps[chosen.step]],
              [words.columns.update, chosen.update],
              ...(chosen.facts ?? []),
            ]}
            action={action?.(chosen)}
            onClose={() => pick(null)}
            words={words.pane}
          />
        ) : null}
      </div>
    </section>
  );
}

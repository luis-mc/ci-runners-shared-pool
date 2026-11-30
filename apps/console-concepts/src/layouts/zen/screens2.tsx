// Zen screens, part two: repositories, suggestions, add a machine, run, runner and Settings > UX.
import { useEffect, useMemo, useState, type CSSProperties } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { TEXT_SIZE_STEPS } from '@crsp/ui';
import type { LayoutProps } from '../../screens.ts';
import type { WizardProgress } from '../../data.ts';
import { PartsLive, PoolTree, StepBoard } from '../../parts/index.ts';
import { graphAt, indexGraph } from '../../graph.ts';
import { defaultRun, defaultRunner, jobViews, stepModel } from '../../steps.ts';
import type { RunnerNode } from '../../graphTypes.ts';
import { DEFAULT_THEME, usePrefs } from '../../kit/theme.tsx';
import { layoutPath } from '../../routes.ts';
import { THEMES, type ThemeVars } from '../../themes.ts';
import { layoutBySlug } from '../registry.ts';
import {
  BreakOut,
  Echo,
  Facts,
  Fold,
  GLYPH,
  Go,
  LineMeter,
  PageHead,
  PageIndex,
  PairsLine,
  Leader,
  useChoice,
} from './kit.tsx';

type P = LayoutProps;

// ---------------------------------------------------------------------------------------------- setup > pool setup

export function Repositories(p: P) {
  const { data, ui } = p;
  const r = data.repoSetup;
  const [ticked, setTicked] = useState<readonly string[]>([]);
  const toggle = (id: string) =>
    setTicked((t) => (t.includes(id) ? t.filter((x) => x !== id) : [...t, id]));
  const groups = r.groups.filter((g) => !(g.id === 'needs-you' && g.rows.length === 0));
  const lead = groups[0]?.id;
  const index = [
    ...groups.map((g) => ({ id: `zen-r-${g.id}`, title: g.section.title })),
    { id: 'zen-r-app', title: r.githubApp.title },
    { id: 'zen-r-switch', title: r.switchPane.title },
  ];
  const selected = r.actionBar.selected.replace(/^\d+/, String(ticked.length));
  return (
    <>
      <PageHead
        title={data.pages.repositories.title}
        lead={data.pages.repositories.lead}
        actions={
          <>
            <button type="button" className="zbtn">
              {r.actionBar.add}
            </button>
            <button
              type="button"
              className="zbtn zbtn--primary"
              disabled={ticked.length > 0}
              aria-disabled={ticked.length > 0}
              title={ticked.length > 0 ? r.actionBar.locked : undefined}
            >
              {r.actionBar.primary}
            </button>
          </>
        }
      />
      <PageIndex items={index} label={data.nav.areas[1]?.label ?? ''} />
      <PairsLine items={r.tiles.map((t) => [t.label, t.value] as const)} />
      <p className="znote">
        <span aria-hidden="true">{GLYPH.note}</span> <span>{r.note.text}</span>{' '}
        <button type="button" className="ztext">
          {r.note.action} <span aria-hidden="true">›</span>
        </button>
      </p>
      {groups.map((g) => {
        const needs = g.id === 'needs-you';
        return (
          <Fold
            key={g.id}
            id={`zen-r-${g.id}`}
            glyph={needs ? GLYPH.waiting : g.id === 'using' ? GLYPH.done : GLYPH.empty}
            tint={needs ? 'waiting' : undefined}
            title={g.section.title}
            count={g.rows.length || undefined}
            open={g.id === lead}
            hair={needs ? 'waiting' : undefined}
          >
            {g.rows.length === 0 ? (
              <p>{g.empty}</p>
            ) : (
              <ul className="zticks">
                {g.rows.map((row) => (
                  <li key={row.id}>
                    <label className="zopt zopt--check">
                      <input
                        type="checkbox"
                        checked={ticked.includes(row.id)}
                        disabled={row.locked !== null}
                        onChange={() => toggle(row.id)}
                      />
                      <span>{row.name}</span>
                    </label>
                    <span className="zdim">{row.locked ?? row.aside}</span>
                  </li>
                ))}
              </ul>
            )}
            <Echo cli={g.section.cli} copy={ui.actions.copy} />
          </Fold>
        );
      })}
      <Fold id="zen-r-app" title={r.githubApp.title}>
        <Facts rows={r.githubApp.facts} />
      </Fold>
      <Fold id="zen-r-switch" title={r.switchPane.title}>
        <p>{r.switchPane.text}</p>
        <p>
          <button type="button" className="zbtn">
            {r.switchPane.button}
          </button>
        </p>
      </Fold>
      {ticked.length > 0 ? (
        <div className="zbar" role="region" aria-label={selected}>
          <span className="zbar__dot" aria-hidden="true">
            ●
          </span>
          <span className="zbar__t">{selected}</span>
          <button type="button" className="zbtn">
            {ui.actions.turnOn}
          </button>
          <button type="button" className="zbtn">
            {ui.actions.turnOff}
          </button>
        </div>
      ) : null}
    </>
  );
}

// ---------------------------------------------------------------------------------------------- analytics > suggestions

export function Suggestions(p: P) {
  const { data, ui, href } = p;
  const s = data.suggestions;
  const [project, setProject] = useState('all');
  const [view, setView] = useState(s.views.options.find((o) => o.current)?.id ?? '');
  const [table, setTable] = useChoice<'list' | 'table'>('zen.suggestions', 'list', [
    'list',
    'table',
  ]);
  const rows = s.rows.filter((r) => project === 'all' || r.repository === project);
  const col = (id: string) => s.columns.find((c) => c.id === id)?.label ?? '';
  const first = rows[0];
  const facts = (r: (typeof rows)[number]) => (
    <dl className="zfacts">
      <Leader label={col('sure')} value={r.sure} />
      <Leader label={col('saves')} value={r.saves} />
      <Leader label={col('who')} value={r.who} />
    </dl>
  );
  return (
    <>
      <PageHead
        title={data.pages.suggestions.title}
        lead={data.pages.suggestions.lead}
        actions={
          <button
            type="button"
            className="zbtn zbtn--primary"
            onClick={() => document.getElementById('zen-s-first')?.focus()}
          >
            {s.primary}
          </button>
        }
      />
      <ul className="zchips" aria-label={s.views.label}>
        {s.views.options.map((o) => (
          <li key={o.id}>
            <button
              type="button"
              aria-pressed={view === o.id}
              onClick={() => setView(o.id)}
            >
              {view === o.id ? <span aria-hidden="true">› </span> : null}
              {o.label}
            </button>
          </li>
        ))}
      </ul>
      <ul className="zchips" aria-label={s.projects.label}>
        {s.projects.chips.map((c) => (
          <li key={c.id}>
            <button
              type="button"
              aria-pressed={project === c.id}
              onClick={() => setProject(c.id)}
            >
              {project === c.id ? <span aria-hidden="true">› </span> : null}
              {c.label}
            </button>
          </li>
        ))}
        <li className="zchips__end">
          <button
            type="button"
            aria-pressed={table === 'table'}
            onClick={() => setTable(table === 'table' ? 'list' : 'table')}
          >
            <span aria-hidden="true">{table === 'table' ? '◉ ' : '○ '}</span>
            {ui.graph.view.table}
          </button>
        </li>
      </ul>
      <h2 className="zplain">
        {s.section.title} <span className="zdim">{rows.length}</span>
      </h2>
      {rows.length === 0 ? (
        <p className="zlede">{s.empty}</p>
      ) : table === 'table' ? (
        <BreakOut>
          <table className="zt">
            <caption className="zsr">{s.caption}</caption>
            <thead>
              <tr>
                {s.columns.map((c) => (
                  <th key={c.id} scope="col">
                    {c.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id}>
                  <td>{r.rank}</td>
                  <td>
                    <b>{r.title}</b>
                    <br />
                    <span className="zdim">
                      {r.fixLabel} {r.fix}
                    </span>
                  </td>
                  <td>{r.sure}</td>
                  <td>{r.saves}</td>
                  <td>{r.who}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </BreakOut>
      ) : (
        <>
          {first ? (
            <article className="zsug" aria-labelledby="zen-s-first-h">
              <span className="zsug__n" aria-hidden="true">
                {first.rank}
              </span>
              <div>
                <h3 id="zen-s-first-h" className="zsug__t" tabIndex={-1}>
                  <span id="zen-s-first" tabIndex={-1}>
                    {first.title}
                  </span>
                </h3>
                <p className="zdim">{first.repository}</p>
                <p>
                  <b>{first.fixLabel}</b> {first.fix}
                </p>
                {facts(first)}
              </div>
            </article>
          ) : null}
          {rows.slice(1).map((r) => (
            <Fold
              key={r.id}
              id={`zen-s-${r.id}`}
              level={3}
              glyph={String(r.rank)}
              title={r.title}
              count={r.saves}
            >
              <p className="zdim">{r.repository}</p>
              <p>
                <b>{r.fixLabel}</b> {r.fix}
              </p>
              {facts(r)}
            </Fold>
          ))}
        </>
      )}
      <Fold id="zen-s-map" title={ui.graph.title}>
        <PoolTree env={p} compact only="pool" id="zen-s-tree" />
      </Fold>
      <span hidden>
        <Link to={href('overview')} />
      </span>
    </>
  );
}

// ---------------------------------------------------------------------------------------------- add a machine

const STEP_GLYPH: Record<WizardProgress['status'], string> = {
  done: GLYPH.done,
  active: GLYPH.running,
  later: GLYPH.empty,
  failed: GLYPH.problem,
};

export function AddMachine(p: P) {
  const { data, ui, href, wizardState, wizardHref } = p;
  const w = data.wizard;
  const st = w.states[wizardState];
  const w2 = ui.wizardWords;
  const [cur, setCur] = useState(st.current);
  const [system, setSystem] = useState<string>(w.systems[0]!.id);
  const [method, setMethod] = useState<string>(w.methods[0]!.id);
  useEffect(() => setCur(st.current), [st.current, wizardState]);
  const running = st.id === 'running';
  const failed = st.id === 'failed';
  const stopped = cur === 3 && failed;
  const sysLabel = w.systems.find((x) => x.id === system)?.label ?? '';
  const methodLabel = w.methods.find((x) => x.id === method)?.label ?? '';
  const answer = (i: number) => (i === 0 ? sysLabel : i === 1 ? methodLabel : undefined);
  const command =
    w.joinCommand[system as keyof typeof w.joinCommand] ?? w.joinCommand.linux;
  const stateTabs = (Object.keys(w.states) as (keyof typeof w.states)[]).map((k) => (
    <li key={k}>
      <Link to={wizardHref(k)} aria-current={k === wizardState ? 'true' : undefined}>
        {k === wizardState ? <span aria-hidden="true">› </span> : null}
        {w.states[k].label}
      </Link>
    </li>
  ));
  const next = () => setCur((c) => Math.min(c + 1, 3));
  return (
    <>
      <PageHead
        title={data.pages['add-machine'].title}
        actions={
          running ? null : (
            <Link className="ztext" to={href('machines')}>
              <span aria-hidden="true">‹ </span>
              {ui.actions.back}
            </Link>
          )
        }
      />
      <ul className="zchips" aria-label={w2.stateLabel}>
        {stateTabs}
      </ul>
      <ol className="zsteps">
        {w.steps.map((s, i) => {
          const isCur = i === cur;
          const isDone = i < cur;
          const glyph = isDone
            ? GLYPH.done
            : isCur
              ? failed && i === 3
                ? stopped
                  ? GLYPH.problem
                  : GLYPH.problem
                : i === 4
                  ? GLYPH.done
                  : GLYPH.running
              : GLYPH.empty;
          const later = i > cur;
          const lineBody = (
            <>
              <span
                className="zl-g"
                data-tint={isCur && failed ? 'problem' : undefined}
                aria-hidden="true"
              >
                {glyph}
              </span>
              <span className="zl-t">
                {i + 1} {s.name}
              </span>
              <span className="zl-dots" aria-hidden="true">
                {'·'.repeat(160)}
              </span>
              {isDone && answer(i) ? <span className="zl-n">{answer(i)}</span> : null}
              {isCur ? (
                <span className="zl-m" aria-hidden="true">
                  ⌄
                </span>
              ) : null}
            </>
          );
          return (
            <li key={s.id} aria-current={isCur ? 'step' : undefined}>
              {isCur ? (
                <div className="zl-line zl-line--static" data-zen-line="" tabIndex={0}>
                  {lineBody}
                </div>
              ) : isDone && !running ? (
                <button
                  type="button"
                  className="zl-line"
                  data-zen-line=""
                  onClick={() => setCur(i)}
                >
                  {lineBody}
                </button>
              ) : (
                <div className="zl-line zl-line--dim" aria-disabled="true">
                  {lineBody}
                </div>
              )}
              {isCur ? (
                <div
                  className="zl-body"
                  data-hair={failed && i === 3 ? 'problem' : undefined}
                >
                  <div className="zl-inner zstep">
                    {i === 0 ? (
                      <>
                        <p className="zdim">{s.line}</p>
                        <fieldset className="zset">
                          <legend>{w2.system}</legend>
                          {w.systems.map((o) => (
                            <label key={o.id} className="zopt">
                              <input
                                type="radio"
                                name="zen-system"
                                checked={system === o.id}
                                onChange={() => setSystem(o.id)}
                              />
                              <span>{o.label}</span>
                            </label>
                          ))}
                        </fieldset>
                      </>
                    ) : null}
                    {i === 1 ? (
                      <>
                        <p className="zdim">{s.line}</p>
                        <fieldset className="zset">
                          <legend>{w2.how}</legend>
                          {w.methods.map((o) => (
                            <label key={o.id} className="zopt">
                              <input
                                type="radio"
                                name="zen-how"
                                checked={method === o.id}
                                onChange={() => setMethod(o.id)}
                              />
                              <span>{o.label}</span>
                            </label>
                          ))}
                        </fieldset>
                      </>
                    ) : null}
                    {i === 2 ? (
                      <>
                        <p className="zdim">{s.line}</p>
                        <Facts
                          rows={[
                            [w2.system, sysLabel],
                            [w2.how, methodLabel],
                          ]}
                        />
                      </>
                    ) : null}
                    {i === 3 ? (
                      <>
                        <p className={failed ? 'zlede' : 'zdim'}>{st.line}</p>
                        <ul className="zprogress" aria-label={w2.live}>
                          {st.progress.map((q) => (
                            <li key={q.name} data-status={q.status}>
                              <span
                                aria-hidden="true"
                                data-tint={q.status === 'failed' ? 'problem' : undefined}
                              >
                                {STEP_GLYPH[q.status]}
                              </span>{' '}
                              {q.name}
                              {q.status === 'active' ? (
                                <span
                                  className="zcaret zcaret--steady"
                                  aria-hidden="true"
                                >
                                  {' '}
                                  ▍
                                </span>
                              ) : null}
                            </li>
                          ))}
                        </ul>
                        {!failed ? (
                          <>
                            <dl className="zfacts">
                              <Leader
                                label={w2.oneTimeCode}
                                value={<code>{w.oneTimeCode}</code>}
                              />
                            </dl>
                            <p className="zcmd">
                              <span aria-hidden="true">❯</span> <code>{command}</code>
                              <button
                                type="button"
                                className="ztext"
                                onClick={() =>
                                  void navigator.clipboard
                                    ?.writeText(command)
                                    .catch(() => undefined)
                                }
                              >
                                {ui.actions.copy}
                              </button>
                            </p>
                            <p className="zdim">{w.codeLine}</p>
                          </>
                        ) : null}
                      </>
                    ) : null}
                    {i === 4 ? <p className="zlede">{st.line}</p> : null}
                    <div className="zstep__act">
                      {failed && i === 3 ? (
                        <span className="zdim">{w2.nothingChanged}</span>
                      ) : null}
                      {i === 0 || i === 1 || i === 2 ? (
                        <span className="zdim">{w2.nothingChanged}</span>
                      ) : null}
                      {i === 3 && st.stop ? (
                        <button type="button" className="ztext zstep__stop">
                          {st.stop}
                        </button>
                      ) : null}
                      {i === 4 ? (
                        <Link className="zbtn zbtn--primary" to={href('machines')}>
                          {st.primary}
                        </Link>
                      ) : (
                        <button
                          type="button"
                          className="zbtn zbtn--primary"
                          disabled={running && i === 3}
                          aria-disabled={running && i === 3}
                          onClick={i < 3 ? next : undefined}
                        >
                          {running && i === 3 ? (
                            <>
                              <span className="zcaret zcaret--steady" aria-hidden="true">
                                ▍
                              </span>{' '}
                              {ui.busy.joining}
                            </>
                          ) : i < 3 ? (
                            ui.actions.next
                          ) : (
                            st.primary
                          )}
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              ) : null}
              {later ? null : null}
            </li>
          );
        })}
      </ol>
    </>
  );
}

// ---------------------------------------------------------------------------------------------- run and runner

export function RunScreen(p: P) {
  const { data, ui } = p;
  const [q] = useSearchParams();
  const model = useMemo(() => stepModel(data.graph, data), [data]);
  const key = q.get('run');
  const run = key
    ? model.runBy.get(key)
    : defaultRun(model, jobViews(data.graph, data, ui, graphAt(data.graph, 0), 0));
  return (
    <PartsLive env={p}>
      <PageHead
        title={`${data.pages.run.title} ${run ? ui.steps.runTag(run.number) : ''}`}
        lead={null}
      />
      <BreakOut>
        <StepBoard
          env={p}
          scope="run"
          subject={run?.key ?? key ?? undefined}
          id="zen-board-run"
        />
      </BreakOut>
    </PartsLive>
  );
}

export function RunnerScreen(p: P) {
  const { data, ui, href } = p;
  const [q] = useSearchParams();
  const model = useMemo(() => stepModel(data.graph, data), [data]);
  const idx = useMemo(() => indexGraph(data.graph), [data]);
  const asked = q.get('runner');
  const node =
    (asked ? (idx.byId.get(asked) as RunnerNode | undefined) : undefined) ??
    defaultRunner(model, data.graph);
  const machineId = node?.parent ?? 'm-linux-1';
  const machineName = idx.byId.get(machineId)?.name ?? '';
  const [open, setOpen] = useState(true);
  const g = ui.graph;
  const facts: (readonly [string, string])[] = node
    ? [
        [ui.columns.kind, ui.persistence[node.persistence]],
        ...(node.size
          ? [
              [
                ui.columns.system === '' ? '' : g.facts.poolSize,
                g.size[node.size],
              ] as const,
            ]
          : []),
        [g.facts.labels, node.labels.join(', ')],
        [ui.columns.state, g.runnerState[node.state]],
      ]
    : [];
  return (
    <PartsLive env={p}>
      <PageHead title={node?.name ?? data.pages.runner.title} lead={null} />
      <PairsLine items={facts} />
      <BreakOut>
        <StepBoard env={p} scope="runner" subject={node?.id} id="zen-board-runner" />
      </BreakOut>
      <Fold
        id="zen-machine-board"
        glyph={GLYPH.running}
        title={machineName}
        open={open}
        remember="runner"
      >
        <BreakOut>
          <StepBoard
            env={p}
            scope="machine"
            subject={machineId}
            headingLevel={3}
            id="zen-board-machine"
          />
        </BreakOut>
      </Fold>
      <span hidden onClick={() => setOpen(true)}>
        <Link to={href('machine')} />
      </span>
    </PartsLive>
  );
}

// ---------------------------------------------------------------------------------------------- settings > UX

type Side = 'dark' | 'light';

const chipVars = (set: ThemeVars): CSSProperties =>
  ({
    '--sw-bg': set['bg-0'],
    '--sw-border': set.border,
    '--sw-text': set.text,
    '--sw-accent': set.accent,
    '--sw-waiting': set.waiting,
    '--sw-problem': set.problem,
  }) as CSSProperties;

function Preview({ slug }: { slug: string }) {
  return (
    <span className="zpv" data-layout={slug} aria-hidden="true">
      <i />
      <i />
      <i />
    </span>
  );
}

export function Ux(p: P) {
  const { data, ui } = p;
  const u = data.ux;
  const prefs = usePrefs();
  const go = useNavigate();
  const own = layoutBySlug('zen')!;
  const themes = [
    {
      id: DEFAULT_THEME,
      name: `${own.name} ${ui.review.themeDefaultSuffix}`,
      set: own.theme,
    },
    ...THEMES.map((t) => ({ id: t.id, name: t.name, set: t.set })),
  ];
  const sides: { side: Side; word: string }[] = [
    { side: 'dark', word: u.sides.dark },
    { side: 'light', word: u.sides.light },
  ];
  const index = [
    { id: 'zen-ux-layout', title: u.layout.title },
    { id: 'zen-ux-theme', title: u.theme.title },
    { id: 'zen-ux-graphs', title: u.graphs.label },
    { id: 'zen-ux-text', title: u.textSize.label },
    { id: 'zen-ux-mode', title: u.mode.label },
  ];
  const stepIdx = TEXT_SIZE_STEPS.indexOf(
    prefs.textSize as (typeof TEXT_SIZE_STEPS)[number],
  );
  const sample: { text: string; percent: number } = { text: '5 / 8', percent: 62 };
  return (
    <>
      <PageHead title={data.pages.ux.title} lead={data.pages.ux.lead} />
      <PageIndex items={index} label={u.layout.title} />
      <section className="zux" aria-labelledby="zen-ux-layout">
        <h2 id="zen-ux-layout" className="zplain">
          {u.layout.title}
        </h2>
        <p className="zdim">{u.layout.help}</p>
        <fieldset className="zset zset--wide">
          <legend className="zsr">{u.layout.title}</legend>
          {data.layouts.map((l) => {
            const current = l.slug === prefs.layout;
            return (
              <label key={l.slug} className="zopt zopt--layout" data-current={current}>
                <input
                  type="radio"
                  name="zen-layout"
                  checked={current}
                  onChange={() => {
                    prefs.setLayout(l.slug);
                    go(layoutPath(l.slug, 'ux'));
                  }}
                />
                <span className="zopt__body">
                  <b>
                    {l.name}
                    {current ? ` (${u.current})` : ''}
                  </b>
                  <span className="zdim">{l.description}</span>
                </span>
                <Preview slug={l.slug} />
              </label>
            );
          })}
        </fieldset>
      </section>
      <section className="zux" aria-labelledby="zen-ux-theme">
        <h2 id="zen-ux-theme" className="zplain">
          {u.theme.title}
        </h2>
        <p className="zdim">{u.theme.help}</p>
        <ul className="zthemes">
          {themes.map((t) => (
            <li key={t.id} className="ztheme" data-current={prefs.theme === t.id}>
              <span className="ztheme__name">
                <span aria-hidden="true">{prefs.theme === t.id ? '◉' : '○'} </span>
                {t.name}
              </span>
              <span className="zl-dots ztheme__dots" aria-hidden="true">
                {'·'.repeat(120)}
              </span>
              <span className="ztheme__chips" role="radiogroup" aria-label={t.name}>
                {sides.map(({ side, word }) => {
                  const current = prefs.theme === t.id && prefs.mode === side;
                  return (
                    <button
                      key={side}
                      type="button"
                      role="radio"
                      aria-checked={current}
                      className="zchip"
                      data-current={current}
                      style={chipVars(t.set[side])}
                      onClick={() => {
                        prefs.setTheme(t.id);
                        prefs.setModeChoice(side);
                      }}
                    >
                      {current ? <span aria-hidden="true">✓ </span> : null}
                      {word}
                      <span className="zchip__dots" aria-hidden="true">
                        <i data-d="text" />
                        <i data-d="accent" />
                        <i data-d="waiting" />
                        <i data-d="problem" />
                      </span>
                    </button>
                  );
                })}
              </span>
            </li>
          ))}
        </ul>
      </section>
      <section className="zux" aria-labelledby="zen-ux-graphs">
        <div className="zline">
          <h2 id="zen-ux-graphs" className="zplain zplain--line">
            {u.graphs.label}
          </h2>
          <span className="zl-dots" aria-hidden="true">
            {'·'.repeat(120)}
          </span>
          <span className="zchoices" role="radiogroup" aria-label={u.graphs.label}>
            {u.graphs.choices.map((c) => (
              <label key={c.value} className="zopt">
                <input
                  type="radio"
                  name="zen-graphs"
                  checked={prefs.graphs === c.value}
                  onChange={() =>
                    prefs.setGraphs(c.value === 'dotted' ? 'dotted' : 'blocks')
                  }
                />
                <span>{c.label}</span>
              </label>
            ))}
          </span>
        </div>
        <p>
          <LineMeter
            meter={{ label: '', text: sample.text, percent: sample.percent }}
            label={false}
          />
        </p>
        <p className="zdim">{u.graphs.help}</p>
      </section>
      <section className="zux" aria-labelledby="zen-ux-text">
        <div className="zline">
          <h2 id="zen-ux-text" className="zplain zplain--line">
            {u.textSize.label}
          </h2>
          <span className="zl-dots" aria-hidden="true">
            {'·'.repeat(120)}
          </span>
          <span className="zstepper">
            <button
              type="button"
              className="zbtn"
              aria-label={u.textSize.label}
              disabled={stepIdx <= 0}
              onClick={() =>
                prefs.setTextSize(TEXT_SIZE_STEPS[Math.max(0, stepIdx - 1)]!)
              }
            >
              −
            </button>
            <b>{prefs.textSize}%</b>
            <button
              type="button"
              className="zbtn"
              aria-label={u.textSize.label}
              disabled={stepIdx >= TEXT_SIZE_STEPS.length - 1}
              onClick={() =>
                prefs.setTextSize(
                  TEXT_SIZE_STEPS[Math.min(TEXT_SIZE_STEPS.length - 1, stepIdx + 1)]!,
                )
              }
            >
              +
            </button>
          </span>
        </div>
        <p className="zdim">{u.textSize.help}</p>
      </section>
      <section className="zux" aria-labelledby="zen-ux-mode">
        <div className="zline">
          <h2 id="zen-ux-mode" className="zplain zplain--line">
            {u.mode.label}
          </h2>
          <span className="zl-dots" aria-hidden="true">
            {'·'.repeat(120)}
          </span>
          <span className="zchoices" role="radiogroup" aria-label={u.mode.label}>
            {u.mode.choices.map((c) => (
              <label key={c.value} className="zopt">
                <input
                  type="radio"
                  name="zen-mode"
                  checked={prefs.modeChoice === c.value}
                  onChange={() =>
                    prefs.setModeChoice(
                      c.value === 'light'
                        ? 'light'
                        : c.value === 'system'
                          ? 'system'
                          : 'dark',
                    )
                  }
                />
                <span>{c.label}</span>
              </label>
            ))}
          </span>
        </div>
        <p className="zdim">{u.mode.help}</p>
      </section>
      <span hidden>
        <Go item={{ label: '', screen: null }} href={p.href} />
      </span>
    </>
  );
}

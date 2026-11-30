// Gate Board: Setup > Machines > Add a machine, drawn as a board of five step columns. The new machine stands in the
// column it has reached; the step card stands under its own column head. Setup: no live job, no rack.
// Words come from data.ts (`data.wizard`, `ui.wizardWords`).
import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import type { WizardProgress } from '../../data.ts';
import type { P } from './trace.tsx';

const MARK: Record<WizardProgress['status'], string> = {
  done: '✓',
  active: '◔',
  later: '○',
  failed: '✕',
};

function Command({ p, system }: { p: P; system: 'linux' | 'windows' | 'macos' }) {
  const w = p.data.wizard;
  const cmd = w.joinCommand[system];
  const copy = () => {
    try {
      void navigator.clipboard?.writeText(cmd);
    } catch {
      /* the command stays selectable */
    }
  };
  return (
    <div className="gb-cmdbox">
      <p className="gb-cmdbox__t">
        <span className="gb-cmdbox__prompt" aria-hidden="true">
          ❯
        </span>{' '}
        <code>{cmd}</code>
      </p>
      <button type="button" className="gb-btn gb-cmdbox__copy" onClick={copy}>
        {p.ui.actions.copy}
      </button>
    </div>
  );
}

export function AddMachine(p: P) {
  const { data, ui, wizardState, wizardHref } = p;
  const w = data.wizard;
  const w2 = ui.wizardWords;
  const st = w.states[wizardState];
  const [q] = useSearchParams();
  const asked = Number(q.get('step') ?? '') - 1;
  const [local, setLocal] = useState(
    wizardState === 'first-run' && asked >= 0 && asked <= 2 ? asked : 0,
  );
  const [system, setSystem] = useState<'linux' | 'windows' | 'macos' | null>(null);
  const [method, setMethod] = useState<string | null>(null);
  const first = wizardState === 'first-run';
  const current = first ? local : st.current;
  const step = w.steps[current];
  const failed = wizardState === 'failed';
  const running = wizardState === 'running';
  const done = wizardState === 'done';
  const total = w.steps.length;
  const toStep = (i: number) => setLocal(i);

  const heads = w.steps.map((s, i) => {
    const kind =
      i === current ? (failed ? 'failed' : 'current') : i < current ? 'done' : 'later';
    const glyph = kind === 'done' ? '✓' : kind === 'failed' ? '✕' : null;
    const inner = (
      <>
        {glyph ? (
          <span className="gb-head__g" aria-hidden="true">
            {glyph}
          </span>
        ) : null}
        <span className="gb-head__n gb-data">{i + 1}</span>
        <span className="gb-head__t">{s.name}</span>
      </>
    );
    return (
      <li key={s.id} className="gb-head" data-kind={kind}>
        {kind === 'done' ? (
          first ? (
            <button type="button" onClick={() => toStep(i)}>
              {inner}
            </button>
          ) : (
            <Link to={`${wizardHref('first-run')}&step=${i + 1}`}>{inner}</Link>
          )
        ) : kind === 'later' ? (
          <span aria-disabled="true">{inner}</span>
        ) : (
          <span aria-current="step">{inner}</span>
        )}
      </li>
    );
  });

  const primary = () => {
    const cls = 'gb-btn gb-btn--primary';
    if (running)
      return (
        <button type="button" className={cls} disabled aria-busy="true">
          <span className="gb-blink" aria-hidden="true">
            ◔
          </span>{' '}
          {st.primary}
        </button>
      );
    if (done)
      return (
        <Link className={cls} to={p.href('machines')}>
          {st.primary}
        </Link>
      );
    if (failed)
      return (
        <Link className={cls} to={`${wizardHref('first-run')}&step=3`}>
          {st.primary}
        </Link>
      );
    if (local === 2)
      return (
        <Link className={cls} to={wizardHref('running')}>
          {st.primary}
        </Link>
      );
    const blocked = local === 0 ? system === null : method === null;
    return (
      <button
        type="button"
        className={cls}
        disabled={blocked}
        onClick={() => toStep(local + 1)}
      >
        {st.primary}
      </button>
    );
  };

  const progress = (
    <ul className="gb-progress" aria-label={w2.live}>
      {st.progress.map((r) => (
        <li key={r.name} data-status={r.status}>
          <span
            className={r.status === 'active' ? 'gb-blink' : undefined}
            aria-hidden="true"
          >
            {MARK[r.status]}
          </span>{' '}
          {r.name}
        </li>
      ))}
    </ul>
  );

  return (
    <div
      className="gb-stack gb-wiz"
      data-state={wizardState}
      style={{ '--i': current } as React.CSSProperties}
    >
      <div className="gb-tool">
        <nav className="gb-states" aria-label={w2.stateLabel}>
          {(Object.keys(w.states) as (keyof typeof w.states)[]).map((k) => (
            <Link
              key={k}
              to={wizardHref(k)}
              className="gb-textbtn"
              aria-current={k === wizardState ? 'true' : undefined}
            >
              {w.states[k].label}
            </Link>
          ))}
        </nav>
        <Link className="gb-textbtn gb-tool__end" to={p.href('machines')}>
          <span aria-hidden="true">‹</span> {ui.actions.back}
        </Link>
      </div>

      <ol className="gb-heads" aria-label={w2.steps}>
        {heads}
      </ol>
      <p className="gb-phonestep gb-data">
        {current + 1} / {total} <span className="gb-phonestep__n">{step?.name}</span>
      </p>

      <section
        className="gb-panel gb-wiz__card"
        aria-labelledby="gb-wiz-h"
        data-alert={failed ? 'problem' : undefined}
      >
        <header className="gb-panel__head">
          <h2 id="gb-wiz-h" className="gb-panel__t">
            {step?.name}
          </h2>
        </header>
        <div className="gb-panel__body">
          <p className="gb-dim">{step?.line}</p>
          <p
            className="gb-wiz__line"
            data-tone={failed ? 'problem' : done ? 'ok' : undefined}
          >
            {failed ? <span aria-hidden="true">✕ </span> : null}
            {done ? <span aria-hidden="true">✓ </span> : null}
            {first && local === 0 ? st.line : st.line}
          </p>

          {first && local === 0 ? (
            <fieldset className="gb-set">
              <legend>{w2.system}</legend>
              {w.systems.map((s) => (
                <label key={s.id} className="gb-radio">
                  <input
                    type="radio"
                    name="gb-system"
                    checked={system === s.id}
                    onChange={() => setSystem(s.id)}
                  />
                  <span className="gb-strong">{s.label}</span>
                </label>
              ))}
            </fieldset>
          ) : null}
          {first && local === 1 ? (
            <fieldset className="gb-set">
              <legend>{w2.how}</legend>
              {w.methods.map((m) => (
                <label key={m.id} className="gb-radio">
                  <input
                    type="radio"
                    name="gb-how"
                    checked={method === m.id}
                    onChange={() => setMethod(m.id)}
                  />
                  <span className="gb-strong">{m.label}</span>
                </label>
              ))}
            </fieldset>
          ) : null}
          {first && local === 2 ? (
            <>
              <h3 className="gb-set__t">{w2.command}</h3>
              <Command p={p} system={system ?? 'linux'} />
              <p className="gb-dim">
                {w2.oneTimeCode}: <code className="gb-data">{w.oneTimeCode}</code>.{' '}
                {w.codeLine}
              </p>
              <p className="gb-dim">{w2.nothingChanged}</p>
            </>
          ) : null}
          {!first ? (
            <>
              {progress}
              {running || failed ? (
                <>
                  <Command p={p} system={system ?? 'linux'} />
                  <p className="gb-dim">{w.codeLine}</p>
                </>
              ) : null}
            </>
          ) : null}

          <div className="gb-wiz__btns">
            {current > 0 && !done ? (
              first ? (
                <button
                  type="button"
                  className="gb-btn"
                  onClick={() => toStep(local - 1)}
                >
                  {ui.actions.back}
                </button>
              ) : running ? (
                <button type="button" className="gb-btn" disabled>
                  {ui.actions.back}
                </button>
              ) : (
                <Link className="gb-btn" to={`${wizardHref('first-run')}&step=3`}>
                  {ui.actions.back}
                </Link>
              )
            ) : null}
            {st.stop ? (
              <Link className="gb-btn" to={wizardHref('first-run')}>
                {st.stop}
              </Link>
            ) : null}
            {primary()}
          </div>
        </div>
      </section>
    </div>
  );
}

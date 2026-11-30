// Setup > Machines > Add a machine: one slip, a receipt being printed. The step row is the receipt's numbered list, the
// body prints under it, the result is the total. Later steps cannot be pressed; Stop shows only while work can stop.
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import type { OsKind } from '../../data.ts';
import { Cols, Letterhead } from './common.tsx';
import { Btn, Empty, Items, Item, Rule, Stamp, Total, useLedger } from './paper.tsx';

const STEP_GLYPH = { done: '✓', current: '▶', later: '·', failed: '✗' } as const;

export function AddMachine() {
  const { props } = useLedger();
  const { data, ui, wizardState, wizardHref, href } = props;
  const w = data.wizard;
  const st = w.states[wizardState];
  const ww = ui.wizardWords;
  const [system, setSystem] = useState<OsKind>('linux');
  const [method, setMethod] = useState<string>(w.methods[0]?.id ?? '');
  const [stopped, setStopped] = useState(false);
  const [held, setHeld] = useState(false);
  const [hidden, setHidden] = useState(
    typeof document !== 'undefined' && document.visibilityState === 'hidden',
  );
  // A new state of the address starts a fresh receipt.
  useEffect(() => {
    setStopped(false);
    setHeld(false);
  }, [wizardState]);
  useEffect(() => {
    const on = () => setHidden(document.visibilityState === 'hidden');
    document.addEventListener('visibilitychange', on);
    return () => document.removeEventListener('visibilitychange', on);
  }, []);

  const running = st.id === 'running';
  const done = st.id === 'done';
  const failed = st.id === 'failed';
  const paused = running && !stopped && (held || hidden);
  const showBody = st.id === 'first-run' || running || stopped;
  const joining = running || stopped || failed;

  const stepKind = (i: number): keyof typeof STEP_GLYPH => {
    if (done) return 'done';
    if (i < st.current) return 'done';
    if (i === st.current) return failed ? 'failed' : 'current';
    return 'later';
  };
  const copy = (text: string) => {
    void navigator.clipboard?.writeText(text).catch(() => undefined);
  };
  const live = ui.graph.live;
  const stamp = done ? (
    <Stamp kind="ok" glyph="✓">
      {w.states.done.label}
    </Stamp>
  ) : failed ? (
    <Stamp kind="problem" glyph="✗">
      {w.states.failed.label}
    </Stamp>
  ) : paused ? (
    <Stamp kind="note" glyph="⏸">
      {live.paused}
    </Stamp>
  ) : null;

  return (
    <Cols>
      <div className="lg-solo">
        <section
          className="lg-slip lg-slip--wizard"
          aria-labelledby="lg-wz-h"
          data-top={failed ? 'problem' : undefined}
          data-printing={done ? undefined : ''}
          data-state={stopped ? 'stopped' : paused ? 'paused' : st.id}
          data-time={props.data.asOf.slice(-5)}
        >
          <Letterhead />
          {stamp ? <div className="lg-wizard__stamp">{stamp}</div> : null}
          <h2 id="lg-wz-h" className="lg-sr">
            {ww.steps}
          </h2>
          <ol className="lg-steps">
            {w.steps.map((s, i) => {
              const k = stepKind(i);
              return (
                <li
                  key={s.id}
                  data-step={k}
                  aria-current={k === 'current' || k === 'failed' ? 'step' : undefined}
                  aria-disabled={k === 'later' ? 'true' : undefined}
                >
                  <span aria-hidden="true">{STEP_GLYPH[k]}</span> {i + 1} <b>{s.name}</b>
                  {i === st.current ? <span className="lg-detail"> {s.line}</span> : null}
                </li>
              );
            })}
          </ol>
          <Rule />
          <p>{stopped ? w.states['first-run'].line : st.line}</p>

          {st.id === 'first-run' ? (
            <>
              <div role="radiogroup" aria-label={ww.system} className="lg-keys">
                {w.systems.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    role="radio"
                    aria-checked={system === s.id}
                    className="lg-key"
                    onClick={() => setSystem(s.id)}
                  >
                    {s.label}
                  </button>
                ))}
              </div>
              <div role="radiogroup" aria-label={ww.how} className="lg-opts">
                {w.methods.map((m) => (
                  <label key={m.id} className="lg-check">
                    <input
                      type="radio"
                      name="lg-how"
                      checked={method === m.id}
                      onChange={() => setMethod(m.id)}
                    />
                    <span>{m.label}</span>
                  </label>
                ))}
              </div>
            </>
          ) : null}

          {joining && !done ? (
            <>
              <div className="lg-cmdhead">
                <span>{ww.command}</span>
                <Btn onClick={() => copy(w.joinCommand[system])}>{ui.actions.copy}</Btn>
              </div>
              <pre className="lg-cmd">{w.joinCommand[system]}</pre>
              <p className="lg-code-label">{ww.oneTimeCode}</p>
              <p className="lg-code" aria-label={w.oneTimeCode}>
                {w.oneTimeCode}
              </p>
              <p className="lg-detail">{w.codeLine}</p>
            </>
          ) : null}

          {joining || done ? (
            <section aria-labelledby="lg-wz-live" className="lg-progress">
              <h3 id="lg-wz-live">{ww.live}</h3>
              <ol>
                {st.progress.map((q) => {
                  const active = q.status === 'active' && !stopped;
                  const here = q.status === 'active' && stopped;
                  const glyph =
                    q.status === 'done'
                      ? '✓'
                      : q.status === 'failed'
                        ? '✗'
                        : here
                          ? '■'
                          : q.status === 'active'
                            ? '▶'
                            : '·';
                  return (
                    <li
                      key={q.name}
                      data-status={q.status}
                      data-frozen={here ? '' : undefined}
                    >
                      <span aria-hidden="true">{glyph}</span> {q.name}
                      {active && !paused ? (
                        <span className="lg-caret" aria-hidden="true">
                          {' '}
                          ▌
                        </span>
                      ) : null}
                      {active ? (
                        <span className="lg-detail"> {ui.busy.joining}</span>
                      ) : null}
                      {here ? (
                        <span className="lg-detail"> {ui.actions.stop}</span>
                      ) : null}
                    </li>
                  );
                })}
              </ol>
            </section>
          ) : null}

          {done ? (
            <>
              <p className="lg-code-label">{w.steps[4]?.line}</p>
              <Items>
                <Item
                  name={ww.system}
                  value={w.systems.find((s) => s.id === system)?.label}
                  strong={false}
                />
                <Item
                  name={ui.columns.state}
                  value={ui.machineState.online}
                  strong={false}
                />
              </Items>
              <p>{st.line}</p>
              <Total label={st.progress[2]?.name} value="✓" big />
            </>
          ) : null}

          {showBody && !done && st.id !== 'first-run' ? (
            <>{stopped ? <Empty>{ww.nothingChanged}</Empty> : null}</>
          ) : null}
          {st.id === 'first-run' ? <Empty>{ww.nothingChanged}</Empty> : null}

          <Rule />
          <div className="lg-actions">
            {st.id === 'first-run' ? (
              <Btn primary to={wizardHref('running')}>
                {st.primary}
              </Btn>
            ) : null}
            {running && !stopped ? (
              <>
                <Btn primary disabled>
                  {ui.busy.joining}
                </Btn>
                {st.stop ? <Btn onClick={() => setStopped(true)}>{st.stop}</Btn> : null}
                <Btn onClick={() => setHeld((x) => !x)}>
                  {paused ? live.resume : live.pause}
                </Btn>
              </>
            ) : null}
            {stopped ? (
              <Btn primary to={wizardHref('first-run')}>
                {ui.actions.startAgain}
              </Btn>
            ) : null}
            {failed ? (
              <>
                <Btn primary to={wizardHref('running')}>
                  {st.primary}
                </Btn>
                <Link className="lg-link" to={wizardHref('first-run')}>
                  {ui.actions.startAgain}
                </Link>
              </>
            ) : null}
            {done ? (
              <Btn primary to={href('machines')}>
                {st.primary}
              </Btn>
            ) : null}
          </div>
          <p className="lg-foot" aria-hidden="true" />
        </section>
      </div>
    </Cols>
  );
}

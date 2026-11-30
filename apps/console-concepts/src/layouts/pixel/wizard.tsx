// Setup > Add a machine of the Pixel layout (design/pixel.md, section 3.8): the five-tile path and one panel per state.
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import type { WizardProgress } from '../../data.ts';
import type { LayoutProps } from '../../screens.ts';
import { Bot, CliChip, Panel, PixelText, Plate, Sprite } from './kit.tsx';

const MARK: Record<WizardProgress['status'], string> = {
  done: '✓',
  active: '●',
  later: '○',
  failed: '✕',
};

export function AddMachine(p: LayoutProps) {
  const { data, ui, href, wizardState, wizardHref } = p;
  const w = data.wizard;
  const w2 = ui.wizardWords;
  const st = w.states[wizardState];
  const [cur, setCur] = useState(st.current);
  const [system, setSystem] = useState<string>(w.systems[0]?.id ?? '');
  const [method, setMethod] = useState<string>(w.methods[0]?.id ?? '');
  useEffect(() => setCur(st.current), [st.current, wizardState]);
  const running = st.id === 'running';
  const failed = st.id === 'failed';
  const done = st.id === 'done';
  const command = w.joinCommand[system as keyof typeof w.joinCommand] ?? '';
  const step = w.steps[cur];
  const next = () => setCur((c) => Math.min(c + 1, w.steps.length - 1));
  return (
    <>
      <div className="px-tools">
        <div role="group" aria-label={w2.stateLabel} className="px-chips">
          <span className="px-muted">{w2.stateLabel}</span>
          {(Object.keys(w.states) as (keyof typeof w.states)[]).map((k) => (
            <Plate key={k} small to={wizardHref(k)} current={k === wizardState}>
              {w.states[k].label}
            </Plate>
          ))}
        </div>
      </div>
      <nav aria-label={w2.steps}>
        <ol className="px-path">
          {w.steps.map((s, i) => {
            const isCur = i === cur;
            const isDone = i < cur || (done && i === cur);
            const bad = failed && isCur;
            const later = i > cur;
            return (
              <li
                key={s.id}
                className="px-path__tile px-cut"
                aria-current={isCur ? 'step' : undefined}
                aria-disabled={later ? 'true' : undefined}
                data-state={
                  bad ? 'failed' : isCur ? 'current' : isDone ? 'done' : 'later'
                }
              >
                <span className="px-path__n">
                  <PixelText text={String(i + 1)} scale={3} />
                </span>
                <span className="px-path__sprite" aria-hidden="true">
                  {bad ? (
                    <Bot pose="failed" size={32} />
                  ) : isCur ? (
                    <Bot pose={running ? 'work' : done ? 'done' : 'idle'} size={32} />
                  ) : isDone ? (
                    <Sprite name="flag" size={32} />
                  ) : null}
                </span>
                {isDone && !running && !done && i < 3 ? (
                  <button
                    type="button"
                    className="px-path__name"
                    onClick={() => setCur(i)}
                  >
                    {s.name}
                  </button>
                ) : (
                  <span className="px-path__name">{s.name}</span>
                )}
              </li>
            );
          })}
        </ol>
      </nav>
      <Panel
        id="px-wizard"
        title={step?.name ?? ''}
        edge={failed ? 'problem' : done ? 'ok' : undefined}
        lead={
          failed ? (
            <Bot pose="failed" size={32} />
          ) : running ? (
            <Bot pose="work" size={32} />
          ) : done ? (
            <Bot pose="done" size={32} />
          ) : (
            <Bot pose="idle" size={32} />
          )
        }
      >
        <p className="px-para">{st.line}</p>
        {cur === 0 ? (
          <fieldset className="px-fieldset">
            <legend>{w2.system}</legend>
            <div className="px-chips">
              {w.systems.map((s) => (
                <Plate
                  key={s.id}
                  pressed={system === s.id}
                  onClick={() => setSystem(s.id)}
                >
                  {s.label}
                </Plate>
              ))}
            </div>
          </fieldset>
        ) : null}
        {cur === 1 ? (
          <fieldset className="px-fieldset">
            <legend>{w2.how}</legend>
            <div className="px-chips">
              {w.methods.map((m) => (
                <Plate
                  key={m.id}
                  pressed={method === m.id}
                  onClick={() => setMethod(m.id)}
                >
                  {m.label}
                </Plate>
              ))}
            </div>
          </fieldset>
        ) : null}
        {cur >= 2 && cur <= 3 ? (
          <>
            <p className="px-muted">{w2.command}</p>
            <CliChip cli={command} copy={ui.actions.copy} label={w2.command} />
            <p className="px-muted">{w2.oneTimeCode}</p>
            <p className="px-code">
              <PixelText text={w.oneTimeCode} scale={3} />
            </p>
            <p className="px-muted">{w.codeLine}</p>
          </>
        ) : null}
        {cur === 3 || running || failed ? (
          <>
            <h3 className="px-sub-h">{w2.live}</h3>
            <ul className="px-prog" aria-label={w2.live}>
              {st.progress.map((x) => (
                <li key={x.name} data-status={x.status}>
                  <span aria-hidden="true" className="px-glyph">
                    {MARK[x.status]}
                  </span>{' '}
                  {x.name}
                </li>
              ))}
            </ul>
          </>
        ) : null}
        {cur === 0 || cur === 1 || (cur === 2 && !running && !failed) ? (
          <p className="px-muted">{w2.nothingChanged}</p>
        ) : null}
        <div className="px-actionrow">
          {done ? (
            <Plate primary to={href('machines')}>
              {st.primary}
            </Plate>
          ) : (
            <Plate
              primary
              disabled={running}
              busy={running}
              onClick={failed ? () => setCur(0) : next}
            >
              {st.primary}
            </Plate>
          )}
          {st.stop ? <Plate danger>{st.stop}</Plate> : null}
          {!running && !done ? (
            <Link className="px-link" to={href('machines')}>
              {ui.actions.back}
            </Link>
          ) : null}
        </div>
      </Panel>
    </>
  );
}

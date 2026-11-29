// Home parts: the workflow file view, the places table and the install wizard (the frame is SiteFrame).
import { useState } from 'react';
import type { ConceptProps } from './props.ts';
import type { DiffLine } from '../content.ts';
import { CodeScroll, type ScrollMode } from '../kit/Scroll.tsx';
import { Availability, CommandTabs, SystemPicker } from '../kit/parts.tsx';
import { ConsolePreview } from '../kit/ConsolePreview.tsx';
import { Head } from './parts.tsx';
import { SiteLink } from './router.tsx';

type View = 'before' | 'after' | 'diff';
const SIGN: Record<DiffLine['kind'], string> = {
  same: ' ',
  remove: '-',
  add: '+',
  comment: '#',
};

export function FileView({
  name,
  lines,
  view,
  mode,
}: {
  name: string;
  lines: DiffLine[];
  view: View;
  mode?: ScrollMode;
}) {
  const shown = lines.filter(
    (l) =>
      view === 'diff' || (view === 'before' ? l.kind !== 'add' : l.kind !== 'remove'),
  );
  let n = 0;
  return (
    <figure className="c06-file" data-view={view}>
      <figcaption className="c06-file__name">{name}</figcaption>
      <CodeScroll label={name} mode={mode}>
        <pre className="c06-file__pre">
          <code>
            {shown.map((l, i) => {
              n += 1;
              const changed = l.kind === 'add' || l.kind === 'remove';
              return (
                <span
                  key={i}
                  className="c06-file__line"
                  data-kind={l.kind}
                  data-changed={changed || undefined}
                >
                  <span className="c06-file__gutter" aria-hidden="true">
                    <span className="c06-file__n">{n}</span>
                    <span className="c06-file__sign">
                      {view === 'diff' ? SIGN[l.kind] : changed ? '~' : ' '}
                    </span>
                  </span>
                  {view === 'diff' && l.kind === 'remove' ? <del>{l.text}</del> : l.text}
                  {'\n'}
                </span>
              );
            })}
          </code>
        </pre>
      </CodeScroll>
    </figure>
  );
}

/** "Where your jobs run": the three places side by side, and the note under them. */
export function Places({ content: c }: ConceptProps) {
  return (
    <section className="c06-sec" id="places" aria-labelledby="c06-places">
      <Head mark="~" id="c06-places" title={c.places.title} line={c.places.line} />
      <div className="c06-tablewrap">
        <table className="c06-table">
          <thead>
            <tr>
              <td />
              {c.places.items.map((p) => (
                <th scope="col" key={p.id}>
                  {p.title}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            <tr>
              <th scope="row">{c.ui.available}</th>
              {c.places.items.map((p) => (
                <td data-label={p.title} key={p.id}>
                  <Availability value={p.availability} />
                </td>
              ))}
            </tr>
            <tr>
              <th scope="row">{c.ui.name}</th>
              {c.places.items.map((p) => (
                <td data-label={p.title} key={p.id}>
                  <code>{p.label}</code>
                </td>
              ))}
            </tr>
            <tr>
              <th scope="row">{c.ui.description}</th>
              {c.places.items.map((p) => (
                <td data-label={p.title} key={p.id}>
                  <b>{p.line}</b>
                  <br />
                  {p.body}
                </td>
              ))}
            </tr>
            <tr>
              <th scope="row">{c.ui.perMinute}</th>
              {c.places.items.map((p) => (
                <td data-label={p.title} key={p.id} className="c06-num">
                  {p.costLine}
                </td>
              ))}
            </tr>
          </tbody>
        </table>
      </div>
      <p className="c06-note">{c.places.note}</p>
    </section>
  );
}

/** "Install in 3 steps" as a small wizard: pick the way (installer and web app, or terminal), then one step at a
 *  time. Step 2 needs one pasted command on each joining computer in both ways, and says so. */
export function InstallWizard({ content: c }: ConceptProps) {
  const [way, setWay] = useState<'app' | 'terminal'>('app');
  const [at, setAt] = useState(0);
  const steps = c.how.steps;
  const ways = [
    { id: 'app' as const, label: c.ui.wayApp, hint: c.ui.wayAppHint, glyph: '▣' },
    {
      id: 'terminal' as const,
      label: c.ui.wayTerminal,
      hint: c.ui.wayTerminalHint,
      glyph: '>_',
    },
  ];
  return (
    <section className="c06-sec c06-wiz" id="install" aria-labelledby="c06-install">
      <Head mark="~" id="c06-install" title={c.how.title} line={c.how.line} />
      <div className="c06-wiz__bar">
        <div className="c06-ways kit-js" role="group" aria-label={c.ui.wayLabel}>
          {ways.map((w) => (
            <button
              key={w.id}
              type="button"
              aria-pressed={way === w.id}
              onClick={() => setWay(w.id)}
            >
              <span className="c06-ways__glyph" aria-hidden="true">
                {w.glyph}
              </span>
              <b>{w.label}</b>
              <span className="c06-fine">{w.hint}</span>
            </button>
          ))}
        </div>
        {way === 'terminal' && (
          <SystemPicker commands={steps[0]!.commands ?? []} label={c.ui.yourSystem} />
        )}
      </div>
      <div className="c06-wiz__steps kit-js" role="tablist" aria-label={c.ui.stepsLabel}>
        {steps.map((x, n) => (
          <button
            key={x.id}
            id={`c06-wiz-tab-${n}`}
            type="button"
            role="tab"
            aria-selected={n === at}
            aria-controls={`c06-wiz-panel-${way}-${n}`}
            tabIndex={n === at ? 0 : -1}
            data-done={n < at || undefined}
            onClick={() => setAt(n)}
            onKeyDown={(e) => {
              const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
              if (!d) return;
              const to = (n + d + steps.length) % steps.length;
              setAt(to);
              document.getElementById(`c06-wiz-tab-${to}`)?.focus();
            }}
          >
            <span className="c06-wiz__n" aria-hidden="true">
              {x.n}
            </span>
            <span className="c06-wiz__t">{x.title}</span>
          </button>
        ))}
      </div>
      {/* Both ways and every step are in the page: script shows the chosen one, and without script all of them are read in turn. */}
      {ways.map((w) =>
        steps.map((s, n) => {
          const last = n === steps.length - 1;
          const cmds = s.term.commands ?? s.commands;
          return (
            <div
              key={`${w.id}-${s.id}`}
              className="c06-wiz__panel"
              id={`c06-wiz-panel-${w.id}-${n}`}
              role="tabpanel"
              aria-labelledby={`c06-wiz-tab-${n}`}
              data-way={w.id}
              data-off={w.id !== way || n !== at || undefined}
            >
              <div className="c06-wiz__text">
                <h3 className="c06-wiz__nojs kit-nojs">
                  {w.label} · {s.n}. {s.title}
                </h3>
                <p className="c06-strong">
                  {w.id === 'app' ? s.appLine : s.term.line}{' '}
                  <span className="c06-chip">{s.takes}</span>
                </p>
                <p>{w.id === 'app' ? s.click : s.term.body}</p>
                {w.id === 'app' && s.n === 1 && (
                  <p>
                    <SiteLink className="c06-btn c06-btn--primary" href="/download">
                      {c.ui.getInstaller}
                    </SiteLink>
                  </p>
                )}
                {w.id === 'terminal' && cmds && (
                  <CommandTabs commands={cmds} className="c06-cmd" tabs={false} />
                )}
                {w.id === 'terminal' && s.term.note && (
                  <p className="c06-fine">{s.term.note}</p>
                )}
                {w.id === 'terminal' && s.n === 2 && s.note && (
                  <p className="c06-fine">{s.note}</p>
                )}
                {last && (
                  <p className="c06-done">
                    <span aria-hidden="true">✓</span> {c.how.after}
                  </p>
                )}
              </div>
              {w.id === 'app' && (
                <div className="c06-wiz__visual">
                  {s.n === 1 && (
                    <ul className="c06-wiz__files">
                      {c.download.systems.map((d) => (
                        <li key={d.os}>
                          <SiteLink href="/download">
                            <b>{d.label}</b>
                            <code>{d.formats}</code>
                            <span className="c06-fine">{d.arch}</span>
                          </SiteLink>
                        </li>
                      ))}
                    </ul>
                  )}
                  {s.n === 2 && <ConsolePreview view="machines" tabs={false} compact />}
                  {s.n === 3 && <ConsolePreview view="jobs" tabs={false} compact />}
                </div>
              )}
            </div>
          );
        }),
      )}
    </section>
  );
}

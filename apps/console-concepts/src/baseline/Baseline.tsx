// The plain baseline every slot starts with: real tables, real links, real headings, no design. A concept agent
// replaces its own cNN/index.tsx and never edits this file. All words come from ConceptProps (data.ts).
import type { ReactElement } from 'react';
import { Link } from 'react-router-dom';
import './baseline.css';
import { fmt } from '../data.ts';
import type { Job, Machine, Ui, WizardState } from '../data.ts';
import type { ConceptProps, ScreenId } from '../screens.ts';

type P = Pick<ConceptProps, 'data' | 'ui' | 'href' | 'wizardHref' | 'wizardState'>;

const slotsText = (m: Machine) => `${m.slotsUsed} / ${m.slotsTotal}`;

function JobTable({ jobs, ui }: { jobs: readonly Job[]; ui: Ui }) {
  const c = ui.columns;
  return (
    <div className="cn-bl-scroll">
      <table>
        <thead>
          <tr>
            <th scope="col">{c.job}</th>
            <th scope="col">{c.repository}</th>
            <th scope="col">{c.status}</th>
            <th scope="col">{c.machine}</th>
            <th scope="col">{c.waited}</th>
            <th scope="col">{c.ran}</th>
          </tr>
        </thead>
        <tbody>
          {jobs.map((j) => (
            <tr key={j.id}>
              <th scope="row">
                {j.workflow} / {j.name}
              </th>
              <td>{j.repository}</td>
              <td>
                {ui.jobState[j.state]}
                {j.state === 'running' && j.progress !== null
                  ? ` ${fmt.percent(j.progress)}`
                  : ''}
                {j.waitReason ? `, ${ui.waitShort[j.waitReason]}` : ''}
              </td>
              <td>{j.machine ?? ui.noMachine}</td>
              <td>{fmt.duration(j.waited)}</td>
              <td>{j.ran === null ? '' : fmt.duration(j.ran)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function MachineTable({
  machines,
  ui,
  href,
}: {
  machines: readonly Machine[];
  ui: Ui;
  href: P['href'];
}) {
  const c = ui.columns;
  return (
    <div className="cn-bl-scroll">
      <table>
        <thead>
          <tr>
            <th scope="col">{c.machine}</th>
            <th scope="col">{c.system}</th>
            <th scope="col">{c.cpu}</th>
            <th scope="col">{c.memory}</th>
            <th scope="col">{c.load}</th>
            <th scope="col">{c.slots}</th>
            <th scope="col">{c.state}</th>
          </tr>
        </thead>
        <tbody>
          {machines.map((m) => (
            <tr key={m.id}>
              <th scope="row">
                <Link to={href('machine')}>{m.name}</Link>
              </th>
              <td>{ui.os[m.os]}</td>
              <td>{m.cpu}</td>
              <td>{m.memoryGb} GB</td>
              <td>
                {fmt.percent(m.load)} / {fmt.percent(m.loadBudget)}
                {m.overBudget ? `, ${ui.overBudget}` : ''}
              </td>
              <td>{slotsText(m)}</td>
              <td>{ui.machineState[m.state]}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Overview({ data, ui, href }: P) {
  const s = data.summary;
  const t = ui.tiles;
  const tiles: [string, string][] = [
    [t.machinesOnline, `${s.machinesOnline} / ${s.machinesTotal}`],
    [t.slotsBusy, `${s.slotsBusy} / ${s.slotsTotal}`],
    [t.queue, String(s.queueLength)],
    [t.jobsToday, fmt.num(s.jobsToday)],
    [t.minutesSaved, fmt.num(s.minutesSaved)],
    [t.moneySaved, fmt.money(s.savedCents)],
  ];
  const next = data.jobs.filter((j) => j.state === 'queued');
  return (
    <>
      <section aria-labelledby="bl-needs">
        <h2 id="bl-needs">{ui.sections.needsYou}</h2>
        {data.needsYou.length === 0 ? (
          <p>{ui.empty.needsYou}</p>
        ) : (
          <ul>
            {data.needsYou.map((n) => (
              <li key={n.id}>
                {n.text} <Link to={href(n.screen)}>{n.action}</Link>
              </li>
            ))}
          </ul>
        )}
      </section>
      <section aria-labelledby="bl-pool">
        <h2 id="bl-pool">{ui.sections.pool}</h2>
        <dl className="cn-bl-tiles">
          {tiles.map(([k, v]) => (
            <div key={k}>
              <dt>{k}</dt>
              <dd>{v}</dd>
            </div>
          ))}
        </dl>
      </section>
      <section aria-labelledby="bl-machines">
        <h2 id="bl-machines">{ui.sections.machines}</h2>
        <MachineTable machines={data.machines} ui={ui} href={href} />
      </section>
      <section aria-labelledby="bl-next">
        <h2 id="bl-next">{ui.sections.nextToStart}</h2>
        <p>{ui.hints.nextToStart}</p>
        {next.length === 0 ? <p>{ui.empty.queue}</p> : <JobTable jobs={next} ui={ui} />}
      </section>
    </>
  );
}

function Machines({ data, ui, href }: P) {
  return (
    <>
      <p>{ui.hints.machinesIntro}</p>
      <p>
        <Link to={href('add-machine')}>{ui.actions.addMachine}</Link>
      </p>
      {data.machines.length === 0 ? (
        <p>{ui.empty.machines}</p>
      ) : (
        <MachineTable machines={data.machines} ui={ui} href={href} />
      )}
    </>
  );
}

function MachineScreen({ data, ui }: P) {
  const d = data.machineDetail;
  const m = d.machine;
  const f = ui.facts;
  const c = ui.columns;
  const facts: [string, string][] = [
    [f.os, `${ui.os[m.os]}, ${d.osVersion}`],
    [f.cpu, m.cpu],
    [f.cores, String(m.cores)],
    [f.memory, `${m.memoryGb} GB`],
    [f.disk, `${d.diskGb} GB`],
    [f.diskFree, `${d.diskFreeGb} GB`],
    [f.agent, d.agentVersion],
    [f.uptime, d.uptime],
    [f.lastSeen, m.lastSeen],
    [f.load, `${fmt.percent(m.load)}${m.overBudget ? `, ${ui.overBudget}` : ''}`],
    [f.loadBudget, fmt.percent(m.loadBudget)],
    [f.slots, slotsText(m)],
  ];
  const jobOf = (id: string | null) => data.jobs.find((j) => j.id === id);
  return (
    <>
      <p>
        {m.name}, {ui.machineState[m.state]}
      </p>
      <p>
        <button type="button">{ui.actions.stopNewJobs}</button> {ui.hints.stopNewJobs}
      </p>
      <section aria-labelledby="bl-specs">
        <h2 id="bl-specs">{ui.sections.specs}</h2>
        <dl className="cn-bl-facts">
          {facts.map(([k, v]) => (
            <div key={k}>
              <dt>{k}</dt>
              <dd>{v}</dd>
            </div>
          ))}
        </dl>
      </section>
      <section aria-labelledby="bl-doctor">
        <h2 id="bl-doctor">{ui.sections.doctor}</h2>
        {d.findings.length === 0 ? (
          <p>{ui.empty.findings}</p>
        ) : (
          <ul>
            {d.findings.map((x) => (
              <li key={x.id}>
                <strong>{ui.severity[x.severity]}:</strong> {x.title}. {x.text}{' '}
                <button type="button">{x.fix}</button>
              </li>
            ))}
          </ul>
        )}
      </section>
      <section aria-labelledby="bl-runners">
        <h2 id="bl-runners">{ui.sections.runners}</h2>
        {d.runners.length === 0 ? (
          <p>{ui.empty.runners}</p>
        ) : (
          <div className="cn-bl-scroll">
            <table>
              <thead>
                <tr>
                  <th scope="col">{c.runner}</th>
                  <th scope="col">{c.backend}</th>
                  <th scope="col">{c.kind}</th>
                  <th scope="col">{c.labels}</th>
                  <th scope="col">{c.currentJob}</th>
                  <th scope="col">{c.age}</th>
                </tr>
              </thead>
              <tbody>
                {d.runners.map((r) => {
                  const j = jobOf(r.jobId);
                  return (
                    <tr key={r.id}>
                      <th scope="row">{r.name}</th>
                      <td>{ui.backend[r.backend]}</td>
                      <td>{ui.persistence[r.persistence]}</td>
                      <td>{r.labels.join(', ')}</td>
                      <td>{j ? `${j.workflow} / ${j.name}` : ui.idle}</td>
                      <td>{fmt.duration(r.ageSeconds)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
      <section aria-labelledby="bl-recent">
        <h2 id="bl-recent">{ui.sections.recentJobs}</h2>
        {d.recentJobs.length === 0 ? (
          <p>{ui.empty.jobs}</p>
        ) : (
          <JobTable jobs={d.recentJobs} ui={ui} />
        )}
      </section>
      <section aria-labelledby="bl-caches">
        <h2 id="bl-caches">{ui.sections.caches}</h2>
        {d.caches.length === 0 ? (
          <p>{ui.empty.caches}</p>
        ) : (
          <div className="cn-bl-scroll">
            <table>
              <thead>
                <tr>
                  <th scope="col">{c.cache}</th>
                  <th scope="col">{c.size}</th>
                  <th scope="col">{c.lastWiped}</th>
                  <th scope="col">{ui.actions.wipe}</th>
                </tr>
              </thead>
              <tbody>
                {d.caches.map((k) => (
                  <tr key={k.id}>
                    <th scope="row">{k.name}</th>
                    <td>
                      {fmt.gb(k.sizeGb)}
                      {k.capGb === null ? `, ${ui.noCap}` : ` / ${fmt.gb(k.capGb)}`}
                    </td>
                    <td>{k.lastWiped ?? ui.never}</td>
                    <td>
                      <button type="button">{ui.actions.wipe}</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  );
}

function Jobs({ data, ui }: P) {
  return (
    <>
      <p>{ui.hints.jobsIntro}</p>
      {data.jobs.length === 0 ? (
        <p>{ui.empty.jobs}</p>
      ) : (
        <JobTable jobs={data.jobs} ui={ui} />
      )}
    </>
  );
}

function Repositories({ data, ui }: P) {
  const c = ui.columns;
  return (
    <>
      <p>{ui.hints.repositoriesIntro}</p>
      {data.repositories.length === 0 ? (
        <p>{ui.empty.repositories}</p>
      ) : (
        <div className="cn-bl-scroll">
          <table>
            <thead>
              <tr>
                <th scope="col">{c.repository}</th>
                <th scope="col">{c.pool}</th>
                <th scope="col">{c.labels}</th>
                <th scope="col">{c.parallelLimit}</th>
                <th scope="col">{c.priority}</th>
                <th scope="col">{c.variables}</th>
                <th scope="col">{c.jobsToday}</th>
                <th scope="col">{c.medianWait}</th>
                <th scope="col">{c.medianRun}</th>
              </tr>
            </thead>
            <tbody>
              {data.repositories.map((r) => (
                <tr key={r.id}>
                  <th scope="row">{r.fullName}</th>
                  <td>
                    <button type="button">
                      {r.poolOn ? ui.actions.turnOff : ui.actions.turnOn}
                    </button>{' '}
                    {r.poolOn ? ui.poolOn : ui.poolOff}
                  </td>
                  <td>{r.labels.join(', ')}</td>
                  <td>{r.parallelLimit === null ? ui.noLimit : r.parallelLimit}</td>
                  <td>{ui.priority[r.priority]}</td>
                  <td>{ui.variables[r.variables]}</td>
                  <td>{r.jobsToday}</td>
                  <td>{fmt.duration(r.medianWait)}</td>
                  <td>{fmt.duration(r.medianRun)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}

function AddMachine({ data, ui, wizardState, wizardHref }: P) {
  const w = data.wizard;
  const st: WizardState = w.states[wizardState];
  const w2 = ui.wizardWords;
  return (
    <>
      <nav aria-label={w2.stateLabel}>
        <ul className="cn-bl-inline">
          {(Object.keys(w.states) as (keyof typeof w.states)[]).map((k) => (
            <li key={k}>
              <Link
                to={wizardHref(k)}
                aria-current={k === wizardState ? 'true' : undefined}
              >
                {w.states[k].label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
      <section aria-labelledby="bl-steps">
        <h2 id="bl-steps">{w2.steps}</h2>
        <ol>
          {w.steps.map((s, i) => (
            <li key={s.id} aria-current={i === st.current ? 'step' : undefined}>
              <strong>{s.name}</strong>: {s.line}
            </li>
          ))}
        </ol>
      </section>
      <p>{st.line}</p>
      {st.current <= 1 || st.current === 3 ? (
        <>
          <fieldset>
            <legend>{w2.system}</legend>
            {w.systems.map((s, i) => (
              <label key={s.id}>
                <input type="radio" name="bl-system" defaultChecked={i === 0} /> {s.label}
              </label>
            ))}
          </fieldset>
          <fieldset>
            <legend>{w2.how}</legend>
            {w.methods.map((m, i) => (
              <label key={m.id}>
                <input type="radio" name="bl-how" defaultChecked={i === 0} /> {m.label}
              </label>
            ))}
          </fieldset>
          <h2>{w2.command}</h2>
          <pre>{w.joinCommand.linux}</pre>
          <p>
            {w2.oneTimeCode}: <code>{w.oneTimeCode}</code>. {w.codeLine}
          </p>
        </>
      ) : null}
      <h2>{w2.live}</h2>
      <ol>
        {st.progress.map((p) => (
          <li key={p.name}>
            {p.name}: {p.status}
          </li>
        ))}
      </ol>
      <p>
        <button type="button" disabled={st.id === 'running'}>
          {st.primary}
        </button>{' '}
        {st.stop ? <button type="button">{st.stop}</button> : null}
      </p>
    </>
  );
}

/** The plain baseline: a screen list, one heading, then the screen. */
export function Baseline(props: ConceptProps) {
  const { data, ui, screen, href, wizardHref, wizardState, screens } = props;
  const p: P = { data, ui, href, wizardHref, wizardState };
  const body: Record<ScreenId, ReactElement> = {
    overview: <Overview {...p} />,
    machines: <Machines {...p} />,
    machine: <MachineScreen {...p} />,
    jobs: <Jobs {...p} />,
    repositories: <Repositories {...p} />,
    'add-machine': <AddMachine {...p} />,
  };
  return (
    <div className="cn-bl">
      <header>
        <nav aria-label={ui.product}>
          <ul className="cn-bl-inline">
            {screens.map((s) => (
              <li key={s.id}>
                <Link to={href(s.id)} aria-current={s.id === screen ? 'page' : undefined}>
                  {ui.screens[s.id]}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </header>
      <main id="screen" tabIndex={-1}>
        <h1>{ui.headings[screen]}</h1>
        {body[screen]}
      </main>
      <footer>
        {ui.asOfLabel} {data.asOf}
      </footer>
    </div>
  );
}

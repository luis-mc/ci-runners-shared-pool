// The list lenses: Machines, Machine, Jobs, Repositories. Real tables that restack on a phone.
import { useState } from 'react';
import { Link } from 'react-router-dom';
import type { Job, JobState, Machine } from '../../data.ts';
import { fmt } from '../../data.ts';
import type { ConceptProps } from '../../screens.ts';
import {
  LoadBar,
  Slots,
  Tag,
  jobGlyph,
  jobTone,
  machineGlyph,
  machineTone,
  severityTone,
} from './parts.tsx';

type P = Pick<ConceptProps, 'data' | 'ui' | 'href' | 'go'>;

const busyOf = (p: P, m: Machine) =>
  p.data.runners.filter((r) => r.machineId === m.id).map((r) => r.jobId !== null);

function JobState({ j, ui }: { j: Job; ui: P['ui'] }) {
  return (
    <Tag tone={jobTone[j.state]} glyph={jobGlyph[j.state]}>
      {ui.jobState[j.state]}
      {j.state === 'running' && j.progress !== null ? ` ${fmt.percent(j.progress)}` : ''}
    </Tag>
  );
}

export function JobTable({ jobs, ui }: { jobs: readonly Job[]; ui: P['ui'] }) {
  const c = ui.columns;
  return (
    <table className="pm-table">
      <thead>
        <tr>
          <th scope="col">{c.status}</th>
          <th scope="col">{c.job}</th>
          <th scope="col">{c.repository}</th>
          <th scope="col">{c.machine}</th>
          <th scope="col">{c.waited}</th>
          <th scope="col">{c.ran}</th>
          <th scope="col">{c.why}</th>
        </tr>
      </thead>
      <tbody>
        {jobs.map((j) => (
          <tr key={j.id} data-state={j.state}>
            <td data-label={c.status}>
              <JobState j={j} ui={ui} />
            </td>
            <th scope="row" data-label={c.job}>
              {j.workflow} / {j.name}
            </th>
            <td data-label={c.repository}>{j.repository}</td>
            <td data-label={c.machine}>{j.machine ?? ui.noMachine}</td>
            <td data-label={c.waited} className="pm-num">
              {fmt.duration(j.waited)}
            </td>
            <td data-label={c.ran} className="pm-num">
              {j.ran === null ? '' : fmt.duration(j.ran)}
            </td>
            <td data-label={c.why}>{j.waitReason ? ui.waitShort[j.waitReason] : ''}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export function Machines(p: P) {
  const { data, ui, href } = p;
  const c = ui.columns;
  return (
    <>
      <div className="pm-row">
        <p className="pm-muted">{ui.hints.machinesIntro}</p>
        <Link className="pm-btn pm-btn--primary" to={href('add-machine')}>
          {ui.actions.addMachine}
        </Link>
      </div>
      {data.machines.length === 0 ? (
        <p>{ui.empty.machines}</p>
      ) : (
        <table className="pm-table">
          <thead>
            <tr>
              <th scope="col">{c.state}</th>
              <th scope="col">{c.machine}</th>
              <th scope="col">{c.system}</th>
              <th scope="col">{c.cpu}</th>
              <th scope="col">{c.memory}</th>
              <th scope="col">{c.load}</th>
              <th scope="col">{c.slots}</th>
            </tr>
          </thead>
          <tbody>
            {data.machines.map((m) => (
              <tr key={m.id} data-state={m.state}>
                <td data-label={c.state}>
                  <Tag tone={machineTone(m)} glyph={machineGlyph(m)}>
                    {ui.machineState[m.state]}
                  </Tag>
                </td>
                <th scope="row" data-label={c.machine}>
                  <Link to={href('machine')}>{m.name}</Link>
                </th>
                <td data-label={c.system}>{ui.os[m.os]}</td>
                <td data-label={c.cpu}>{m.cpu}</td>
                <td data-label={c.memory} className="pm-num">
                  {m.memoryGb} GB
                </td>
                <td data-label={c.load}>
                  <LoadBar m={m} />
                </td>
                <td data-label={c.slots}>
                  <Slots m={m} busyIds={busyOf(p, m)} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </>
  );
}

export function MachineScreen(p: P) {
  const { data, ui } = p;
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
    [f.loadBudget, fmt.percent(m.loadBudget)],
  ];
  const jobOf = (id: string | null) => data.jobs.find((j) => j.id === id);
  return (
    <>
      <section className="pm-hero" aria-labelledby="pm-m-name">
        <div>
          <h2 id="pm-m-name">{m.name}</h2>
          <p>
            <Tag tone={machineTone(m)} glyph={machineGlyph(m)}>
              {ui.machineState[m.state]}
            </Tag>
          </p>
        </div>
        <LoadBar m={m} />
        <Slots m={m} busyIds={d.runners.map((r) => r.jobId !== null)} />
        <div className="pm-hero__act">
          <button type="button" className="pm-btn pm-btn--primary">
            {ui.actions.stopNewJobs}
          </button>
          <p className="pm-muted">{ui.hints.stopNewJobs}</p>
        </div>
      </section>

      <section aria-labelledby="pm-doctor-m">
        <h2 id="pm-doctor-m">{ui.sections.doctor}</h2>
        {d.findings.length === 0 ? (
          <p>{ui.empty.findings}</p>
        ) : (
          <ul className="pm-findings">
            {d.findings.map((x) => (
              <li
                key={x.id}
                className={`pm-finding pm-finding--${severityTone[x.severity]}`}
              >
                <Tag tone={severityTone[x.severity]}>{ui.severity[x.severity]}</Tag>
                <div>
                  <p className="pm-finding__title">{x.title}</p>
                  <p className="pm-muted">{x.text}</p>
                </div>
                <button type="button" className="pm-btn">
                  {x.fix}
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="pm-runners">
        <h2 id="pm-runners">{ui.sections.runners}</h2>
        {d.runners.length === 0 ? (
          <p>{ui.empty.runners}</p>
        ) : (
          <ul className="pm-tree">
            {d.runners.map((r, i) => {
              const j = jobOf(r.jobId);
              return (
                <li key={r.id}>
                  <span aria-hidden="true" className="pm-tree__branch">
                    {i === d.runners.length - 1 ? '└─' : '├─'}
                  </span>
                  <span className="pm-tree__name">{r.name}</span>
                  <span className="pm-muted">
                    {ui.backend[r.backend]}, {ui.persistence[r.persistence]},{' '}
                    {r.labels.join(' ')}
                  </span>
                  <span className="pm-tree__job">
                    {j ? (
                      <Tag tone="note" glyph={jobGlyph.running}>
                        {j.workflow} / {j.name}
                      </Tag>
                    ) : (
                      <span className="pm-muted">○ {ui.idle}</span>
                    )}
                  </span>
                  <span className="pm-num pm-muted">
                    {c.age} {fmt.duration(r.ageSeconds)}
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section aria-labelledby="pm-specs">
        <h2 id="pm-specs">{ui.sections.specs}</h2>
        <dl className="pm-facts">
          {facts.map(([k, v]) => (
            <div key={k}>
              <dt>{k}</dt>
              <dd className="pm-num">{v}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section aria-labelledby="pm-recent">
        <h2 id="pm-recent">{ui.sections.recentJobs}</h2>
        {d.recentJobs.length === 0 ? (
          <p>{ui.empty.jobs}</p>
        ) : (
          <JobTable jobs={d.recentJobs} ui={ui} />
        )}
      </section>

      <section aria-labelledby="pm-caches">
        <h2 id="pm-caches">{ui.sections.caches}</h2>
        {d.caches.length === 0 ? (
          <p>{ui.empty.caches}</p>
        ) : (
          <table className="pm-table">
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
                  <th scope="row" data-label={c.cache}>
                    {k.name}
                  </th>
                  <td data-label={c.size} className="pm-num">
                    {fmt.gb(k.sizeGb)}
                    {k.capGb === null ? `, ${ui.noCap}` : ` / ${fmt.gb(k.capGb)}`}
                  </td>
                  <td data-label={c.lastWiped}>{k.lastWiped ?? ui.never}</td>
                  <td data-label={ui.actions.wipe}>
                    <button type="button" className="pm-btn">
                      {ui.actions.wipe}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </>
  );
}

const STATES: readonly JobState[] = [
  'queued',
  'running',
  'succeeded',
  'failed',
  'cancelled',
];

export function Jobs({ data, ui }: P) {
  const [state, setState] = useState<JobState | null>(null);
  const [q, setQ] = useState('');
  const needle = q.trim().toLowerCase();
  const shown = data.jobs.filter(
    (j) =>
      (state === null || j.state === state) &&
      (needle === '' ||
        `${j.workflow} ${j.name} ${j.repository}`.toLowerCase().includes(needle)),
  );
  const countOf = (s: JobState) => data.jobs.filter((j) => j.state === s).length;
  return (
    <>
      <p className="pm-muted">{ui.hints.jobsIntro}</p>
      <div className="pm-filters">
        <div role="group" aria-label={ui.filters.state} className="pm-seg">
          <button
            type="button"
            aria-pressed={state === null}
            onClick={() => setState(null)}
          >
            {ui.filters.all} <span className="pm-num">{data.jobs.length}</span>
          </button>
          {STATES.map((s) => (
            <button
              key={s}
              type="button"
              aria-pressed={state === s}
              onClick={() => setState(s)}
            >
              <span aria-hidden="true">{jobGlyph[s]} </span>
              {ui.jobState[s]} <span className="pm-num">{countOf(s)}</span>
            </button>
          ))}
        </div>
        <label className="pm-search">
          <span className="kit-sr">{ui.filters.searchLabel}</span>
          <span aria-hidden="true">/</span>
          <input
            type="search"
            value={q}
            placeholder={ui.filters.searchPlaceholder}
            onChange={(e) => setQ(e.target.value)}
          />
        </label>
      </div>
      {shown.length === 0 ? <p>{ui.empty.jobs}</p> : <JobTable jobs={shown} ui={ui} />}
    </>
  );
}

export function Repositories({ data, ui }: P) {
  const c = ui.columns;
  const [on, setOn] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(data.repositories.map((r) => [r.id, r.poolOn])),
  );
  return (
    <>
      <p className="pm-muted">{ui.hints.repositoriesIntro}</p>
      {data.repositories.length === 0 ? (
        <p>{ui.empty.repositories}</p>
      ) : (
        <table className="pm-table">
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
            {data.repositories.map((r) => {
              const isOn = on[r.id] ?? r.poolOn;
              return (
                <tr key={r.id} data-off={isOn ? undefined : 'true'}>
                  <th scope="row" data-label={c.repository}>
                    {r.fullName}
                  </th>
                  <td data-label={c.pool}>
                    <span className="pm-pooltoggle">
                      <Tag tone={isOn ? 'done' : 'needs'} glyph={isOn ? '●' : '○'}>
                        {isOn ? ui.poolOn : ui.poolOff}
                      </Tag>
                      <button
                        type="button"
                        className="pm-btn"
                        onClick={() => setOn((o) => ({ ...o, [r.id]: !isOn }))}
                      >
                        {isOn ? ui.actions.turnOff : ui.actions.turnOn}
                      </button>
                    </span>
                  </td>
                  <td data-label={c.labels}>{r.labels.join(' ')}</td>
                  <td data-label={c.parallelLimit} className="pm-num">
                    {r.parallelLimit === null ? ui.noLimit : r.parallelLimit}
                  </td>
                  <td data-label={c.priority}>{ui.priority[r.priority]}</td>
                  <td data-label={c.variables}>
                    <Tag
                      tone={r.variables === 'set' ? 'done' : 'needs'}
                      glyph={r.variables === 'set' ? '●' : '▲'}
                    >
                      {ui.variables[r.variables]}
                    </Tag>
                  </td>
                  <td data-label={c.jobsToday} className="pm-num">
                    {r.jobsToday}
                  </td>
                  <td data-label={c.medianWait} className="pm-num">
                    {fmt.duration(r.medianWait)}
                  </td>
                  <td data-label={c.medianRun} className="pm-num">
                    {fmt.duration(r.medianRun)}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
    </>
  );
}

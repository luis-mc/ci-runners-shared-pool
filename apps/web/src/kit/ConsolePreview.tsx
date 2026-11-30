// The embedded console preview: REAL console parts (@crsp/ui) drawn with the demo pool of content.ts (owner, 29 Nov:
// "Real console parts, demo data"). It follows the page theme because the parts read the --ds-* tokens.
// CONTRACT (fixed; concepts depend on it): props below, root class `kit-console`, no fixed width (fills its box),
// usable from 320 px, keyboard reachable, no network. Parts used: Tabs, Card, CardGrid, LevelBar, MeterList, Status,
// Table, Badge (all from @crsp/ui; none needs a provider; no link is rendered, so nothing navigates away).
import { useRef, useState, type KeyboardEvent } from 'react';
import {
  Badge,
  Card,
  CardGrid,
  LevelBar,
  MeterList,
  Status,
  Table,
  Tabs,
  type Column,
  type StatusKind,
} from '@crsp/ui';
import { content, type Job, type Machine } from '../content.ts';
import './console-preview.css';

export type ConsoleView = 'overview' | 'machines' | 'jobs';

export interface ConsolePreviewProps {
  /** The screen shown first. With `tabs` the visitor can change it. Default `overview`. */
  view?: ConsoleView;
  /** Show the Overview / Machines / Jobs tab row. Default true. */
  tabs?: boolean;
  /** Fewer rows and no caption, for a small box. Default false. */
  compact?: boolean;
  className?: string;
}

const MACHINE_KIND: Record<Machine['state'], StatusKind> = {
  online: 'ok',
  busy: 'running',
  offline: 'off',
};
const JOB_KIND: Record<Job['state'], StatusKind> = {
  running: 'running',
  queued: 'waiting',
  done: 'ok',
  failed: 'failed',
};

function MachineCard({ m }: { m: Machine }) {
  const l = content.demo.labels;
  return (
    <Card title={m.name} machine>
      <Status kind={MACHINE_KIND[m.state]} word={m.stateLabel} />
      <MeterList>
        <LevelBar label={l.cpu} value={m.cpuLoad} max={100} text={`${m.cpuLoad}%`} />
        <LevelBar
          label={l.memory}
          value={m.memoryLoad}
          max={100}
          text={`${m.memoryLoad}%`}
        />
        <LevelBar
          label={l.slots}
          value={m.busy}
          max={m.slots}
          text={`${m.busy} ${content.ui.of} ${m.slots}`}
        />
      </MeterList>
    </Card>
  );
}

function OverviewView({ compact }: { compact: boolean }) {
  const d = content.demo;
  const l = d.labels;
  const online = d.machines.filter((m) => m.state !== 'offline').length;
  const slots = d.machines.reduce((n, m) => n + m.slots, 0);
  const busy = d.machines.reduce((n, m) => n + m.busy, 0);
  const waiting = d.jobs.filter((j) => j.state === 'queued').length;
  const busiest = [...d.machines]
    .sort((a, b) => b.cpuLoad - a.cpuLoad)
    .slice(0, compact ? 2 : 3);
  return (
    <>
      <CardGrid>
        <Card title={l.machines}>
          <p className="kit-console__figure">{d.pool.machinesOnline}</p>
          <MeterList>
            <LevelBar
              label={l.machines}
              value={online}
              max={d.machines.length}
              text={`${online} ${content.ui.of} ${d.machines.length}`}
            />
          </MeterList>
        </Card>
        <Card title={l.slots}>
          <p className="kit-console__figure">{d.pool.slots}</p>
          <MeterList>
            <LevelBar
              label={l.slots}
              value={busy}
              max={slots}
              text={`${busy} ${content.ui.of} ${slots}`}
            />
          </MeterList>
        </Card>
        {!compact && (
          <>
            <Card title={l.queue}>
              <p className="kit-console__figure">{d.pool.queue}</p>
              <MeterList>
                <LevelBar
                  label={l.queue}
                  value={waiting}
                  max={Math.max(waiting, 4)}
                  text={`${waiting}`}
                />
              </MeterList>
            </Card>
            <Card title={l.today}>
              <p className="kit-console__figure">{d.pool.jobsToday}</p>
            </Card>
          </>
        )}
      </CardGrid>
      <CardGrid>
        {busiest.map((m) => (
          <MachineCard key={m.name} m={m} />
        ))}
      </CardGrid>
    </>
  );
}

function MachinesView({ compact }: { compact: boolean }) {
  const rows = content.demo.machines.slice(0, compact ? 3 : undefined);
  return (
    <CardGrid>
      {rows.map((m) => (
        <MachineCard key={m.name} m={m} />
      ))}
    </CardGrid>
  );
}

function JobsView({ compact }: { compact: boolean }) {
  const l = content.demo.labels;
  const rows = content.demo.jobs.slice(0, compact ? 4 : undefined);
  const columns: Column<Job>[] = [
    { id: 'repo', header: l.repo, cell: (j) => j.repo, kind: 'fit' },
    { id: 'job', header: l.job, cell: (j) => `${j.workflow} / ${j.job}`, kind: 'fit' },
    {
      id: 'machine',
      header: l.machine,
      cell: (j) => j.machine,
      kind: 'fit',
      secondary: true,
    },
    {
      id: 'state',
      header: l.state,
      cell: (j) => <Status kind={JOB_KIND[j.state]} word={j.stateLabel} />,
      kind: 'fit',
    },
    {
      id: 'waited',
      header: l.waited,
      cell: (j) => j.waited,
      kind: 'fit',
      secondary: true,
    },
    { id: 'ran', header: l.ran, cell: (j) => j.ran, kind: 'fit', secondary: true },
  ];
  return <Table caption={l.jobs} columns={columns} rows={rows} rowKey={(j) => j.id} />;
}

export function ConsolePreview({
  view = 'overview',
  tabs = true,
  compact = false,
  className,
}: ConsolePreviewProps) {
  const d = content.demo;
  const [current, setCurrent] = useState<ConsoleView>(view);
  const bar = useRef<HTMLDivElement>(null);
  const list = [
    { id: 'overview', label: d.labels.overview },
    { id: 'machines', label: d.labels.machines },
    { id: 'jobs', label: d.labels.jobs },
  ];
  const shown = tabs ? current : view;
  const onKeyDown = (e: KeyboardEvent) => {
    const step = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
    const edge = e.key === 'Home' ? 0 : e.key === 'End' ? list.length - 1 : -1;
    if (!step && edge < 0) return;
    e.preventDefault();
    const i = list.findIndex((t) => t.id === current);
    const next = edge >= 0 ? edge : (i + step + list.length) % list.length;
    setCurrent(list[next]!.id as ConsoleView);
    window.requestAnimationFrame(() =>
      bar.current?.querySelectorAll<HTMLElement>('[role="tab"]')[next]?.focus(),
    );
  };
  return (
    <figure
      className={`kit-console ${className ?? ''}`}
      data-view={shown}
      data-compact={compact || undefined}
    >
      <div className="kit-console__chrome" aria-hidden="true">
        <span className="kit-console__dots">
          <i />
          <i />
          <i />
        </span>
      </div>
      <div className="kit-console__title">
        <span className="kit-console__name">{d.pool.name}</span>
        <Badge>{d.labels.demoBadge}</Badge>
      </div>
      {tabs && (
        <div className="kit-console__tabs" ref={bar} onKeyDown={onKeyDown}>
          <Tabs
            label={d.title}
            tabs={list}
            current={current}
            onChange={(t) => setCurrent(t as ConsoleView)}
          />
        </div>
      )}
      <div className="kit-console__body">
        {shown === 'overview' && <OverviewView compact={compact} />}
        {shown === 'machines' && <MachinesView compact={compact} />}
        {shown === 'jobs' && (
          <div className="kit-console__scroll">
            <JobsView compact={compact} />
          </div>
        )}
      </div>
      {!compact && <figcaption className="kit-console__caption">{d.caption}</figcaption>}
    </figure>
  );
}

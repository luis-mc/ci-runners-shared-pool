// CRSP511: the Overview of a layout that draws its own page (Bulletin). It reads what that page shows beyond the
// slots (Doctor, the repositories, finished jobs, the timeline, savings, the best next change) and hands the template
// plain data. Only a layout with an Overview template mounts it, so no other layout asks for these.
import {
  formatNumber,
  useNow,
  type OverviewScreenData,
  type OverviewSlots,
  type OverviewTemplateProps,
} from '@crsp/ui';
import type { ComponentType, ReactNode } from 'react';
import { unwrap, useClient, type Schemas } from '../../api/api';
import { useLoad } from '../../api/hooks';
import { useRefreshTick } from '../../api/machines';
import { useVersion } from '../../live/LiveProvider';
import { useFindings } from '../insights/api';
import { findingPath } from '../insights/DoNext';
import { minutesWords, ranked, titleWithRepository } from '../insights/words';
import { poolCounts } from '../pool/poolWords';
import { money } from '../savings/words';
import { labelsInUse } from './OverviewPanes';
import {
  boardCounts,
  boardLanes,
  doctorList,
  machineCard,
  needsYouList,
  nextRows,
  timelineView,
} from './overviewView';

export function OverviewWithView({
  Template,
  title,
  lead,
  data,
  slots,
  overview,
  machines,
  readAt,
  children,
}: {
  Template: ComponentType<OverviewTemplateProps>;
  title: string;
  lead: string;
  data: OverviewScreenData | undefined;
  slots: OverviewSlots;
  overview: Schemas['Overview'] | undefined;
  machines: readonly Schemas['Machine'][];
  readAt: number;
  children: ReactNode;
}) {
  const client = useClient();
  const nowMs = useNow();
  const tick = useRefreshTick();
  const doctorVersion = useVersion('doctor');
  const jobsVersion = useVersion('jobs');
  const doctor = useLoad(
    () => unwrap(client.GET('/api/v1/doctor/findings', { params: { query: {} } })),
    [client, doctorVersion],
  );
  const repos = useLoad(
    () =>
      unwrap(
        client.GET('/api/v1/github/repositories', { params: { query: { limit: 100 } } }),
      ),
    [client],
  );
  const finished = useLoad(
    () =>
      unwrap(
        client.GET('/api/v1/jobs', { params: { query: { state: 'done', limit: 200 } } }),
      ),
    [client],
    [jobsVersion, tick],
  );
  const timeline = useLoad(
    () => unwrap(client.GET('/api/v1/timeline', { params: { query: {} } })),
    [client],
    [tick],
  );
  const savings = useLoad(
    () =>
      unwrap(client.GET('/api/v1/savings', { params: { query: { range: 'today' } } })),
    [client],
  );
  const findings = useFindings(undefined);

  let view: OverviewScreenData['view'];
  if (overview && data) {
    const all = [...overview.running, ...(overview.queued ?? [])];
    const finishedBy = new Map<string, number>();
    if (finished.result.state === 'ready')
      for (const j of finished.result.data.items)
        finishedBy.set(j.repository, (finishedBy.get(j.repository) ?? 0) + 1);
    const names =
      repos.result.state === 'ready'
        ? repos.result.data.items.map((r) => r.full_name)
        : [];
    const lanes = boardLanes(names, all, finishedBy);
    const top =
      findings.result.state === 'ready' ? ranked(findings.result.data.items) : [];
    const first = top[0];
    const doctorItems =
      doctor.result.state === 'ready' ? doctorList(doctor.result.data.items) : [];
    const tl = timeline.result.state === 'ready' ? timeline.result.data : undefined;
    const sv = savings.result.state === 'ready' ? savings.result.data : undefined;
    view = {
      counts: poolCounts(overview),
      ...(sv
        ? {
            savings: {
              minutes: formatNumber(sv.total.minutes),
              money: money(sv.total.money),
              copiedOn: sv.copied_on,
            },
          }
        : {}),
      needsYou: needsYouList(machines, overview.queued ?? []),
      findings: doctorItems,
      board: { lanes, ...boardCounts(lanes) },
      bestNext: first
        ? {
            count: top.length,
            line: titleWithRepository(first),
            saves: `Saves ${minutesWords(first.minutes_saved_week)} (estimate).`,
            to: findingPath(first),
          }
        : undefined,
      nextRows: nextRows(overview.queued ?? [], readAt),
      labels: labelsInUse(all),
      machineCards: machines.map((m) => machineCard(m, overview.running)),
      timeline: tl ? timelineView(tl, nowMs) : undefined,
    };
  }
  return (
    <Template
      title={title}
      lead={lead}
      data={data ? { ...data, view } : undefined}
      slots={slots}
    >
      {children}
    </Template>
  );
}

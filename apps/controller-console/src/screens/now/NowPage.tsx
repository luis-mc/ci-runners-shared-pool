// Now (LOOK164, P12; prototype `screens.tsx` NowScreen): what runs, what waits and why, what just finished. The
// answer sits above the fold: the lead, how fresh it is, three tiles, then run blocks of job rows.
// Q-X3: the timer alert and the busy runners the pool does not track are banners of this page.
import {
  Loading,
  Message,
  Page,
  PageHeader,
  Pane,
  RunBlock,
  StatGrid,
  StatTile,
  Freshness,
  Text,
  TextLink,
  useNow,
} from '@crsp/ui';
import type { Schemas } from '../../api/api';
import { TimerAlert, UntrackedBusyNotice } from '../overview/OverviewPanes';
import { NowIdle } from './NowIdle';
import { NowMachinesFold } from './NowMachinesFold';
import { buildNow, useNowData, type NowData } from './nowData';
import {
  HISTORY_PATH,
  NOW_WORDS,
  OPEN_ANCHOR,
  busyNote,
  leadWords,
  moreFinishedWords,
  waitingFor,
} from './nowWords';

function Tiles({ data, machines }: { data: NowData; machines: number }) {
  const busy = data.slotsAll - data.slotsFree;
  const first = data.failed[0];
  return (
    <StatGrid>
      <StatTile
        glyph
        label={NOW_WORDS.running}
        value={String(data.running)}
        unit="jobs"
        tone="ok"
        {...(data.running ? { to: OPEN_ANCHOR, linkName: NOW_WORDS.seeThem } : {})}
        note={busyNote(busy, data.slotsAll, data.takers.length || machines)}
      />
      <StatTile
        glyph
        label={NOW_WORDS.waiting}
        value={String(data.waiting)}
        unit="jobs"
        tone="warn"
        {...(data.waiting ? { to: OPEN_ANCHOR, linkName: NOW_WORDS.seeWhy } : {})}
        note={
          data.waiting
            ? data.waitingByMachine.map(([n, c]) => waitingFor(n, c)).join(', ')
            : NOW_WORDS.nothingWaits
        }
      />
      <StatTile
        glyph
        label={NOW_WORDS.failed}
        value={String(data.failed.length)}
        unit="jobs"
        tone="problem"
        {...(first ? { to: OPEN_ANCHOR, linkName: NOW_WORDS.seeFailures } : {})}
        note={first ? `${first.job_name} in #${first.run_id}` : NOW_WORDS.noneFailed}
      />
    </StatGrid>
  );
}

function Body({
  overview,
  data,
  running,
}: {
  overview: Schemas['Overview'];
  data: NowData;
  running: Schemas['Job'][];
}) {
  const hiddenDone = data.done.length - data.shownDone.length;
  return (
    <>
      <TimerAlert running={running} />
      <UntrackedBusyNotice runners={overview.untracked_busy ?? []} />
      {data.idle ? (
        <NowIdle data={data} machines={overview.machines.length} />
      ) : (
        <>
          <Tiles data={data} machines={overview.machines.length} />
          {data.open.length ? (
            <div id="open">
              <Pane title={NOW_WORDS.openPane} count={data.running + data.waiting}>
                {data.open.map((r) => (
                  <RunBlock key={r.key} run={r} />
                ))}
              </Pane>
            </div>
          ) : null}
          {data.done.length ? (
            <Pane title={NOW_WORDS.finishedPane} count={data.done.length}>
              {data.shownDone.map((r) => (
                <RunBlock key={r.key} run={r} />
              ))}
              {hiddenDone > 0 ? (
                <Text tone="muted">{moreFinishedWords(hiddenDone)}</Text>
              ) : null}
            </Pane>
          ) : null}
        </>
      )}
      <Text tone="muted">
        {NOW_WORDS.historyLead} <TextLink to={HISTORY_PATH}>{NOW_WORDS.history}</TextLink>
        .
      </Text>
      <NowMachinesFold
        machines={overview.machines}
        takers={data.takers}
        draining={data.draining}
        offline={data.offline}
      />
    </>
  );
}

export function NowPage() {
  const now = useNow();
  const { overview, failed, readAt, finished, lastEventAt } = useNowData(now);
  if (!overview)
    return (
      <Page>
        <PageHeader title={NOW_WORDS.title} />
        {failed ? (
          <Message tone="problem">
            {NOW_WORDS.couldNotLoad} {failed} {NOW_WORDS.keepsTrying}
          </Message>
        ) : (
          <Loading what={NOW_WORDS.loading} />
        )}
      </Page>
    );
  const jobs = finished.state === 'loading' ? [] : (finished.data ?? []);
  const data = buildNow(overview, jobs, now, readAt, lastEventAt);
  const lead = leadWords({
    running: data.running,
    waiting: data.waiting,
    runs: data.open.length,
    failed: data.failed.length,
  });
  return (
    <Page>
      <PageHeader title={NOW_WORDS.title} lead={lead} />
      {data.lastChange ? (
        <Freshness at={data.lastChange.at} by={data.lastChange.by} />
      ) : null}
      {finished.state === 'failed' ? (
        <Message tone="problem">
          {NOW_WORDS.couldNotLoadFinished} {NOW_WORDS.keepsTrying}
        </Message>
      ) : null}
      <Body overview={overview} data={data} running={overview.running} />
    </Page>
  );
}

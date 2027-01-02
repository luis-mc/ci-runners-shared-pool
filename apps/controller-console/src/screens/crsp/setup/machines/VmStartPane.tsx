// CRSP928 (prototype CRSP921; owner D292 to D296): "Start time" on the Overview of a machine that starts Windows VM jobs
// (runners R5.161, CRSP901). The agent times each stage of a job's VM start and keeps the latest 50 starts; this pane shows
// the middle of them, where the time goes, and the latest 10 starts. Shared parts only: FactGrid, MeterList + LevelBar (one bar
// per stage, against the whole start), Table, Message. No button: the cause is the image, the disk or the machine.
import {
  DateTime,
  FactGrid,
  LevelBar,
  Message,
  MeterList,
  Pane,
  Stack,
  Status,
  Table,
  Text,
  formatDuration,
  type Column,
} from '@crsp/ui';
import type { Schemas } from '../../../../api/api';
import { VM_START_WORDS as W, stageWord } from './vmStartWords';

type VmStart = Schemas['HealthVmStart'];
type One = Schemas['HealthVmStartOne'];

const secs = (ms: number): string => formatDuration(ms / 1000);
const STAGES = ['disk', 'create', 'fence', 'boot', 'guest'] as const;

export function VmStartPane({ report }: { report: VmStart }) {
  if (!report.known)
    return (
      <Pane title={W.title}>
        <Text tone="muted">{W.none}</Text>
      </Pane>
    );
  const over = report.target_ms > 0 && report.median_ms > report.target_ms;
  const longest = report.stages.find((s) => s.name === report.slowest);
  const few = report.count < W.fewBelow;
  const columns: Column<One>[] = [
    {
      id: 'at',
      header: W.started,
      cell: (s) => (s.at ? <DateTime value={s.at} /> : ''),
      line: 1,
    },
    { id: 'job', header: W.job, cell: (s) => s.job, kind: 'grow', line: 1 },
    {
      id: 'repository',
      header: W.repository,
      cell: (s) => s.repository ?? '',
      secondary: true,
      kind: 'grow',
    },
    ...STAGES.map((name) => ({
      id: name,
      header: W.stageShort[name],
      cell: (s: One) => secs(s.stages.find((g) => g.name === name)?.ms ?? 0),
      secondary: true,
    })),
    {
      id: 'total',
      header: W.total,
      cell: (s) => (
        <Status
          kind={s.total_ms > report.target_ms ? 'waiting' : 'ok'}
          word={secs(s.total_ms)}
        />
      ),
      end: true,
      line: 1,
    },
  ];
  return (
    <Stack>
      <Pane title={W.title}>
        <Stack>
          <Text tone="muted">{W.lead}</Text>
          <FactGrid
            dense
            items={[
              {
                name: W.usual,
                value: (
                  <Status
                    kind={over ? 'waiting' : 'ok'}
                    word={`${secs(report.median_ms)}${over ? W.overAim : W.withinAim}`}
                  />
                ),
              },
              { name: W.aim, value: secs(report.target_ms) },
              ...(longest
                ? [
                    {
                      name: W.longest,
                      value: `${stageWord(longest.name)}, ${secs(longest.ms)}`,
                    },
                  ]
                : []),
              { name: W.basedOn, value: W.starts(report.count) },
            ]}
          />
          {few ? <Message tone="note">{W.few(report.count)}</Message> : null}
          {over ? (
            <Message tone="note">
              {W.slow(stageWord(report.slowest ?? '').toLowerCase())}
            </Message>
          ) : null}
          <MeterList label={W.whereTitle}>
            {report.stages.map((s) => (
              <LevelBar
                key={s.name}
                label={stageWord(s.name)}
                value={s.ms}
                max={report.median_ms}
                text={secs(s.ms)}
              />
            ))}
          </MeterList>
        </Stack>
      </Pane>
      <Table
        title={W.latestTitle}
        caption={W.latestTitle}
        columns={columns}
        rows={report.recent}
        rowKey={(s) => `${s.at ?? ''}-${s.job}`}
        fold="lines"
      />
    </Stack>
  );
}

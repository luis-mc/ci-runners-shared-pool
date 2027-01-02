// CRSP921: "Start time" on the page of a Windows VM runner (runners R5.161, CRSP901 part 2). The agent times each stage of a
// job's VM start and keeps the latest 50 starts; this page shows the middle of them, where the time goes, and the latest 10.
// Shared parts only: FactGrid, MeterList + LevelBar (one bar per stage, against the whole start), Table, Message. No button:
// the cause is the image, the disk or the machine (doctor check machine.vm.start).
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
} from '@snap/ui';
import type { Schemas } from '../../../../api/api';
import type { VmStartOne, VmStartReport } from '../../../../../../demo/proto/vmstart';
import { VM_START_WORDS as W, stageWord } from './words';

type Runner = Schemas['Runner'];

/** The start report the runner carries (an API ask: the field `vm_start`); undefined on a runner that is not a Windows VM. */
export const vmStartOfRunner = (r: Runner): VmStartReport | undefined =>
  (r as Runner & { vm_start?: VmStartReport }).vm_start;

const secs = (ms: number): string => formatDuration(ms / 1000);

const STAGES = ['disk', 'create', 'fence', 'boot', 'guest'] as const;

export function VmStartPane({ report }: { report: VmStartReport }) {
  if (!report.known)
    return (
      <Pane title={W.title}>
        <Text tone="muted">{W.none}</Text>
      </Pane>
    );
  const over = report.target_ms > 0 && report.median_ms > report.target_ms;
  const longest = report.stages.find((s) => s.name === report.slowest);
  const few = report.count < W.fewBelow;
  const columns: Column<VmStartOne>[] = [
    { id: 'at', header: 'Started', cell: (s) => <DateTime value={s.at} />, line: 1 },
    { id: 'job', header: 'Job', cell: (s) => s.job, kind: 'grow', line: 1 },
    ...STAGES.map((name) => ({
      id: name,
      header: W.stageShort[name],
      cell: (s: VmStartOne) => secs(s.stages.find((g) => g.name === name)?.ms ?? 0),
      secondary: true,
    })),
    {
      id: 'total',
      header: 'Total',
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
              {W.slow(stageWord(report.slowest).toLowerCase())}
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
        rowKey={(s) => `${s.at}-${s.job}`}
        fold="lines"
      />
    </Stack>
  );
}

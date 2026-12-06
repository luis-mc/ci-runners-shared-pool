// LOOK177: "Jobs over time" of the machine page: by default one strip of busy slots (how many are busy, cut where
// a job starts or ends), "Show slots" draws each slot that had or will have a job. Under it: what runs now and what is next.
import { Button, Pane, Stack, Text, formatTime } from '@crsp/ui';
import { useState } from 'react';
import { SlotTimeline } from '../SlotTimeline';
import { nowAndNext } from './machineView';

export function BusySlots({ machineId }: { machineId: string }) {
  const [slots, setSlots] = useState(false);
  return (
    <Pane
      title="Jobs over time"
      actions={
        <Button onPress={() => setSlots((s) => !s)} pressed={slots}>
          {slots ? 'Hide slots' : 'Show slots'}
        </Button>
      }
    >
      <Stack gap="tight">
        <Text tone="muted">
          Past to the left, forecast to the right. Slots busy at the same time are one
          strip; Show slots draws each slot that had or will have a job.
        </Text>
        <SlotTimeline
          machineId={machineId}
          label="Jobs of this machine"
          view={slots ? 'used' : 'strip'}
        >
          {({ rows, bars, nowMs }) => {
            const s = nowAndNext(rows, bars, nowMs, formatTime);
            return (
              <Stack gap="tight">
                <Text>Running now: {s.running}</Text>
                <Text>Next: {s.next}</Text>
              </Stack>
            );
          }}
        </SlotTimeline>
      </Stack>
    </Pane>
  );
}

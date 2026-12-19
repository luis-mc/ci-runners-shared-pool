// LOOK430 (owner D771): ONE pause control in place of Mode, Pause on battery and Pause for an hour: Take jobs, Pause until...,
// Pause on battery. It saves at once with "Saved · Undo" (D770). Pause until... asks how long: in 1 hour, or until the person
// resumes it.
import { ChoiceField, Pane, SelectField, Stack, Text, formatTime } from '@crsp/ui';
import type { Schemas } from '../../../../api/api';
import { useSession } from '../../../../auth/session';
import { MACHINE_ONE_WORDS as W } from '../../../runnermodel/words';
import { MACHINE_TABS_WORDS as T } from './machineTabWords';
import { useMachineSave, type MachineChange } from './useMachineSave';

type Machine = Schemas['Machine'];
type Choice = 'take' | 'pause' | 'battery';
type Until = 'hour' | 'resume';

/** What the machine does now, read from its settings. */
export function workOf(m: Machine): {
  choice: Choice;
  until: Until;
  untilAt: string | undefined;
} {
  const s = m.settings;
  const untilAt =
    s.pause_until && Date.parse(s.pause_until) > Date.now() - 86_400_000
      ? s.pause_until
      : undefined;
  if (s.mode === 'paused' || s.pause_until_resumed)
    return { choice: 'pause', until: 'resume', untilAt: undefined };
  if (untilAt && m.taking.taking_jobs === false)
    return { choice: 'pause', until: 'hour', untilAt };
  const battery =
    m.policy?.battery_known === true
      ? (s.pause_on_battery ?? true)
      : (s.pause_on_battery ?? false);
  return { choice: battery ? 'battery' : 'take', until: 'hour', untilAt: undefined };
}

/** The change that makes the machine do `choice`. */
export function workBody(choice: Choice, until: Until): MachineChange {
  if (choice === 'take')
    return { mode: 'automatic', pause_on_battery: false, pause: 'none' };
  if (choice === 'battery')
    return { mode: 'automatic', pause_on_battery: true, pause: 'none' };
  return until === 'resume'
    ? { mode: 'paused' }
    : { mode: 'automatic', pause: 'one_hour' };
}

const SAVED: Record<string, string> = {
  take: W.savedTake,
  battery: W.savedBattery,
  hour: W.savedPauseHour,
  resume: W.savedPauseResume,
};

export function MachineWork({ m, onChanged }: { m: Machine; onChanged: () => void }) {
  const saver = useMachineSave(m, onChanged);
  const session = useSession();
  const now = workOf(m);
  const off = session.can('admin') ? {} : { disabledReason: session.whyNot('admin') };
  const change = (choice: Choice, until: Until) =>
    saver.save(
      SAVED[choice === 'pause' ? until : choice] ?? '',
      workBody(choice, until),
      workBody(now.choice, now.until),
    );
  return (
    <Pane title={W.workTitle} id="when">
      <Stack>
        <ChoiceField
          label={W.workLabel}
          value={now.choice}
          choices={[
            { value: 'take', label: W.take, description: W.takeHelp, ...off },
            { value: 'pause', label: W.pause, description: W.pauseHelp, ...off },
            { value: 'battery', label: W.battery, description: W.batteryHelp, ...off },
          ]}
          onChange={(v) => change(v as Choice, now.until)}
        />
        {now.choice === 'pause' ? (
          <Stack gap="tight">
            <SelectField
              label={W.untilLabel}
              value={now.until}
              choices={[
                { value: 'hour', label: W.untilHour },
                { value: 'resume', label: W.untilResume },
              ]}
              onChange={(v) => change('pause', v as Until)}
            />
            {now.untilAt ? (
              <Text tone="muted">{T.pausedUntil(formatTime(now.untilAt))}</Text>
            ) : null}
          </Stack>
        ) : null}
        {saver.note}
      </Stack>
    </Pane>
  );
}

// Limits pane (LOOK185, prototype `MachineLimitsPane`): the wait for the job-started hook, the CPU cap while someone
// uses the computer, the time the machine is paused until, and the runner limit. Each limit saves alone with its own
// button (UX-22 for the rest of the page stays); the budget, slots, disk and backends keep their form below.
import { BUDGET_WORDS } from '../budgetWords';
import {
  Button,
  ChoiceField,
  Cluster,
  Facts,
  Message,
  NumberField,
  Pane,
  Stack,
  Text,
  formatDateTime,
} from '@crsp/ui';
import { useEffect, useState } from 'react';
import { unwrap, useClient, type Schemas } from '../../api/api';
import { useCommand } from '../../api/hooks';
import { useSession } from '../../auth/session';

type Machine = Schemas['Machine'];
type Update = Schemas['MachineSettingsUpdate'];

/** The longest the job-started hook holds a job: the cap of scheduling R5.75. */
export const HOOK_WAIT_MAX = 2;
const CAPS = [25, 50, 75, 100] as const;

/** One summary line for the folded pane. */
export function limitsSummary(m: Machine): string {
  const s = m.settings;
  return `Memory ${s.budget_memory_pct}%, CPU ${s.budget_cpu_pct}%, ${s.job_slots} slots; ${
    s.pause_on_battery === false ? 'runs on battery' : 'pauses on battery'
  }`;
}

/** One limit, one field, one Save. The Save is off until the value differs and the controller says what failed. */
function OneLimit({
  m,
  onChanged,
  children,
  changed,
  body,
  label,
  invalid,
}: {
  m: Machine;
  onChanged: () => void;
  children: React.ReactNode;
  changed: boolean;
  body: Update;
  label: string;
  invalid?: string | undefined;
}) {
  const client = useClient();
  const session = useSession();
  const why = session.whyNot('admin');
  const [saved, setSaved] = useState(false);
  const save = useCommand(async () => {
    await unwrap(
      client.PATCH('/api/v1/machines/{machineId}', {
        params: { path: { machineId: m.id } },
        body,
      }),
    );
    setSaved(true);
    onChanged();
  });
  const reason = !session.can('admin')
    ? why
    : invalid
      ? invalid
      : !changed
        ? 'Nothing changed yet.'
        : undefined;
  return (
    <Stack gap="tight">
      {children}
      <Cluster>
        <Button
          onPress={() => void save.run()}
          busy={save.busy}
          busyLabel="Saving"
          disabled={reason !== undefined}
          reason={reason}
        >
          {`Save ${label}`}
        </Button>
        {saved && !changed ? <Text tone="muted">Saved.</Text> : null}
      </Cluster>
      {save.error ? (
        <Message tone="problem">{`Could not save. ${save.error}`}</Message>
      ) : null}
    </Stack>
  );
}

export function MachineLimitsPane({
  m,
  onChanged,
}: {
  m: Machine;
  onChanged: () => void;
}) {
  const client = useClient();
  const session = useSession();
  const admin = session.can('admin');
  const why = session.whyNot('admin');
  const s = m.settings;
  const limits = m.limits;

  // The hook wait: the stored value wins over what the agent reports.
  const hookSaved = s.gate_max_wait_minutes ?? HOOK_WAIT_MAX;
  const [hook, setHook] = useState(hookSaved);
  const hookBad =
    hook < 1 || hook > HOOK_WAIT_MAX
      ? `${BUDGET_WORDS.gate.label} must be from 1 to ${HOOK_WAIT_MAX} minutes.`
      : undefined;

  // The CPU cap while someone uses the computer.
  const capSaved = s.cpu_cap_pct ?? limits?.cpu_cap_in_use ?? 100;
  const [cap, setCap] = useState(capSaved);
  const capUnsupported = m.os === 'macos' || m.policy?.cpu_cap_state === 'not_supported';

  // The agent answers after the cap reaches it: read again until the state settles.
  const applying = m.policy?.cpu_cap_state === 'applying';
  useEffect(() => {
    if (!applying) return;
    const t = setInterval(onChanged, 2000);
    return () => clearInterval(t);
  }, [applying, onChanged]);

  // Paused until: the console sets a pause of an hour or until it ends; a stored time is shown as a fact.
  const pausedUntil = s.pause_until ?? limits?.paused_until;
  const endPause = useCommand(async () => {
    await unwrap(
      client.PATCH('/api/v1/machines/{machineId}', {
        params: { path: { machineId: m.id } },
        body: { pause: 'none' },
      }),
    );
    onChanged();
  });
  const pauseHour = useCommand(async () => {
    await unwrap(
      client.PATCH('/api/v1/machines/{machineId}', {
        params: { path: { machineId: m.id } },
        body: { pause: 'one_hour' },
      }),
    );
    onChanged();
  });

  return (
    <Pane title="Limits" fold={{ summary: limitsSummary(m) }}>
      <Stack>
        <OneLimit
          m={m}
          onChanged={onChanged}
          label="hook wait"
          changed={hook !== hookSaved}
          invalid={hookBad}
          body={{ gate_max_wait_minutes: hook }}
        >
          <NumberField
            anchorId="gate-max-wait"
            label="Wait for the job-started hook"
            help={BUDGET_WORDS.gate.help}
            value={hook}
            unit={BUDGET_WORDS.gate.unit}
            min={1}
            max={HOOK_WAIT_MAX}
            changed={hook !== hookSaved}
            error={
              hookSaved > HOOK_WAIT_MAX && hook === hookSaved
                ? `Saved as ${hookSaved} minutes. The hook cuts the wait to ${HOOK_WAIT_MAX}. Set ${HOOK_WAIT_MAX} or less and save.`
                : undefined
            }
            onChange={setHook}
          />
        </OneLimit>
        <OneLimit
          m={m}
          onChanged={onChanged}
          label="CPU cap"
          changed={cap !== capSaved}
          invalid={capUnsupported ? 'Not supported on macOS yet.' : undefined}
          body={{ cpu_cap_pct: cap as Schemas['CpuCapPct'] }}
        >
          <ChoiceField
            label="CPU cap while someone uses the computer"
            help={
              capUnsupported
                ? 'Not supported on macOS yet. The runners use all the CPU.'
                : 'The most CPU the runner processes may use. The load budget stays as it is.'
            }
            value={String(cap)}
            choices={CAPS.map((c) => ({
              value: String(c),
              label: `${c}%`,
              ...(capUnsupported
                ? { disabledReason: 'Not supported on macOS yet.' }
                : {}),
            }))}
            onChange={(v) => setCap(Number(v))}
          />
        </OneLimit>
        {applying ? (
          <Message tone="note" dismissible={false}>
            Setting the CPU cap.
          </Message>
        ) : null}
        {m.policy?.cpu_cap_state === 'failed' ? (
          <Message tone="problem">
            The CPU cap was not set. {m.policy.cpu_cap_detail ?? ''}
          </Message>
        ) : null}
        <Stack gap="tight">
          <Facts
            items={[
              {
                name: 'Paused until',
                value: s.pause_until_resumed
                  ? 'Until you resume'
                  : pausedUntil
                    ? formatDateTime(pausedUntil)
                    : 'Not paused',
              },
            ]}
          />
          <Cluster>
            <Button
              onPress={() => void pauseHour.run()}
              busy={pauseHour.busy}
              busyLabel="Pausing"
              disabled={!admin}
              reason={why}
            >
              Pause for an hour
            </Button>
            {pausedUntil || s.pause_until_resumed ? (
              <Button
                onPress={() => void endPause.run()}
                busy={endPause.busy}
                busyLabel="Resuming"
                disabled={!admin}
                reason={why}
              >
                End the pause
              </Button>
            ) : null}
          </Cluster>
          {(pauseHour.error ?? endPause.error) ? (
            <Message tone="problem">{`Could not change the pause. ${pauseHour.error ?? endPause.error}`}</Message>
          ) : null}
        </Stack>
        <Facts
          items={[
            {
              name: 'Runner limit',
              value:
                limits?.runner_limit !== undefined
                  ? `${limits.runner_limit} runners at most`
                  : 'Not reported',
            },
          ]}
        />
      </Stack>
    </Pane>
  );
}

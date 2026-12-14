// When this machine works (machines R5.61 to R5.64): the mode and the battery pause, fields of the machine page's one
// Save bar (LOOK334, D598), and the pause of an hour, which acts at once. Both follow the tray: they write the same settings.
import {
  Button,
  ChoiceField,
  Cluster,
  Facts,
  Message,
  Section,
  Stack,
  Status,
  Switch,
  Text,
} from '@crsp/ui';
import { unwrap, useClient, type Schemas } from '../../api/api';
import { useCommand } from '../../api/hooks';
import { useSession } from '../../auth/session';
import { PauseControls } from './MachineLimits';

type Machine = Schemas['Machine'];
type Settings = Schemas['MachineSettingsUpdate'];

const MODES = [
  { value: 'automatic', label: 'Automatic' },
  { value: 'always', label: 'Always' },
  { value: 'paused', label: 'Paused' },
] as const;

const MODE_HELP: Record<string, string> = {
  automatic: 'Takes jobs. Pauses on battery and while you have paused it from the tray.',
  always: 'Takes jobs on battery too. A pause from the tray still holds.',
  paused: 'Takes no new job. The jobs that run finish.',
};

type Reason = NonNullable<Machine['taking']['reason']>;

/** The words of the one computed state (OPS29): the word, the status kind and the note. Every part of the page reads this and nothing else. */
const TAKING: Record<
  Reason,
  { word: string; kind: 'ok' | 'waiting' | 'off'; note: string }
> = {
  offline: { word: 'Offline', kind: 'off', note: '' },
  stopped: {
    word: 'Paused',
    kind: 'off',
    note: 'You paused it from the console. The jobs that run finish. Resume takes jobs again.',
  },
  mode_paused: {
    word: 'Paused',
    kind: 'off',
    note: 'The mode is Paused. It takes no new job. The jobs that run finish.',
  },
  tray_paused: {
    word: 'Paused',
    kind: 'off',
    note: 'It was paused from the tray. It takes no new job. The jobs that run finish.',
  },
  on_battery: {
    word: 'On battery',
    kind: 'off',
    note: 'It takes no new job while it runs on battery. The jobs that run finish.',
  },
  // LOOK339 (owner D579): no live "Over budget" state in Setup; a busy machine reads as taking jobs.
  busy: { word: 'Taking jobs', kind: 'ok', note: '' },
  base_image_missing: {
    word: 'Needs a base image',
    kind: 'off',
    note: 'A backend it may use has no runner base image on the machine.',
  },
  disk_low: {
    word: 'Disk low',
    kind: 'off',
    note: 'Its disk is almost full. It takes no new job until there is room.',
  },
};

export interface TakingState {
  taking: boolean;
  reason: Reason | undefined;
  word: string;
  kind: 'ok' | 'waiting' | 'off';
  note: string;
}

/** The one state of a machine: taking jobs, or why not (UX-58). It reads the field the controller computes. */
export function takingState(m: Machine): TakingState {
  const reason = m.taking.taking_jobs ? undefined : (m.taking.reason ?? 'stopped');
  if (!reason) {
    // LOOK327 (owner): Setup says it takes jobs, never whether it runs one now.
    return { taking: true, reason, word: 'Taking jobs', kind: 'ok', note: '' };
  }
  return { taking: false, reason, ...TAKING[reason] };
}

/** The state word of a machine for the list and the detail. */
export function PolicyStatus({ m }: { m: Machine }) {
  const t = takingState(m);
  return <Status kind={t.kind} word={t.word} />;
}

/** The mode and the battery choice a page holds as fields of its one Save bar (LOOK334, D598). */
export interface PolicyFields {
  mode: Schemas['MachineMode'];
  onMode: (v: Schemas['MachineMode']) => void;
  battery: boolean;
  onBattery: (on: boolean) => void;
}

export function MachinePolicySection({
  m,
  onChanged,
  fields,
}: {
  m: Machine;
  onChanged: () => void;
  fields: PolicyFields;
}) {
  const client = useClient();
  const session = useSession();
  const why = session.whyNot('admin');
  const s = m.settings;
  const { mode, battery } = fields;
  const policy = m.policy;
  const heldByUser = Boolean(s.pause_until_resumed || s.pause_until);

  const resume = useCommand(async () => {
    const body: Settings = { pause: 'none' };
    if (mode === 'paused') body.mode = 'automatic';
    await unwrap(
      client.PATCH('/api/v1/machines/{machineId}', {
        params: { path: { machineId: m.id } },
        body,
      }),
    );
    onChanged();
  });

  const t = takingState(m);
  return (
    <Section title="When it works">
      <Stack>
        <Facts
          items={[
            { name: 'Now', value: <PolicyStatus m={m} /> },
            ...(policy?.battery_known
              ? [
                  {
                    name: 'Power',
                    value: policy.on_battery ? 'On battery' : 'On mains',
                  },
                ]
              : []),
          ]}
        />
        {t.note ? (
          <Message tone="note" dismissible={false}>
            {t.note}
          </Message>
        ) : null}
        <ChoiceField
          label="Mode"
          help={MODE_HELP[mode]}
          value={mode}
          choices={MODES.map((c) => ({
            ...c,
            ...(!session.can('admin') ? { disabledReason: why } : {}),
          }))}
          onChange={(v) => fields.onMode(v as Schemas['MachineMode'])}
        />
        <Switch
          label="Pause on battery"
          on={mode === 'always' ? false : battery}
          disabledReason={mode === 'always' ? 'Always ignores the battery.' : why}
          onChange={fields.onBattery}
        />
        {mode === 'always' ? null : (
          <Text>
            {battery === false
              ? 'Off: the machine keeps taking jobs on battery.'
              : 'On: Automatic takes no new job while the machine runs on battery.'}
          </Text>
        )}
        {heldByUser || mode === 'paused' ? (
          <Cluster>
            <Button
              onPress={() => void resume.run()}
              busy={resume.busy}
              busyLabel="Resuming"
              disabled={!session.can('admin')}
              reason={why}
            >
              Resume
            </Button>
          </Cluster>
        ) : null}
        {resume.error ? (
          <Message tone="problem">Could not resume. {resume.error}</Message>
        ) : null}
        <PauseControls m={m} onChanged={onChanged} />
      </Stack>
    </Section>
  );
}

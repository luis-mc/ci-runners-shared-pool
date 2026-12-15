// Settings, Access, Sign-in (D163; web-console R6.1): how long a console sign-in lasts, and Sign out everywhere.
// The one choice hands its change to the tab's one Save (UX-71); Sign out everywhere does not save, so it is a
// normal button inside the section. Words: content "Sign-in length words".
import { Button, Cluster, ChoiceField, Message, Section, Stack, Text } from '@snap/ui';
import { useState } from 'react';
import { unwrap, useClient, type Schemas } from '../../api/api';
import { useCommand, useLoad } from '../../api/hooks';
import { useSession } from '../../auth/session';
import { Load } from '../common';
import { useTabPart } from './SettingHost';

/** "1 hour", "2 hours" (LOOK399). */
const hoursWord = (minutes: number) => {
  const h = Math.round((minutes / 60) * 100) / 100;
  return `${h} ${h === 1 ? 'hour' : 'hours'}`;
};
const STAY = [
  { value: '4', label: '4 hours' },
  { value: '12', label: '12 hours' },
  { value: '24', label: '24 hours' },
  { value: '168', label: '7 days' },
] as const;

/** Two values set apart earlier (the older two-field form) are shown as what they were, until one choice replaces them. */
const otherLabel = (s: Schemas['SignInSettings']) =>
  `Another length, ${hoursWord(s.idle_minutes)} of no use, ${hoursWord(s.max_age_minutes)} at most`;

export function SignInLengthSettings() {
  const client = useClient();
  const session = useSession();
  const { result, reload } = useLoad(
    () => unwrap(client.GET('/api/v1/settings/sign-in')),
    [],
  );
  return (
    <Section
      title="Sign-in"
      hint="How long this browser stays signed in before crsp asks for your sign-in again. Clicks, typing and saving count as use; a page that only refreshes itself does not."
    >
      <Load result={result} what="the sign-in length" reload={reload}>
        {(s) => (
          <SignInLengthForm
            s={s}
            onSaved={reload}
            canEdit={session.can('owner')}
            why={session.whyNot('owner')}
          />
        )}
      </Load>
      <SignOutEverywhere />
    </Section>
  );
}

function SignInLengthForm({
  s,
  onSaved,
  canEdit,
  why,
}: {
  s: Schemas['SignInSettings'];
  onSaved: () => void;
  canEdit: boolean;
  why: string | undefined;
}) {
  const client = useClient();
  const was = s.stay_hours == null ? 'other' : String(s.stay_hours);
  const [value, setValue] = useState(was);
  const [saved, setSaved] = useState(false);
  const changes = value !== was ? 1 : 0;
  const save = useCommand(async () => {
    setSaved(false);
    const hours = Number(value);
    if (hours !== 4 && hours !== 12 && hours !== 24 && hours !== 168) return false;
    await unwrap(client.PUT('/api/v1/settings/sign-in', { body: { stay_hours: hours } }));
    setSaved(true);
    onSaved();
    return true;
  });
  useTabPart('sign-in', {
    changes,
    save: async () => (await save.run()) === true,
    reset: () => {
      setValue(was);
      save.clear();
    },
    blocked: canEdit ? undefined : (why ?? 'Only the owner can change this.'),
  });
  return (
    <Stack>
      <ChoiceField
        label="Stay signed in"
        value={value}
        changed={value !== was}
        choices={[
          ...STAY.map((o) => ({ ...o })),
          ...(was === 'other'
            ? [
                {
                  value: 'other',
                  label: otherLabel(s),
                  disabledReason: 'Choose one of the four to replace it.',
                },
              ]
            : []),
        ]}
        onChange={setValue}
      />
      {saved ? (
        <Message tone="done">
          Sign-in length saved. It applies to every sign-in from its next request.
        </Message>
      ) : null}
      {save.error ? <Message tone="problem">Could not save. {save.error}</Message> : null}
    </Stack>
  );
}

function SignOutEverywhere() {
  const client = useClient();
  const [ended, setEnded] = useState<number | undefined>(undefined);
  const run = useCommand(async () => {
    setEnded(undefined);
    const r = await unwrap(client.POST('/api/v1/auth/sign-out-others'));
    setEnded(r.ended);
  });
  return (
    <Stack>
      <Text>
        Ends every other sign-in of yours, on any browser or tray. This one stays.
      </Text>
      <Cluster>
        <Button onPress={() => void run.run()} busy={run.busy} busyLabel="Signing out">
          Sign out everywhere
        </Button>
      </Cluster>
      {ended !== undefined ? (
        <Message tone="done">
          {ended === 0
            ? 'No other session was signed in.'
            : `Signed out ${ended} other ${ended === 1 ? 'session' : 'sessions'}.`}
        </Message>
      ) : null}
      {run.error ? (
        <Message tone="problem">Could not sign out. {run.error}</Message>
      ) : null}
    </Stack>
  );
}

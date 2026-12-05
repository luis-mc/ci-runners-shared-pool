// Settings, Access, Sign-in (D163; web-console R6.1): how long a console sign-in lasts, and Sign out everywhere.
// The two fields hand their changes to the tab's one Save (UX-71); Sign out everywhere does not save, so it is a
// normal button inside the section. Words: content "Sign-in length words".
import {
  Button,
  Cluster,
  FieldGrid,
  Message,
  NumberField,
  Section,
  Stack,
  Text,
} from '@crsp/ui';
import { useState } from 'react';
import { unwrap, useClient, type Schemas } from '../../api/api';
import { useCommand, useLoad } from '../../api/hooks';
import { useSession } from '../../auth/session';
import { Load } from '../common';
import { useTabPart } from './SettingHost';

const toHours = (minutes: number) => Math.round((minutes / 60) * 100) / 100;
const toMinutes = (hours: number) => Math.round(hours * 60);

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
      hint="A sign-in ends after a time without use or at its maximum age, whichever comes first. Clicks, typing and saving count as use; a page that only refreshes itself does not."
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
  const was = { idle: toHours(s.idle_minutes), max: toHours(s.max_age_minutes) };
  const [idle, setIdle] = useState(was.idle);
  const [max, setMax] = useState(was.max);
  const [saved, setSaved] = useState(false);
  const changes = [idle !== was.idle, max !== was.max].filter(Boolean).length;
  const save = useCommand(async () => {
    setSaved(false);
    await unwrap(
      client.PUT('/api/v1/settings/sign-in', {
        body: { idle_minutes: toMinutes(idle), max_age_minutes: toMinutes(max) },
      }),
    );
    setSaved(true);
    onSaved();
    return true;
  });
  useTabPart('sign-in', {
    changes,
    save: async () => (await save.run()) === true,
    reset: () => {
      setIdle(was.idle);
      setMax(was.max);
      save.clear();
    },
    blocked: canEdit ? undefined : (why ?? 'Only the owner can change this.'),
  });
  return (
    <Stack>
      <FieldGrid>
        <NumberField
          label="Sign out after no use"
          value={idle}
          changed={idle !== was.idle}
          unit=" hours"
          decimals={2}
          min={toHours(s.idle_min_minutes)}
          max={toHours(s.idle_max_minutes)}
          help={`From 0.25 hours (15 minutes) to 720 hours (30 days). Default ${toHours(s.default_idle_minutes)}.`}
          onChange={setIdle}
        />
        <NumberField
          label="Maximum sign-in age"
          value={max}
          changed={max !== was.max}
          unit=" hours"
          min={toHours(s.max_age_min_minutes)}
          max={toHours(s.max_age_max_minutes)}
          help={`From 1 hour to 2160 hours (90 days). Default ${toHours(s.default_max_age_minutes)} (7 days).`}
          onChange={setMax}
        />
      </FieldGrid>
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

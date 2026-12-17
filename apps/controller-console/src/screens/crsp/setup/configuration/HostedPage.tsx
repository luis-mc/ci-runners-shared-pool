// LOOK407 (owner D743): Setup > Pool configuration > GitHub-hosted runners. The place's own setup: the systems it runs, the label
// a job takes on GitHub, and the one money limit of the place (D738, in dollars a month). Whether the place is on, and where it
// stands in the order, is set once in Where jobs run; this tab is open only while the place is on, and says so when its address
// is opened by hand. LOOK428: the label of each system has nothing behind it in the contract yet, so its pane is not shown. Plain setting rows with a reset line (LOOK402). Shared parts only (UX-2, UX-22, UX-71).
import {
  ActionBar,
  Button,
  CheckRow,
  LinkButton,
  Message,
  Meter,
  NumberField,
  Pane,
  SettingRow,
  SettingRows,
  Stack,
  Text,
} from '@crsp/ui';
import { useState } from 'react';
import { useClient } from '../../../../api/api';
import { useCommand, useLoad } from '../../../../api/hooks';
import { useSession } from '../../../../auth/session';
import { Load } from '../../../common';
import { WHERE_PATH } from './configPaths';
import {
  PLACE_NAME,
  SYSTEMS,
  SYSTEM_NAME,
  money,
  placeOf,
  placesGet,
  placesPut,
  type PlaceSystem,
  type PlacesAnswer,
} from './placesApi';
import { HOSTED_WORDS as W, WHERE_WORDS } from './whereWords';

/** What a new GitHub-hosted place starts with (LOOK416, D788: off, and no $20 limit chosen for you). */
const DEFAULT_LIMIT = 0;
const DEFAULT_SYSTEMS: readonly PlaceSystem[] = ['linux', 'windows'];

interface Draft {
  systems: PlaceSystem[];
  limit: number;
}
const startOf = (a: PlacesAnswer): Draft => {
  const p = placeOf(a, 'hosted');
  return { systems: [...p.systems], limit: p.limit_usd };
};
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

function HostedForm({ saved, reload }: { saved: PlacesAnswer; reload: () => void }) {
  const client = useClient();
  const session = useSession();
  const [draft, setDraft] = useState<Draft>(() => startOf(saved));
  const [done, setDone] = useState(false);
  const start = startOf(saved);
  const pending = !same(draft, start);
  const blocked = session.can('owner') ? undefined : session.whyNot('owner');
  const place = placeOf(saved, 'hosted');
  const set = (patch: Partial<Draft>) => {
    setDone(false);
    setDraft({ ...draft, ...patch });
  };
  const save = useCommand(async () => {
    await placesPut(client, {
      places: { hosted: { systems: draft.systems, limit_usd: draft.limit } },
    });
    setDone(true);
    reload();
    return true;
  });
  const pct = draft.limit > 0 ? Math.round((place.spent_usd / draft.limit) * 100) : 0;
  return (
    <Stack>
      <Text tone="muted">{W.lead}</Text>
      <Pane title={W.moneyTitle}>
        <Stack>
          <Meter
            label={`${PLACE_NAME.hosted}, money this month`}
            value={place.spent_usd}
            max={draft.limit > 0 ? draft.limit : 1}
            text={
              draft.limit > 0
                ? WHERE_WORDS.ofLimit(money(place.spent_usd), money(draft.limit), pct)
                : WHERE_WORDS.noLimit(money(place.spent_usd))
            }
          />
          <Text tone="muted">{W.used(place.spent_minutes)}</Text>
          <SettingRows>
            <SettingRow
              name={WHERE_WORDS.limitLabel}
              defaultText={W.limitDefault}
              same={draft.limit === DEFAULT_LIMIT}
              locked={blocked}
              onUseDefault={() => set({ limit: DEFAULT_LIMIT })}
              control={
                <NumberField
                  label={WHERE_WORDS.limitLabel}
                  help={WHERE_WORDS.limitHelp}
                  value={draft.limit}
                  unit="USD"
                  min={0}
                  max={1000000}
                  decimals={2}
                  changed={draft.limit !== start.limit}
                  onChange={(limit) => set({ limit })}
                />
              }
            />
          </SettingRows>
          {draft.limit === 0 ? <Message tone="note">{W.limitNeeded}</Message> : null}
          <Text tone="muted">{W.rates}</Text>
        </Stack>
      </Pane>
      <Pane title={W.systemsTitle}>
        <SettingRows>
          <SettingRow
            name={W.systemsTitle}
            defaultText="Linux, Windows"
            same={same(
              SYSTEMS.filter((s) => draft.systems.includes(s)),
              DEFAULT_SYSTEMS,
            )}
            locked={blocked}
            onUseDefault={() => set({ systems: [...DEFAULT_SYSTEMS] })}
            control={
              <Stack>
                <Text tone="muted">{W.systemsHelp}</Text>
                {SYSTEMS.map((s) => (
                  <CheckRow
                    key={s}
                    label={SYSTEM_NAME[s]}
                    checked={draft.systems.includes(s)}
                    changed={draft.systems.includes(s) !== start.systems.includes(s)}
                    disabledReason={blocked}
                    onChange={(v) =>
                      set({
                        systems: SYSTEMS.filter((x) =>
                          x === s ? v : draft.systems.includes(x),
                        ),
                      })
                    }
                  />
                ))}
              </Stack>
            }
          />
        </SettingRows>
      </Pane>
      {done && !pending ? <Message tone="done">{W.saved}</Message> : null}
      {save.error ? <Message tone="problem">Could not save. {save.error}</Message> : null}
      <ActionBar
        label={W.barLabel}
        status={save.busy ? 'Saving' : pending ? 'Unsaved change' : done ? 'Saved' : ''}
        secondary={
          <Button
            disabled={!pending || save.busy}
            onPress={() => {
              setDraft(start);
              setDone(false);
              save.clear();
            }}
          >
            Cancel
          </Button>
        }
        primary={
          <Button
            kind="primary"
            busy={save.busy}
            busyLabel="Saving"
            disabled={!pending || Boolean(blocked)}
            reason={blocked}
            reasonQuiet
            onPress={() => void save.run()}
          >
            Save
          </Button>
        }
      />
    </Stack>
  );
}

export function HostedPage() {
  const client = useClient();
  const { result, reload } = useLoad(() => placesGet(client), [client]);
  return (
    <Load result={result} what="GitHub-hosted runners" reload={reload}>
      {(places) =>
        // The place is off (the address was opened by hand): the tab says so and points to the switch (D743).
        placeOf(places, 'hosted').enabled ? (
          <HostedForm saved={places} reload={reload} />
        ) : (
          <Message
            tone="note"
            action={
              <LinkButton kind="primary" to={WHERE_PATH}>
                Open Where jobs run
              </LinkButton>
            }
          >
            GitHub-hosted runners are off. Turn them on in Where jobs run to set them up.
          </Message>
        )
      }
    </Load>
  );
}

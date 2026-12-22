// LOOK497 (owner 22 Dec): the On switch at the top of a place's own tab (GitHub-hosted runners, AWS). A place that is Off still
// opens its tab; the switch is there, saved at once (UX-22), the same setting as the On switch of the Places table in Where
// jobs run. While the place is off the line under it says what that means. AWS cannot be turned on while the controller cannot
// start AWS machines: its switch says why.
import { Message, Stack, Switch, Text } from '@crsp/ui';
import { useClient } from '../../../../api/api';
import { useCommand } from '../../../../api/hooks';
import { useSession } from '../../../../auth/session';
import {
  PLACE_NAME,
  placeOf,
  placesPut,
  type PlaceId,
  type PlacesAnswer,
} from './placesApi';

export function PlaceSwitch({
  id,
  saved,
  offText,
  cannotTurnOn,
  reload,
}: {
  id: PlaceId;
  saved: PlacesAnswer;
  /** What it means that the place is off. */
  offText: string;
  /** Why the place cannot be turned on, when it cannot. It can always be turned off. */
  cannotTurnOn?: string | undefined;
  reload: () => void;
}) {
  const client = useClient();
  const session = useSession();
  const on = placeOf(saved, id).enabled;
  const blocked = session.can('owner') ? undefined : session.whyNot('owner');
  const set = useCommand(async (next: boolean) => {
    await placesPut(client, { places: { [id]: { enabled: next } } });
    reload();
  });
  return (
    <Stack>
      <Switch
        label={PLACE_NAME[id]}
        on={on}
        busy={set.busy}
        disabledReason={blocked ?? (!on ? cannotTurnOn : undefined)}
        onChange={(next) => void set.run(next)}
      />
      {on ? null : <Text tone="muted">{offText}</Text>}
      {set.error ? <Message tone="problem">Could not save. {set.error}</Message> : null}
    </Stack>
  );
}

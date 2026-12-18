// LOOK407 (owner D735 to D745), LOOK416 (D773, D774, D783, D788): Setup > Pool configuration > Where jobs run. One tab, one rule, one
// Save. The rule said once: your machines first, for $0; when they cannot take a job, the next place in the list that is on and
// has money left. No minutes (crsp decides the timing, D773) and no arrows (cheapest first, by itself, D774); GitHub-hosted runners
// are off until turned on (D788). Then the places in order, each with On/Off, the systems it runs, its money this month against its
// monthly limit, and a link to its own tab. Shared parts only (UX-2, UX-22, UX-71); the words are in whereWords.ts.
// LOOK428: the console shows the places its controller can keep today. The AWS place, "Other runners by label", the rule for a
// system no machine offers and the list of where jobs go now are not shown: the contract has nothing behind them yet.
import {
  ActionBar,
  Button,
  Message,
  Meter,
  Pane,
  Stack,
  Switch,
  Table,
  Text,
  type Column,
} from '@crsp/ui';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useClient } from '../../../../api/api';
import { useCommand, useLoad } from '../../../../api/hooks';
import { useSession } from '../../../../auth/session';
import { Load } from '../../../common';
import { HOSTED_PATH } from './configPaths';
import {
  PLACE_NAME,
  SYSTEM_NAME,
  money,
  placeOf,
  placesGet,
  placesPut,
  type PlaceId,
  type PlaceSystem,
  type PlacesAnswer,
} from './placesApi';
import { WHERE_WORDS as W } from './whereWords';

/** The places this console keeps (see the head of the file). */
const SHOWN: readonly PlaceId[] = ['hosted'];

type Row = { kind: 'machines' } | { kind: 'place'; id: PlaceId };

const systemsText = (s: readonly PlaceSystem[]) =>
  s.length ? s.map((x) => SYSTEM_NAME[x]).join(', ') : 'None';

function WhereForm({ saved, reload }: { saved: PlacesAnswer; reload: () => void }) {
  const client = useClient();
  const session = useSession();
  const navigate = useNavigate();
  const [enabled, setEnabled] = useState<boolean>(placeOf(saved, 'hosted').enabled);
  const [done, setDone] = useState(false);
  const pending = enabled !== placeOf(saved, 'hosted').enabled;
  const blocked = session.can('owner') ? undefined : session.whyNot('owner');
  const save = useCommand(async () => {
    await placesPut(client, { places: { hosted: { enabled } } });
    setDone(true);
    reload();
    return true;
  });

  const rows: Row[] = [
    { kind: 'machines' },
    ...saved.order
      .filter((id) => SHOWN.includes(id))
      .map((id): Row => ({ kind: 'place', id })),
  ];
  const columns: Column<Row>[] = [
    {
      id: 'n',
      header: W.colOrder,
      cell: (r) => (r.kind === 'machines' ? 1 : rows.indexOf(r) + 1),
      line: 1,
    },
    {
      id: 'place',
      header: W.colPlace,
      kind: 'grow',
      line: 1,
      cell: (r) =>
        r.kind === 'machines' ? (
          // The one place that cannot be turned off, drawn as the same On switch as the others so every row of the table is one
          // height (UX-72); it is on, and its reason is read out.
          <Switch
            label={W.machines}
            on
            disabledReason={W.alwaysFirst}
            onChange={() => undefined}
          />
        ) : (
          <Switch
            label={PLACE_NAME[r.id]}
            on={enabled}
            disabledReason={blocked}
            onChange={(on) => {
              setDone(false);
              setEnabled(on);
            }}
          />
        ),
    },
    {
      id: 'runs',
      header: W.colRuns,
      line: 2,
      cell: (r) =>
        r.kind === 'machines'
          ? W.machinesRuns(saved.machines.count, saved.machines.slots)
          : systemsText(placeOf(saved, r.id).systems),
    },
    {
      id: 'money',
      header: W.colMoney,
      line: 2,
      cell: (r) => {
        if (r.kind === 'machines') return W.machinesMoney;
        const p = placeOf(saved, r.id);
        if (!enabled) return W.off;
        const pct = p.limit_usd > 0 ? Math.round((p.spent_usd / p.limit_usd) * 100) : 0;
        return (
          <Meter
            label={`${PLACE_NAME[r.id]}, money this month`}
            value={p.spent_usd}
            max={p.limit_usd > 0 ? p.limit_usd : 1}
            text={
              p.limit_usd > 0
                ? W.ofLimit(money(p.spent_usd), money(p.limit_usd), pct)
                : W.noLimit(money(p.spent_usd))
            }
          />
        );
      },
    },
  ];
  /** The link of a row to its own tab: only a place that is on and saved opens it (D743). */
  const open = (r: Row) =>
    r.kind === 'place' && placeOf(saved, r.id).enabled
      ? { label: W.change, onPress: () => void navigate(HOSTED_PATH) }
      : null;

  return (
    <Stack>
      <Text tone="muted">{W.lead}</Text>
      <Pane title={W.placesTitle} count={rows.length}>
        <Stack>
          <Text tone="muted">{W.placesLead}</Text>
          {!enabled ? <Text tone="muted">{W.hostedOff}</Text> : null}
          <Table
            caption={W.placesCaption}
            columns={columns}
            rows={rows}
            rowKey={(r) => (r.kind === 'machines' ? 'machines' : r.id)}
            fold="lines"
            action={{
              label: W.change,
              name: (r) => (r.kind === 'place' ? PLACE_NAME[r.id] : W.machines),
              press: (r) => open(r),
            }}
          />
        </Stack>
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
              setEnabled(placeOf(saved, 'hosted').enabled);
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

export function WherePage() {
  const client = useClient();
  const { result, reload } = useLoad(() => placesGet(client), [client]);
  return (
    <Load result={result} what="where jobs run" reload={reload}>
      {(places) => <WhereForm saved={places} reload={reload} />}
    </Load>
  );
}

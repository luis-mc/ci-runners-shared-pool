// LOOK407 (owner D735 to D745), LOOK416 (D773, D774, D783, D788): Setup > Pool configuration > Where jobs run. One tab, one rule, one
// Save. The rule said once: your machines first, for $0; when they cannot take a job, the next place in the list that is on and
// has money left. No minutes (crsp decides the timing, D773); the order of the places is the owner's again (D21 Dec: Move up and
// Move down, saved in `overflow_targets`); GitHub-hosted runners
// are off until turned on (D788). Above the places: what the pool does for a system no machine offers. Then the places in order
// (your machines, GitHub-hosted runners, AWS, other runners by label), each with On/Off, the systems it runs, its money this month
// against its monthly limit, and a link to its own tab where it has one. Last, where jobs go now. LOOK445: the AWS place, Other
// runners by label, the rule for a system no machine offers and the list of where jobs go now are rows of the contract now.
// Shared parts only (UX-2, UX-22, UX-71); the words are in whereWords.ts.
import {
  ActionBar,
  Button,
  CheckRow,
  ChoiceField,
  ErrorSummary,
  FieldGrid,
  Message,
  Meter,
  NumberField,
  OrderList,
  Pane,
  SettingRow,
  SettingRows,
  Stack,
  Status,
  Switch,
  Table,
  Text,
  TextField,
  type Column,
} from '@crsp/ui';
import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useClient } from '../../../../api/api';
import { useCommand, useLoad } from '../../../../api/hooks';
import { useSession } from '../../../../auth/session';
import { Load } from '../../../common';
import { HOSTED_PATH } from './configPaths';
import {
  PLACES_DEFAULTS,
  PLACE_NAME,
  SYSTEMS,
  SYSTEM_NAME,
  money,
  placeOf,
  placesGet,
  placesPut,
  type GoingRow,
  type MissingSystem,
  type PlaceId,
  type PlaceSystem,
  type PlacesAnswer,
  type PlacesPut,
} from './placesApi';
import { AWS_WORDS, WHERE_WORDS as W } from './whereWords';

/** The places the table lists, in the order the controller keeps them. */
const SHOWN: readonly PlaceId[] = ['hosted', 'aws', 'other'];

/** What a place that carries its own label (AWS, Other runners by label) is set up with. */
interface Own {
  label: string;
  systems: PlaceSystem[];
  price: number;
  limit: number;
}
interface Draft {
  missing: MissingSystem;
  /** The places after your machines, first first (D21 Dec: the owner sets it here). */
  order: PlaceId[];
  enabled: Record<PlaceId, boolean>;
  aws: Own;
  other: Own;
}

const ownOf = (a: PlacesAnswer, id: 'aws' | 'other'): Own => {
  const p = placeOf(a, id);
  return {
    label: p.label,
    systems: [...p.systems],
    price: p.price_usd_per_minute,
    limit: p.limit_usd,
  };
};
const startOf = (a: PlacesAnswer): Draft => ({
  missing: a.missing_system,
  order: a.order.filter((id) => SHOWN.includes(id)),
  enabled: {
    hosted: placeOf(a, 'hosted').enabled,
    aws: placeOf(a, 'aws').enabled,
    other: placeOf(a, 'other').enabled,
  },
  aws: ownOf(a, 'aws'),
  other: ownOf(a, 'other'),
});
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

type Row = { kind: 'machines' } | { kind: 'place'; id: PlaceId };

const systemsText = (s: readonly PlaceSystem[]) =>
  s.length ? s.map((x) => SYSTEM_NAME[x]).join(', ') : 'None';

function Going({ rows }: { rows: readonly GoingRow[] }) {
  const cols: Column<GoingRow>[] = [
    { id: 'repo', header: W.colRepo, cell: (r) => r.repo, kind: 'grow', line: 1 },
    {
      id: 'goes',
      header: W.colGoes,
      cell: (r) => (
        <Status kind={r.kind === 'fail' ? 'failed' : 'waiting'} word={r.goes_to} />
      ),
      line: 1,
    },
    {
      id: 'why',
      header: W.colWhy,
      cell: (r) => r.why,
      secondary: false,
      wrap: true,
      line: 3,
    },
  ];
  return rows.length === 0 ? (
    <Text tone="muted">{W.nowEmpty}</Text>
  ) : (
    <Table
      caption={W.nowTitle}
      columns={cols}
      rows={rows}
      rowKey={(r) => `${r.repo}|${r.goes_to}`}
      fold="lines"
    />
  );
}

/** The own setup of AWS or Other runners by label: the label, the price of a minute, the money limit and the systems it runs. */
function OwnPane({
  id,
  title,
  lead,
  own,
  start,
  blocked,
  error,
  onChange,
}: {
  id: 'aws' | 'other';
  title: string;
  lead: string;
  own: Own;
  start: Own;
  blocked: string | undefined;
  /** LOOK497: what is wrong with the label of this place, drawn on the field. */
  error?: string | undefined;
  onChange: (o: Own) => void;
}) {
  return (
    <Pane title={title} id={id}>
      <Stack>
        <Text tone="muted">{lead}</Text>
        <TextField
          label={`${title}: ${W.otherLabel}`}
          help={W.otherLabelHelp}
          value={own.label}
          mono
          error={error}
          readOnly={Boolean(blocked)}
          changed={own.label !== start.label}
          onChange={(v) => onChange({ ...own, label: v })}
        />
        <FieldGrid>
          <NumberField
            label={`${title}: ${W.otherPrice}`}
            help={W.otherPriceHelp}
            value={own.price}
            unit="USD"
            min={0}
            max={1000}
            decimals={4}
            changed={own.price !== start.price}
            onChange={(v) => onChange({ ...own, price: v })}
          />
          <NumberField
            label={`${title}: ${W.limitLabel}`}
            help={W.limitHelp}
            value={own.limit}
            unit="USD"
            min={0}
            max={1000000}
            decimals={2}
            changed={own.limit !== start.limit}
            onChange={(v) => onChange({ ...own, limit: v })}
          />
        </FieldGrid>
        {SYSTEMS.map((s) => (
          <CheckRow
            key={s}
            label={`${title}: ${W.otherSystems} ${SYSTEM_NAME[s]}`}
            checked={own.systems.includes(s)}
            changed={own.systems.includes(s) !== start.systems.includes(s)}
            disabledReason={blocked}
            onChange={(v) =>
              onChange({
                ...own,
                systems: SYSTEMS.filter((x) => (x === s ? v : own.systems.includes(x))),
              })
            }
          />
        ))}
      </Stack>
    </Pane>
  );
}

function WhereForm({ saved, reload }: { saved: PlacesAnswer; reload: () => void }) {
  const client = useClient();
  const session = useSession();
  const navigate = useNavigate();
  const [draft, setDraft] = useState<Draft>(() => startOf(saved));
  const [errors, setErrors] = useState<string[]>([]);
  /** LOOK497: the label problem of each place, drawn on its own field. */
  const [fieldErrors, setFieldErrors] = useState<
    Partial<Record<'aws' | 'other', string>>
  >({});
  const [done, setDone] = useState(false);
  const page = useRef<HTMLDivElement>(null);
  // LOOK497: Save that finds a problem goes to the first marked field and puts the cursor in it, so it never looks dead.
  const [tried, setTried] = useState(0);
  useEffect(() => {
    if (tried === 0) return;
    const field = page.current?.querySelector<HTMLElement>('[aria-invalid="true"]');
    if (field) {
      field.scrollIntoView?.({ block: 'center' });
      field.focus();
    }
  }, [tried]);
  const start = startOf(saved);
  const pending = !same(draft, start);
  const blocked = session.can('owner') ? undefined : session.whyNot('owner');
  const set = (patch: Partial<Draft>) => {
    setDone(false);
    setDraft({ ...draft, ...patch });
  };
  const save = useCommand(async () => {
    // LOOK497: each place says its own problem in its own words (AWS was told about Other runners by label).
    const words = {
      aws: { problem: AWS_WORDS.labelProblem, needed: AWS_WORDS.labelNeeded },
      other: { problem: W.labelProblem, needed: W.labelNeeded },
    };
    const problems: string[] = [];
    const marked: Partial<Record<'aws' | 'other', string>> = {};
    for (const id of ['aws', 'other'] as const) {
      const label = draft[id].label.trim();
      const msg =
        /[\s,"\\]/.test(label) || label.length > 100
          ? words[id].problem
          : draft.enabled[id] && !label
            ? words[id].needed
            : undefined;
      if (msg) {
        marked[id] = msg;
        problems.push(msg);
      }
    }
    setErrors(problems.length ? [W.notSaved, ...problems] : []);
    setFieldErrors(marked);
    if (problems.length) {
      setTried((n) => n + 1);
      return false;
    }
    const own = (id: 'aws' | 'other') =>
      same(draft[id], start[id]) && draft.enabled[id] === start.enabled[id]
        ? undefined
        : {
            enabled: draft.enabled[id],
            label: draft[id].label.trim(),
            systems: draft[id].systems,
            price_usd_per_minute: draft[id].price,
            limit_usd: draft[id].limit,
          };
    // Only what changed is sent, so a place nobody touched is never created.
    const places: PlacesPut['places'] = {};
    if (draft.enabled.hosted !== start.enabled.hosted)
      places.hosted = { enabled: draft.enabled.hosted };
    const aws = own('aws');
    if (aws) places.aws = aws;
    const other = own('other');
    if (other) places.other = other;
    await placesPut(client, {
      ...(!same(draft.order, start.order) ? { order: draft.order } : {}),
      ...(draft.missing !== start.missing ? { missing_system: draft.missing } : {}),
      places,
    });
    setDone(true);
    reload();
    return true;
  });
  const cancel = () => {
    setDraft(start);
    setErrors([]);
    setFieldErrors({});
    setDone(false);
    save.clear();
  };

  const rows: Row[] = [
    { kind: 'machines' },
    ...draft.order.map((id): Row => ({ kind: 'place', id })),
  ];
  const systemsOf = (id: PlaceId) =>
    id === 'aws' || id === 'other' ? draft[id].systems : placeOf(saved, id).systems;
  const limitOf = (id: PlaceId) =>
    id === 'aws' || id === 'other' ? draft[id].limit : placeOf(saved, id).limit_usd;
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
            on={draft.enabled[r.id]}
            disabledReason={
              blocked ??
              (r.id === 'aws' && !placeOf(saved, 'aws').enabled && !draft.enabled.aws
                ? W.awsUnavailable
                : undefined)
            }
            onChange={(on) => set({ enabled: { ...draft.enabled, [r.id]: on } })}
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
          : systemsText(systemsOf(r.id)),
    },
    {
      id: 'money',
      header: W.colMoney,
      line: 2,
      cell: (r) => {
        if (r.kind === 'machines') return W.machinesMoney;
        const p = placeOf(saved, r.id);
        if (!draft.enabled[r.id]) return W.off;
        const limit = limitOf(r.id);
        const pct = limit > 0 ? Math.round((p.spent_usd / limit) * 100) : 0;
        return (
          <Meter
            label={`${PLACE_NAME[r.id]}, money this month`}
            value={p.spent_usd}
            max={limit > 0 ? limit : 1}
            text={
              limit > 0
                ? W.ofLimit(money(p.spent_usd), money(limit), pct)
                : W.noLimit(money(p.spent_usd))
            }
          />
        );
      },
    },
  ];
  /** The link of a row to its own tab: only GitHub-hosted runners have one, and only while the place is on and saved (D743). */
  const open = (r: Row) =>
    r.kind === 'place' && r.id === 'hosted' && placeOf(saved, r.id).enabled
      ? { label: W.change, onPress: () => void navigate(HOSTED_PATH) }
      : null;

  const d = PLACES_DEFAULTS;
  return (
    <div ref={page}>
      <Stack>
        <Text tone="muted">{W.lead}</Text>
        <Pane title={W.missingTitle}>
          <SettingRows>
            <SettingRow
              name={W.missingLabel}
              defaultText={W.missingDefault}
              same={draft.missing === d.missing}
              locked={blocked}
              onUseDefault={() => set({ missing: d.missing })}
              control={
                <ChoiceField
                  label={W.missingLabel}
                  value={draft.missing}
                  changed={draft.missing !== start.missing}
                  onChange={(v) => set({ missing: v === 'send' ? 'send' : 'fail' })}
                  choices={[
                    {
                      value: 'fail',
                      label: W.missingFail,
                      description: W.missingFailHelp,
                    },
                    {
                      value: 'send',
                      label: W.missingSend,
                      description: W.missingSendHelp,
                    },
                  ]}
                />
              }
            />
          </SettingRows>
        </Pane>

        <Pane title={W.placesTitle} count={rows.length}>
          <Stack>
            <Text tone="muted">{W.placesLead}</Text>
            {!draft.enabled.hosted ? <Text tone="muted">{W.hostedOff}</Text> : null}
            {draft.missing === 'fail' && SHOWN.some((id) => draft.enabled[id]) ? (
              <Message
                tone="note"
                action={
                  <Button
                    disabled={Boolean(blocked)}
                    reason={blocked}
                    onPress={() => set({ missing: 'send' })}
                  >
                    {W.missingFailsButton}
                  </Button>
                }
              >
                {W.missingFailsNote}
              </Message>
            ) : null}
            <OrderList
              label={W.orderLabel}
              items={SHOWN.map((id) => ({ id, label: PLACE_NAME[id] }))}
              value={draft.order}
              disabled={Boolean(blocked)}
              onChange={(order) => set({ order: order as PlaceId[] })}
            />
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

        {draft.enabled.aws ? (
          <OwnPane
            id="aws"
            title={PLACE_NAME.aws}
            lead={W.awsLead}
            own={draft.aws}
            start={start.aws}
            blocked={blocked}
            error={fieldErrors.aws}
            onChange={(aws) => set({ aws })}
          />
        ) : null}
        {draft.enabled.other ? (
          <OwnPane
            id="other"
            title={W.otherTitle}
            lead={W.otherLead}
            own={draft.other}
            start={start.other}
            blocked={blocked}
            error={fieldErrors.other}
            onChange={(other) => set({ other })}
          />
        ) : null}

        <Pane title={W.nowTitle}>
          <Going rows={saved.going} />
        </Pane>

        <ErrorSummary errors={errors} />
        {done && !pending ? <Message tone="done">{W.saved}</Message> : null}
        {save.error ? (
          <Message tone="problem">Could not save. {save.error}</Message>
        ) : null}
        <ActionBar
          label={W.barLabel}
          status={save.busy ? 'Saving' : pending ? 'Unsaved change' : done ? 'Saved' : ''}
          secondary={
            <Button disabled={!pending || save.busy} onPress={cancel}>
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
    </div>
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

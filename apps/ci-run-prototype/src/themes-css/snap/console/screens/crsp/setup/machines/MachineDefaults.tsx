// CRSP767 (prototype `pool11.DefaultSettings`, D306): Setup > Machines > Default settings. One row per setting every
// machine has a default for: the default (a select that saves at once), how many machines already have it, and Apply to
// all machines, which asks first when some machines differ. A machine keeps its own value until the default is applied.
// The defaults are the pool's (`settings/pool`: CPU budget, Memory budget, Keep free on disk); applying one is a change of
// each machine (`PATCH machines/{id}`). "Clean the workspace" has no setting in the controller yet: the row says so.
import {
  CheckRow,
  Dialog,
  Message,
  Pane,
  RowPressAction,
  SelectField,
  Table,
  type Column,
} from '@snap/ui';
import { useState } from 'react';
import { unwrap, useClient, type Schemas } from '../../../../api/api';
import { useCommand, useLoad } from '../../../../api/hooks';
import { useSession } from '../../../../auth/session';
import { Load } from '../../../common';
import { WORDS } from '../../common/words';

type Machine = Schemas['Machine'];
type Pool = Schemas['PoolSettings'];

interface Choice {
  value: string;
  label: string;
}

interface DefaultDef {
  key: 'cpu' | 'mem' | 'free' | 'clean';
  name: string;
  help: string;
  choices: readonly Choice[];
  /** The pool default, as the select's value. */
  defaultOf: (p: Pool) => string;
  /** What a machine has now, as the select's value. */
  ownOf: (m: Machine) => string;
  /** The change that writes the default into the pool. */
  poolBody: (p: Pool, v: string) => Pool;
  /** The change that writes the value into one machine. */
  machineBody: (v: string) => Schemas['MachineSettingsUpdate'];
  /** The setting does not exist in the controller yet. */
  notBuilt?: boolean;
}

const pct = (n: number): Choice => ({ value: String(n), label: `${n}%` });
const gb = (n: number): Choice => ({
  value: String(n),
  label: n === 0 ? 'Not set' : `${n} GB`,
});

export const DEFAULT_DEFS: readonly DefaultDef[] = [
  {
    key: 'cpu',
    name: 'CPU budget',
    help: 'The share of the CPU the jobs may use before crsp stops giving the machine new jobs.',
    choices: [50, 60, 70, 80].map(pct),
    defaultOf: (p) => String(p.budget_cpu_pct),
    ownOf: (m) => String(m.settings.budget_cpu_pct),
    poolBody: (p, v) => ({ ...p, budget_cpu_pct: Number(v) }),
    machineBody: (v) => ({ budget_cpu_pct: Number(v) }),
  },
  {
    key: 'mem',
    name: 'Memory budget',
    help: 'The share of the memory the jobs may use before crsp stops giving the machine new jobs.',
    choices: [75, 85, 90].map(pct),
    defaultOf: (p) => String(p.budget_memory_pct),
    ownOf: (m) => String(m.settings.budget_memory_pct),
    poolBody: (p, v) => ({ ...p, budget_memory_pct: Number(v) }),
    machineBody: (v) => ({ budget_memory_pct: Number(v) }),
  },
  {
    key: 'free',
    name: 'Keep free on disk',
    help: 'crsp cleans caches when less than this is free.',
    choices: [10, 20, 50].map(gb),
    defaultOf: (p) => String(p.disk_floor_gib ?? 0),
    ownOf: (m) => String(m.settings.disk_floor_gib ?? 0),
    poolBody: (p, v) => ({ ...p, disk_floor_gib: Number(v) }),
    machineBody: (v) => ({ disk_floor_gib: Number(v) }),
  },
  {
    key: 'clean',
    name: 'Clean the workspace',
    help: 'When a runner wipes the folder a job worked in.',
    choices: [
      { value: 'every', label: 'After every job' },
      { value: 'idle', label: 'When the runner is idle' },
    ],
    defaultOf: () => 'every',
    ownOf: () => 'every',
    poolBody: (p) => p,
    machineBody: () => ({}),
    notBuilt: true,
  },
];

/** The choices of a row, with the value in force when it is not one of the usual ones. */
function choicesWith(d: DefaultDef, values: readonly string[]): Choice[] {
  const out = [...d.choices];
  for (const v of values)
    if (!out.some((c) => c.value === v))
      out.push(d.key === 'free' ? gb(Number(v)) : pct(Number(v)));
  return out.sort((a, b) => Number(a.value) - Number(b.value) || 0);
}

const labelOf = (d: DefaultDef, v: string): string =>
  d.choices.find((c) => c.value === v)?.label ??
  (d.key === 'free' ? gb(Number(v)).label : `${v}%`);

/** A machine takes no "not set" floor: applying a default that is not set has nothing to write. */
const nothingToApply = (d: DefaultDef, pool: Pool): boolean =>
  d.key === 'free' && d.defaultOf(pool) === '0';

export function MachineDefaults({
  machines,
  reloadMachines,
}: {
  machines: readonly Machine[];
  reloadMachines: () => void;
}) {
  const client = useClient();
  const session = useSession();
  const admin = session.can('admin');
  const why = session.whyNot('admin');
  const { result, reload } = useLoad(
    () => unwrap(client.GET('/api/v1/settings/pool')),
    [],
  );
  const [said, setSaid] = useState('');
  const [ask, setAsk] = useState<DefaultDef | undefined>(undefined);
  const [ticked, setTicked] = useState<ReadonlySet<string>>(new Set());

  const save = useCommand(async (pool: Pool, d: DefaultDef, v: string) => {
    setSaid('');
    await unwrap(client.PUT('/api/v1/settings/pool', { body: d.poolBody(pool, v) }));
    reload();
  });
  const apply = useCommand(
    async (d: DefaultDef, value: string, ids: readonly string[]) => {
      for (const id of ids)
        await unwrap(
          client.PATCH('/api/v1/machines/{machineId}', {
            params: { path: { machineId: id } },
            body: d.machineBody(value),
          }),
        );
      setSaid(
        `${d.name} is now ${labelOf(d, value)} on ${ids.length} ${ids.length === 1 ? 'machine' : 'machines'}.`,
      );
      reloadMachines();
    },
  );

  return (
    <Pane title="Default settings" count={DEFAULT_DEFS.length}>
      <Load result={result} what="the default settings" reload={reload}>
        {(pool) => {
          const differing = (d: DefaultDef) =>
            d.notBuilt ? [] : machines.filter((m) => d.ownOf(m) !== d.defaultOf(pool));
          const press = (d: DefaultDef) => {
            const diff = differing(d);
            if (diff.length === 0) {
              void apply.run(
                d,
                d.defaultOf(pool),
                machines.map((m) => m.id),
              );
              return;
            }
            setTicked(new Set(diff.map((m) => m.id)));
            setAsk(d);
          };
          const columns: Column<DefaultDef>[] = [
            {
              id: 'default',
              header: 'Default for every machine',
              grow: 2,
              cell: (d) =>
                d.notBuilt || !admin ? (
                  // A value that cannot be changed is a select with only its own value: the row keeps the same box and height.
                  <SelectField
                    label={d.name}
                    help={d.notBuilt ? `${d.help} ${WORDS.notBuilt}.` : d.help}
                    value={d.defaultOf(pool)}
                    choices={[
                      { value: d.defaultOf(pool), label: labelOf(d, d.defaultOf(pool)) },
                    ]}
                    onChange={() => undefined}
                  />
                ) : (
                  <SelectField
                    label={d.name}
                    help={d.help}
                    value={d.defaultOf(pool)}
                    choices={choicesWith(d, [
                      d.defaultOf(pool),
                      ...machines.map((m) => d.ownOf(m)),
                    ])}
                    onChange={(v) => void save.run(pool, d, v)}
                  />
                ),
            },
            {
              id: 'same',
              header: 'Machines with this value',
              cell: (d) =>
                d.notBuilt
                  ? WORDS.notBuilt
                  : `${machines.length - differing(d).length} of ${machines.length}`,
              sort: (d) => (d.notBuilt ? -1 : machines.length - differing(d).length),
            },
            {
              id: 'apply',
              header: 'Apply',
              cell: (d) => (
                <RowPressAction
                  label="Apply to all machines"
                  name={d.name}
                  press={{
                    onPress: () => press(d),
                    busy: apply.busy,
                    busyLabel: 'Applying',
                    disabled:
                      !admin ||
                      d.notBuilt === true ||
                      machines.length === 0 ||
                      nothingToApply(d, pool),
                    reason: d.notBuilt
                      ? WORDS.notBuilt
                      : nothingToApply(d, pool)
                        ? 'Choose a default first.'
                        : why,
                  }}
                />
              ),
            },
          ];
          const diff = ask ? differing(ask) : [];
          return (
            <>
              <p className="ds-sub">
                A machine keeps its own value until you apply the default. Apply asks
                first when some machines differ.
              </p>
              {said ? <Message tone="done">{said}</Message> : null}
              {save.error ? (
                <Message tone="problem">{`Could not save the default. ${save.error}`}</Message>
              ) : null}
              {apply.error ? (
                <Message tone="problem">{`Could not apply the default. ${apply.error}`}</Message>
              ) : null}
              <Table
                caption="Default settings of every machine"
                columns={columns}
                rows={DEFAULT_DEFS}
                rowKey={(d) => d.key}
                rowLabel={(d) => d.name}
              />
              {ask ? (
                <Dialog
                  title={`Apply ${ask.name} to all machines`}
                  onClose={() => setAsk(undefined)}
                  primary={{
                    label: `Overwrite ${ticked.size} ${ticked.size === 1 ? 'machine' : 'machines'}`,
                    kind: 'danger',
                    disabled: ticked.size === 0,
                    reason: 'Tick at least one machine.',
                    onPress: () => {
                      const target = machines
                        .filter(
                          (m) => ticked.has(m.id) || ask.ownOf(m) === ask.defaultOf(pool),
                        )
                        .map((m) => m.id);
                      void apply.run(ask, ask.defaultOf(pool), target);
                      setAsk(undefined);
                    },
                  }}
                >
                  <p>
                    {`These machines have another value than the default ${labelOf(ask, ask.defaultOf(pool))}. Tick the ones to overwrite; the others keep theirs.`}
                  </p>
                  {diff.map((m) => (
                    <CheckRow
                      key={m.id}
                      label={m.name}
                      help={`Has ${labelOf(ask, ask.ownOf(m))} now`}
                      checked={ticked.has(m.id)}
                      onChange={(on) =>
                        setTicked((old) => {
                          const n = new Set(old);
                          if (on) n.add(m.id);
                          else n.delete(m.id);
                          return n;
                        })
                      }
                    />
                  ))}
                </Dialog>
              ) : null}
            </>
          );
        }}
      </Load>
    </Pane>
  );
}

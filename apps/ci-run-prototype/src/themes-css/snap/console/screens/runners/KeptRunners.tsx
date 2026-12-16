// LOOK393 (owner D712): the one part that draws the Persistent runners fields. Add a machine's Review (a machine that has not joined:
// an estimate, "about") and the Add form of a machine's Runners tab (the real room) both draw it, so the number, its room line
// and the size read the same on both. The page holds the values and passes data only.
import { CheckRow, ChoiceField, Message, NumberField, Stack, Text } from '@snap/ui';
import { useEffect, useState } from 'react';
import { unwrap, useClient } from '../../api/api';
import { KEPT_WORDS as K, LARGEST_JOB, LARGEST_JOB_HELP, SIZE_NEED, SIZE_SHORT, SIZE_WORD, type SizeName } from '../runnermodel/words';
import { FIT_UNKNOWN, aboveBudgetText, roomLine } from './fitWords';

/** The answer of GET /api/v1/machines/{machineId}/runner-fit (CRSP812; LOOK365), or of the estimate before a machine joined. */
export interface RunnerFit {
  need: { cpus: number; memory_gib: number; disk_gib?: number };
  capacity_cpus: number;
  capacity_memory_gib: number;
  /** The Largest job is not above the whole CI budget (D718). */
  size_fits: boolean;
  /** Jobs of this system that may run at once on the machine. */
  at_once: number;
  recommended: { count: number; reason: string; reason_code: string };
  basis: 'measured' | 'measuring' | 'unknown';
  known: boolean;
}

/** The sizes a persistent runner can have; the first value is medium (RES23 Q2). */
export const KEPT_SIZES: readonly SizeName[] = ['small', 'medium', 'large'];
/**
 * LOOK395: the Largest job choices. A size above the whole CI budget of the machine is disabled, and the choice says why
 * (once the budget is known; while it is only an estimate every size can be picked).
 */
export const sizeChoicesFor = (fit: RunnerFit | undefined, about = false) =>
  KEPT_SIZES.map((x) => {
    const over =
      !about &&
      fit?.known &&
      (SIZE_NEED[x].cpus > fit.capacity_cpus || SIZE_NEED[x].gb > fit.capacity_memory_gib);
    return {
      value: x,
      label: SIZE_WORD[x],
      ...(over
        ? { disabledReason: `Above the CI budget (${fit.capacity_cpus} CPUs, ${fit.capacity_memory_gib} GB).` }
        : {}),
    };
  });

/** Where the room comes from: a machine in the pool, or the estimate for a machine that has not joined yet. */
export type FitSource = { machineId: string } | { estimateFor: string } | undefined;

/** The room of the machine for this system and size, read again when one of them changes. */
export function useRunnerFit(source: FitSource, os: string, size: SizeName, version = 0): RunnerFit | undefined {
  const client = useClient();
  const [fit, setFit] = useState<RunnerFit | undefined>(undefined);
  const key = source ? ('machineId' in source ? `m:${source.machineId}` : `e:${source.estimateFor}`) : '';
  useEffect(() => {
    if (!source) {
      setFit(undefined);
      return;
    }
    let on = true;
    // The paths are not in the contract types yet (CRSP812), so the call is made through an untyped view of the client.
    const ask = client as unknown as { GET: (path: string, init: unknown) => never };
    const read =
      'machineId' in source
        ? ask.GET('/api/v1/machines/{machineId}/runner-fit', {
            params: { path: { machineId: source.machineId }, query: { os, kind: 'persistent', size } },
          })
        : ask.GET('/api/v1/runner-fit-estimate', {
            params: { query: { name: source.estimateFor, os, size } },
          });
    void unwrap<RunnerFit>(read)
      .then((f) => on && setFit(f))
      .catch(() => on && setFit(undefined));
    return () => {
      on = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [client, key, os, size, version]);
  return fit;
}

/** D718: the one refusal left, a Largest job above the whole CI budget. Nothing while the budget is only an estimate. */
export function overBudgetText(
  fit: RunnerFit | undefined,
  size: SizeName,
  machine: string,
  about = false,
): string | undefined {
  if (about || !fit?.known || fit.size_fits) return undefined;
  return aboveBudgetText(machine, SIZE_SHORT[size], {
    cpus: fit.capacity_cpus,
    memory_gib: fit.capacity_memory_gib,
  });
}

/** The line under the number: what the Largest job lets a job use and the recommendation, or why the Largest job is refused. */
export function FitNote({
  fit,
  size,
  machine,
}: {
  fit: RunnerFit | undefined;
  size: SizeName;
  machine: string;
}) {
  if (!fit) return null;
  if (!fit.known) return <Text tone="muted">{FIT_UNKNOWN}</Text>;
  if (!fit.size_fits)
    return (
      <Message tone="note">{overBudgetText(fit, size, machine)}</Message>
    );
  return (
    <Text tone="muted">
      {roomLine(size, machine, fit.need, fit.recommended, fit.basis === 'measuring')}
    </Text>
  );
}

export function KeptRunnersFields({
  machine,
  count,
  onCount,
  size,
  onSize,
  fit,
  label,
  error,
  about = false,
  none,
  disabled = false,
}: {
  machine: string;
  count: number;
  onCount: (n: number) => void;
  size: SizeName;
  onSize: (s: SizeName) => void;
  fit: RunnerFit | undefined;
  label: string;
  error?: string | undefined;
  /** The room is an estimate (Add a machine's Review): the count has no hard top. */
  about?: boolean;
  /** Add a machine only: "None for now" lets the machine join with no persistent runner. */
  none?: { value: boolean; onChange: (v: boolean) => void };
  disabled?: boolean;
}) {
  const off = disabled || none?.value === true;
  return (
    <Stack>
      <NumberField
        label={label}
        help={about ? K.aboutHelp : K.countHelp}
        value={none?.value ? 0 : count}
        min={none ? 0 : 1}
        max={32}
        disabled={off}
        onChange={onCount}
        {...(error ? { error } : {})}
      />
      {none?.value ? null : <FitNote fit={fit} size={size} machine={machine} />}
      <ChoiceField
        label={LARGEST_JOB}
        help={LARGEST_JOB_HELP}
        value={size}
        onChange={(v) => onSize(v as SizeName)}
        choices={sizeChoicesFor(fit, about)}
      />
      {none ? <CheckRow label={K.none} checked={none.value} onChange={none.onChange} help={K.noneHelp} /> : null}
    </Stack>
  );
}

// LOOK393 (owner D712): the one part that draws the Kept runners fields. Add a machine's Review (a machine that has not joined:
// an estimate, "about") and the Add form of a machine's Runners tab (the real room) both draw it, so the number, its room line
// and the size read the same on both. The page holds the values and passes data only.
import { CheckRow, ChoiceField, LinkButton, Message, NumberField, Stack, Text } from '@snap/ui';
import { useEffect, useState } from 'react';
import { unwrap, useClient } from '../../api/api';
import { POOL_PATH } from '../crsp/common/paths';
import { KEPT_WORDS as K, SIZE_WORD, type SizeName } from '../runnermodel/words';
import {
  FIT_UNKNOWN,
  fullText,
  overText,
  roomLine,
  type FIT_FREES,
  type FIT_SHORT,
} from './fitWords';

/** The answer of GET /api/v1/machines/{machineId}/runner-fit (CRSP812; LOOK365), or of the estimate before a machine joined. */
export interface RunnerFit {
  need: { cpus: number; memory_gib: number; disk_gib?: number };
  capacity_cpus: number;
  capacity_memory_gib: number;
  fits_more: number;
  recommended: { count: number; reason: string; reason_code: string };
  basis: 'measured' | 'measuring' | 'unknown';
  known: boolean;
  short?: keyof typeof FIT_SHORT;
  frees?: (keyof typeof FIT_FREES)[];
}

/** The sizes a kept runner can have; the first value is medium (RES23 Q2). */
export const KEPT_SIZES: readonly SizeName[] = ['small', 'medium', 'large'];
export const sizeChoices = KEPT_SIZES.map((x) => ({ value: x, label: SIZE_WORD[x] }));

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

/** The room a measured machine has; an estimate has none that refuses (it says "about"). */
export const roomOf = (fit: RunnerFit | undefined): number | undefined =>
  fit?.known ? fit.fits_more : undefined;

/** What a count above the room says; nothing while the room is only an estimate. */
export function overRoomText(
  fit: RunnerFit | undefined,
  count: number,
  size: SizeName,
  machine: string,
  about = false,
): string | undefined {
  const room = roomOf(fit);
  if (about) return undefined;
  return room !== undefined && room >= 1 && count > room ? overText(machine, room, size, count) : undefined;
}

/** The line under the number: the room and the recommendation, or what is short and what makes room. */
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
  if (fit.fits_more >= 1)
    return (
      <Text tone="muted">
        {roomLine(fit.fits_more, size, machine, fit.need, fit.recommended, fit.basis === 'measuring')}
      </Text>
    );
  return (
    <Message tone="note" action={<LinkButton to={POOL_PATH}>Pool</LinkButton>}>
      {fullText(machine, size, fit.short ?? 'memory', fit.frees ?? [])}
    </Message>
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
  /** Add a machine only: "None for now" lets the machine join with no kept runner. */
  none?: { value: boolean; onChange: (v: boolean) => void };
  disabled?: boolean;
}) {
  const room = roomOf(fit);
  const off = disabled || none?.value === true || (!about && room === 0);
  return (
    <Stack>
      <NumberField
        label={label}
        help={about ? K.aboutHelp : K.countHelp}
        value={none?.value ? 0 : count}
        min={none ? 0 : 1}
        max={!about && room !== undefined && room >= 1 ? room : 32}
        disabled={off}
        onChange={onCount}
        {...(error ? { error } : {})}
      />
      {none?.value ? null : <FitNote fit={fit} size={size} machine={machine} />}
      <ChoiceField
        label="Size"
        help="A kept runner keeps one size. Recommended from the jobs that will use it."
        value={size}
        onChange={(v) => onSize(v as SizeName)}
        choices={sizeChoices}
      />
      {none ? <CheckRow label={K.none} checked={none.value} onChange={none.onChange} help={K.noneHelp} /> : null}
    </Stack>
  );
}

// LOOK315 (owner decision D546): the Radar's four motion switches. Each is a shared FilterBar toggle (`kind: 'toggle'`) in the
// filter line; all four are on until the person switches one off. The switches belong to the Radar page only.
import type { FilterDef } from '@snap/ui';
import { useCallback, useMemo, useState } from 'react';
import { WORDS } from '../../common/words';

export interface RadarMotion {
  travel: boolean;
  progress: boolean;
  flow: boolean;
  sweep: boolean;
}

const KINDS: readonly { id: keyof RadarMotion; label: string }[] = [
  { id: 'travel', label: WORDS.motionTravel },
  { id: 'progress', label: WORDS.motionProgress },
  { id: 'flow', label: WORDS.motionFlow },
  { id: 'sweep', label: WORDS.motionSweep },
];

/** The four switches as filter definitions, what each one draws, and the setter the FilterBar calls. */
export function useRadarMotion(): {
  motion: RadarMotion;
  defs: FilterDef[];
  onChange: (id: string, value: string) => boolean;
} {
  const [motion, setMotion] = useState<RadarMotion>({
    travel: true,
    progress: true,
    flow: true,
    sweep: true,
  });
  const defs = useMemo<FilterDef[]>(
    () =>
      KINDS.map((k) => ({
        id: `motion-${k.id}`,
        label: k.label,
        kind: 'toggle',
        value: motion[k.id] ? 'on' : '',
        options: [{ value: 'on', label: k.label }],
      })),
    [motion],
  );
  const onChange = useCallback((id: string, value: string): boolean => {
    const k = KINDS.find((x) => `motion-${x.id}` === id);
    if (!k) return false;
    setMotion((m) => ({ ...m, [k.id]: value !== '' }));
    return true;
  }, []);
  return { motion, defs, onChange };
}

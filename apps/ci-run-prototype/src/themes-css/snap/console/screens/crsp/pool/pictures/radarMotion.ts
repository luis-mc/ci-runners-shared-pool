// LOOK315 (owner decision D546), LOOK319 (D555, D556): the Radar's three motion switches (Trails, Progress rings, Sweep). Each is a shared FilterBar toggle (`kind: 'toggle'`) in the
// filter line; all three are on until the person switches one off. The switches belong to the Radar page only.
import { setMotion as setMotionChoice, useReducedMotion, type FilterDef } from '@snap/ui';
import { useCallback, useMemo, useState } from 'react';
import { WORDS } from '../../common/words';

export interface RadarMotion {
  trails: boolean;
  progress: boolean;
  sweep: boolean;
  /** LOOK320: a soft wave from the centre out that brightens each step ring in turn, in its severity colour. */
  pulse: boolean;
}

const KINDS: readonly { id: keyof RadarMotion; label: string }[] = [
  { id: 'trails', label: WORDS.motionTrails },
  { id: 'progress', label: WORDS.motionProgress },
  { id: 'sweep', label: WORDS.motionSweep },
  { id: 'pulse', label: WORDS.motionPulse },
];

/** The three switches as filter definitions, what each one draws, and the setter the FilterBar calls. */
export function useRadarMotion(): {
  motion: RadarMotion;
  /** LOOK415 (D793): motion is off, by the Motion setting or by the system; the switches then show unticked. */
  stillOff: boolean;
  /** Sets the Motion setting to On. */
  turnOn: () => void;
  defs: FilterDef[];
  onChange: (id: string, value: string) => boolean;
} {
  const [motion, setMotion] = useState<RadarMotion>({
    trails: true,
    progress: true,
    sweep: true,
    pulse: true,
  });
  const stillOff = useReducedMotion();
  const turnOn = useCallback(() => setMotionChoice('on'), []);
  const defs = useMemo<FilterDef[]>(
    () =>
      KINDS.map((k) => ({
        id: `motion-${k.id}`,
        label: k.label,
        kind: 'toggle',
        group: WORDS.motionLabel,
        value: motion[k.id] && !stillOff ? 'on' : '',
        options: [{ value: 'on', label: k.label }],
      })),
    [motion, stillOff],
  );
  const onChange = useCallback((id: string, value: string): boolean => {
    const k = KINDS.find((x) => `motion-${x.id}` === id);
    if (!k) return false;
    setMotion((m) => ({ ...m, [k.id]: value !== '' }));
    return true;
  }, []);
  return { motion, stillOff, turnOn, defs, onChange };
}

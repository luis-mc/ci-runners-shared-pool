// The one state of a machine, taking jobs or why not (OPS29, machines R5.61 to R5.64). LOOK430: the controls (mode, battery, pause)
// are the Settings tab's pause control; this file keeps the words every part of the page reads.
import { Status } from '@crsp/ui';
import type { Schemas } from '../../api/api';

type Machine = Schemas['Machine'];

type Reason = NonNullable<Machine['taking']['reason']>;

/** The words of the one computed state (OPS29): the word, the status kind and the note. Every part of the page reads this and nothing else. */
const TAKING: Record<
  Reason,
  { word: string; kind: 'ok' | 'waiting' | 'off'; note: string }
> = {
  offline: { word: 'Offline', kind: 'off', note: '' },
  stopped: {
    word: 'Paused',
    kind: 'off',
    note: 'You paused it from the console. The jobs that run finish. Resume takes jobs again.',
  },
  mode_paused: {
    word: 'Paused',
    kind: 'off',
    note: 'The mode is Paused. It takes no new job. The jobs that run finish.',
  },
  tray_paused: {
    word: 'Paused',
    kind: 'off',
    note: 'It was paused from the tray. It takes no new job. The jobs that run finish.',
  },
  on_battery: {
    word: 'On battery',
    kind: 'off',
    note: 'It takes no new job while it runs on battery. The jobs that run finish.',
  },
  // LOOK339 (owner D579): no live "Over budget" state in Setup; a busy machine reads as taking jobs.
  busy: { word: 'Taking jobs', kind: 'ok', note: '' },
  base_image_missing: {
    word: 'Needs a base image',
    kind: 'off',
    note: 'A backend it may use has no runner base image on the machine.',
  },
  disk_low: {
    word: 'Disk low',
    kind: 'off',
    note: 'Its disk is almost full. It takes no new job until there is room.',
  },
  memory_low: {
    word: 'Memory low',
    kind: 'off',
    note: 'Its memory is almost full. It takes no new job until there is room. The jobs that run finish.',
  },
};

export interface TakingState {
  taking: boolean;
  reason: Reason | undefined;
  word: string;
  kind: 'ok' | 'waiting' | 'off';
  note: string;
}

/** The one state of a machine: taking jobs, or why not (UX-58). It reads the field the controller computes. */
export function takingState(m: Machine): TakingState {
  const reason = m.taking.taking_jobs ? undefined : (m.taking.reason ?? 'stopped');
  if (!reason) {
    // LOOK327 (owner): Setup says it takes jobs, never whether it runs one now.
    return { taking: true, reason, word: 'Taking jobs', kind: 'ok', note: '' };
  }
  return { taking: false, reason, ...TAKING[reason] };
}

/** The state word of a machine for the list and the detail. */
export function PolicyStatus({ m }: { m: Machine }) {
  const t = takingState(m);
  return <Status kind={t.kind} word={t.word} />;
}

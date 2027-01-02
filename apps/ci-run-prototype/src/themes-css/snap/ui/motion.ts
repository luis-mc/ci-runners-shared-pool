// LOOK415 (D793): the one place that decides whether motion is reduced. The Motion setting (Settings > You > Look > Display) has
// three choices: On (the default, never reduced), Off (always reduced) and Follow system (the browser's prefers-reduced-motion).
// `data-motion` on the page root holds the result for CSS ('off' = reduced, 'on' = moving), so no stylesheet reads the bare media
// query; `useReducedMotion` holds it for code. Nothing else may call matchMedia('(prefers-reduced-motion...').
import { useSyncExternalStore } from 'react';

export const MOTION_CHOICES = ['on', 'off', 'follow'] as const;
export type MotionChoice = (typeof MOTION_CHOICES)[number];
/** Where the choice is kept in this browser. */
export const MOTION_STORAGE = 'crsp.motion';
/** The choice of a new install: motion is on whatever the system says. */
export const DEFAULT_MOTION: MotionChoice = 'on';

const QUERY = '(prefers-reduced-motion: reduce)';
const isChoice = (v: unknown): v is MotionChoice => MOTION_CHOICES.some((c) => c === v);

function readChoice(): MotionChoice {
  if (typeof window === 'undefined') return DEFAULT_MOTION;
  try {
    const asked = new URLSearchParams(window.location.search).get('motion');
    if (isChoice(asked)) return asked;
    const v = window.localStorage.getItem(MOTION_STORAGE);
    if (isChoice(v)) return v;
  } catch {
    // Storage may be blocked; the default applies.
  }
  return DEFAULT_MOTION;
}

const systemQuery = (): MediaQueryList | null =>
  typeof window !== 'undefined' && typeof window.matchMedia === 'function'
    ? window.matchMedia(QUERY)
    : null;

let choice: MotionChoice = readChoice();
let reduced = false;
const listeners = new Set<() => void>();

function resolve(): boolean {
  if (choice === 'on') return false;
  if (choice === 'off') return true;
  return systemQuery()?.matches ?? false;
}

function publish(): void {
  reduced = resolve();
  if (typeof document !== 'undefined')
    document.documentElement.setAttribute('data-motion', reduced ? 'off' : 'on');
  for (const l of listeners) l();
}

// The query list is kept in a variable: a list nothing refers to can be collected with its listener, and the page would stop
// following the system.
const watched = systemQuery();
if (typeof window !== 'undefined') {
  publish();
  // Follow system: the media query changing is the only other thing that moves the result.
  watched?.addEventListener('change', () => {
    if (choice === 'follow') publish();
  });
}

/** The Motion choice on screen. */
export function getMotion(): MotionChoice {
  return choice;
}

/** Changes the choice, keeps it in this browser and applies it at once. */
export function setMotion(next: MotionChoice): void {
  choice = next;
  try {
    window.localStorage.setItem(MOTION_STORAGE, next);
  } catch {
    // Storage may be blocked; the choice still applies for this visit.
  }
  publish();
}

function subscribe(l: () => void): () => void {
  listeners.add(l);
  return () => listeners.delete(l);
}

/** The Motion choice on screen, current. */
export function useMotionChoice(): MotionChoice {
  return useSyncExternalStore(subscribe, getMotion, () => DEFAULT_MOTION);
}

/** True while motion is reduced: the choice is Off, or Follow system and the system asks for less motion. */
export function useReducedMotion(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => reduced,
    () => false,
  );
}

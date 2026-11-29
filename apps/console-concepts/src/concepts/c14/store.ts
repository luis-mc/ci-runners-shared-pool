// Orbit state that outlives a screen: the chosen node, the view (map, tree, table; remembered), the folded pool, the
// gate in focus. A tiny external store so a jump from the command line works from any screen.
import { useSyncExternalStore } from 'react';
import type { GateId } from '../../graphTypes.ts';

export type View = 'map' | 'tree' | 'table';
const KEY = 'crsp.console-concepts.c14.view';

export interface OrbitState {
  sel: string | null;
  view: View;
  folded: boolean;
  /** The system opened inside the folded pool. */
  openSystem: string | null;
  gate: GateId | null;
  /** True once the person chose a node; the page does not preselect again. */
  touched: boolean;
}

function stored(): View | null {
  try {
    const v = window.localStorage.getItem(KEY);
    if (v === 'map' || v === 'tree' || v === 'table') return v;
  } catch {
    // Storage may be blocked; the default applies.
  }
  return null;
}

const phone = () =>
  typeof window !== 'undefined' &&
  typeof window.matchMedia === 'function' &&
  window.matchMedia('(max-width: 699px)').matches;

let state: OrbitState = {
  sel: null,
  view: stored() ?? (phone() ? 'tree' : 'map'),
  folded: false,
  openSystem: null,
  gate: null,
  touched: false,
};
const listeners = new Set<() => void>();

function set(patch: Partial<OrbitState>): void {
  state = { ...state, ...patch };
  listeners.forEach((l) => l());
}

export const orbit = {
  select: (sel: string | null) => set({ sel, touched: true }),
  preselect: (sel: string) => {
    if (!state.touched && state.sel === null) set({ sel });
  },
  setView: (view: View) => {
    try {
      window.localStorage.setItem(KEY, view);
    } catch {
      // The choice still applies for this visit.
    }
    set({ view });
  },
  setFolded: (folded: boolean) =>
    set({ folded, sel: null, openSystem: null, touched: true }),
  openSystem: (openSystem: string | null) => set({ openSystem }),
  setGate: (gate: GateId | null) => set({ gate }),
};

export function useOrbit(): OrbitState {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => {
        listeners.delete(l);
      };
    },
    () => state,
    () => state,
  );
}

// The ten concepts. A concept is one folder: `index.tsx` (default export, takes ConceptProps) and `style.css`
// (every selector under its root class `.cNN`). This file and the review shell are the only places that know all
// ten. Names and bets are placeholders until each concept agent fills its own slot.
import { lazy, type ComponentType, type LazyExoticComponent } from 'react';
import type { ConceptProps } from '../screens.ts';

export type ConceptRange = 'look only' | 'look and layout' | 'free';

export interface ConceptInfo {
  /** `c01` .. `c10`; also the folder and the root class. */
  id: string;
  /** `01` .. `10`: the number in the address `/c/NN/<screen>`. */
  num: string;
  name: string;
  /** One line for the gallery: the idea the concept bets on. */
  bet: string;
  range: ConceptRange;
  load: () => Promise<{ default: ComponentType<ConceptProps> }>;
}

const slot = (
  n: number,
  load: () => Promise<{ default: ComponentType<ConceptProps> }>,
): ConceptInfo => ({
  id: `c${String(n).padStart(2, '0')}`,
  num: String(n).padStart(2, '0'),
  name: `Concept ${n}`,
  bet: `Placeholder bet ${n}`,
  range: 'look only',
  load,
});

export const CONCEPTS: readonly ConceptInfo[] = [
  slot(1, () => import('./c01/index.tsx')),
  slot(2, () => import('./c02/index.tsx')),
  slot(3, () => import('./c03/index.tsx')),
  slot(4, () => import('./c04/index.tsx')),
  slot(5, () => import('./c05/index.tsx')),
  slot(6, () => import('./c06/index.tsx')),
  slot(7, () => import('./c07/index.tsx')),
  slot(8, () => import('./c08/index.tsx')),
  slot(9, () => import('./c09/index.tsx')),
  slot(10, () => import('./c10/index.tsx')),
];

const cache = new Map<string, LazyExoticComponent<ComponentType<ConceptProps>>>();

/** The lazy component of a slot, made once per slot. */
export function conceptComponent(
  info: ConceptInfo,
): LazyExoticComponent<ComponentType<ConceptProps>> {
  let c = cache.get(info.id);
  if (!c) {
    c = lazy(info.load);
    cache.set(info.id, c);
  }
  return c;
}

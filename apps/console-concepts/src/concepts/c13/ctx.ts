// Concept 13: the context the board, the tree, the table, the pane and the screens share.
import { createContext, useContext } from 'react';
import type { ConceptProps, GraphClock } from '../../screens.ts';
import type { View } from './model.ts';

export type MapMode = 'map' | 'tree' | 'table';
export type FoldBy = 'system' | 'size' | 'repository';

export interface Ctx {
  p: ConceptProps;
  clock: GraphClock;
  /** The small pool, live. */
  small: View;
  /** The folded pool of 120 machines (time 0). */
  big: View;
  /** True when the folded pool is shown. */
  folded: boolean;
  setFolded: (b: boolean) => void;
  foldBy: FoldBy;
  setFoldBy: (f: FoldBy) => void;
  /** The view now: the small or the folded pool. */
  view: View;
  mode: MapMode;
  setMode: (m: MapMode) => void;
  sel: string | null;
  select: (id: string | null) => void;
  /** Node ids that exist for a screen's local piece. */
  phone: boolean;
}

export const CtxC13 = createContext<Ctx | null>(null);

export function useC13(): Ctx {
  const c = useContext(CtxC13);
  if (!c) throw new Error('c13 context missing');
  return c;
}

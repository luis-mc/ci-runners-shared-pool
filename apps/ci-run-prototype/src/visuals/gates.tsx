// LOOK120: Gate Board's visual: "Where the jobs are" of its Overview (`layouts/gates/overview/GatesOverview` LiveView):
// the board with the seven gates as columns, the machine rack at its right with a cell per slot, and the one elbow that
// joins a pressed job to its machine; the route strip above names the pressed job. Each chip's ↗ opens its Job screen.
import { useState } from 'react';
import {
  LiveView,
  boardStrip,
} from '../../../../packages/ui/src/layouts/gates/overview/GatesOverview';
import type { LayoutVisual, VisualProps } from './types';

function GatesVisual({ data }: VisualProps) {
  const [sel, setSel] = useState<number | null>(null);
  const board = data.view?.board;
  if (!board) return null;
  return (
    <>
      {boardStrip(board, sel, () => setSel(null))}
      <LiveView data={data} board={board} sel={sel} onSelect={setSel} />
    </>
  );
}

export const visual: LayoutVisual = {
  name: 'Gates',
  path: 'gates',
  lead: 'Each job in the column of the gate it is at, the machine rack beside it. Press a job to light its route to its slot.',
  Component: GatesVisual,
};

// LOOK120: Gate Board's visual: "Where the jobs are" of its Overview (`layouts/gates/overview/GatesOverview` LiveView):
// the board with the seven gates as columns, the machine rack at its right with a cell per slot, and the one elbow that
// joins a pressed job to its machine; the route strip above names the pressed job. Each chip's ↗ opens its Job screen.
import { useState } from 'react';
import {
  LiveView,
  boardStrip,
} from './overview/GatesOverview';
import type { VisualProps } from '../visuals';

export function Visual({ data }: VisualProps) {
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


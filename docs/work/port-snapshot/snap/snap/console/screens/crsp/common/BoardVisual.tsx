// LOOK240: Bulletin's board (each repository a lane, its jobs as chips by step) as a picture view of every Theme. It
// draws the board data the visual page already hands every picture (`data.view.board`).
import { BulletinBoard } from '../../../../ui/layouts/bulletin/overview/Board';
import type { VisualProps } from '@snap/ui/visuals';

export function Visual({ data }: VisualProps) {
  return data.view?.board ? <BulletinBoard board={data.view.board} /> : null;
}

// LOOK264 (D458): the board (each repository a lane, its jobs as chips by step) as a picture view of Runs and Jobs in
// every layout. It draws the board lanes the console already hands every picture (`data.view.board`).
import type { VisualProps } from '../../visuals';
import { BulletinBoard } from './Board';

export function Visual({ data }: VisualProps) {
  return data.view?.board ? <BulletinBoard board={data.view.board} /> : null;
}

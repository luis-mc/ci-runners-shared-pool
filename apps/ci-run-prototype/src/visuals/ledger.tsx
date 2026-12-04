// LOOK120: the visual page of the ledger layout: no specialised picture exists in its layout folder, so the plainest fitting
// form is used (shared SlotRow and StepBoard, painted by the layout's CSS). Contract: `./types.ts`.
import { plainVisual } from './plain';

export const visual = plainVisual(
  "Ledger has no picture of its own: the receipt roll is the frame and the console lists, so this page shows the plain form, each machine's slots and the jobs by step.",
);

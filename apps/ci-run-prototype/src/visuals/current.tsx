// LOOK120: the visual page of the current layout: no specialised picture exists in its layout folder, so the plainest fitting
// form is used (shared SlotRow and StepBoard, painted by the layout's CSS). Contract: `./types.ts`.
import { plainVisual } from './plain';

export const visual = plainVisual(
  "Current (Terminal) has no picture of its own: its Overview is the step board, so this page shows the same plain form, each machine's slots and the jobs by step.",
);

// LOOK120: the visual page of the classic layout: no specialised picture exists in its layout folder, so the plainest fitting
// form is used (shared SlotRow and StepBoard, painted by the layout's CSS). Contract: `./types.ts`.
import { plainVisual } from './plain';

export const visual = plainVisual(
  "Classic has no picture of its own: its pages are the plain console lists and boards, so this page shows the plainest fitting form, each machine's slots and the jobs by step.",
);

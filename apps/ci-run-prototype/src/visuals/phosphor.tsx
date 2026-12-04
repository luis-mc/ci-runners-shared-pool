// LOOK120: the visual page of the phosphor layout (Pool > Steps). Phosphor has no page body of its own: it is a
// screen-glow skin over the console's shared parts, so the plainest fitting form is the right one here.
import { plainVisual } from './plain';

export const visual = plainVisual(
  'Phosphor has no template of its own, only a frame and a skin: the shared slot rows and step board are what its glow paints.',
);

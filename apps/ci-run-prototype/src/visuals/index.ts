// LOOK120: the visual page of each layout, by slug. One file per layout (`<slug>.tsx`, export `visual`).
import type { LayoutSlug } from '@crsp/ui';
import type { LayoutVisual } from './types';
import { visual as bulletin } from './bulletin';
import { visual as classic } from './classic';
import { visual as current } from './current';
import { visual as gates } from './gates';
import { visual as greenhouse } from './greenhouse';
import { visual as ledger } from './ledger';
import { visual as mission } from './mission';
import { visual as neon } from './neon';
import { visual as phosphor } from './phosphor';
import { visual as pixel } from './pixel';
import { visual as poolmap } from './poolmap';
import { visual as prompt } from './prompt';
import { visual as pulse } from './pulse';
import { visual as radar } from './radar';
import { visual as sheet } from './sheet';
import { visual as tree } from './tree';

export type { LayoutVisual, VisualProps } from './types';

export const VISUALS: Readonly<Record<LayoutSlug, LayoutVisual>> = {
  bulletin,
  classic,
  current,
  gates,
  greenhouse,
  ledger,
  mission,
  neon,
  phosphor,
  pixel,
  poolmap,
  prompt,
  pulse,
  radar,
  sheet,
  tree,
};

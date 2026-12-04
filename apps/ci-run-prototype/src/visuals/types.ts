// LOOK120: the contract of a layout's visual page (Pool > <visual name>). One file per layout, `visuals/<layout>.tsx`,
// exports `visual: LayoutVisual`; `visuals/index.ts` registers it by slug. A visual takes the props below only: the
// simulated pool at the current second (plain and in the console's shape) and the addresses of the Job, Run and
// Machine screens. It draws with @crsp/ui shared parts or the layout's own parts, never hand-made CSS.
import type { ComponentType } from 'react';
import type { OverviewScreenData } from '@crsp/ui';
import type { SimPool } from '../pool';

export interface VisualProps {
  /** The pool at this second: machines with their slots, and the jobs that run, wait or finished (last 15 min). */
  pool: SimPool;
  /** The same pool as the console hands a layout's Overview and Pool templates (`data.view.board`, `machineCards`, `timeline`). */
  data: OverviewScreenData;
  /** Where each node leads: the Job, Run and Machine screens of the prototype. */
  jobPath: (id: number) => string;
  runPath: (id: number) => string;
  machinePath: (id: string) => string;
}

export interface LayoutVisual {
  /** The tab name under Pool, and the page title: "Radar", "Pool map", "Gates". */
  name: string;
  /** The last part of the address: `/pool/<path>`. */
  path: string;
  /** One line under the title: what the picture shows. */
  lead: string;
  /** Set when the layout has no visual of its own and this is the plainest fitting form: why. */
  plain?: string | undefined;
  Component: ComponentType<VisualProps>;
}

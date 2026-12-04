// CRSP508: the run route as a layout template reads it. The console draws the run's head, facts, graph, timeline and
// jobs table as slots; the template adds the step board of the run's jobs between the head and the rest.
import type { ReactNode } from 'react';
import type { ScreenMachine } from '../registry';
import type { RouteTemplateProps } from './template';

/** One job of the run, as the board shows it. */
export interface RunScreenJob {
  readonly id: number;
  readonly name: string;
  /** `queued`, `running` or `done`. */
  readonly state: 'queued' | 'running' | 'done';
  /** The result of a finished job. */
  readonly result?: string | undefined;
  readonly waitReason?: string | undefined;
  /** What the job is doing now, one line. */
  readonly update: string;
  /** The machine the job is placed on, when it is (LOOK96: the Gate Board rack). */
  readonly machineId?: string | undefined;
}

/** What the console's run screen reads, when it has arrived. */
export interface RunScreenData {
  readonly id: number;
  readonly repository: string;
  readonly jobs: readonly RunScreenJob[];
  /** The pool's machines, read only for a layout that draws the rack beside the board (LOOK96); undefined until loaded. */
  readonly machines?: readonly ScreenMachine[] | undefined;
}

/** The console's own run parts, drawn by the console with its data. */
export interface RunSlots {
  /** The title and the state of the run. */
  readonly head?: ReactNode;
  /** The state of the run alone (status and attempts), for a layout that draws its own title; `head` holds the title too. */
  readonly state?: ReactNode;
  /** The run's facts, graph, savings, timeline and jobs table. */
  readonly details?: ReactNode;
}

export type RunTemplateProps = RouteTemplateProps<RunScreenData, RunSlots>;

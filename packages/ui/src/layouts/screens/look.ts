// CRSP508: the look route (Settings, Look) as a layout template reads it.
import type { ReactNode } from 'react';
import type { RouteTemplateProps } from './template';

/** What the console's look screen reads. */
export interface LookScreenData {
  readonly layout: string;
  readonly theme: string;
  readonly mode: 'system' | 'dark' | 'light';
  readonly textSize: number;
  readonly graphs: 'blocks' | 'dots';
}

/** The console's own look parts, drawn by the console with its data. */
export interface LookSlots {
  /** The shared Look part: layout cards, themes, graphs, text size and mode, each saved at once. */
  readonly page?: ReactNode;
}

export type LookTemplateProps = RouteTemplateProps<LookScreenData, LookSlots>;

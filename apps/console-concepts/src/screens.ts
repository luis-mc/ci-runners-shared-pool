// The six screens every concept renders (LOOK76), as route ids and paths, and the props a concept receives.
import type { DemoData, Ui, WizardStateId } from './data.ts';

export const SCREEN_IDS = [
  'overview',
  'machines',
  'machine',
  'jobs',
  'repositories',
  'add-machine',
] as const;

export type ScreenId = (typeof SCREEN_IDS)[number];

export interface ScreenInfo {
  id: ScreenId;
  /** The last segment of the route: `/c/NN/<path>`. */
  path: string;
  /** The key that opens it in the review shell (1 to 6). */
  key: string;
}

export const SCREENS: readonly ScreenInfo[] = SCREEN_IDS.map((id, i) => ({
  id,
  path: id,
  key: String(i + 1),
}));

export const isScreenId = (v: string | undefined): v is ScreenId =>
  SCREEN_IDS.some((id) => id === v);

export type Mode = 'dark' | 'light';

/** What a concept receives. It renders `screen` from `data` and `ui`; it holds no words of its own. */
export interface ConceptProps {
  data: DemoData;
  ui: Ui;
  /** The screen to render now. */
  screen: ScreenId;
  /** The six screens, in order. */
  screens: readonly ScreenInfo[];
  /** Go to a screen of this concept. */
  go: (screen: ScreenId) => void;
  /** The address of a screen of this concept, for a real link: `<Link to={href('jobs')}>`. */
  href: (screen: ScreenId) => string;
  /** The state of the Add a machine wizard to show (`?state=` in the address). Other screens ignore it. */
  wizardState: WizardStateId;
  /** The address of the Add a machine screen in a state. */
  wizardHref: (state: WizardStateId) => string;
  /** The theme mode now. The tokens change by themselves; this is for a concept that needs to know. */
  mode: Mode;
}

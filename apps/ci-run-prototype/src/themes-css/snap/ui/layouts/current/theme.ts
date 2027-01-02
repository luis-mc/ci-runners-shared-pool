// The default theme of the Terminal layout (`current-default`, CRSP475): Terminal Dracula, colours only. The values
// are the Dracula palette of the Terminal theme (`themeData.ts`), the one source the token CSS is built from, so
// the layout and the theme list never drift. `onok`, `onwaiting`, `onproblem` and `onnote` are the text on a solid
// state fill (4.5:1, UX-104).
import { TERMINAL, TERMINAL_LIGHT, type Palette } from '../../themeData';
import { CURRENT_THEME_ID } from './themeId';

export interface LayoutTheme {
  /** `<slug>-default`: the id the server accepts. */
  readonly id: string;
  /** What the picker calls it. */
  readonly name: string;
  /** The `THEME_CHOICES` id that carries its colours in the token CSS. */
  readonly themeId: string;
  readonly dark: Palette;
  readonly light: Palette;
}

export const CURRENT_DEFAULT_THEME: LayoutTheme = {
  id: 'current-default',
  name: 'Terminal (Default)',
  themeId: CURRENT_THEME_ID,
  dark: TERMINAL.dracula,
  light: TERMINAL_LIGHT.dracula,
};

// The layouts of the console (CRSP467): the registry, the look a record resolves to, the context the app frame
// reads its layout from, and the page-root attributes. Layout CSS lives only in this folder.
import { createContext, createElement, useContext, type ReactNode } from 'react';
import { isMachineScheme } from '../themes';
import { LAYOUTS, TERMINAL_LAYOUT, type LayoutInfo, type Look } from './registry';

export * from './registry';
export {
  MenuPlacementContext,
  useMenuPlacement,
  type MenuPlacement,
} from './menuPlacement';
export { TimelineFormContext, useTimelineForm, type TimelineForm } from './timelineForm';
export {
  MachineCardFormContext,
  useMachineCardForm,
  type MachineCardForm,
} from './machineCard';
export {
  MachineListFormContext,
  useMachineListForm,
  type MachineListForm,
} from './machineList';
export { StateStripContext, useStateStrip } from './stateStrip';

/** The layout the app frame mounts. Without a provider it is Terminal, the default (D150). */
const LayoutContext = createContext<LayoutInfo>(TERMINAL_LAYOUT);

export function LayoutProvider({
  layout,
  children,
}: {
  layout: LayoutInfo;
  children: ReactNode;
}) {
  return createElement(LayoutContext.Provider, { value: layout }, children);
}

/** The chosen layout (the window is the same for every layout, D442: `Frame`). */
export function useLayout(): LayoutInfo {
  return useContext(LayoutContext);
}

/** Every root class the registered layouts use, so a swap removes the old one and no other class. */
function rootClasses(layouts: readonly LayoutInfo[]): string[] {
  return layouts.map((l) => l.rootClass);
}

/**
 * Puts the layout on the page root: its root class (the one scope of its CSS) and `data-layout`. The mode is
 * mirrored in `data-mode` (`system` while no `data-theme` is set). The theme attributes (`data-theme-id`,
 * `data-theme-name`, `data-pal`) stay with `applyThemeName` and `applyPalette`.
 */
export function applyLayoutRoot(
  layout: LayoutInfo,
  root: HTMLElement = document.documentElement,
  layouts: readonly LayoutInfo[] = LAYOUTS,
): void {
  for (const c of rootClasses(layouts))
    if (c !== layout.rootClass) root.classList.remove(c);
  root.classList.add(layout.rootClass);
  root.setAttribute('data-layout', layout.slug);
  root.setAttribute('data-mode', root.getAttribute('data-theme') ?? 'system');
}

/** Applies a whole resolved look to the page root: layout, theme id, mode (`data-theme` follows it) and graphs. */
export function applyLookRoot(
  look: Look,
  root: HTMLElement = document.documentElement,
  layouts: readonly LayoutInfo[] = LAYOUTS,
): void {
  if (look.mode === 'system') root.removeAttribute('data-theme');
  else root.setAttribute('data-theme', look.mode);
  applyLayoutRoot(look.layout, root, layouts);
  root.setAttribute('data-theme-id', look.themeId);
  // The scheme's attributes (LOOK265, D459; copied from the prototype's `applyThemeRoot`): `terminal-*` is name
  // terminal plus its palette (green sets none); a layout palette `<slug>-default` paints through `data-theme-id`
  // alone over Terminal's base; any other id is its own name.
  if (look.themeId.startsWith('terminal-')) {
    root.setAttribute('data-theme-name', 'terminal');
    const pal = look.themeId.slice('terminal-'.length);
    if (pal === 'green') root.removeAttribute('data-pal');
    else root.setAttribute('data-pal', pal);
  } else if (isMachineScheme(look.themeId) || look.themeId.endsWith('-default')) {
    // An 80s machine (LOOK359) paints through `data-theme-id` alone (eighties.tokens.css), dark only, over Terminal's base.
    root.setAttribute('data-theme-name', 'terminal');
    root.removeAttribute('data-pal');
  } else {
    root.setAttribute('data-theme-name', look.themeId);
    root.removeAttribute('data-pal');
  }
  root.setAttribute('data-mode', look.mode);
  root.setAttribute('data-crt', look.crt);
  if (look.graphs === 'dots') root.setAttribute('data-graphs', 'dotted');
  else root.removeAttribute('data-graphs');
}

// CRSP509: the one seam a layout needs to stand the area menu where its prototype has it. A layout's Frame provides
// `rail`; the shared `TopMenu` and the console's area menu read it. Without a provider nothing changes (Terminal and
// every other layout keep the menu the page asks for).
import { createContext, useContext } from 'react';

export type MenuPlacement = 'top' | 'rail';

/** The menu placement a layout asks of every menu in its frame; `undefined` leaves the page's own choice. */
export const MenuPlacementContext = createContext<MenuPlacement | undefined>(undefined);

/** The placement the layout asks for, or `undefined` when the layout leaves it to the page. */
export function useMenuPlacement(): MenuPlacement | undefined {
  return useContext(MenuPlacementContext);
}

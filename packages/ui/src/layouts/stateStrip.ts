// CRSP509: the seam a layout needs to show the state strip (component 106) above a list, as its prototype does. A
// layout's Frame provides `true`; the page then passes the strip to the list. Without a provider nothing changes
// (Terminal and every other layout keep the list they had).
import { createContext, useContext } from 'react';

export const StateStripContext = createContext(false);

/** Whether the layout shows a state strip above a list. */
export function useStateStrip(): boolean {
  return useContext(StateStripContext);
}

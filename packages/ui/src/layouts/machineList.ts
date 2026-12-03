// CRSP576: the seam a layout needs to draw the Machines list the way its prototype does. A layout's Frame provides the
// form; the page reads it and passes more data to the same shared parts. Without a provider nothing changes (Terminal
// and every other layout keep the list they had).
import { createContext, useContext } from 'react';

/** `actions`: the pool size of a machine is a column of the table, with its Change button on the row; no card grid. */
export type MachineListForm = 'actions';

export const MachineListFormContext = createContext<MachineListForm | undefined>(
  undefined,
);

/** The Machines list form the layout asks for, or `undefined` when the layout leaves it to the page. */
export function useMachineListForm(): MachineListForm | undefined {
  return useContext(MachineListFormContext);
}

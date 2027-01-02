// CRSP509: the seam a layout needs to draw an Overview machine card the way its prototype does. A layout's Frame
// provides the form; the page reads it and passes more data to the same shared parts. Without a provider nothing
// changes (Terminal and every other layout keep the card they had).
import { createContext, useContext } from 'react';

/** `unit`: every machine says its state, its load against the budget with a tick, CPU, Memory and one cell per slot. */
export type MachineCardForm = 'unit' | 'terminal';
/** `terminal` (LOOK93): the Terminal card of the prototype: CPU and Memory as segment meters with their words after
 * them, the job names, the link; the state word only when the machine is not simply taking jobs. */

export const MachineCardFormContext = createContext<MachineCardForm | undefined>(
  undefined,
);

/** The machine card form the layout asks for, or `undefined` when the layout leaves it to the page. */
export function useMachineCardForm(): MachineCardForm | undefined {
  return useContext(MachineCardFormContext);
}

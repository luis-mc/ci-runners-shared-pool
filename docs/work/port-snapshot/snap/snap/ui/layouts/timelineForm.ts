// CRSP509: the seam a layout needs to draw the slot Timeline (component 77) in the form its prototype has. A layout's
// Frame provides the form; the shared `Timeline` reads it when the page asks for no form of its own. Without a
// provider nothing changes (Terminal and every other layout keep the scrolling chart).
import { createContext, useContext } from 'react';

/** `lanes`: the whole loaded window fits the width, one block of thin slot lines per machine (Mission Control). */
export type TimelineForm = 'lanes';

export const TimelineFormContext = createContext<TimelineForm | undefined>(undefined);

/** The Timeline form the layout asks for, or `undefined` when the layout leaves it to the page. */
export function useTimelineForm(): TimelineForm | undefined {
  return useContext(TimelineFormContext);
}

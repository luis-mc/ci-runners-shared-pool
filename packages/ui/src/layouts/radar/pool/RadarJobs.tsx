// The Radar arrangement of Pool > Jobs (CRSP508, D162: ported from the approved review prototype, not redesigned).
// The seven gates in a strip (how many jobs wait at each, and why), then the list of jobs with its state counts,
// search and filters, then the export. The list is the console's own part, drawn by the console as a slot.
import { useMemo } from 'react';
import type { JobsTemplateProps } from '../../registry';
import { buildOrbit } from '../orbitData';
import { GateStrip } from '../Workspace';

export function RadarJobs({ data, slots }: JobsTemplateProps) {
  const overview = data?.overview;
  const model = useMemo(() => (overview ? buildOrbit(overview) : undefined), [overview]);
  return (
    <>
      {model ? <GateStrip model={model} gate={null} onGate={noGate} /> : null}
      <div className="rdr-sections">{slots.list}</div>
      {slots.actions}
    </>
  );
}

/** The strip only reads here: a gate does not filter the list (the prototype's strip does not either). */
function noGate(): void {
  // nothing to do
}

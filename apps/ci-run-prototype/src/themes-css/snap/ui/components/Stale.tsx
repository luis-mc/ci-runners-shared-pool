// A stale result: the last answer kept on screen, dimmed, until the new one arrives (LOOK-doctor-checking, UX-35). The words
// that say it is old sit next to it; dimming alone never says it (UX-58).
import type { ReactNode } from 'react';

export function Stale({ on, children }: { on: boolean; children: ReactNode }) {
  return (
    <div className="ds-stale" data-stale={on || undefined}>
      {children}
    </div>
  );
}

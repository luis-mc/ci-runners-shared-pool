// A stale result: the last answer kept on screen, dimmed, until the new one arrives (LOOK492, UX-35). The words that say it
// is old sit next to it; dimming alone never says it (UX-58). With a `label` the box is a named region, so a screen reader
// finds the list the dimmed answer belongs to (the To fix tab, a Checks tab).
import type { ReactNode } from 'react';

export function Stale({
  on,
  label,
  children,
}: {
  on: boolean;
  label?: string | undefined;
  children: ReactNode;
}) {
  return (
    <div
      className="ds-stale"
      data-stale={on || undefined}
      role={label ? 'region' : undefined}
      aria-label={label}
    >
      {children}
    </div>
  );
}

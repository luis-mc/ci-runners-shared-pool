// Component 116: pane columns (LOOK127; amends component 72). Panes or groups side by side as wide as they fit, one
// above the other on a phone: `two` fills columns of at least 26 rem, `three` of at least 17 rem. A column may shrink
// to nothing and never pushes the page wider.
import type { ReactNode } from 'react';

export function PaneColumns({
  children,
  columns = 2,
  align,
}: {
  children: ReactNode;
  /** The most columns on a wide screen. */
  columns?: 2 | 3 | undefined;
  /** `start`: panes of different heights keep their own height (no empty space under the short ones; LOOK311). */
  align?: 'start' | undefined;
}) {
  return (
    <div
      className="ds-pane-columns"
      data-columns={columns}
      data-align={align}
      data-layout-group
    >
      {children}
    </div>
  );
}

// The shared icon set (component 33, "The icon set: one set"). Line icons on a 24 grid drawn in the text colour, so
// they follow the theme. An icon is decoration: the word beside it carries the meaning (UX-26), so it is hidden from
// speech. LOOK224 (D367): the first icons are the areas of the phone tab bar (component 2) and its More slot.
import type { ReactNode } from 'react';

const PATHS = {
  /** The product's overview, the first area. */
  home: <path d="M3 11l9-7 9 7M5 9.5V20h5v-6h4v6h5V9.5" />,
  /** The shared pool: stacked layers. */
  pool: <path d="M12 3l9 5-9 5-9-5 9-5zM3 12.5l9 5 9-5M3 17l9 5 9-5" />,
  /** Setting things up: three sliders. */
  setup: (
    <>
      <path d="M4 6h16M4 12h16M4 18h16" />
      <circle cx="15" cy="6" r="2.25" className="ds-icon__knob" />
      <circle cx="8" cy="12" r="2.25" className="ds-icon__knob" />
      <circle cx="16" cy="18" r="2.25" className="ds-icon__knob" />
    </>
  ),
  /** A check-up: a pulse line. */
  doctor: <path d="M3 12h4l2.5-6 5 12 2.5-6h4" />,
  /** Numbers over time: three bars. */
  analytics: <path d="M5 20v-8M12 20V5M19 20v-11M3 20h18" />,
  /** More places: three dots. */
  more: (
    <>
      <circle cx="5" cy="12" r="1.6" fill="currentColor" />
      <circle cx="12" cy="12" r="1.6" fill="currentColor" />
      <circle cx="19" cy="12" r="1.6" fill="currentColor" />
    </>
  ),
  /** The signed-in person (the account button of the top bar). */
  person: (
    <>
      <circle cx="12" cy="8" r="3.5" />
      <path d="M5 20c0-3.9 3.1-7 7-7s7 3.1 7 7" />
    </>
  ),
  /** An item with no icon of its own. */
  dot: <circle cx="12" cy="12" r="3.5" />,
} satisfies Record<string, ReactNode>;

export type IconName = keyof typeof PATHS;

export const ICON_NAMES = Object.keys(PATHS) as readonly IconName[];

/** One icon of the set, hidden from speech; `size="nav"` is the larger size of the phone tab bar. */
export function Icon({ name, size }: { name: IconName; size?: 'nav' | undefined }) {
  return (
    <svg
      className="ds-icon"
      data-icon={name}
      data-size={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {PATHS[name]}
    </svg>
  );
}

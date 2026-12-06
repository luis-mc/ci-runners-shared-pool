// The nav item of the Now area and its pages (the tabs of `poolTabs`). One module per area (LOOK129). The visual page
// takes the name and address of the active layout (Q-N4), so the pages are a function of the layout.
import type { NavItem } from '@crsp/ui';
import { VISUALS } from '@crsp/ui/visuals';

type Slug = keyof typeof VISUALS;

export const poolArea: NavItem = { to: '/pool', label: 'Now' };

/** The pages of the area: Now, History, the layout's visual and Machines. */
export function poolPages(slug: Slug): NonNullable<NavItem['pages']> {
  const visual = VISUALS[slug];
  return [
    { to: '/pool/now', label: 'Now' },
    { to: '/pool/history', label: 'History' },
    { to: `/pool/${visual.path}`, label: visual.name },
    { to: '/pool/machines', label: 'Machines' },
  ];
}

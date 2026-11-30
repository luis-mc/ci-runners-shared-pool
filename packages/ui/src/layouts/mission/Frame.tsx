// The Mission Control layout's window (slug `mission`, CRSP483): a control room. The areas stand in a rail of numbered
// keys at the left with the sub-pages of the current area under it (the shared rail menu, D161); the banner slot is the
// status sentence across the top of the page (the Needs-you list); the key hints are the legend at the foot. Every part
// is shared; the look is `mission.css` under `layout-mission`. The page passes data and nodes only.
import { cloneElement, isValidElement, type ReactNode } from 'react';
import { Frame, TopMenu, type FrameProps } from '../../components/Shell';

/** The menu of this layout is always the rail: a `TopMenu` the page passes as `top` is asked to stand as a rail. */
function asRail(menu: ReactNode): ReactNode {
  if (isValidElement<{ placement?: string }>(menu) && menu.type === TopMenu)
    return cloneElement(menu, { placement: 'rail' });
  return menu;
}

export function MissionFrame({ menu, menuPlacement: _ignored, ...props }: FrameProps) {
  return <Frame {...props} menu={asRail(menu)} menuPlacement="rail" />;
}

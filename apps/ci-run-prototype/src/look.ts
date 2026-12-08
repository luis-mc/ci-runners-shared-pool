// LOOK120: which layout the prototype draws in. `?layout=<slug>` picks it (default Radar) and `?mode=light` the light
// side; the choice is kept for the tab (session storage), so a link inside the prototype keeps the layout. The look is
// put on the page root the way the console does (`applyLookRoot` plus the theme name): the layout's root class and its
// own default theme, from the registry.
import {
  applyLookRoot,
  isLayoutSlug,
  isTerminalChoice,
  resolveLook,
  terminalChoicePalette,
  type LayoutInfo,
  type LayoutSlug,
} from '@crsp/ui';

const KEY = 'p.look120';

function chosen(): { layout: LayoutSlug; mode: 'dark' | 'light' } {
  const q = new URLSearchParams(window.location.search);
  let saved: { layout?: string; mode?: string } = {};
  try {
    saved = JSON.parse(window.sessionStorage.getItem(KEY) ?? '{}') as typeof saved;
  } catch {
    saved = {};
  }
  const wanted = q.get('layout') ?? saved.layout;
  const layout: LayoutSlug = isLayoutSlug(wanted) ? wanted : 'radar';
  const m = q.get('mode') ?? saved.mode;
  const mode = m === 'light' ? 'light' : 'dark';
  try {
    window.sessionStorage.setItem(KEY, JSON.stringify({ layout, mode }));
  } catch {
    /* a private window: the query string still works */
  }
  return { layout, mode };
}

/** Resolves and applies the look; returns the layout to mount. */
export function applyChosenLook(): LayoutInfo {
  const { layout, mode } = chosen();
  const look = resolveLook({ layout, mode });
  const root = document.documentElement;
  applyLookRoot(look, root);
  const id = look.themeId;
  if (isTerminalChoice(id)) {
    root.setAttribute('data-theme-name', 'terminal');
    const pal = terminalChoicePalette(id);
    if (pal === 'green') root.removeAttribute('data-pal');
    else root.setAttribute('data-pal', pal);
  } else {
    root.setAttribute('data-theme-name', id);
    root.removeAttribute('data-pal');
  }
  return look.layout;
}

/** What a lazy layout entry carries at run time (`lazyLayout` in @crsp/ui): its chunk loader, kept on the entry. */
type LazyEntry = LayoutInfo & {
  readonly load?: () => Promise<{
    readonly Frame: LayoutInfo['Frame'];
    readonly screens?: LayoutInfo['screens'];
  }>;
};

/**
 * LOOK231 (D387): the layout with its chunk already loaded. A lazy layout draws Terminal's frame around the page until
 * its chunk arrives, then swaps to its own frame, and that swap mounts the routed page a second time (~0.5 s after the
 * load; a press in that gap is lost and the Add repository wizard resets). Waiting for the chunk before the first render
 * gives the real Frame and its screens at once, so the routed page mounts once.
 */
export async function loadedLayout(info: LayoutInfo): Promise<LayoutInfo> {
  const parts = await (info as LazyEntry).load?.();
  if (!parts) return info;
  return {
    ...info,
    Frame: parts.Frame,
    ...(parts.screens ? { screens: parts.screens } : {}),
  };
}

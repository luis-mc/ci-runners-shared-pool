// The site's script (website R6.2): it hydrates the page the build wrote, so the tabs, pickers, theme switch and Copy buttons
// work. Every page is complete without it. The Download page carries its release data as a JSON block in the page.
import { hydrateRoot } from 'react-dom/client';
import '@crsp/ui/ui.css';
import { App } from './c06/index.tsx';
import { routeOf } from './c06/router.tsx';
import type { ReleaseData } from './lib/release.ts';

const data = document.getElementById('crsp-release');
const release = (data ? JSON.parse(data.textContent ?? '{}') : {}) as ReleaseData;
const root = document.getElementById('root');
if (root)
  hydrateRoot(root, <App route={routeOf(window.location.pathname)} release={release} />);

// A bar's size arrives as `data-style` (the page's policy refuses a style attribute). Setting it through the style object is
// allowed, and the elements stay the same ones, so hydration keeps them.
for (const el of document.querySelectorAll<HTMLElement>('[data-style]')) {
  el.style.cssText = el.dataset['style'] ?? '';
}

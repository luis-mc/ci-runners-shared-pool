// OPS131 (F5): the one page-ready signal. The page says when its first load has ended, so a test (or any script)
// waits on the page's state and not on the network or on time.
//
//   <html data-page-ready="true">   nothing on the page is loading: every first load has ended (data, failed words or
//                                   empty words are drawn) and no loading part is shown
//   <html data-page-ready="false">  a first load is still running (a `useLoad` with no answer yet) or a loading part
//                                   (`[data-state="loading"]`, the shared Loading part) is on the page
//
// The value is written in a microtask after the commit that changed it, so a reader never sees a half-drawn commit.
// A reload that keeps the data on screen (UX-35) does not flip it back. The e2e guide (docs/guides/e2e-testing.md)
// names the signal; the shared `settle()` in e2e/tests/web-console/ux-guards.ts waits for it.
import { useLayoutEffect } from 'react';

const ATTRIBUTE = 'data-page-ready';
const LOADING_PART = '[data-state="loading"]';

let busy = 0;
let queued = false;

function write(): void {
  queued = false;
  if (typeof document === 'undefined') return;
  const ready = busy === 0 && document.querySelector(LOADING_PART) === null;
  const next = ready ? 'true' : 'false';
  const root = document.documentElement;
  if (root.getAttribute(ATTRIBUTE) !== next) root.setAttribute(ATTRIBUTE, next);
}

function schedule(): void {
  if (queued) return;
  queued = true;
  queueMicrotask(write);
}

/** Starts the signal: `false` until the first commit has been drawn, then follows the page. Call once at start. */
export function installPageReady(): void {
  if (typeof document === 'undefined') return;
  document.documentElement.setAttribute(ATTRIBUTE, 'false');
  new MutationObserver(schedule).observe(document.documentElement, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ['data-state'],
  });
  schedule();
}

/** While `active`, the page is not ready. A load with no answer yet says so; the layout effect runs in its own commit. */
export function usePageBusy(active: boolean): void {
  useLayoutEffect(() => {
    if (!active) return undefined;
    busy += 1;
    schedule();
    return () => {
      busy -= 1;
      schedule();
    };
  }, [active]);
}

// The version this page was built for, and the one-time reloads that keep an old tab from fetching a file the new build no longer has (CRSP723).
declare const __CRSP_VERSION__: string | undefined;

/** The version stamped in at build time; '' in dev and tests, where no change can be told. */
export const BUILD_VERSION: string =
  typeof __CRSP_VERSION__ === 'string' ? __CRSP_VERSION__ : '';

const VERSION_RELOAD_ITEM = 'crsp-version-reload';

/** The words of the notice and of the fault page after a reload that did not help (content.md, Restart and new build words). */
export const UPDATED_WORDS = {
  notice: (v: string) => `crsp was updated to v${v}. Refresh to use it.`,
  faultWhat: 'crsp was updated.',
  faultWhy: 'Refresh the page to use the new version.',
  button: 'Refresh',
} as const;

/** True when the service runs a version other than the one this page was built for. Unknown on either side is no change. */
export function versionChanged(running: string | undefined, built: string): boolean {
  return !!running && !!built && running !== built;
}

/**
 * Whether a route change should reload the page to the new build: only once per running version, so a build
 * whose stamp can never match the service (a hand-made build) does not reload on every move.
 */
export function reloadForVersionOnce(running: string): boolean {
  try {
    if (window.sessionStorage.getItem(VERSION_RELOAD_ITEM) === running) return false;
    window.sessionStorage.setItem(VERSION_RELOAD_ITEM, running);
  } catch {
    return false;
  }
  return true;
}

// LOOK449 (D-owner recording 07:41): a run or job page is open only through `also` (it is under Timeline). It keeps lit the page of
// the area the person came from (Board, History, Repositories) and Timeline when there is none. The tab state lives here, not in
// Shell.tsx (LOOK465 owns it), and AreaTabs.litPage asks for it.
interface Page {
  to: string;
  label: string;
  also?: readonly string[] | undefined;
}

let came: string | undefined;

/** The page of the area the address is directly at: remembered as the page to keep lit on a run or job page. */
export function rememberCameFrom(to: string): void {
  came = to;
}

/** The page the person came from, when the area still has it. */
export function cameFromPage(pages: readonly Page[]): Page | undefined {
  return came === undefined ? undefined : pages.find((p) => p.to === came);
}

/** Forgets the page (a new session of the shell, a test). */
export function forgetCameFrom(): void {
  came = undefined;
}

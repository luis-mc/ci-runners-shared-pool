// The controller names a console address in each Doctor fix (Fix.link) and in each notice. Since CRSP731 it sends the
// address of the screen today (apps/controller/internal/consolepath), so most links pass through as they are. A finding
// saved before that release, or a notice already sent, may still name an address from before the CRSP port (RELEASE-129).
// This one table turns such an address into the address of its screen today. A bookmark or a saved link opens the same
// table: `screens/crsp/common/OldAddress.tsx` redirects every old address to the page that replaced it (CRSP773, owner
// decision D432). An address it does not know is used as it is. This file is the only source file that may name an old
// address (the guard in oldPaths.test.ts allows it).
const BEFORE = '(?:\\/setup(?:\\/pool)?|\\/pool)?';
const OLD_TO_NEW: readonly (readonly [RegExp, string])[] = [
  // Setup moved under /pool: Repositories, Pool configuration, Machines and Runners; the shared services are tabs of Pool configuration.
  [new RegExp(`^${BEFORE}\\/machines\\/`), '/pool/machines/'],
  [new RegExp(`^${BEFORE}\\/machines(?=[?#]|$)`), '/pool/machines'],
  [/^\/setup\/pool(?=[?#]|$)/, '/pool/configuration'],
  [new RegExp(`^${BEFORE}\\/runners\\/`), '/pool/runners/'],
  [new RegExp(`^${BEFORE}\\/runners(?=[?#]|$)`), '/pool/runners'],
  [/^\/setup\/shared(?=[/?#]|$)[^?#]*/, '/pool/configuration'],
  [/^\/setup\/(?:images|caches)(?=[/?#]|$)[^?#]*/, '/pool/configuration/images'],
  [/^\/(?:setup\/images|images|caches)(?=[/?#]|$)[^?#]*/, '/pool/configuration/images'],
  [/^\/(?:setup|pool)\/sizes?(?=[/?#]|$)/, '/pool/configuration/sizes'],
  [/^\/setup\/pool\/sizes(?=[/?#]|$)/, '/pool/configuration/sizes'],
  // A repository by its number (Doctor before CRSP731) has no page by number: the list.
  [/^\/repositories\/\d+(?=[?#]|$)/, '/pool/repositories'],
  [/^\/setup\/(?:repos|repositories)(?=[/?#]|$)/, '/pool/repositories'],
  // The reporting pages moved out of Pool > Now (a run keeps its address; the old job and history pages are gone, LOOK350).
  [/^\/pool\/now\/runs\//, '/runs/'],
  [/^\/pool\/now(?=[/?#]|$)[^?#]*/, '/'],
  // The old Insights tab of Pool, the old Shared Pool page and the old Images tab.
  [/^\/pool\/insights(?=[/?#]|$)[^?#]*/, '/analytics/insights'],
  [/^\/shared-pool(?=[/?#]|$)[^?#]*/, '/'],
  [/^\/pool\/images(?=[/?#]|$)[^?#]*/, '/pool/configuration/images'],
];

/** The address of a screen for a link the controller sent. */
export function consoleAddress(link: string): string {
  for (const [from, to] of OLD_TO_NEW) if (from.test(link)) return link.replace(from, to);
  return link;
}

/** Where the Open link of a problem goes: the fix link of the finding, else the Setup page of its area. */
const AREA_PAGE: Record<string, string> = {
  machine: '/pool/machines',
  backend: '/pool/configuration',
  runner: '/pool/runners',
  github: '/pool/configuration/github',
  repo: '/pool/repositories',
  workflow: '/pool/repositories',
  controller: '/settings',
};

export function openTarget(f: {
  check: string;
  fix: { text?: string | undefined; link?: string | undefined };
}): string {
  if (f.fix.link?.startsWith('/')) return consoleAddress(f.fix.link);
  return AREA_PAGE[f.check.split('.')[0] ?? ''] ?? '/doctor';
}

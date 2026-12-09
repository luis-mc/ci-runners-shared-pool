// The controller names a console address in each Doctor fix (Fix.link) and in each notice. Since CRSP731 it sends the
// address of the screen today (apps/controller/internal/consolepath), so most links pass through as they are. A finding
// saved before that release, or a notice already sent, may still name an address from before the CRSP port (RELEASE-129).
// This one table turns such an address into the address of its screen today. A bookmark or a saved link opens the same
// table: `screens/crsp/common/OldAddress.tsx` redirects every old address to the page that replaced it (CRSP773, owner
// decision D432). An address it does not know is used as it is. This file is the only source file that may name an old
// address (the guard in oldPaths.test.ts allows it).
const BEFORE = '(?:\\/setup(?:\\/pool)?|\\/pool)?';
const OLD_TO_NEW: readonly (readonly [RegExp, string])[] = [
  // Setup moved under /pool: Repositories, Pool configuration, Machines, Runners and Shared services.
  [new RegExp(`^${BEFORE}\\/machines\\/`), '/pool/machines/'],
  [new RegExp(`^${BEFORE}\\/machines(?=[?#]|$)`), '/pool/machines'],
  [/^\/setup\/pool(?=[?#]|$)/, '/pool/configuration'],
  [new RegExp(`^${BEFORE}\\/runners\\/`), '/pool/runners/'],
  [new RegExp(`^${BEFORE}\\/runners(?=[?#]|$)`), '/pool/runners'],
  [/^\/setup\/(?:shared|images|caches)(?=[/?#]|$)[^?#]*/, '/pool/shared'],
  [/^\/(?:setup\/images|images|caches)(?=[/?#]|$)[^?#]*/, '/pool/shared'],
  [/^\/(?:setup|pool)\/sizes?(?=[/?#]|$)/, '/pool/configuration/sizes'],
  [/^\/setup\/pool\/sizes(?=[/?#]|$)/, '/pool/configuration/sizes'],
  // A repository by its number (Doctor before CRSP731) has no page by number: the list.
  [/^\/repositories\/\d+(?=[?#]|$)/, '/pool/repositories'],
  [/^\/setup\/(?:repos|repositories)(?=[/?#]|$)/, '/pool/repositories'],
  // The reporting pages moved out of Pool > Now and History.
  [/^\/pool\/now\/runs\//, '/runs/'],
  [/^\/pool\/now\/jobs\//, '/jobs/'],
  [/^\/jobs\/run\//, '/runs/'],
  [/^\/pool\/history(?=[?#]|$)/, '/runs/history'],
  [/^\/pool\/jobs(?=[/?#]|$)/, '/jobs'],
  [/^\/pool\/runs(?=[/?#]|$)/, '/runs'],
  [/^\/pool\/now(?=[/?#]|$)[^?#]*/, '/overview'],
  // The old Live, Queue and Insights tabs of Pool, the old Shared Pool page and the old Images tab.
  [/^\/pool\/live(?=[/?#]|$)[^?#]*/, '/overview'],
  [/^\/pool\/queue(?=[/?#]|$)[^?#]*/, '/analytics/queue'],
  [/^\/pool\/insights(?=[/?#]|$)[^?#]*/, '/analytics/insights'],
  [/^\/shared-pool(?=[/?#]|$)[^?#]*/, '/overview'],
  [/^\/pool\/images(?=[/?#]|$)[^?#]*/, '/pool/shared'],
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
  github: '/pool/shared',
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

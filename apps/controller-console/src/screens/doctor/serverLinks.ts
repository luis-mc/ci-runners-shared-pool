// The controller names a console address in each Doctor fix (Fix.link). Some of them still use the addresses from
// before LOOK56. The console has no redirects (owner decision), so this one table turns such an address into the
// address of its screen today. An address it does not know is used as it is. This file is the only source file that
// may name an old address (the guard in oldPaths.test.ts allows it).
const OLD_TO_NEW: readonly (readonly [RegExp, string])[] = [
  [/^\/pool\/(machines|runners|images|size)(?=[/?#]|$)/, '/setup/$1'],
  [/^\/(machines|runners|images)(?=[/?#]|$)/, '/setup/$1'],
  [/^\/caches(?=[/?#]|$)/, '/setup/images?tab=caches'],
  [/^\/repositories(?=[/?#]|$)/, '/setup/repos'],
  [/^\/jobs\/run\//, '/pool/now/runs/'],
  [/^\/jobs(?=[/?#]|$)/, '/pool/history'],
];

/** The address of a screen for a link the controller sent. */
export function consoleAddress(link: string): string {
  for (const [from, to] of OLD_TO_NEW) if (from.test(link)) return link.replace(from, to);
  return link;
}

/** Where the Open link of a problem goes: the fix link of the finding, else the Setup page of its area. */
const AREA_PAGE: Record<string, string> = {
  machine: '/setup/machines',
  backend: '/setup/sizes',
  runner: '/setup/runners',
  github: '/setup/repos',
  repo: '/setup/repos',
  workflow: '/setup/repos',
  controller: '/settings',
};

export function openTarget(f: {
  check: string;
  fix: { text?: string | undefined; link?: string | undefined };
}): string {
  if (f.fix.link?.startsWith('/')) return consoleAddress(f.fix.link);
  return AREA_PAGE[f.check.split('.')[0] ?? ''] ?? '/doctor';
}

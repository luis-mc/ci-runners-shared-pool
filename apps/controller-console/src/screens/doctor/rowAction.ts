// LOOK483 (UX-126, owner 19 Dec 2026): the ONE action of an Issues or Doctor row, decided from the issue item alone
// (the finding's kind of fix, its subject and its fix link), never from the page that draws it. crsp fixes it from the
// row (`fix`), or the row opens the exact page of the thing it is about (`open`: the runner's own page, the machine's,
// the repository's, or the one setting that holds the answer), or there is nothing to open and the row checks again
// (`check`). A row never opens a list page (Runners, Machines, Repositories), never Doctor, and never the page it is
// on. Pure data, no React.
import {
  MACHINES_PATH,
  RUNNERS_PATH,
  REPOSITORIES_PATH,
  machinePath,
  repositoryPath,
  runnerPath,
} from '../crsp/common/paths';
import { canFix, type Finding } from './fixClient';
import { consoleAddress } from './serverLinks';

export type RowActionKind = 'fix' | 'open' | 'check';

export interface RowActionTarget {
  /** The console address the button opens. */
  to: string;
  /** What it opens, by its own name: the label is `Open <name>` (content.md Row action words). */
  name: string;
  /** The server's own words for the button (`fix.button`: "Open GameRoomPC runners"), when it has them (LOOK492). */
  label?: string | undefined;
}

/** The pages that only LIST things: a row never opens one (the person came from it, or it is a loop). */
const LIST_PAGES = new Set<string>([
  '/',
  '/doctor',
  '/pool',
  MACHINES_PATH,
  RUNNERS_PATH,
  REPOSITORIES_PATH,
  `${MACHINES_PATH}/issues`,
  `${RUNNERS_PATH}/issues`,
  `${REPOSITORIES_PATH}/issues`,
]);

/** Pages that are one setting, with the name the row's button gives them. */
const SETTING_NAME: [RegExp, string][] = [
  [/^\/settings\/updates/, 'Updates'],
  [/^\/settings\/audit/, 'Audit log'],
  [/^\/settings/, 'Settings'],
  [/^\/pool\/configuration\/github/, 'GitHub App'],
  [/^\/pool\/configuration\/images/, 'Images'],
  [/^\/pool\/configuration\/sizes/, 'Job sizes'],
  [/^\/pool\/configuration/, 'Pool configuration'],
];

/** The path of an address without query, hash or a trailing slash. */
export const pathOf = (address: string): string => {
  const p = address.split(/[?#]/)[0] ?? '';
  return p.length > 1 ? p.replace(/\/+$/, '') : p;
};

/** True when the address is a page that only lists (Runners, Machines, Repositories, Doctor). */
export const isListPage = (address: string): boolean => LIST_PAGES.has(pathOf(address));

/** The page of the thing a finding is about, or undefined when it has none of its own. */
export function subjectPage(s: Finding['subject']): string | undefined {
  if (!s.id) return undefined;
  switch (s.kind) {
    case 'machine':
      return machinePath(s.id);
    case 'runner':
      return runnerPath(s.id);
    case 'repository':
      return repositoryPath(s.name.includes('/') ? s.name : s.id);
    default:
      return undefined;
  }
}

/**
 * The exact page a row opens. The fix link when it is one page of its own (a setting, a machine, a repository, a
 * wizard); else the page of the subject; else none. A list page is never a target. `here` is the page the row is on:
 * a target equal to it is dropped, so no row points back to itself.
 */
export function exactTarget(f: Finding, here?: string): RowActionTarget | undefined {
  const link = f.fix.link ? consoleAddress(f.fix.link) : undefined;
  const own = subjectPage(f.subject);
  const candidates: (string | undefined)[] = [
    link && link.startsWith('/') && !isListPage(link) ? link : undefined,
    own,
  ];
  for (const to of candidates) {
    if (!to || isListPage(to)) continue;
    if (here !== undefined && pathOf(to) === pathOf(here)) continue;
    const setting = SETTING_NAME.find(([re]) => re.test(to))?.[1];
    const name =
      to === own || pathOf(to) === pathOf(own ?? '') ? f.subject.name : setting;
    const label = f.fix.button || undefined;
    if (name) return { to, name, ...(label ? { label } : {}) };
    // A page of one of the subject's own things (a machine's tab, a runner's wizard): named by the subject.
    if (own && pathOf(to).startsWith(`${pathOf(own)}/`))
      return { to, name: f.subject.name, ...(label ? { label } : {}) };
    if (/^\/pool\/(?:machines|runners|repositories)\/[^/]+/.test(to))
      return { to, name: f.subject.name, ...(label ? { label } : {}) };
  }
  return undefined;
}

/** What the row does, from the item: crsp fixes it, or opens the exact page, or checks again. */
export function rowActionKind(f: Finding, here?: string, byHand = false): RowActionKind {
  if (canFix(f) || f.action !== undefined) return 'fix';
  if (!byHand && exactTarget(f, here)) return 'open';
  return 'check';
}

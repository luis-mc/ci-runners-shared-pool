// The problem model of the Doctor (CRSP745, port of the prototype's LOOK214 `Problem`): one doctor finding as the row of
// the To fix table. The object is the thing the finding is about (its name, a link to its page) and the what is the
// short rest of the title; the long words stay in the row's expand. Pure data, no React.
import type { StatusKind } from '@crsp/ui';
import { isProblem, severityStatus } from './areas';
import { FIX_WORDS, findingId, type Finding } from './fixClient';
import { exactTarget, type RowActionTarget } from './rowAction';
import { openTarget } from './serverLinks';
import { repositoryPath } from '../crsp/common/paths';
import { DOCTOR_WORDS as W } from './doctorWords';

export interface Problem {
  /** The id of the finding (`check:subject`), also the row's anchor `#problem-<id>`. */
  id: string;
  f: Finding;
  kind: StatusKind;
  word: string;
  /** The thing it is about: its name, and the page it opens (none when the Doctor is its only page). */
  obj: string;
  to?: string | undefined;
  /** The short what after the object's name. */
  what: string;
  /** LOOK483 (UX-126): the exact page the row opens when crsp cannot fix it from the row; never a list page. */
  open?: RowActionTarget | undefined;
  /** The Help guide of this kind of problem. */
  topic?: string | undefined;
  /** CRSP763 (CRSP760 `saw`): the plain fact crsp measured, for the row's expand. */
  saw?: string | undefined;
  /** CRSP763 (CRSP760 `affects`): the repositories this problem blocks, each a link to its page. */
  blocks: { name: string; to: string }[];
  /** LOOK493: the same problem on several objects (the same check, level and words) is ONE row; each object is a member here. */
  members?: Problem[] | undefined;
}

/** The status word of a problem: what is wrong in one word (prototype), else the severity word (UX-58). */
export function problemWord(f: Finding): { kind: StatusKind; word: string } {
  const s = severityStatus(f.severity);
  switch (f.action?.id) {
    case 'resume_machine':
      return { kind: s.kind, word: 'draining' };
    case 'reconnect_via_peer':
      return { kind: s.kind, word: 'offline' };
    case 'remove_github_runner':
      return { kind: s.kind, word: 'GitHub only' };
    case 'remove_runner_record':
      return { kind: s.kind, word: 'crsp only' };
    case 'remove_runner_leftovers':
      return { kind: s.kind, word: 'left over' };
    case 'send_test_webhook':
      return { kind: s.kind, word: 'late' };
    case 'start_engine':
    case 'fix_container_dns':
    case 'restart_runner_services':
    case 'clean_disk':
    case 'restart_agent':
      return { kind: s.kind, word: 'problem' };
    default:
      if (f.check === 'machine.online') return { kind: s.kind, word: 'offline' };
      if (f.capacity_hint) return { kind: s.kind, word: 'waits' };
      return { kind: s.kind, word: f.severity === 'fail' ? 'problem' : s.word };
  }
}

const lowerFirst = (t: string): string =>
  /^[A-Z][a-z]/.test(t) ? t.charAt(0).toLowerCase() + t.slice(1) : t;
const escape = (t: string): string => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * The short what of a title once its object's name is the link before it: "GameRoomPC is offline since 10:02" says
 * "offline since 10:02"; "Docker is not running on GameRoomPC" says "Docker is not running". A title that does not
 * name the object stays whole.
 */
export function shortWhat(title: string, name: string): string {
  const t = title.replace(/\.$/, '').trim();
  if (!name) return t;
  const n = escape(name);
  const lead = new RegExp(
    `^(?:the )?(?:machine |runner |repository )?${n}(?::| is| has| was)?\\s+`,
    'i',
  );
  if (lead.test(t)) return lowerFirst(t.replace(lead, '')) || t;
  const tail = new RegExp(
    `\\s+(?:on|of|for|in|from|at)\\s+(?:the )?(?:machine |runner |repository )?${n}$`,
    'i',
  );
  if (tail.test(t)) return t.replace(tail, '');
  const colon = new RegExp(`:\\s*${n}$`);
  if (colon.test(t)) return t.replace(colon, '');
  return t;
}

/** The Help guide of a finding, by its fix action or its check (the prototype's `FIX_TOPIC`). */
export function topicOf(f: Finding): string | undefined {
  switch (f.action?.id) {
    case 'resume_machine':
      return 'fix-draining';
    case 'reconnect_via_peer':
    case 'restart_agent':
      return 'fix-offline';
    case 'start_engine':
      return 'fix-docker';
    case 'clean_disk':
      return 'fix-disk';
    case 'remove_github_runner':
      return 'fix-github-only';
    case 'remove_runner_record':
      return 'fix-crsp-only';
    case 'send_test_webhook':
      return 'fix-webhook';
    case 'remove_runner_leftovers':
      return 'fix-leftovers';
    default:
      break;
  }
  if (f.check === 'machine.online') return 'fix-offline';
  if (f.check === 'machine.engine') return 'fix-docker';
  if (f.check === 'machine.disk') return 'fix-disk';
  if (f.check === 'runner.logon' || f.check === 'runner.service') return 'fix-service';
  if (f.check === 'github.webhook') return 'fix-webhook';
  if (f.check === 'runner.labels.expected') return 'fix-runner';
  if (f.check.startsWith('github.app')) return 'fix-permission';
  if (f.capacity_hint) return 'fix-mac-queue';
  if (f.check.startsWith('runner.')) return 'fix-runner';
  return undefined;
}

/** What the fix does, as a sentence for the row's expand. */
export function doesSentence(f: Finding): string | undefined {
  switch (f.action?.id) {
    case 'remove_github_runner':
      return W.removeGithubDoes;
    case 'remove_runner_record':
      return W.removeRecordDoes;
    case 'remove_runner_leftovers':
      return W.leftoversDoes;
    case 'open_url':
      return W.allowDoes;
    default:
      break;
  }
  if (f.check === 'runner.logon' && f.severity === 'fail') return W.startDoes;
  const does = FIX_WORDS[f.action?.id ?? '']?.does;
  return does ? `${does.charAt(0).toUpperCase()}${does.slice(1)}.` : undefined;
}

export function toProblem(f: Finding): Problem {
  const w = problemWord(f);
  const target = openTarget(f);
  return {
    id: findingId(f),
    f,
    kind: w.kind,
    word: w.word,
    obj: f.subject.name,
    to: target === '/doctor' ? undefined : target,
    what: shortWhat(f.title, f.subject.name),
    open: exactTarget(f),
    topic: topicOf(f),
    saw: f.saw || undefined,
    blocks: (f.affects ?? [])
      .filter((a) => a.kind === 'repository')
      .map((a) => ({ name: a.name, to: repositoryPath(a.name) })),
  };
}

/** CRSP763: the finding blocks this repository (CRSP760 `affects`) without being about it: a machine or runner problem
 * that a repository's page shows with "Caused by". */
export const blocksRepository = (f: Finding, fullName: string): boolean =>
  !(f.subject.kind === 'repository' && f.subject.name === fullName) &&
  (f.affects ?? []).some(
    (a) => a.kind === 'repository' && (a.name === fullName || a.id === fullName),
  );

/** The offline runners of one machine: a runner GitHub lists as offline, with the machine it runs on (LOOK237 group). */
export const isOfflineRunner = (f: Finding): boolean =>
  f.check === 'runner.registered' &&
  f.machine !== undefined &&
  !f.action &&
  /is offline on GitHub$/i.test(f.title);

/** The leftovers of an older install (LOOK237 group): one row of many machines, with its own Remove. */
export const isLeftovers = (f: Finding): boolean =>
  f.action?.id === 'remove_runner_leftovers';

/** Findings the row can say once for many objects: not a registration (it names one thing) and not the two LOOK237 groups. */
const mergeable = (f: Finding): boolean =>
  !f.action?.args && !isLeftovers(f) && !isOfflineRunner(f);

const plural = (n: number, kind: string): string => {
  const noun =
    kind === 'repository' || kind === 'variable'
      ? 'repositories'
      : kind === 'machine'
        ? 'machines'
        : kind === 'runner'
          ? 'runners'
          : 'items';
  return `${n} ${noun}`;
};

/**
 * The problems of a list of findings, worst first, the order of the doctor kept within a level.
 * LOOK493: the same problem on several objects ("no online runner carries the labels of X" on five repositories) is ONE row,
 * so a recheck never adds rows. The key is the check, the level, the words and the fix; the titles may differ only in the
 * object's name. The merged row's `members` are the objects. `level` keeps only the failed or only the warning ones.
 */
export function problemsOf(
  items: readonly Finding[],
  level?: 'fail' | 'warn',
): Problem[] {
  // A failed repair says the same thing again for the same object: one row (CRSP786).
  const seen = new Set<string>();
  const all = items
    .filter(isProblem)
    .filter((f) => !level || f.severity === level)
    .map(toProblem)
    .filter((p) => {
      const key = [p.kind, p.obj, p.what, p.saw ?? ''].join('\u0000');
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  const keyOf = (p: Problem): string =>
    [p.f.check, p.f.severity, p.what, p.f.action?.id ?? ''].join('|');
  const by = new Map<string, Problem[]>();
  for (const p of all) {
    if (!mergeable(p.f)) continue;
    by.set(keyOf(p), [...(by.get(keyOf(p)) ?? []), p]);
  }
  const merged: Problem[] = [];
  const done = new Set<string>();
  for (const p of all) {
    const group = mergeable(p.f) ? (by.get(keyOf(p)) ?? [p]) : [p];
    if (group.length < 2 || new Set(group.map((g) => g.obj)).size < 2) {
      merged.push(p);
      continue;
    }
    const k = keyOf(p);
    if (done.has(k)) continue;
    done.add(k);
    const lead = group[0]!;
    merged.push({
      ...lead,
      id: `${lead.f.check}:all-${lead.what.replace(/\W+/g, '-').slice(0, 40)}`,
      obj: `${plural(group.length, lead.f.subject.kind)}:`,
      to: undefined,
      blocks: [],
      members: group,
    });
  }
  return merged.sort((a, b) => Number(b.kind === 'failed') - Number(a.kind === 'failed'));
}

/** The address of a problem's row: Doctor scrolls to it. */
export const problemAnchor = (id: string): string =>
  `problem-${id.replace(/[^A-Za-z0-9_-]/g, '-')}`;
export const doctorProblemPath = (id: string): string => `/doctor#${problemAnchor(id)}`;

/** The element pages that draw their problems with the one problem table (`ElementProblems`). */
const ELEMENT_PAGE = /^\/pool\/(?:machines|runners|repositories)\/[^?#]+$/;

/** Where a link to one problem goes (prototype `objectPath`): the page of its object, scrolled to its row, when that
 * page lists its problems; else the row on Doctor. */
export function problemPath(f: Finding): string {
  const p = toProblem(f);
  return p.to && ELEMENT_PAGE.test(p.to) && !p.to.endsWith('/add')
    ? `${p.to}#${problemAnchor(p.id)}`
    : doctorProblemPath(p.id);
}

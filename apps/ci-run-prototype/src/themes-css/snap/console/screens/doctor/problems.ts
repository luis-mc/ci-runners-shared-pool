// The problem model of the Doctor (CRSP745, port of the prototype's LOOK214 `Problem`): one doctor finding as the row of
// the To fix table. The object is the thing the finding is about (its name, a link to its page) and the what is the
// short rest of the title; the long words stay in the row's expand. Pure data, no React.
import type { StatusKind } from '@snap/ui';
import { isProblem, severityStatus } from './areas';
import { FIX_WORDS, findingId, type Finding } from './fixClient';
import { openTarget } from './serverLinks';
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
  /** The Help guide of this kind of problem. */
  topic?: string | undefined;
  /** LOOK410 (D750): every failed or warning check that feeds this one issue (the lead one first); one when it has a cause of its own. */
  checks: Finding[];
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
    default:
      break;
  }
  if (f.check === 'runner.logon' && f.severity === 'fail') return W.startDoes;
  const does = FIX_WORDS[f.action?.id ?? '']?.does;
  return does ? `${does.charAt(0).toUpperCase()}${does.slice(1)}.` : undefined;
}

/** LOOK410 (D750): the words of an issue are its cause's, not the symptom of one check (`issue_title`, else the check's title). */
export const issueTitle = (f: Finding): string => f.issue_title ?? f.title;

export function toProblem(f: Finding, checks: Finding[] = [f]): Problem {
  const w = problemWord(f);
  const target = openTarget(f);
  return {
    id: findingId(f),
    f,
    kind: w.kind,
    word: w.word,
    obj: f.subject.name,
    to: target === '/doctor' ? undefined : target,
    what: shortWhat(issueTitle(f), f.subject.name),
    topic: topicOf(f),
    checks,
  };
}

/**
 * LOOK410 (D750), the ONE grouping rule of every issues list (Doctor To fix, Setup > Repositories, Machines, Runners, an
 * element page): the failed and warning checks that share the server's `finding_id` are one issue. The lead is the check
 * named like the issue when there is one, else the first; the worst level of the group is the issue's level.
 */
export function issueGroups(
  items: readonly Finding[],
): { lead: Finding; checks: Finding[] }[] {
  const by = new Map<string, Finding[]>();
  for (const f of items.filter(isProblem)) {
    const id = findingId(f);
    by.set(id, [...(by.get(id) ?? []), f]);
  }
  return [...by.entries()].map(([id, checks]) => {
    const lead =
      checks.find((g) => g.check === id && g.severity === 'fail') ??
      checks.find((g) => g.severity === 'fail') ??
      checks.find((g) => g.check === id) ??
      checks[0]!;
    return { lead, checks: [lead, ...checks.filter((g) => g !== lead)] };
  });
}

/** The lead check of each issue: what a list counts and draws when it has no table of its own. */
export const leadFindings = (items: readonly Finding[]): Finding[] =>
  issueGroups(items).map((g) => g.lead);

/**
 * The problems of a list of findings, one per issue, worst first, the order of the doctor kept within a level.
 * LOOK493: the same problem on several objects ("no online runner carries the labels of X" on five repositories) is one row,
 * so a recheck never adds rows; its `members` are the objects. `level` keeps only the failed or only the warning ones.
 */
export function problemsOf(
  items: readonly Finding[],
  level?: 'fail' | 'warn',
): Problem[] {
  const all = issueGroups(items)
    .map((g) => toProblem(g.lead, g.checks))
    .filter(
      (p) =>
        !level || (level === 'fail' ? p.f.severity === 'fail' : p.f.severity !== 'fail'),
    );
  const by = new Map<string, Problem[]>();
  for (const p of all) {
    const k = `${p.f.check}|${p.f.severity}|${p.what}`;
    by.set(k, [...(by.get(k) ?? []), p]);
  }
  const merged: Problem[] = [];
  const seen = new Set<string>();
  for (const p of all) {
    const k = `${p.f.check}|${p.f.severity}|${p.what}`;
    const group = by.get(k) ?? [p];
    if (group.length < 2 || new Set(group.map((g) => g.obj)).size < 2) {
      merged.push(p);
      continue;
    }
    if (seen.has(k)) continue;
    seen.add(k);
    const lead = group[0]!;
    merged.push({
      ...lead,
      id: `${lead.f.check}:all-${lead.what.replace(/\W+/g, '-').slice(0, 40)}`,
      obj: `${group.length} ${lead.f.subject.kind === 'repository' ? 'repositories' : `${lead.f.subject.kind}s`}:`,
      to: undefined,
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

// The words and rules of the one repository wizard (CRSP514): Turn on and Repair (Pick, Review, Apply, Done) and Turn
// off (Pick, Review, Apply, Done). Pure functions over the plan; the wizard part draws. Words: content.md, "Turn on
// and Turn off words". No raw variable value reaches a line here: a step is said in words, by its action.
import { ApiError } from '../../api/api';
import type { Plan } from './plans';
import { planRepositories, repositoriesWord, stepsOfRepository } from './planSummary';

type Step = Plan['steps'][number];
type Repo = { id: number; full_name: string };
import type { Dir } from './wizardName';
export type { Dir } from './wizardName';
export { WIZARD_NAME } from './wizardName';

/** A plan is fresh for this long; an older Review or Check is made again in place, the choice kept. */
export const PLAN_FRESH_MINUTES = 10;
export const PLAN_FRESH_MS = PLAN_FRESH_MINUTES * 60_000;

/** The step names of each wizard. */
export const WIZARD_STEPS: Record<Dir, readonly string[]> = {
  on: ['Pick', 'Review', 'Apply', 'Done'],
  repair: ['Pick', 'Review', 'Apply', 'Done'],
  off: ['Pick', 'Review', 'Apply', 'Done'],
};
export const PICK = 0;
export const CHECK = 1;
export const APPLY = 2;
export const DONE = 3;

/** The guide line under the steps (content.md). */
export const WIZARD_GUIDE: Record<
  Dir,
  { pick: string; check: string; apply: string; done: string }
> = {
  on: {
    pick: 'Choose the repositories whose jobs should run on your machines. Nothing changes yet.',
    // LOOK370: the Wizard part says "Nothing has changed yet." under the step; the guide does not say it again.
    check: 'Where each job will run, and what turning on changes.',
    apply:
      'crsp turns the pool on in each repository, one step at a time, and opens one pull request per repository that changes only its runs-on lines.',
    done: 'What changed, what runs on the pool now and what runs after the merge.',
  },
  repair: {
    pick: 'Choose the repositories to repair. Nothing changes yet.',
    check:
      'crsp reads the workflow files of each repository and says what the pool will do. Nothing is written yet.',
    apply:
      'crsp saves the settings again in each repository, one step at a time. Your code and workflows are not touched.',
    done: 'What changed, and whether the jobs can run now.',
  },
  off: {
    pick: 'Choose the repositories that should stop using the pool. Nothing changes yet.',
    check: 'Read what is removed and what stays, then say yes. Nothing is changed yet.',
    apply:
      'crsp turns the pool off in each repository, one step at a time. Jobs that run now finish first.',
    done: 'What changed, and where the jobs go now.',
  },
};

/** The verb of the primary and its busy words. */
export const WIZARD_VERB: Record<Dir, { button: string; busy: string }> = {
  on: { button: 'Turn on', busy: 'Turning on' },
  off: { button: 'Turn off', busy: 'Turning off' },
  repair: { button: 'Repair', busy: 'Repairing' },
};

/** One step in plain words, for the details fold and the command log: never the value it writes. */
export function stepLine(s: Step): string {
  // LOOK418 (D779): the pull request of Turn on rides the check_runs_on action; its text says so.
  if (s.action === 'check_runs_on' && s.text.startsWith('Open a pull request'))
    return s.text.split(':')[0]!;
  const v = s.target ?? 'the setting';
  const line: Record<Step['action'], string> = {
    pool_on: 'Turn the pool on',
    pool_off: 'Turn the pool off',
    write_variable: `Save ${v}`,
    delete_variable: `Remove ${v}`,
    sync_runners: 'Adjust the pool runners',
    check_runs_on: 'Read the settings back',
    add_runner: 'Add a runner',
    stop_old_service: 'Stop the old service',
    remove_old_runner: 'Remove the old runner',
    delete_old_folder: 'Delete the old folder',
  };
  return `${line[s.action]}${s.needs_yes ? ' (needs your yes)' : ''}`;
}

/** The plain lines, one group per repository, for "Show the details". */
export function plainSteps(plan: Plan | undefined, repos: readonly Repo[]) {
  return planRepositories(plan, repos)
    .map((r) => ({
      repository: r.full_name,
      steps: stepsOfRepository(plan, r).map(stepLine),
    }))
    .filter((g) => g.steps.length > 0);
}

/** The plan as the command log shows it: each step's text in plain words, with its repository. */
export function plainPlan(plan: Plan, repos: readonly Repo[]): Plan {
  const name = new Map(planRepositories(plan, repos).map((r) => [r.id, r.full_name]));
  return {
    ...plan,
    steps: plan.steps.map((s) => {
      const where = s.repository_id !== undefined ? name.get(s.repository_id) : undefined;
      return { ...s, text: where ? `${stepLine(s)}: ${where}` : stepLine(s) };
    }),
  };
}

/** What a running step does, in words, with how long it usually takes (content.md, Apply, the step in hand). */
export function applyWords(s: Step, repository: string): string {
  const v = s.target ?? 'the setting';
  switch (s.action) {
    case 'pool_on':
      return `Turning the pool on for ${repository}, about 1 s`;
    case 'pool_off':
      return `Turning the pool off for ${repository}, about 1 s`;
    case 'write_variable':
      return `Saving ${v} in ${repository}, about 2 s`;
    case 'delete_variable':
      return `Removing ${v} from ${repository}, about 2 s`;
    case 'sync_runners':
      return `Adjusting the pool runners for ${repository}, about 25 s`;
    case 'check_runs_on':
      return s.text.startsWith('Open a pull request')
        ? `Opening the pull request of ${repository}, about 3 s`
        : `Reading the settings of ${repository} back, about 3 s`;
    default:
      return `${stepLine(s)} for ${repository}`;
  }
}

/** The line of the Apply step: the step in hand in words, or the first one before anything runs. */
export function applyLine(
  plan: Plan | undefined,
  repos: readonly Repo[],
): string | undefined {
  for (const r of planRepositories(plan, repos)) {
    const st = stepsOfRepository(plan, r);
    const now =
      st.find((s) => s.state === 'running' || s.state === 'waiting') ??
      st.find((s) => s.state === 'planned');
    if (now) return `${applyWords(now, r.full_name)}.`;
  }
  return undefined;
}

/** How old a plan is, in whole minutes; undefined when the plan has no readable time. */
export function planAgeMinutes(plan: Pick<Plan, 'created_at'> | undefined, now: number) {
  const at = plan ? Date.parse(plan.created_at) : NaN;
  if (Number.isNaN(at)) return undefined;
  return Math.max(0, Math.floor((now - at) / 60_000));
}

/** A plan older than PLAN_FRESH_MINUTES is made again before anyone says yes to it. */
export function planIsOld(
  plan: Pick<Plan, 'created_at'> | undefined,
  now: number,
): boolean {
  const at = plan ? Date.parse(plan.created_at) : NaN;
  return !Number.isNaN(at) && now - at >= PLAN_FRESH_MS;
}

/** Whether a plan this page received at `madeAt` (its own clock) is past PLAN_FRESH_MINUTES. The controller's
 *  created_at is never compared with this browser's clock for the rule, so a clock that is off cannot loop it. */
export function heldTooLong(madeAt: number | undefined, now: number): boolean {
  return madeAt !== undefined && now - madeAt >= PLAN_FRESH_MS;
}

/** Whether a refused apply means the plan went out of date (the controller answers 409 and says so). */
export function isStale(e: unknown): boolean {
  return e instanceof ApiError && e.status === 409 && /out of date/i.test(e.message);
}

export const REFRESHED_NOTE =
  'The plan was over 10 minutes old, so crsp read the repositories again. Your choice stays.';

/** The full sentence of a plan that went stale anyway (content.md, Stale plan, refused). */
export function staleWords(ageMinutes: number | undefined): string {
  const age =
    ageMinutes === undefined
      ? 'The plan is out of date'
      : `The plan is ${ageMinutes === 1 ? '1 minute' : `${ageMinutes} minutes`} old`;
  return `Nothing was changed. ${age} and the repositories changed since it was made. Press Try again for a new plan; your choice stays.`;
}

/** A sentence starts with a capital and ends with a full stop (P finding 2: "the plan is out of date"). */
export function sentence(text: string | undefined): string {
  const t = (text ?? '').trim();
  if (!t) return '';
  const s = t[0]!.toUpperCase() + t.slice(1);
  return /[.!?]$/.test(s) ? s : `${s}.`;
}

/** What the Turn off plan removes from one repository: the variables, and the workflows that still read each. */
export function removedVariables(
  plan: Plan | undefined,
  r: Repo,
): { name: string; readBy: string[] }[] {
  return stepsOfRepository(plan, r)
    .filter((s) => s.action === 'delete_variable' && s.target)
    .map((s) => {
      const m = /Workflows that read it will fail to start: (.*?)\.?$/.exec(s.text);
      return {
        name: s.target!,
        readBy: m?.[1]
          ? m[1]
              .split(',')
              .map((x) => x.trim())
              .filter(Boolean)
          : [],
      };
    });
}

/** The Review of Turn off, per repository: exactly what is removed (CORE-4: the words match the run). */
export function offRemoved(plan: Plan | undefined, repos: readonly Repo[]): string[] {
  const out: string[] = [];
  for (const r of planRepositories(plan, repos)) {
    out.push(
      `The pool switch of ${r.full_name}. Its pool runners are removed after the jobs that run now end.`,
    );
    const vars = removedVariables(plan, r);
    if (vars.length === 0) {
      out.push(`No setting of ${r.full_name} is removed: crsp wrote none there.`);
      continue;
    }
    out.push(
      `The settings (repository variables) ${vars.map((v) => v.name).join(', ')} of ${r.full_name}: crsp wrote them to send the jobs to the pool. They are removed so no job asks for a runner that is gone.`,
    );
    for (const v of vars)
      if (v.readBy.length > 0)
        out.push(
          `${v.name}: read by ${v.readBy.join(', ')}. Those workflows will not start until you change them.`,
        );
  }
  return out;
}

export const OFF_STAYS = [
  'Your code and workflows.',
  'Variables crsp did not write.',
  'The policy of each repository, used again if you turn the pool on later.',
] as const;

export const OFF_JOBS_GO =
  'A job that asks for GitHub-hosted labels (ubuntu-latest, windows-latest) runs on GitHub. A job that reads a removed setting or names a pool label waits until a runner with its labels is set.';

export const OFF_DONE_NEXT = [
  'Jobs that ask for GitHub-hosted labels run on GitHub from now on. A job that asks for a pool label waits, queued, until a runner with that label is set.',
  'A job that runs now finishes on its pool runner; crsp stops nothing. The runner is removed after it.',
  'Open pull request checks that wait to start follow the same rule on their next run: re-run them on GitHub to send them to GitHub-hosted runners.',
] as const;

/** The one sentence of Done (content.md): whether the jobs run on the pool now. */
export function doneSentence(
  dir: Dir,
  done: readonly string[],
  left: string | undefined,
  unread: boolean,
  /** Repositories turned on whose every job names GitHub's own runners, with their job count (the pool serves none). */
  unused: readonly { name: string; jobs: number }[] = [],
): { tone: 'done' | 'needs-you' | 'note'; text: string } {
  const one = done.length === 1 ? done[0]! : undefined;
  if (dir === 'off')
    return {
      tone: 'done',
      text: one
        ? `The pool is off for ${one}.`
        : `The pool is off for ${repositoriesWord(done.length)}.`,
    };
  if (left)
    return {
      tone: 'needs-you',
      text: one
        ? `The pool is on for ${one}, but its jobs cannot run yet. ${left}`
        : `The pool is on for ${repositoriesWord(done.length)}, but some jobs cannot run yet. ${left}`,
    };
  if (unused.length > 0) {
    const first = unused[0]!;
    return {
      tone: 'needs-you',
      text:
        unused.length === 1
          ? `The pool is on for ${first.name}, but 0 of ${first.jobs} ${first.jobs === 1 ? 'job uses' : 'jobs use'} it: ${first.jobs === 1 ? 'the job names' : 'every job names'} GitHub's own runners. Switch ${first.jobs === 1 ? 'it' : 'them'} to crsp runners.`
          : `The pool is on for ${repositoriesWord(done.length)}, but no job of ${repositoriesWord(unused.length)} uses it: they name only GitHub's own runners. Switch them to crsp runners.`,
    };
  }
  if (unread)
    return {
      tone: 'note',
      text: `The pool is on for ${one ?? repositoriesWord(done.length)}. Could not read what its jobs need: open it in Pool setup and scan again.`,
    };
  return {
    tone: 'done',
    text: one
      ? `The jobs of ${one} run on the pool now.`
      : `The jobs of these ${done.length} repositories run on the pool now.`,
  };
}

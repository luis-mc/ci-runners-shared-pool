// The plain words of a repository plan (CRSP497). One source for the Turn on the pool wizard of the first run and
// the Turn on, Turn off and Repair wizard of Pool setup: the summary at Review, the steps grouped by repository,
// the row of each repository while the work runs, and the counter in repositories. No page counts plan steps.
import type { WizardProgressRow } from '@snap/ui';
import type { Schemas } from '../../api/api';
import type { Plan, Repository } from './plans';

type Step = Plan['steps'][number];
type Repo = Pick<Repository, 'id' | 'full_name'>;

const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
/** The signature of a repository list: its ids in order. A new or removed repository changes it. */
export const idsOf = (rs: readonly { id: number }[]) =>
  rs
    .map((r) => r.id)
    .sort((a, b) => a - b)
    .join(',');

export const repositoriesWord = (n: number) => count(n, 'repository', 'repositories');

/** The steps of one repository. A variable step names the variable, so its repository comes from `repository_id`;
 * a step without one belongs to the repository it names, or to the only repository of the plan. */
export function stepsOfRepository(plan: Plan | undefined, r: Repo): Step[] {
  const steps = plan?.steps ?? [];
  const ids = new Set(
    steps.flatMap((s) => (s.repository_id === undefined ? [] : [s.repository_id])),
  );
  const alone = ids.size === 0 || (ids.size === 1 && ids.has(r.id));
  return steps.filter(
    (s) =>
      s.repository_id === r.id ||
      (s.repository_id === undefined && (s.target === r.full_name || alone)),
  );
}

/** The repositories a plan works on, in plan order, named from `repos` (or from the step when the list lacks it). */
export function planRepositories(
  plan: Plan | undefined,
  repos: readonly Repo[] = [],
): Repo[] {
  const out: Repo[] = [];
  const seen = new Set<number>();
  for (const s of plan?.steps ?? []) {
    if (s.repository_id === undefined || seen.has(s.repository_id)) continue;
    seen.add(s.repository_id);
    const known = repos.find((r) => r.id === s.repository_id);
    const named = (plan?.steps ?? []).find(
      (x) =>
        x.repository_id === s.repository_id &&
        x.action !== 'write_variable' &&
        x.action !== 'delete_variable' &&
        x.target,
    )?.target;
    out.push({
      id: s.repository_id,
      full_name: known?.full_name ?? named ?? `repository ${s.repository_id}`,
    });
  }
  // Steps that name no repository (an older controller): the repositories the page chose are the rows.
  if (out.length === 0) return [...repos];
  return out;
}

/** The technical steps, one group per repository, for the "Show the details" fold. Never a flat list. */
export function stepsByRepository(
  plan: Plan | undefined,
  repos: readonly Repo[] = [],
): { repository: string; steps: string[] }[] {
  return planRepositories(plan, repos)
    .map((r) => ({
      repository: r.full_name,
      steps: stepsOfRepository(plan, r).map(
        (s) => `${s.text}${s.needs_yes ? ' (needs your yes)' : ''}`,
      ),
    }))
    .filter((g) => g.steps.length > 0);
}

/** The settings (repository variables) the plan saves or removes in each repository: the most of any one. */
function settingsPerRepository(
  plan: Plan | undefined,
  repos: readonly Repo[],
  action: Step['action'],
) {
  const per = planRepositories(plan, repos).map(
    (r) => stepsOfRepository(plan, r).filter((s) => s.action === action).length,
  );
  return { min: Math.min(...per, Infinity), max: Math.max(0, ...per) };
}

/**
 * The plain summary that Review shows first (CRSP497 A). Every claim is what the plan's steps do
 * (github-integration R5.20, R5.28, R5.29): the switch, the settings it saves or removes, nothing in the code.
 */
export function planSummary(
  plan: Plan | undefined,
  repos: readonly Repo[],
  dir: 'on' | 'off' | 'repair' = 'on',
): string[] {
  const n = planRepositories(plan, repos).length;
  const where = repositoriesWord(n);
  if (dir === 'on') {
    const { min, max } = settingsPerRepository(plan, repos, 'write_variable');
    const amount = min === max ? String(max) : `${min} to ${max}`;
    const one = amount === '1';
    const settings =
      max === 0
        ? 'It saves no setting yet: a setting is saved once the pool has a runner for the system.'
        : `In ${n === 1 ? 'that repository' : 'each repository'} it saves ${amount} ${one ? 'setting (a repository variable) that tells' : 'settings (repository variables) that tell'} its jobs to run on your pool.`;
    return [
      `crsp will turn the pool on for ${where}.`,
      settings,
      // LOOK418 (D779): the pull request is part of Turn on; it changes only the runs-on lines, and the owner merges it.
      'It opens one pull request per repository that changes only its runs-on lines to crsp labels. The jobs run on the pool once the pull requests are merged.',
      'You can turn the pool off again from Pool setup.',
    ];
  }
  if (dir === 'off') {
    const { max } = settingsPerRepository(plan, repos, 'delete_variable');
    return [
      `crsp will turn the pool off for ${where}.`,
      'Their runners are removed after the jobs that run now end.',
      max === 0
        ? 'Their settings (repository variables) stay as they are.'
        : 'It removes the settings (repository variables) that sent their jobs to the pool. A workflow that still reads them will not start until you change it.',
      'It does not change your code or workflows.',
    ];
  }
  const writes = (plan?.steps ?? []).filter((s) => s.action === 'write_variable').length;
  const deletes = (plan?.steps ?? []).filter(
    (s) => s.action === 'delete_variable',
  ).length;
  return [
    `crsp will repair ${where}.`,
    writes + deletes === 0
      ? 'Nothing differs: the settings (repository variables) are already right.'
      : `It saves ${count(writes, 'setting', 'settings')} again and removes ${count(deletes, 'setting', 'settings')} (repository variables) that differ from what the pool needs.`,
    'It does not change your code or workflows.',
  ];
}

/** The guide line of a repository wizard's Review and work steps (CRSP497 A; content.md Setup guidance words). */
export const REVIEW_GUIDE = 'Read what will change in each repository, then say yes.';
export const SAVE_GUIDE =
  'crsp saves the settings in each repository on GitHub, one repository at a time.';

export type RepositoryState = 'waiting' | 'working' | 'done' | 'failed';

const finished = (s: Step) => s.state === 'done' || s.state === 'skipped';

/** Where one repository stands in the work: waiting, working, done, or failed with the reason. */
export function repositoryState(
  plan: Plan | undefined,
  r: Repo,
): { state: RepositoryState; reason?: string; now?: string } {
  const st = stepsOfRepository(plan, r);
  if (st.length === 0) return { state: plan?.state === 'done' ? 'done' : 'waiting' };
  const failed = st.find((s) => s.state === 'failed');
  if (failed) return { state: 'failed', reason: failed.error ?? 'No reason was given.' };
  // A stopped or failed plan marks the steps it never ran skipped: that repository is left, not done.
  if (
    (plan?.state === 'stopped' || plan?.state === 'failed') &&
    st.some((s) => s.state === 'skipped')
  )
    return { state: 'waiting' };
  if (st.every(finished)) return { state: 'done' };
  const running = st.find((s) => s.state === 'running' || s.state === 'waiting');
  if (running || st.some(finished))
    return {
      state: 'working',
      now: (running ?? st.find((s) => !finished(s)))?.text ?? '',
    };
  return { state: 'waiting' };
}

const ROW: Record<RepositoryState, WizardProgressRow['status']> = {
  waiting: 'later',
  working: 'active',
  done: 'done',
  failed: 'failed',
};

/** One progress row per repository (CRSP497 B), for the wizard's shared progress list. */
export function repositoryRows(
  plan: Plan | undefined,
  repos: readonly Repo[],
): WizardProgressRow[] {
  return planRepositories(plan, repos).map((r) => {
    const s = repositoryState(plan, r);
    return {
      name: r.full_name,
      status: ROW[s.state],
      ...(s.state === 'failed' && s.reason ? { detail: s.reason } : {}),
    };
  });
}

/**
 * The honest counter (CRSP497 B): repositories finished of all, in repositories, and the one in hand.
 * "2 of 4 repositories done" never counts steps, so the first-run page and Pool setup say the same.
 */
export function repositoryCounter(
  plan: Plan | undefined,
  repos: readonly Repo[],
  verb = 'Turning on',
): { text: string; short: string; done: number; total: number; current?: string } {
  const list = planRepositories(plan, repos);
  const states = list.map((r) => ({ r, s: repositoryState(plan, r) }));
  const done = states.filter((x) => x.s.state === 'done').length;
  const current = states.find((x) => x.s.state === 'working')?.r.full_name;
  const total = list.length;
  const short = `${done} of ${repositoriesWord(total)} done${current ? `. Now: ${current}` : ''}`;
  return {
    text: `${verb}: ${short}`,
    short,
    done,
    total,
    ...(current ? { current } : {}),
  };
}

/** One phase of the live bar per repository, so the bar and the counter both count repositories. */
export const repositoryPhases = (list: readonly Repo[], verb: string) =>
  list.map((r) => ({ name: `${verb} ${r.full_name}` }));

/** Maps a step to its repository's phase, and reads how far that repository is (the StepGrouping of liveLog). */
export const repositoryGrouping = (list: readonly Repo[]) => ({
  phaseOf: (s: Step) =>
    Math.max(
      0,
      list.findIndex((r) => stepsOfRepository({ steps: [s] } as Plan, r).length > 0),
    ),
  pctOf: (p: Plan, at: number) => {
    const st = list[at] ? stepsOfRepository(p, list[at]) : [];
    return st.length ? Math.round((100 * st.filter(finished).length) / st.length) : 0;
  },
});

type Runner = Schemas['Runner'];

const labelsOf = (value: string | undefined): string[] => {
  try {
    const v: unknown = JSON.parse(value ?? '');
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
};

/**
 * The repository's check for the pool (CRSP497 E), read from what the controller reports: its settings are saved
 * and right, a runner that serves it is online, and that runner carries every label a setting asks for.
 */
export function poolCheck(
  repo: Pick<Repository, 'id' | 'owner' | 'variables'>,
  runners: readonly Runner[],
): { settings: boolean; online: boolean; labels: boolean } {
  const vars = repo.variables.filter((v) => v.name.startsWith('CRSP_RUNS_ON_'));
  const settings = vars.length > 0 && vars.every((v) => v.status === 'ok');
  const serves = (r: Runner) =>
    r.scope?.kind === 'pool' ||
    (r.scope?.kind === 'repository' && r.scope.repository_id === repo.id) ||
    (r.scope?.kind === 'organization' && r.scope.organization === repo.owner);
  const up = runners.filter(
    (r) => serves(r) && (r.state === 'idle' || r.state === 'busy'),
  );
  const lower = (xs: readonly string[]) => xs.map((x) => x.toLowerCase());
  const labels =
    vars.length > 0 &&
    vars.some((v) => {
      const want = lower(labelsOf(v.value));
      return (
        want.length > 0 &&
        up.some((r) => want.every((l) => lower(r.labels ?? []).includes(l)))
      );
    });
  return { settings, online: up.length > 0, labels };
}

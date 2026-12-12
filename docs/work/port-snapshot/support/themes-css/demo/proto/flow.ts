// LOOK276 (D510): the `needs` of every sample job, by the NAMES of the jobs it waits for, as the controller's `Job.needs`
// and `RunItem.edges` say it (read from the run's workflow file). A run whose sample data names what a job waits for
// (`needsText`) keeps that, resolved to job names. Any other run gets a typical CI shape by what the jobs are:
// setup (prepare, lint, checks) -> tests and builds -> e2e and UI tests -> package and publish. A job needs every job
// of the nearest earlier stage the run has; a stage with matrix shards stays one group in the Flow view.
import { JOB_RECS } from '../../../model';

const STAGES: readonly (readonly RegExp[])[] = [
  [
    /^(prepare|setup|decide|validate)/i,
    /lint/i,
    /secret/i,
    /docs-check|link check|markdown|schema/i,
    /typecheck/i,
  ],
  [/unit|go test|test \(|^test$|build|coverage|integration|plugin|web typecheck/i],
  [/e2e|ui tests|visual|storybook/i],
  [/package|publish|release|deploy/i],
];

function stageOf(name: string): number {
  // The last stage wins for a name that matches two (e.g. "build storybook" is a build, "e2e" a late test).
  if (/^build\b/i.test(name) && !/e2e/i.test(name)) return 1;
  for (let s = STAGES.length - 1; s >= 0; s--)
    if (STAGES[s]?.some((re) => re.test(name))) return s;
  return 1;
}

/** The names a free-text `needsText` stands for, among the run's job names. */
function resolveText(text: string, names: readonly string[]): string[] {
  const out = new Set<string>();
  for (const part of text.split(/ and /)) {
    const p = part.trim();
    if (!p) continue;
    const exact = names.filter((n) => n === p);
    if (exact.length > 0) exact.forEach((n) => out.add(n));
    else if (/^the .* builds?$/i.test(p))
      names.filter((n) => /^build/i.test(n)).forEach((n) => out.add(n));
    else names.filter((n) => n.startsWith(p)).forEach((n) => out.add(n));
  }
  return [...out];
}

const cache = new Map<number, ReadonlyMap<string, readonly string[]>>();

/** For a run id: job name -> the names of the jobs it needs. */
export function flowOf(runId: number): ReadonlyMap<string, readonly string[]> {
  const hit = cache.get(runId);
  if (hit) return hit;
  const jobs = JOB_RECS.filter((j) => j.runId === runId);
  const names = jobs.map((j) => j.name);
  const out = new Map<string, readonly string[]>();
  const rank = new Map(names.map((n) => [n, stageOf(n)] as const));
  const present = [...new Set(rank.values())].sort((x, y) => x - y);
  for (const n of names) {
    const r = rank.get(n) ?? 1;
    const before = [...present].reverse().find((st) => st < r);
    if (before !== undefined)
      out.set(
        n,
        names.filter((m) => rank.get(m) === before),
      );
  }
  // A job whose sample data says what it waits for keeps that.
  for (const j of jobs) if (j.needsText) out.set(j.name, resolveText(j.needsText, names));
  if (runId === 46929866464) {
    // run #777: decide, the checks, then tests and browser tests, then the package that never ran.
    const lint = ['lint-typecheck-test'];
    out.clear();
    out.set('lint-typecheck-test', ['decide: skip a tree already tested']);
    for (const n of names.filter((m) => /^(unit tests|web E2E)/.test(m)))
      out.set(n, lint);
    out.set(
      'package',
      names.filter((m) => /^(unit tests|web E2E)/.test(m)),
    );
  }
  cache.set(runId, out);
  return out;
}

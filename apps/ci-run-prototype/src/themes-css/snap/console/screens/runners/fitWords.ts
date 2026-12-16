// LOOK365 (owner, 14 Dec): the words of the runner count on Add runners. They go in content.md, "Add runners count words".
// LOOK372 (D651): only persistent runners are added; the old "Most at once" ceiling of one-job containers is gone.
// LOOK394 (D718, D720): a runner's size is its Largest job and reserves nothing, so no room is counted and no sum is refused.

export const FIT_LABEL = 'Runners to add';
export const FIT_SIZE_LABEL = 'Largest job';
export const FIT_HELP = 'Each persistent runner runs one job at a time.';
export const FIT_MEASURING = '(estimate until 24 h of measurements)';
export const FIT_UNKNOWN = 'Room not known yet.';

const plural = (n: number, one: string, many: string) => (n === 1 ? one : many);
const num = (n: number) => String(Math.round(n * 10) / 10);

/** D718, D720: the line under the number: no room is counted, only the Largest job and what the number may be. */
export function roomLine(
  size: string,
  machine: string,
  need: { memory_gib: number; cpus: number },
  rec: { count: number; reason: string },
  measuring: boolean,
): string {
  const reason = rec.reason.replace(/\.$/, '');
  // LOOK395: the sentence about what a size takes is left out: the Largest job field below says it.
  void size;
  void machine;
  void need;
  return `Recommended: ${rec.count} \u2014 ${reason}.` + (measuring ? ` ${FIT_MEASURING}` : '');
}
/** The one refusal left: a Largest job above the whole CI budget. */
export const aboveBudgetText = (
  machine: string,
  size: string,
  budget: { cpus: number; memory_gib: number },
) =>
  `${machine}: largest job ${size} is above the whole CI budget (${num(budget.cpus)} ${plural(budget.cpus, 'CPU', 'CPUs')}, ${num(budget.memory_gib)} GB). Choose a smaller largest job, or raise the share of the PC for CI on the machine's Overview.`;

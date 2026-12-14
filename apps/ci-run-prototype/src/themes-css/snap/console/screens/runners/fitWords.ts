// LOOK365 (owner, 14 Dec): the words of the runner count on Add runners. They go in content.md, "Add runners count words".
// LOOK372 (D651): only kept runners are added; the old "Most at once" ceiling of one-job containers is gone.

export const FIT_LABEL = 'Runners to add';
export const FIT_HELP = 'Each kept runner runs one job at a time.';
export const FIT_MEASURING = '(estimate until 24 h of measurements)';
export const FIT_UNKNOWN = 'Room not known yet.';
export const FIT_FREES = {
  smaller_size: 'choose a smaller size',
  remove_runner: 'remove a runner',
  larger_budget: 'give the pool a larger budget',
} as const;
export const FIT_SHORT = {
  memory: 'memory',
  cpu: 'CPUs',
  both: 'memory and CPUs',
  docker: 'memory in the Docker VM',
} as const;

const plural = (n: number, one: string, many: string) => (n === 1 ? one : many);
const num = (n: number) => String(Math.round(n * 10) / 10);

/** "Room for 3 more medium runners on GameRoomPC (8 GB and 4 CPUs each). Recommended: 2, up to 3 jobs ...". */
export function roomLine(
  room: number,
  size: string,
  machine: string,
  need: { memory_gib: number; cpus: number },
  rec: { count: number; reason: string },
  measuring: boolean,
): string {
  const reason = rec.reason.replace(/\.$/, '');
  return (
    `Room for ${room} more ${size} ${plural(room, 'runner', 'runners')} on ${machine} ` +
    `(${num(need.memory_gib)} GB and ${num(need.cpus)} ${plural(need.cpus, 'CPU', 'CPUs')} each). ` +
    `Recommended: ${rec.count} \u2014 ${reason}.` +
    (measuring ? ` ${FIT_MEASURING}` : '')
  );
}
export const overText = (machine: string, room: number, size: string, asked: number) =>
  `${machine} has room for ${room} more ${size} ${plural(room, 'runner', 'runners')}; asked for ${asked}.`;
export const fullText = (
  machine: string,
  size: string,
  short: keyof typeof FIT_SHORT,
  frees: readonly (keyof typeof FIT_FREES)[],
) => {
  const f = frees.map((x) => FIT_FREES[x]);
  const list =
    f.length > 1 ? `${f.slice(0, -1).join(', ')} or ${f[f.length - 1]}` : (f[0] ?? '');
  return `${machine} has no room for another ${size} runner: it is short of ${FIT_SHORT[short]}.${list ? ` To make room, ${list}.` : ''}`;
};

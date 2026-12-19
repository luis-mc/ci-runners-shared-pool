// The words of the runner count on Add runners (runners R5.218, CRSP813; prototype LOOK365). They are in content.md,
// "Add runners count words".
import type { Schemas } from '../../api/api';

type Fit = Schemas['RunnerFit'];
type Kind = Schemas['RunnerKind'];

/** The runner size the page asks about until the person picks another (OPS143 D5: the page has a size field). */
export const FIT_SIZE = 'medium';
/** The size field of step 1; its choices are the size words of the runner model (`SIZE_WORD`). */
export const FIT_SIZE_LABEL = 'Size';
export const FIT_SIZE_HELP = 'How much of the machine each runner holds.';

export const FIT_LABEL: Record<Kind, string> = {
  persistent: 'Runners to add',
  ephemeral: 'Most at once',
};
export const FIT_HELP: Record<Kind, string> = {
  persistent: 'Each runner runs one job at a time.',
  ephemeral:
    'The pool makes a fresh container for each job, up to this many at the same time.',
};
export const FIT_MEASURING = '(estimate until 24 h of measurements)';
export const FIT_UNKNOWN = 'Room not known yet.';
export const FIT_NO_ROOM = 'No room for another runner on this machine.';
export const FIT_POOL_CONFIGURATION = 'Pool configuration';

const SHORT: Record<NonNullable<Fit['short']>, string> = {
  memory: 'memory',
  cpu: 'CPUs',
  both: 'memory and CPUs',
  docker: 'memory in the Docker VM',
};

const plural = (n: number, one: string, many: string) => (n === 1 ? one : many);
const num = (n: number) => String(Math.round(n * 10) / 10);

/** "Room for 3 more medium runners on Box (2 GiB and 1 CPU each). Recommended: 2 — the most ... is 2." */
export function roomLine(machine: string, f: Fit): string {
  const room = f.fits_more ?? 0;
  const reason = f.reason.replace(/\.$/, '');
  return (
    `Room for ${room} more ${f.size} ${plural(room, 'runner', 'runners')} on ${machine} ` +
    `(${num(f.need.memory_gib)} GiB and ${num(f.need.cpus)} ${plural(f.need.cpus, 'CPU', 'CPUs')} each). ` +
    `Recommended: ${f.recommended ?? 0} — ${reason}.` +
    (f.basis === 'measuring' ? ` ${FIT_MEASURING}` : '')
  );
}

/** The sentence of a count above the room; the controller's 409 says the same. */
export const overText = (machine: string, room: number, size: string, asked: number) =>
  `${machine} has room for ${room} more ${size} ${plural(room, 'runner', 'runners')}; asked for ${asked}.`;

/** What is short and what frees room, in the controller's own words for each way. */
export function fullText(machine: string, f: Fit): string {
  const short = SHORT[f.short ?? 'memory'];
  const ways = (f.frees ?? []).map((x) => x.text.replace(/\.$/, ''));
  const list =
    ways.length > 1
      ? `${ways.slice(0, -1).join('; ')}; or ${ways[ways.length - 1]}`
      : (ways[0] ?? '');
  return `${machine} has no room for another ${f.size} runner: it is short of ${short}.${list ? ` To make room: ${list}.` : ''}`;
}

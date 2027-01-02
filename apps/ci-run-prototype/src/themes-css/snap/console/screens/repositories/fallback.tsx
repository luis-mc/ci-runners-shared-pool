// Where the jobs of a repository go now and why (github-integration R5.42 to R5.44). LOOK407 (owner D737): a repository has
// no setting of its own for this; every repository follows the pool's Where jobs run tab, so only the state is said here.
import { Status, type StatusKind } from '@snap/ui';
import type { Repository } from './plans';

const OS_NAME = { linux: 'Linux', windows: 'Windows', macos: 'macOS' } as const;

function osWords(oses: readonly string[] | undefined): string {
  const names = (oses ?? []).map((o) => OS_NAME[o as keyof typeof OS_NAME] ?? o);
  return names.length ? names.join(' and ') : 'this system';
}

/** Where the jobs go now, as a status (content.md, Where jobs run, LOOK407). */
export function routingStatus(
  r: Repository,
): { kind: StatusKind; word: string } | undefined {
  const rt = r.routing;
  if (!rt) return undefined;
  if (rt.where === 'hosted') return { kind: 'waiting', word: 'GitHub-hosted runners' };
  if (rt.where === 'waiting') return { kind: 'off', word: 'waiting for a machine' };
  return { kind: 'ok', word: 'crsp machines' };
}

/** Why the jobs go there. */
export function routingWhy(r: Repository): string {
  const rt = r.routing;
  if (!rt) return 'The pool is off for this repository.';
  const os = osWords(rt.oses);
  switch (rt.why) {
    case 'fallback_on':
      return `No crsp machine for ${os} is up, so the pool sends the jobs to the next place of Where jobs run.`;
    case 'fallback_off':
      return `No crsp machine for ${os} is up, and the pool does not send those jobs elsewhere. Jobs fail until a machine comes back.`;
    case 'grace':
      return `No crsp machine for ${os} is up. The pool sends the jobs away if none comes back soon.`;
    case 'cap_reached':
      return `Every place of Where jobs run has used its money for this month. Jobs wait for a crsp machine.`;
    case 'public_repository':
      // D653: a public repository may run on GitHub-hosted; this reason is only no place being on.
      return `No crsp runner can take the jobs of this public repository and no place of Where jobs run is on. Jobs wait for a crsp machine.`;
    default:
      return 'A crsp machine is up.';
  }
}

export function WhereJobsGo({ r }: { r: Repository }) {
  const s = routingStatus(r);
  return s ? (
    <Status kind={s.kind} word={s.word} />
  ) : (
    <Status kind="off" word="pool off" />
  );
}

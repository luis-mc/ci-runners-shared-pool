// CRSP724 WP0: the prototype's `clock(t)` and `dur(s)` over the console's shared formats. A time is in seconds since 1970.
import { formatDuration, formatTime } from '@snap/ui';

/** "07:53:32" for a time in seconds since 1970. */
export const clock = (t: number): string => formatTime(t * 1000);
/** "08:08:13" for a moment in seconds: the live mark of a title line, which moves every second. */
export function clockSeconds(t: number): string {
  const d = new Date(t * 1000);
  const two = (n: number) => String(n).padStart(2, '0');
  return `${two(d.getHours())}:${two(d.getMinutes())}:${two(d.getSeconds())}`;
}
/** "4 min 12 s" for a number of seconds. */
export const dur = (secs: number): string =>
  formatDuration(Math.max(0, Math.round(secs)));
/** The repository name without its owner. */
export const repoShort = (repo: string): string => repo.replace(/^[^/]+\//, '');
/** The runner's short name: `pool-2` for `gameroompc-pool-2`; the name itself when it does not start with the machine. */
export function runnerShort(name: string, machineName?: string): string {
  if (!name) return '';
  if (machineName) {
    const p = `${machineName.toLowerCase()}-`;
    if (name.toLowerCase().startsWith(p)) return name.slice(p.length);
  }
  return name;
}

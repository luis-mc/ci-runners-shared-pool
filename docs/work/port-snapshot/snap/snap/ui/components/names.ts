// LOOK219 (D356): the name logic of the NameField part. Pure functions; a random source is passed in so a test is exact.
import { NAME_WORDS, type NameTheme } from './nameWords';

/** A runner name holds letters, digits, `-` and `_` (GitHub's rule for a runner name). */
const INVALID = /[^A-Za-z0-9_-]+/g;

export function isValidRunnerName(text: string): boolean {
  return text.length > 0 && !/[^A-Za-z0-9_-]/.test(text);
}

/** The name a typed text becomes: spaces and other marks turn to one `-`, the ends are trimmed. */
export function cleanRunnerName(text: string): string {
  return text
    .trim()
    .replace(INVALID, '-')
    .replace(/^-+|-+$/g, '');
}

const key = (n: string) => n.toLowerCase();

/** `base` when free, else `base-2`, `base-3`, the first that is not taken (compared without case). */
export function uniqueName(base: string, taken: readonly string[]): string {
  const used = new Set(taken.map(key));
  if (!used.has(key(base))) return base;
  for (let n = 2; ; n++) if (!used.has(key(`${base}-${n}`))) return `${base}-${n}`;
}

/**
 * `count` names that are unique in the pool and among each other. With `counter` every name ends in a number
 * (`base-1`, `base-2`, the numbers that are free); without it the first is `base` and the next ones `base-2`, `base-3`.
 */
export function uniqueNames(
  base: string,
  count: number,
  taken: readonly string[],
  counter = false,
): string[] {
  const used = [...taken];
  const out: string[] = [];
  for (let i = 0; i < count; i++) {
    let name: string;
    if (counter) {
      let n = 1;
      while (used.map(key).includes(key(`${base}-${n}`))) n++;
      name = `${base}-${n}`;
    } else name = uniqueName(base, used);
    used.push(name);
    out.push(name);
  }
  return out;
}

/** A random word of a theme that is not taken (a clash gets a `-2` suffix). The default theme has no words: `fallback`. */
export function randomName(
  theme: NameTheme,
  taken: readonly string[],
  rand: () => number = Math.random,
  fallback = '',
): string {
  if (theme === 'default') return fallback;
  const used = new Set(taken.map(key));
  const words = NAME_WORDS[theme];
  const free = words.filter((w) => !used.has(key(w)));
  const list = free.length ? free : words;
  const word = list[
    Math.min(list.length - 1, Math.floor(rand() * list.length))
  ] as string;
  return uniqueName(word, taken);
}

/** A machine's default name: the computer's own name when it is known, else `<system>-<n>`. */
export function defaultMachineName(
  system: string,
  computerName: string | undefined,
  taken: readonly string[],
): string {
  const own = computerName?.trim();
  if (own) return uniqueName(own, taken);
  return uniqueNames(system.toLowerCase(), 1, taken, true)[0] as string;
}

/** The start of every default runner name: machine, system, type and size, as `gameroompc-linux-docker-m`. */
export function defaultRunnerBase(
  machine: string,
  system: string,
  type: string,
  size: string,
): string {
  const short =
    size === 'small' ? 's' : size === 'medium' ? 'm' : size === 'large' ? 'l' : size;
  return [machine, system, type, short]
    .map((p) => cleanRunnerName(p).toLowerCase())
    .filter(Boolean)
    .join('-');
}

export interface NameCheck {
  /** The name that is used: cleaned when `strict`, and unique in the pool. */
  name: string;
  /** The typed text is not a valid runner name; `name` shows what it becomes. */
  cleaned: boolean;
  /** The name was taken; `name` got a suffix. */
  renamed: boolean;
  empty: boolean;
}

/** What a typed name becomes: cleaned (strict names only) and made unique. */
export function checkName(
  raw: string,
  taken: readonly string[],
  strict: boolean,
): NameCheck {
  const text = strict ? cleanRunnerName(raw) : raw.trim();
  if (!text) return { name: '', cleaned: false, renamed: false, empty: true };
  const name = uniqueName(text, taken);
  return {
    name,
    cleaned: strict && text !== raw.trim(),
    renamed: name !== text,
    empty: false,
  };
}

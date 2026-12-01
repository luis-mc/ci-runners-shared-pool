// Component 99: the live mark. Says a view is live, paused (and how many updates are held) or how old it is, and
// holds the one Pause control of live views (UX-58: a word and a glyph, never colour alone). The provider holds the
// pause, so a Step board and a Pool tree on one page show the same moment (UX-17). The dot pulses at most once every
// 2 s and stands still under reduced motion (UX-106); that rule lives in the CSS of the part. The part never holds
// app copy: the words are a prop that defaults to the words of content.md, "Layout words".
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { Button } from './Button';

export interface LiveWords {
  live: string;
  paused: string;
  held: (n: number) => string;
  asOf: (time: string) => string;
  pause: string;
  resume: string;
}

export const LIVE_WORDS: LiveWords = {
  live: 'live',
  paused: 'paused',
  held: (n) => `${n} held`,
  asOf: (time) => `as of ${time}`,
  pause: 'Pause',
  resume: 'Resume',
};

export interface LiveValue {
  paused: boolean;
  /** Updates that arrived while paused and are not shown yet. */
  held: number;
  /** The time the view shows, already formatted by the page. */
  asOf: string | undefined;
  reduced: boolean;
  toggle: () => void;
}

const LiveContext = createContext<LiveValue | null>(null);

/** The live state of the nearest provider; throws outside one, so a part never shows a made-up clock. */
export function useLive(): LiveValue {
  const v = useContext(LiveContext);
  if (!v) throw new Error('useLive needs a LiveProvider');
  return v;
}

/** The live state of the nearest provider, or null (a part that also works alone). */
export function useLiveOptional(): LiveValue | null {
  return useContext(LiveContext);
}

/** True while the user asks for less motion. Read once and kept current. */
export function useReducedMotion(): boolean {
  const query = '(prefers-reduced-motion: reduce)';
  const get = () =>
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia(query).matches;
  const [on, setOn] = useState(get);
  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return;
    const q = window.matchMedia(query);
    const fn = () => setOn(q.matches);
    fn();
    q.addEventListener('change', fn);
    return () => q.removeEventListener('change', fn);
  }, []);
  return on;
}

/**
 * Puts parts on one live state. `paused` makes it controlled; without it the provider keeps the pause itself.
 * The page counts the updates it holds back and passes `held`.
 */
export function LiveProvider({
  held = 0,
  asOf,
  paused,
  defaultPaused = false,
  onPausedChange,
  children,
}: {
  held?: number;
  asOf?: string | undefined;
  paused?: boolean | undefined;
  defaultPaused?: boolean;
  onPausedChange?: ((paused: boolean) => void) | undefined;
  children: ReactNode;
}) {
  const [own, setOwn] = useState(defaultPaused);
  const isPaused = paused ?? own;
  const reduced = useReducedMotion();
  const toggle = useCallback(() => {
    const next = !isPaused;
    if (paused === undefined) setOwn(next);
    onPausedChange?.(next);
  }, [isPaused, paused, onPausedChange]);
  const value = useMemo<LiveValue>(
    () => ({ paused: isPaused, held, asOf, reduced, toggle }),
    [isPaused, held, asOf, reduced, toggle],
  );
  return <LiveContext.Provider value={value}>{children}</LiveContext.Provider>;
}

/** The text of the mark: `live`, or `paused · 3 held`, then ` · as of 14:02` when the page gives a time. */
export function liveText(
  v: Pick<LiveValue, 'paused' | 'held' | 'asOf'>,
  words: LiveWords = LIVE_WORDS,
): string {
  const head = v.paused ? `${words.paused} · ${words.held(v.held)}` : words.live;
  return v.asOf ? `${head} · ${words.asOf(v.asOf)}` : head;
}

export function LiveMark({
  words = LIVE_WORDS,
  control = true,
}: {
  words?: LiveWords;
  /** Draw the Pause toggle beside the mark. Off for a second mark on a page that already has one. */
  control?: boolean;
}) {
  const v = useLive();
  return (
    <span className="ds-live" data-state={v.paused ? 'paused' : 'live'}>
      <span className="ds-live__mark" role="status">
        <span className="ds-live__dot" aria-hidden="true">
          {v.paused ? '‖' : '●'}
        </span>{' '}
        <span className="ds-live__text">{liveText(v, words)}</span>
      </span>
      {control ? (
        <Button pressed={v.paused} onPress={v.toggle}>
          {v.paused ? words.resume : words.pause}
        </Button>
      ) : null}
    </span>
  );
}

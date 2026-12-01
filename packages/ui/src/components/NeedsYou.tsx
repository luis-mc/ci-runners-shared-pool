// Component 100: the Needs-you list. What waits for a person, worst first, in three forms: `list` (a titled list,
// each row a glyph and word, one sentence and its one action), `strip` (one line: the worst item, the count and
// Open all) and `count` (`◷ Needs you 3` as a link). The words come from content.md (Layout words); a page may pass
// its own through `words`. It draws data only: the page passes the items and where the actions go.
import { useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Button } from './Button';
import type { Tone } from './Message';

export type NeedsYouTone = Exclude<Tone, 'done'>;

export interface NeedsYouAction {
  label: string;
  /** A route to open, or a function to run. One of the two. */
  to?: string | undefined;
  onPress?: (() => void) | undefined;
}

export interface NeedsYouItem {
  id: string;
  tone: NeedsYouTone;
  text: ReactNode;
  action?: NeedsYouAction | undefined;
}

export interface NeedsYouWords {
  title: string;
  /** `{n}` is the count. */
  count: string;
  empty: string;
  openAll: string;
  more: string;
}

export const DEFAULT_NEEDS_YOU_WORDS: NeedsYouWords = {
  title: 'Needs you',
  count: 'Needs you {n}',
  empty: 'Nothing needs you.',
  openAll: 'Open all',
  more: 'Show {n} more',
};

const TONE: Record<NeedsYouTone, { glyph: string; word: string; rank: number }> = {
  problem: { glyph: '✕', word: 'Problem', rank: 0 },
  'needs-you': { glyph: '◷', word: 'Needs you', rank: 1 },
  note: { glyph: 'ⓘ', word: 'Note', rank: 2 },
};

/** Worst first; the order the page gave stays within one tone. */
export function sortNeedsYou(items: readonly NeedsYouItem[]): NeedsYouItem[] {
  return items
    .map((item, i) => ({ item, i }))
    .sort((a, b) => TONE[a.item.tone].rank - TONE[b.item.tone].rank || a.i - b.i)
    .map((x) => x.item);
}

function fill(template: string, n: number): string {
  return template.replace('{n}', String(n));
}

function Action({ action }: { action: NeedsYouAction }) {
  if (action.to !== undefined)
    return (
      <Link className="ds-link" to={action.to}>
        {action.label}
      </Link>
    );
  return <Button onPress={action.onPress}>{action.label}</Button>;
}

export interface NeedsYouProps {
  items: readonly NeedsYouItem[];
  variant?: 'list' | 'strip' | 'count' | undefined;
  /** Rows shown before the More button (`list`). */
  max?: number | undefined;
  /** Where Open all and the count go. */
  to?: string | undefined;
  words?: Partial<NeedsYouWords> | undefined;
}

export function NeedsYou({ items, variant = 'list', max = 5, to, words }: NeedsYouProps) {
  const w: NeedsYouWords = { ...DEFAULT_NEEDS_YOU_WORDS, ...words };
  const [all, setAll] = useState(false);
  const sorted = sortNeedsYou(items);
  const n = sorted.length;
  const worst = sorted[0];

  if (variant === 'count') {
    if (n === 0) return null;
    const label = fill(w.count, n);
    const body = (
      <>
        <span aria-hidden="true">{TONE['needs-you'].glyph}</span> {label}
      </>
    );
    return to ? (
      <Link className="ds-link ds-needsyou ds-needsyou--count" to={to}>
        {body}
      </Link>
    ) : (
      <span className="ds-needsyou ds-needsyou--count">{body}</span>
    );
  }

  if (n === 0 || !worst)
    return (
      <p className="ds-needsyou ds-needsyou--empty" data-variant={variant}>
        <span aria-hidden="true">✓</span> {w.empty}
      </p>
    );

  if (variant === 'strip') {
    const t = TONE[worst.tone];
    return (
      <section
        className="ds-needsyou ds-needsyou--strip"
        aria-label={w.title}
        data-tone={worst.tone}
      >
        <span className="ds-needsyou__lead">
          <span aria-hidden="true">{t.glyph}</span>{' '}
          <span className="ds-needsyou__word">{t.word}</span>{' '}
          <span className="ds-needsyou__text">{worst.text}</span>
        </span>
        <span className="ds-needsyou__count">{fill(w.count, n)}</span>
        {to ? (
          <Link className="ds-link" to={to}>
            {w.openAll}
          </Link>
        ) : null}
      </section>
    );
  }

  const shown = all ? sorted : sorted.slice(0, Math.max(1, max));
  const hidden = n - shown.length;
  return (
    <section className="ds-needsyou ds-needsyou--list" aria-label={w.title}>
      <h2 className="ds-needsyou__title">
        {w.title} <span className="ds-needsyou__count">{n}</span>
      </h2>
      <ul className="ds-needsyou__list">
        {shown.map((it) => {
          const t = TONE[it.tone];
          return (
            <li key={it.id} className="ds-needsyou__row" data-tone={it.tone}>
              <span className="ds-needsyou__status">
                <span aria-hidden="true">{t.glyph}</span>{' '}
                <span className="ds-needsyou__word">{t.word}</span>
              </span>
              <span className="ds-needsyou__text">{it.text}</span>
              {it.action ? <Action action={it.action} /> : null}
            </li>
          );
        })}
      </ul>
      {hidden > 0 ? (
        <Button onPress={() => setAll(true)}>{fill(w.more, hidden)}</Button>
      ) : null}
    </section>
  );
}

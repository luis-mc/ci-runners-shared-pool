// Component 94 (Layout picker, CRSP470): one card per layout in a grid (or one row per layout), the current one
// marked in words. Each card is one button; Left and Right move between cards, Up and Down are the page's arrow walk
// (UX-57): every card is a stop of its own, so Down from the last card reaches the next control. The picture is the layout's own preview,
// drawn with the theme in force. The page passes the layouts, their words and the choice.
import { useRef, type KeyboardEvent, type ReactNode } from 'react';

export interface LayoutCard {
  slug: string;
  name: string;
  /** The one line of the layout. */
  description: string;
  /** The small picture of the layout (`aria-hidden`). */
  preview: ReactNode;
}

export interface LayoutPickerProps {
  layouts: readonly LayoutCard[];
  current: string;
  onPick: (slug: string) => void;
  variant?: 'cards' | 'rows';
  /** The name of the group (content words: Layout). */
  label: string;
  /** The mark of the current card (content words: Current). */
  currentLabel: string;
  /** While a new layout loads: its word (content words: Loading the layout). */
  busyLabel?: string | undefined;
  busy?: boolean | undefined;
}

export function LayoutPicker({
  layouts,
  current,
  onPick,
  variant = 'cards',
  label,
  currentLabel,
  busyLabel,
  busy,
}: LayoutPickerProps) {
  const cards = useRef<(HTMLButtonElement | null)[]>([]);
  const onKey = (e: KeyboardEvent<HTMLButtonElement>, at: number) => {
    let to: number;
    if (e.key === 'ArrowRight') to = Math.min(layouts.length - 1, at + 1);
    else if (e.key === 'ArrowLeft') to = Math.max(0, at - 1);
    else if (e.key === 'Home') to = 0;
    else if (e.key === 'End') to = layouts.length - 1;
    else return;
    e.preventDefault();
    cards.current[to]?.focus();
  };
  return (
    <div
      className="ds-layout-picker"
      role="group"
      aria-label={label}
      data-variant={variant}
      aria-busy={busy || undefined}
    >
      {layouts.map((l, at) => {
        const isCurrent = l.slug === current;
        return (
          <button
            type="button"
            key={l.slug}
            ref={(el) => {
              cards.current[at] = el;
            }}
            className="ds-layout-card"
            data-slug={l.slug}
            data-current={isCurrent || undefined}
            aria-pressed={isCurrent}
            disabled={busy && !isCurrent ? true : undefined}
            onKeyDown={(e) => onKey(e, at)}
            onClick={() => {
              if (!isCurrent) onPick(l.slug);
            }}
          >
            <span className="ds-layout-card__picture" aria-hidden="true">
              {l.preview}
            </span>
            <span className="ds-layout-card__text">
              <span className="ds-layout-card__name">{l.name}</span>
              <span className="ds-layout-card__line">{l.description}</span>
              {isCurrent ? (
                <span className="ds-layout-card__mark">✓ {currentLabel}</span>
              ) : null}
            </span>
          </button>
        );
      })}
      {busy && busyLabel ? (
        <p className="ds-field__help" role="status">
          {busyLabel}
        </p>
      ) : null}
    </div>
  );
}

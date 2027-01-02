// Component 104: the detail pane. The facts and the one action of a selected job, machine or node, beside the view
// that selected it: at the side from 1100 px, a sheet from the bottom below, the whole screen on a phone (the CSS of
// the part decides). Close and Escape close it; the view keeps its scroll. The content is a slot (UX-49, UX-57).
import { useEffect, useRef, type ReactNode } from 'react';
import { Button } from './Button';

export interface DetailPaneWords {
  close: string;
}
export const DETAIL_PANE_WORDS: DetailPaneWords = { close: 'Close' };

export interface DetailPaneProps {
  title: string;
  /** Label and value, in order. */
  facts?: readonly (readonly [string, string])[] | undefined;
  /** The one action of the selected thing. */
  action?: ReactNode;
  /** More content under the facts (a slot). */
  children?: ReactNode;
  onClose: () => void;
  /** Open beside the view at 1600 px and up, even with nothing selected to close (a layout that always shows it). */
  always?: boolean | undefined;
  tone?: string | undefined;
  headingLevel?: 2 | 3 | 4;
  words?: DetailPaneWords;
}

export function DetailPane({
  title,
  facts,
  action,
  children,
  onClose,
  always = false,
  tone,
  headingLevel = 3,
  words = DETAIL_PANE_WORDS,
}: DetailPaneProps) {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    ref.current?.scrollIntoView?.({ block: 'nearest' });
  }, [title]);
  const H = `h${headingLevel}` as const;
  return (
    <aside
      className="ds-detail"
      aria-label={title}
      data-always={always ? 'true' : undefined}
      ref={ref}
      onKeyDown={(e) => {
        if (e.key === 'Escape') {
          e.stopPropagation();
          onClose();
        }
      }}
    >
      <div className="ds-detail__head">
        <H className="ds-detail__title" data-tone={tone}>
          {title}
        </H>
        <Button onPress={onClose}>{words.close}</Button>
      </div>
      {facts && facts.length > 0 ? (
        <dl className="ds-detail__facts">
          {facts.map(([k, v]) => (
            <div key={k}>
              <dt>{k}</dt>
              <dd>{v}</dd>
            </div>
          ))}
        </dl>
      ) : null}
      {children}
      {action ? <div className="ds-detail__action">{action}</div> : null}
    </aside>
  );
}

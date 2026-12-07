// UX-58: a status is a word, a glyph and a colour. The word is always there; colour never stands alone.
// UX-61: a runner names its isolation.
export type StatusKind = 'ok' | 'waiting' | 'failed' | 'info' | 'running' | 'off';

export const STATUS_GLYPH: Record<StatusKind, string> = {
  ok: '✓',
  waiting: '◷',
  failed: '✕',
  info: 'ⓘ',
  running: '▶',
  off: '○',
};

export function Status({
  kind,
  word,
  iconOnly = false,
}: {
  kind: StatusKind;
  word: string;
  /** Only the glyph is drawn (a dense step or timeline row); the word stays for screen readers and as the tooltip. */
  iconOnly?: boolean | undefined;
}) {
  if (iconOnly)
    return (
      <span className="ds-status ds-status--icon" data-status={kind} role="img" aria-label={word} title={word}>
        <span aria-hidden="true" className="ds-status__glyph">
          {STATUS_GLYPH[kind]}
        </span>
      </span>
    );
  return (
    <span className="ds-status" data-status={kind}>
      <span aria-hidden="true" className="ds-status__glyph">
        {STATUS_GLYPH[kind]}
      </span>{' '}
      <span className="ds-status__word">{word}</span>
    </span>
  );
}

/** Component 17: a count or a small label. */
export function Badge({ children }: { children: string }) {
  return <span className="ds-badge">{children}</span>;
}

/** A small outlined label that names a kind next to a word, such as `inactive type` after Public (UX-70). */
export function Tag({ children }: { children: string }) {
  return <span className="ds-tag">{children}</span>;
}

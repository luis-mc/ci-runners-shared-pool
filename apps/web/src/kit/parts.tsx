// Small shared parts of the ten concepts. Behaviour and markup only; each concept styles them inside its own root
// class (the `kit-*` classes carry only what `kit.css` needs to keep them usable).
import { useId } from 'react';
import { CodeScroll, type ScrollMode } from './Scroll.tsx';
import { content, type Command, type DiffLine, type Os } from '../content.ts';

/** What the server writes into the page: the first system of the list. `islands.ts` swaps in the visitor's own after load. */
export const DEFAULT_OS: Os = 'windows';

/** A button that copies text. `islands.ts` copies `data-copy` and says "Copied" for two seconds (also to a screen reader). */
export function CopyButton({ text, className }: { text: string; className?: string }) {
  return (
    <button
      type="button"
      className={`kit-copy kit-js ${className ?? ''}`}
      data-copy={text}
      data-copied={content.ui.copied}
      data-copy-label={content.ui.copy}
    >
      <span aria-live="polite">{content.ui.copy}</span>
    </button>
  );
}

/** One system choice for a whole section: every `CommandTabs` on the page follows it. */
export function SystemPicker({
  commands,
  label,
  className,
  onlyWay,
}: {
  commands: Command[];
  label: string;
  className?: string;
  /** Shown only while the install wizard is on this way. */
  onlyWay?: string;
}) {
  const seen = commands.filter((c, n) => commands.findIndex((x) => x.os === c.os) === n);
  return (
    <div
      className={`kit-cmd__tabs kit-syspick kit-js ${className ?? ''}`}
      role="group"
      aria-label={label}
      data-only-way={onlyWay}
      data-off={onlyWay ? true : undefined}
    >
      <span className="kit-syspick__label">{label}</span>
      {seen.map((c) => (
        <button
          key={c.os}
          type="button"
          className="kit-cmd__tab"
          aria-pressed={c.os === DEFAULT_OS}
          data-os={c.os}
        >
          {c.label}
        </button>
      ))}
    </div>
  );
}

/** The text of a command as one would paste it (no prompt). */
export const commandText = (c: Command): string => c.lines.join('\n');

/**
 * Commands per system, as tabs (arrow keys move between them) with a copy button. With one command it shows no tabs.
 */
export function CommandTabs({
  commands,
  className,
  tabs = true,
}: {
  commands: Command[];
  className?: string;
  /** False when one `SystemPicker` above stands for several blocks. */
  tabs?: boolean;
}) {
  const id = useId();
  const chosen = commands.find((c) => c.os === DEFAULT_OS) ?? commands[0]!;
  const many = commands.length > 1;
  return (
    <div className={`kit-cmd ${className ?? ''}`} data-cmd>
      {tabs && many && (
        <div className="kit-cmd__tabs kit-js" role="tablist">
          {commands.map((c, n) => (
            <button
              key={n}
              id={`${id}-${n}`}
              type="button"
              role="tab"
              className="kit-cmd__tab"
              aria-selected={c === chosen}
              aria-controls={`${id}-panel-${n}`}
              tabIndex={c === chosen ? 0 : -1}
              data-os={c.os}
              data-label={c.label}
            >
              {c.label}
            </button>
          ))}
        </div>
      )}
      {/* Every system has its own panel in the page; script shows the chosen one, and without script all are readable. */}
      {commands.map((c, n) => (
        <div
          key={n}
          className="kit-cmd__panel"
          id={`${id}-panel-${n}`}
          role={tabs && many ? 'tabpanel' : undefined}
          aria-labelledby={tabs && many ? `${id}-${n}` : undefined}
          data-off={c !== chosen || undefined}
          data-os={c.os}
          data-label={c.label}
        >
          {many && <span className="kit-cmd__which kit-nojs">{c.label}</span>}
          {/* No browser scroll bar (console rule UX-97): a long command scrolls inside the shared text-track scroller. */}
          <CodeScroll label={c.label}>
            <pre className="kit-cmd__pre">
              <code>
                {c.lines.map((line, i) => (
                  <span key={i} className="kit-cmd__line">
                    <span className="kit-cmd__prompt" aria-hidden="true">
                      {i === 0 ? `${c.prompt} ` : '  '}
                    </span>
                    {line}
                    {'\n'}
                  </span>
                ))}
              </code>
            </pre>
          </CodeScroll>
          <CopyButton text={commandText(c)} className="kit-cmd__copy" />
        </div>
      ))}
    </div>
  );
}

const SIGN: Record<DiffLine['kind'], string> = {
  same: ' ',
  remove: '-',
  add: '+',
  comment: '#',
};

/** A file as a diff: removed and added lines carry a sign as well as a colour (never colour alone). */
export function DiffBlock({
  name,
  lines,
  className,
  mode,
}: {
  name: string;
  lines: DiffLine[];
  className?: string;
  mode?: ScrollMode;
}) {
  const added = lines
    .filter((l) => l.kind === 'add')
    .map((l) => l.text.trim())
    .join('\n');
  return (
    <figure className={`kit-diff ${className ?? ''}`}>
      <figcaption className="kit-diff__name">{name}</figcaption>
      {/* The copy button sits inside the code box, not over the file name. */}
      <div className="kit-diff__body">
        <CodeScroll label={name} mode={mode}>
          <pre className="kit-diff__pre">
            <code>
              {lines.map((l, i) => (
                <span key={i} className="kit-diff__line" data-kind={l.kind}>
                  <span className="kit-diff__sign" aria-hidden="true">
                    {SIGN[l.kind]}
                  </span>
                  {l.kind === 'remove' ? (
                    <del>{l.text}</del>
                  ) : l.kind === 'add' ? (
                    <ins>{l.text}</ins>
                  ) : (
                    l.text
                  )}
                  {'\n'}
                </span>
              ))}
            </code>
          </pre>
        </CodeScroll>
        <CopyButton text={added} className="kit-diff__copy" />
      </div>
    </figure>
  );
}

/** "Planned" or "Available", as a word. */
export function Availability({
  value,
  className,
}: {
  value: 'now' | 'planned';
  className?: string;
}) {
  return (
    <span className={`kit-tag ${className ?? ''}`} data-availability={value}>
      {value === 'planned' ? content.ui.planned : content.ui.available}
    </span>
  );
}

/** The skip link every concept puts first; `kit.css` shows it on focus. */
export function SkipLink() {
  return (
    <a className="kit-skip" href="#main">
      {content.nav.skip}
    </a>
  );
}

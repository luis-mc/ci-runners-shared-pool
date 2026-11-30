// Small shared parts of the ten concepts. Behaviour and markup only; each concept styles them inside its own root
// class (the `kit-*` classes carry only what `kit.css` needs to keep them usable).
import { useEffect, useId, useRef, useState, useSyncExternalStore } from 'react';
import { CodeScroll, type ScrollMode } from './Scroll.tsx';
import { content, type Command, type DiffLine, type Os } from '../content.ts';

const OS_STORE = 'crsp.site.os';
/** What the server writes into the page: the first system of the list. The browser swaps in the visitor's own after load. */
const SERVER_OS: Os = 'windows';

function detectOs(): Os {
  const ua = navigator.userAgent;
  if (/Windows/i.test(ua)) return 'windows';
  if (/Mac OS X|Macintosh/i.test(ua)) return 'macos';
  return 'linux';
}

const osListeners = new Set<() => void>();
let osNow: Os | undefined;

function readOs(): Os {
  if (!osNow) {
    let saved: string | null = null;
    try {
      saved = window.localStorage.getItem(OS_STORE);
    } catch {
      // Storage may be blocked.
    }
    osNow =
      saved === 'linux' || saved === 'macos' || saved === 'windows' ? saved : detectOs();
  }
  return osNow;
}

function subscribeOs(listener: () => void): () => void {
  osListeners.add(listener);
  return () => {
    osListeners.delete(listener);
  };
}

function chooseOs(os: Os): void {
  osNow = os;
  try {
    window.localStorage.setItem(OS_STORE, os);
  } catch {
    // The choice still applies for this visit.
  }
  osListeners.forEach((l) => l());
}

/** The visitor's system, shared by every command block on the page, so one choice changes them all. */
export function useOs(): [Os, (os: Os) => void] {
  const os = useSyncExternalStore(subscribeOs, readOs, () => SERVER_OS);
  return [os, chooseOs];
}

/** A button that copies text and says so for two seconds (also to a screen reader). */
export function CopyButton({ text, className }: { text: string; className?: string }) {
  const [done, setDone] = useState(false);
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  return (
    <button
      type="button"
      className={`kit-copy kit-js ${className ?? ''}`}
      data-done={done || undefined}
      onClick={() => {
        void navigator.clipboard?.writeText(text).catch(() => undefined);
        setDone(true);
        window.clearTimeout(timer.current);
        timer.current = window.setTimeout(() => setDone(false), 2000);
      }}
    >
      <span aria-live="polite">{done ? content.ui.copied : content.ui.copy}</span>
    </button>
  );
}

/** One system choice for a whole section: every `CommandTabs` on the page follows it. */
export function SystemPicker({
  commands,
  label,
  className,
}: {
  commands: Command[];
  label: string;
  className?: string;
}) {
  const [os, setOs] = useOs();
  const seen = commands.filter((c, n) => commands.findIndex((x) => x.os === c.os) === n);
  return (
    <div
      className={`kit-cmd__tabs kit-syspick kit-js ${className ?? ''}`}
      role="group"
      aria-label={label}
    >
      <span className="kit-syspick__label">{label}</span>
      {seen.map((c) => (
        <button
          key={c.os}
          type="button"
          className="kit-cmd__tab"
          aria-pressed={c.os === os}
          onClick={() => setOs(c.os)}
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
  const [os, setOs] = useOs();
  const id = useId();
  // Two commands may share a system (a .deb and an .rpm): the pressed tab wins, else the visitor's system.
  const [picked, setPicked] = useState<string | undefined>(undefined);
  const chosen =
    commands.find((c) => c.label === picked && c.os === os) ??
    commands.find((c) => c.os === os) ??
    commands[0]!;
  const move = (dir: number) => {
    const i = commands.indexOf(chosen);
    const next = commands[(i + dir + commands.length) % commands.length]!;
    setPicked(next.label);
    setOs(next.os);
    document.getElementById(`${id}-${commands.indexOf(next)}`)?.focus();
  };
  const many = commands.length > 1;
  return (
    <div className={`kit-cmd ${className ?? ''}`}>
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
              onClick={() => {
                setPicked(c.label);
                setOs(c.os);
              }}
              onKeyDown={(e) => {
                if (e.key === 'ArrowRight') move(1);
                if (e.key === 'ArrowLeft') move(-1);
              }}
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

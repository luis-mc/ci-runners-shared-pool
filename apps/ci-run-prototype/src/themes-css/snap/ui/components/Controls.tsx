// Tabs (3), filter chips and the one chip (12, LOOK226), search bar (21), code block with Copy, number field with the keypad (37).
import {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { createPortal } from 'react-dom';
import { NumberKeypad } from '../pickers/NumberKeypad';
import { commitValue } from '../pickers/number-keypad-logic';
import { Button } from './Button';
import { PickerSheet } from './PickerSheet';
import { HScroll } from './HScroll';
import { CaretInput } from './CaretInput';
import { ChangedMark } from './Fields';
import { useFrameExtras } from './FrameExtras';
import { usePhone } from './Shell';

export function SearchBar({
  value,
  onChange,
  label = 'Search',
  placeholder,
  autoFocus = false,
  onEnter,
}: {
  value: string;
  onChange: (value: string) => void;
  /** Enter in the box (the keyboard only: the next match of a log search). */
  onEnter?: (() => void) | undefined;
  label?: string | undefined;
  placeholder?: string | undefined;
  /** Focus starts in the box (a list page whose first act is to search). */
  autoFocus?: boolean | undefined;
}) {
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (autoFocus) ref.current?.focus();
  }, [autoFocus]);
  return (
    <div className="ds-search" role="search" data-layout-group>
      <CaretInput
        ref={ref}
        data-search
        className="ds-input"
        type="text"
        aria-label={label}
        placeholder={placeholder ?? label}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && onEnter) {
            e.preventDefault();
            onEnter();
          }
        }}
      />
      {value ? (
        <button
          type="button"
          className="ds-search__clear"
          aria-label="Clear"
          onClick={() => {
            onChange('');
            ref.current?.focus();
          }}
        >
          ×
        </button>
      ) : null}
    </div>
  );
}

/**
 * Component 11: the toolbar above a list. One row: search, filters, the selection words and buttons, the count,
 * the actions. It wraps only when the screen is too narrow for one row (UX-7, UX-11, UX-16). A screen passes the
 * parts in their slots and never lays them out itself.
 */
export function ListToolbar({
  label,
  search,
  filters,
  selection,
  count,
  actions,
}: {
  /** The name of the list, for screen readers. */
  label: string;
  search?: ReactNode;
  filters?: ReactNode;
  /** Select all N, Clear, "N selected" and the buttons that act on the selection. */
  selection?: ReactNode;
  /** A short count such as "12 repositories". */
  count?: string | undefined;
  /** The list's own primary action, such as Add. */
  actions?: ReactNode;
}) {
  return (
    <div
      className="ds-list-toolbar"
      role="group"
      aria-label={`${label} toolbar`}
      data-layout-group
    >
      {search}
      {filters}
      {selection}
      {count ? <span className="ds-list-toolbar__count">{count}</span> : null}
      {actions}
    </div>
  );
}

/** Component 12: a few-state filter as joined buttons, one chosen. The empty value shows every item. */
export function Segmented<T extends string>({
  label,
  options,
  value,
  onChange,
  allLabel = 'All',
  allCount,
  allCli,
}: {
  label: string;
  /** `count` and `cli` show only where the frame asks for them (`FrameExtras`): the count after the word, the
   * command under the choice. */
  options: readonly {
    value: T;
    label: ReactNode;
    count?: number | undefined;
    cli?: string | undefined;
  }[];
  value: T | '';
  onChange: (value: T | '') => void;
  /** The word of the option that shows every item; `null` leaves it out (a view switch has no "All"). */
  allLabel?: string | null | undefined;
  allCount?: number | undefined;
  allCli?: string | undefined;
}) {
  const extras = useFrameExtras();
  const all: readonly {
    value: T | '';
    label: ReactNode;
    count?: number | undefined;
    cli?: string | undefined;
  }[] = [
    ...(allLabel === null
      ? []
      : [{ value: '' as const, label: allLabel, count: allCount, cli: allCli }]),
    ...options,
  ];
  const board = extras.listBoard === true;
  if (board && all.some((o) => o.count !== undefined || o.cli))
    return (
      <div
        className="ds-segmented"
        role="group"
        aria-label={label}
        data-layout-group
        data-board
      >
        {all.map((o) => (
          <span key={o.value} className="ds-segmented__item">
            <button
              type="button"
              className="ds-segmented__option"
              aria-pressed={value === o.value}
              onClick={() => onChange(o.value)}
            >
              {o.label}
              {o.count === undefined ? '' : ` ${o.count}`}
            </button>
            {extras.commandLines && o.cli ? (
              <code className="ds-segmented__cli">{o.cli}</code>
            ) : null}
          </span>
        ))}
      </div>
    );
  return (
    <div className="ds-segmented" role="group" aria-label={label} data-layout-group>
      {all.map((o) => (
        <button
          key={o.value}
          type="button"
          className="ds-segmented__option"
          aria-pressed={value === o.value}
          onClick={() => onChange(o.value)}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

/** LOOK226 (D373): the one chip. Compact (one text line, about 28 px tall, small side padding) with an invisible 44 px
 *  hit area (UX-16). A toggle chip sets `pressed` (outline and accent words when on, a muted border when off; never a
 *  solid fill); a chip that only acts (a filter that is on, pressed to turn it off) leaves it out and sets `removes`.
 *  `clip` ends a long text in an ellipsis at about 28 characters; `name` and `tip` then carry the whole text. */
export function Chip({
  pressed,
  onPress,
  children,
  count,
  mark,
  meta,
  clip = false,
  removes = false,
  name,
  tip,
  toggle = false,
}: {
  pressed?: boolean | undefined;
  onPress: () => void;
  /** The chip's words. */
  children: ReactNode;
  /** A number after the words, in bold ("Every run 6"). */
  count?: number | undefined;
  /** A state mark before the words (a `Status` icon: ✕ failed, ◷ waiting). */
  mark?: ReactNode;
  /** Muted words after the words ("1/3 · 1 min 16 s"). */
  meta?: ReactNode;
  clip?: boolean | undefined;
  removes?: boolean | undefined;
  /** The accessible name when it differs from the words (the whole title of a clipped chip). */
  name?: string | undefined;
  /** The tooltip: the whole text of a clipped chip. */
  tip?: string | undefined;
  /** An on/off switch rather than one answer of a few: the chip draws a mark (check when on, empty circle when off). */
  toggle?: boolean | undefined;
}) {
  return (
    <button
      type="button"
      className="ds-chip"
      data-toggle={toggle || undefined}
      aria-pressed={pressed}
      aria-label={name}
      title={tip}
      data-clip={clip || undefined}
      onClick={onPress}
    >
      {mark}
      <span className="ds-chip__text">{children}</span>
      {count === undefined ? null : (
        <>
          {' '}
          <b className="ds-chip__count">{count}</b>
        </>
      )}
      {meta === undefined || meta === null ? null : (
        <>
          {' '}
          <span className="ds-chip__meta">{meta}</span>
        </>
      )}
      {removes ? (
        <span className="ds-chip__x" aria-hidden="true">
          ×
        </span>
      ) : null}
    </button>
  );
}

/** How many lines of chips a `scroll` row may wrap to before it scrolls sideways instead: two at a desk, one on a phone. */
export const CHIP_ROW_LINES = { desk: 2, phone: 1 } as const;

/** The number of lines a row of items of these widths takes when it wraps in `room` px with `gap` px between items. */
export function chipLines(widths: readonly number[], room: number, gap: number): number {
  let lines = widths.length ? 1 : 0;
  let used = 0;
  for (const w of widths) {
    if (used > 0 && used + gap + w > room + 0.5) {
      lines += 1;
      used = w;
    } else used += (used > 0 ? gap : 0) + w;
  }
  return lines;
}

/** LOOK226 (D373): a row of chips, named for a screen reader (`label`), with an optional short word before it
 *  (`lead`: "Show"). The chips wrap; with `scroll` a row that would pass two lines at a desk (one on a phone) stays one
 *  line and scrolls sideways in its own box (`HScroll`) with faded edges, the first chip first. */
export function ChipRow({
  label,
  lead,
  scroll = false,
  children,
}: {
  label: string;
  lead?: ReactNode;
  scroll?: boolean | undefined;
  children: ReactNode;
}) {
  const phone = usePhone();
  const area = useRef<HTMLDivElement | null>(null);
  const box = useRef<HTMLDivElement | null>(null);
  const [over, setOver] = useState(false);

  const fade = (el: HTMLDivElement | null) => {
    if (!el) return;
    const max = el.scrollWidth - el.clientWidth;
    el.toggleAttribute('data-fade-start', el.scrollLeft > 1);
    el.toggleAttribute('data-fade-end', max - el.scrollLeft > 1);
  };

  const measure = () => {
    const a = area.current;
    if (!scroll || !a) return;
    const chips = Array.from(a.querySelectorAll<HTMLElement>('.ds-chip'));
    const first = chips[0]?.parentElement;
    const gap = first ? parseFloat(getComputedStyle(first).columnGap) || 0 : 0;
    const lines = chipLines(
      chips.map((c) => c.getBoundingClientRect().width),
      a.clientWidth,
      gap,
    );
    const next = lines > (phone ? CHIP_ROW_LINES.phone : CHIP_ROW_LINES.desk);
    setOver((o) => (o === next ? o : next));
    fade(box.current);
  };
  // The chips' words change while runs go on (the time), so the row is measured after every draw; state changes only on a flip.
  useLayoutEffect(measure);
  useEffect(() => {
    const a = area.current;
    if (!scroll || !a || typeof ResizeObserver === 'undefined') return;
    const watch = new ResizeObserver(() => measure());
    watch.observe(a);
    return () => watch.disconnect();
  });

  return (
    <div
      className="ds-chips ds-chip-row"
      role="group"
      aria-label={label}
      data-layout-group
    >
      {lead ? <span className="ds-chip-row__lead">{lead}</span> : null}
      <div className="ds-chip-row__area" ref={area}>
        {scroll && over ? (
          <HScroll
            label={label}
            className="ds-chip-row__scroll"
            boxClassName="ds-chip-row__box"
            boxRef={box}
            onScroll={fade}
          >
            {children}
          </HScroll>
        ) : (
          <div className="ds-chip-row__wrap">{children}</div>
        )}
      </div>
    </div>
  );
}

/** Filter chips: a few named answers, one chosen or none. */
export function Chips<T extends string>({
  label,
  options,
  value,
  onChange,
  allLabel,
}: {
  label: string;
  options: readonly { value: T; label: ReactNode; count?: number }[];
  value: T | '';
  onChange: (value: T | '') => void;
  /** The word of a first chip that shows every item (CRSP535); left out, there is none and a pressed chip toggles off. */
  allLabel?: string | undefined;
}) {
  return (
    <ChipRow label={label}>
      {allLabel ? (
        <Chip pressed={value === ''} onPress={() => onChange('')}>
          {allLabel}
        </Chip>
      ) : null}
      {options.map((o) => (
        <Chip
          key={o.value}
          pressed={value === o.value}
          count={o.count}
          onPress={() => onChange(value === o.value ? '' : o.value)}
        >
          {o.label}
        </Chip>
      ))}
    </ChipRow>
  );
}

/**
 * CRSP724: chips that take several choices (the runs on a timeline). Each chip is pressed while its value is in `values`;
 * the first chip, when `allLabel` is set, presses every option or none.
 */
export function ChipsMulti<T extends string>({
  label,
  options,
  values,
  onChange,
  allLabel,
}: {
  label: string;
  options: readonly { value: T; label: ReactNode; title?: string | undefined }[];
  values: readonly T[];
  onChange: (values: readonly T[]) => void;
  allLabel?: ReactNode;
}) {
  const all = options.length > 0 && options.every((o) => values.includes(o.value));
  return (
    <div className="ds-chips" role="group" aria-label={label} data-layout-group>
      {allLabel ? (
        <button
          type="button"
          className="ds-chip"
          aria-pressed={all}
          onClick={() => onChange(all ? [] : options.map((o) => o.value))}
        >
          {allLabel}
        </button>
      ) : null}
      {options.map((o) => {
        const on = values.includes(o.value);
        return (
          <button
            key={o.value}
            type="button"
            className="ds-chip"
            aria-pressed={on}
            title={o.title}
            onClick={() =>
              onChange(on ? values.filter((v) => v !== o.value) : [...values, o.value])
            }
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

export function Tabs({
  label,
  tabs,
  current,
  onChange,
  section = false,
  scroll = false,
}: {
  label: string;
  /** `tone: 'problem'` (LOOK216): a tab that holds problems (Issues with a count above 0) shows the problem sign and
   * colour, so it reads as a problem by sign and word, not colour alone (UX-58). */
  tabs: readonly {
    id: string;
    label: string;
    tone?: 'problem' | undefined;
    /** LOOK407 (D743): a tab that is not available now. The reason shows on hover and is read by a screen reader; the tab cannot be opened. */
    disabled?: string | undefined;
    /** LOOK447 (owner 21 Dec): a tab of a place that is Off. The label is struck through and the word given here (`Off`)
     * stands after it, so the state is a word, not a line alone (UX-58). The tab can still be opened. */
    off?: string | undefined;
  }[];
  current: string;
  onChange: (id: string) => void;
  /** The row is the area's sections: a frame that has a place for it (`FrameExtras.sectionSlot`) draws it there. */
  section?: boolean | undefined;
  /** On a phone the row stays one line and scrolls sideways (LOOK219); a faded edge says there is more on that side. */
  scroll?: boolean | undefined;
}) {
  const { sectionSlot } = useFrameExtras();
  const inPage = section && !sectionSlot;
  const ref = useRef<HTMLDivElement>(null);
  const [more, setMore] = useState('');
  useEffect(() => {
    const el = ref.current;
    if (!scroll || !el) return;
    const sees = () => {
      const start = el.scrollLeft > 1;
      const end = el.scrollLeft + el.clientWidth < el.scrollWidth - 1;
      setMore([start ? 'start' : '', end ? 'end' : ''].filter(Boolean).join(' '));
    };
    // The selected tab is in view when the row is drawn.
    const tab = el.querySelector<HTMLElement>('[aria-selected="true"]');
    if (tab && tab.offsetLeft + tab.offsetWidth > el.scrollLeft + el.clientWidth) {
      el.scrollLeft = tab.offsetLeft + tab.offsetWidth - el.clientWidth;
    }
    sees();
    el.addEventListener('scroll', sees, { passive: true });
    const watch = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(sees);
    watch?.observe(el);
    return () => {
      el.removeEventListener('scroll', sees);
      watch?.disconnect();
    };
  }, [scroll, current, tabs.length]);
  const row = (
    <div
      ref={ref}
      className="ds-tabs"
      role="tablist"
      aria-label={label}
      data-layout-group
      data-section={inPage || undefined}
      data-scroll={scroll || undefined}
      data-more={more || undefined}
    >
      {tabs.map((t) => (
        <button
          key={t.id}
          role="tab"
          type="button"
          className="ds-tab"
          data-tone={t.tone}
          data-disabled={t.disabled ? '' : undefined}
          data-off={t.off ? '' : undefined}
          aria-disabled={t.disabled ? true : undefined}
          title={t.disabled}
          aria-selected={current === t.id}
          tabIndex={current === t.id ? 0 : -1}
          onClick={() => {
            if (!t.disabled) onChange(t.id);
          }}
        >
          {t.tone === 'problem' ? (
            <span className="ds-tab__sign" aria-hidden="true">
              ✕{' '}
            </span>
          ) : null}
          {t.off ? <span className="ds-tab__label">{t.label}</span> : t.label}
          {t.off ? <span className="ds-tab__off">{` ${t.off}`}</span> : null}
          {t.disabled ? (
            <span className="ds-visually-hidden">{` (${t.disabled})`}</span>
          ) : null}
        </button>
      ))}
    </div>
  );
  if (section && sectionSlot) return createPortal(row, sectionSlot);
  return row;
}

/**
 * Code as lines (component 39, LOOK75): each line is its own block so a continuation line is indented, and line
 * numbers stand beside the first visual line only. `wrap` (default) lets a long line wrap, so the block never scrolls
 * sideways; `wrap={false}` keeps every line whole for content that cannot fold, and the block scrolls inside an
 * HScroll with the numbers pinned (UX-97).
 */
export function CodeLines({
  text,
  wrap = true,
  lineNumbers = false,
}: {
  text: string;
  wrap?: boolean | undefined;
  lineNumbers?: boolean | undefined;
}) {
  const lines = text.replace(/\n$/, '').split('\n');
  return (
    <pre
      className="ds-pre"
      data-wrap={wrap ? 'on' : 'off'}
      data-numbers={lineNumbers ? '' : undefined}
      data-digits={lineNumbers ? Math.min(5, String(lines.length).length) : undefined}
    >
      {lines.map((line, i) => (
        <span key={i} className="ds-code__line">
          {lineNumbers ? (
            <span className="ds-code__no" aria-hidden="true">
              {i + 1}
            </span>
          ) : null}
          {lineNumbers ? <span className="ds-code__text">{line}</span> : line}
          {/* The break stays in the text so copy and textContent keep the lines apart; a block line adds no row for it. */}
          {i < lines.length - 1 ? '\n' : null}
        </span>
      ))}
    </pre>
  );
}

/**
 * A monospace block with a Copy button (owner question Q2). Copy never changes anything. A long line wraps; a block
 * marked `wrap={false}` scrolls sideways with the text track (UX-97).
 */
export function CodeBlock({
  text,
  label,
  wrap = true,
  lineNumbers = false,
}: {
  text: string;
  label: string;
  /** False for content that cannot wrap: its lines stay whole and the block scrolls with the text track. */
  wrap?: boolean | undefined;
  /** Numbers each line; on a block that cannot wrap they stay pinned while the code moves. */
  lineNumbers?: boolean | undefined;
}) {
  const [done, setDone] = useState(false);
  const lines = <CodeLines text={text} wrap={wrap} lineNumbers={lineNumbers} />;
  return (
    <div className="ds-codeblock" data-layout-group>
      {wrap ? (
        <div role="group" aria-label={label}>
          {lines}
        </div>
      ) : (
        <HScroll label={label}>{lines}</HScroll>
      )}
      <Button
        onPress={() => {
          void navigator.clipboard
            ?.writeText(text)
            .then(() => setDone(true))
            .catch(() => setDone(false));
        }}
      >
        {done ? 'Copied' : 'Copy'}
      </Button>
    </div>
  );
}

/** A count or measure: the value, and a button that opens the number keypad in the one overlay (UX-56). */
export function NumberField({
  label,
  value,
  unit,
  min,
  max,
  decimals,
  onChange,
  help,
  error,
  changed,
  disabled,
  anchorId,
}: {
  label: string;
  value: number;
  unit?: string | undefined;
  min?: number | undefined;
  max?: number | undefined;
  /** Digits after the point; 0 (the default) takes whole numbers only. */
  decimals?: number | undefined;
  onChange: (value: number) => void;
  help?: string | undefined;
  error?: string | undefined;
  /** The value differs from what is saved: the field is marked "Changed" (LOOK21). */
  changed?: boolean | undefined;
  /** The count cannot change (LOOK365: no room for another runner); the box says so by being disabled. */
  disabled?: boolean | undefined;
  /** The `id` of the field's own box, for a deep link (`#gate-max-wait`); the field stays a child of its grid. */
  anchorId?: string | undefined;
}) {
  const [open, setOpen] = useState(false);
  const [buffer, setBuffer] = useState(String(value));
  const id = useId();
  const commit = (v: string) => {
    onChange(Number(v));
    setOpen(false);
  };
  return (
    <div
      className="ds-field"
      id={anchorId}
      data-width="short"
      data-invalid={Boolean(error) || undefined}
      data-changed={changed || undefined}
    >
      <div className="ds-field__head">
        <span className="ds-field__label" id={`${id}-l`}>
          {label}
        </span>
        {changed ? <ChangedMark /> : null}
      </div>
      {help ? <p className="ds-field__help">{help}</p> : null}
      {error ? <p className="ds-field__error">{error}</p> : null}
      <button
        type="button"
        className="ds-button ds-number"
        disabled={disabled}
        aria-labelledby={`${id}-l ${id}-v`}
        onClick={() => {
          setBuffer(String(value));
          setOpen(true);
        }}
      >
        <span id={`${id}-v`}>
          {value}
          {unit ? (unit === '%' ? unit : ` ${unit}`) : ''}
        </span>
      </button>
      {open ? (
        <PickerSheet
          title={label}
          onCancel={() => setOpen(false)}
          onDone={() => {
            const r = commitValue(buffer, { min, max, decimals });
            if (r.ok) commit(r.value);
          }}
          doneDisabled={!commitValue(buffer, { min, max, decimals }).ok}
        >
          <NumberKeypad
            embedded
            label={label}
            onChange={setBuffer}
            value={String(value)}
            {...(unit ? { unit } : {})}
            {...(min !== undefined ? { min } : {})}
            {...(max !== undefined ? { max } : {})}
            {...(decimals ? { decimals } : {})}
            onDone={commit}
            onCancel={() => setOpen(false)}
          />
        </PickerSheet>
      ) : null}
    </div>
  );
}

/** A visually hidden text (for screen readers). */
export function Hidden({ children }: { children: ReactNode }) {
  return <span className="ds-visually-hidden">{children}</span>;
}

/** Leave the page by posting a form to another address (GitHub's App manifest flow needs a POST). */
export function postForm(url: string, fields: Readonly<Record<string, string>>): void {
  const form = document.createElement('form');
  form.method = 'post';
  form.action = url;
  for (const [name, value] of Object.entries(fields)) {
    const field = document.createElement('input');
    field.type = 'hidden';
    field.name = name;
    field.value = value;
    form.appendChild(field);
  }
  document.body.appendChild(form);
  form.submit();
}

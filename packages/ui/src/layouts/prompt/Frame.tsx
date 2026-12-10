// The Prompt layout's window (slug `prompt`, "Prompt", CRSP479, LOOK104): the page is a shell session. Everything on
// screen is a shared part (`Frame` of the shell, the header and its Commands button, the menu, `Pane`, `KeyHints`);
// the prompt look is `prompt.css` under `layout-prompt`. This frame adds one line between the header and the menu: the
// place as a row of path segments with an arrow tip and a command field that finds areas, items and commands (the
// prototype's prompt line), and it draws the second menu row (the sub-pages of the current area) under the areas
// when the host passes `areas`. The areas and the menu stay the shared `TopMenu`; the page passes data and nodes only.
// Without `areas` or `commands` (a test, another host) the line shows the address and the menu is the plain one.
import { useMemo, useRef, useState, useId, type KeyboardEvent } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { PlaceTrail } from '../../components/FrameCrumb';
import { FrameExtrasContext, type FrameExtras } from '../../components/FrameExtras';
import {
  Frame,
  TopMenu,
  type FrameCommand,
  type FrameProps,
  type NavItem,
} from '../../components/Shell';

const HITS = 8;
/** The prototype shows the `crsp` command of a title, pane or choice as a prompt line. */
// CRSP792: the header logo is the first powerline segment, `CRSP` on the layout's violet with an arrow tail and a
// block caret; the second, thin segment in the sky colour is the tail of the same prompt.
const EXTRAS: FrameExtras = {
  commandLines: true,
  logo: (
    <span className="prompt-logo" aria-hidden="true">
      <span className="prompt-logo__seg">CRSP</span>
      <span className="prompt-logo__tail" />
      <span className="prompt-logo__caret" />
    </span>
  ),
};

/** The path segments of the place: the product command, then the area and the page, from the address. */
export function promptSegments(pathname: string): string[] {
  const parts = pathname.split('/').filter(Boolean);
  return ['crsp', ...(parts.length ? parts.slice(0, 3) : ['overview'])];
}

/** The segments from the frame's place when it has one (words a person knows), else from the address. */
function segmentsOf(pathname: string, place: FrameProps['place']): string[] {
  const trail = place?.trail ?? [];
  if (trail.length === 0) return promptSegments(pathname);
  return ['crsp', ...trail.slice(0, 3).map((t) => t.label.toLowerCase())];
}

function isHere(pathname: string, to: string, end?: boolean): boolean {
  if (end || to === '/') return pathname === to;
  return pathname === to || pathname.startsWith(to.endsWith('/') ? to : `${to}/`);
}

function CommandLine({ commands }: { commands: NonNullable<FrameProps['commands']> }) {
  const navigate = useNavigate();
  const listId = useId();
  const field = useRef<HTMLInputElement>(null);
  const blur = useRef<number | undefined>(undefined);
  const [q, setQ] = useState('');
  const [focus, setFocus] = useState(false);
  const [items, setItems] = useState<readonly FrameCommand[]>([]);
  const [active, setActive] = useState(0);
  const hits = useMemo(() => {
    const s = q.trim().toLowerCase();
    const found =
      s === ''
        ? items
        : items.filter((i) => `${i.label} ${i.hint ?? ''}`.toLowerCase().includes(s));
    return found.slice(0, HITS);
  }, [q, items]);
  const pick = (h: FrameCommand | undefined) => {
    if (!h) return;
    void navigate(h.to);
    setQ('');
    setFocus(false);
    field.current?.blur();
  };
  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActive((a) => Math.min(hits.length - 1, a + 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActive((a) => Math.max(0, a - 1));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      pick(hits[active]);
    } else if (e.key === 'Escape') {
      setQ('');
      setFocus(false);
      field.current?.blur();
    }
  };
  const open = focus && hits.length > 0;
  return (
    <div className="prompt-cmd">
      <span className="prompt-go" aria-hidden="true">
        ❯
      </span>
      <input
        ref={field}
        type="text"
        role="combobox"
        className="prompt-cmd__field"
        aria-label="Search areas, items and commands"
        aria-expanded={open}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={open ? `${listId}-${active}` : undefined}
        placeholder="Search areas, items and commands"
        value={q}
        autoComplete="off"
        spellCheck={false}
        onChange={(e) => {
          setQ(e.target.value);
          setActive(0);
        }}
        onFocus={() => {
          window.clearTimeout(blur.current);
          setFocus(true);
          void commands().then(setItems, () => undefined);
        }}
        onBlur={() => {
          blur.current = window.setTimeout(() => setFocus(false), 120);
        }}
        onKeyDown={onKeyDown}
      />
      {focus ? (
        <ul
          id={listId}
          role="listbox"
          className="prompt-hits"
          aria-label="Commands"
          hidden={!open}
        >
          {hits.map((h, i) => (
            <li
              key={h.id}
              id={`${listId}-${i}`}
              role="option"
              aria-selected={i === active}
              data-active={i === active ? 'true' : undefined}
              onMouseDown={(e) => {
                e.preventDefault();
                pick(h);
              }}
            >
              {h.label}
              {h.hint ? <small> {h.hint}</small> : null}
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

function PromptLine({
  place,
  commands,
}: {
  place: FrameProps['place'];
  commands: FrameProps['commands'];
}) {
  const { pathname } = useLocation();
  return (
    <div className="prompt-line ds-band" data-frame-band>
      {place && place.trail.length > 0 ? (
        <span className="prompt-path">
          <PlaceTrail place={place} />
        </span>
      ) : (
        <span className="prompt-path" aria-hidden="true">
          {segmentsOf(pathname, place).map((s, i) => (
            <span key={`${i}-${s}`} className="prompt-seg" data-i={Math.min(i, 4)}>
              {s}
            </span>
          ))}
        </span>
      )}
      {commands ? (
        <CommandLine commands={commands} />
      ) : (
        <>
          <span className="prompt-go" aria-hidden="true">
            ❯
          </span>
          <span className="prompt-caret" aria-hidden="true" />
        </>
      )}
    </div>
  );
}

export function PromptFrame({
  header,
  menu,
  areas,
  commands,
  place,
  ...rest
}: FrameProps) {
  const { pathname } = useLocation();
  const area = areas?.find(
    (a: NavItem) =>
      isHere(pathname, a.to, a.end) ||
      (a.pages ?? []).some((q) => isHere(pathname, q.to, q.end)),
  );
  const sub = (area?.pages ?? []).map((p) => ({
    to: p.to,
    label: p.label,
    ...(p.end ? { end: true } : {}),
  }));
  // LOOK101: when the host gives no areas, the area's section row (`Tabs section`) is drawn under the menu in a slot of
  // its own, as the prototype's second menu row; with areas the row of sub-pages below is that second row (LOOK104), and
  // the page's own section row goes into a hidden place, so the row is not drawn twice.
  const [sections, setSections] = useState<HTMLElement | null>(null);
  const extras = useMemo<FrameExtras>(
    () => ({ ...EXTRAS, sectionSlot: sections }),
    [sections],
  );
  return (
    <FrameExtrasContext.Provider value={extras}>
      <Frame
        {...rest}
        place={place}
        placeInBand
        areas={areas}
        commands={commands}
        header={
          <>
            {header}
            <PromptLine place={place} commands={commands} />
          </>
        }
        menu={
          sub.length > 0 ? (
            <>
              {menu}
              <div className="prompt-submenu">
                <TopMenu items={sub} label={`${area?.label ?? ''} sections`} />
              </div>
              <div hidden ref={setSections} />
            </>
          ) : (
            <>
              {menu}
              <div className="prompt-sections ds-band" ref={setSections} />
            </>
          )
        }
      />
    </FrameExtrasContext.Provider>
  );
}

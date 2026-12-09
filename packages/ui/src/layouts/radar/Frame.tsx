// The Radar layout's window (slug `radar`, "Radar", CRSP489, CRSP508): the pool as a radar scope. The frame is the
// prototype's (concept 14): one top block: the shared header as the radar topbar (CRSP792: the scope mark and CRSP, the version, the account
// and Commands, the pool status); the real main menu on top with the sub-menu of the current area under it; the prompt line (`❯ crsp Setup >
// Machines /setup/pool`) with its command field, which takes a node name or a command; then the page; and one foot
// line with the key hints and the time the data is from. The areas and the menu are the shared `TopMenu`, the header
// words and the account are the shared header's own; this frame only places them. The page passes data and nodes only.
// Without `areas` (a test, another host) the frame is the plain shared window.
import {
  cloneElement,
  isValidElement,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type ComponentProps,
  type KeyboardEvent,
  type ReactElement,
  type ReactNode,
  type RefObject,
} from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { FrameExtrasContext, useFrameExtras } from '../../components/FrameExtras';
import {
  Frame,
  Header,
  TopMenu,
  PhoneMenu,
  usePhone,
  type FrameCommand,
  type FrameProps,
  type NavItem,
} from '../../components/Shell';

type HeaderProps = ComponentProps<typeof Header>;

/** The radar scope mark of the topbar (CRSP792): a small scope with rings and a rotating conic sweep (still under
 * reduced motion), beside the wide-spaced word CRSP. Decoration; the header's product span carries the name. */
function RadarLogo() {
  return (
    <span className="radar-logo" aria-hidden="true">
      <span className="radar-scope">
        <span className="radar-scope__sweep" />
        <span className="radar-scope__blip" />
      </span>
      <span className="radar-logo__word">CRSP</span>
    </span>
  );
}

const HITS = 10;

function isHere(pathname: string, to: string, end?: boolean): boolean {
  if (end || to === '/') return pathname === to;
  return pathname === to || pathname.startsWith(to.endsWith('/') ? to : `${to}/`);
}

/** The area and the sub-page the path is in: the longest matching address wins, so `/pool/jobs` is Jobs, not Overview. */
export function placeOf(
  areas: readonly NavItem[],
  pathname: string,
): { area: NavItem | undefined; page: { to: string; label: string } | undefined } {
  const area = areas.find(
    (a) =>
      isHere(pathname, a.to, a.end) ||
      (a.pages ?? []).some((q) => isHere(pathname, q.to, q.end)),
  );
  const page =
    [...(area?.pages ?? [])]
      .filter((p) => isHere(pathname, p.to, p.end))
      .sort((a, b) => b.to.length - a.to.length)[0] ??
    // The console opens on `/`: the home area has no page of that address, its first page is where `/` leads (CRSP704).
    (pathname === '/' && area ? area.pages?.[0] : undefined);
  return { area, page };
}

/** The words of the place, "Area > Page"; a page named as its area ("Now" in "Now") is said once (CRSP704). */
export function placeWords(area: string | undefined, page: string | undefined): string {
  const names = [area, page].filter((n): n is string => Boolean(n));
  return names
    .filter((n, i) => i === 0 || n.toLowerCase() !== names[i - 1]!.toLowerCase())
    .join(' > ');
}

function isTyping(t: EventTarget | null): boolean {
  if (!(t instanceof HTMLElement)) return false;
  return (
    t.tagName === 'INPUT' ||
    t.tagName === 'TEXTAREA' ||
    t.tagName === 'SELECT' ||
    t.isContentEditable
  );
}

/** The command line: a field that finds a node by name or a command, and goes to it. Ctrl+K and / reach it; Esc leaves it. */
function CommandLine({
  commands,
  fieldRef,
}: {
  commands: () => Promise<readonly FrameCommand[]>;
  fieldRef: RefObject<HTMLInputElement | null>;
}) {
  const navigate = useNavigate();
  const listId = useId();
  const [q, setQ] = useState('');
  const [focus, setFocus] = useState(false);
  const [active, setActive] = useState(0);
  const [items, setItems] = useState<readonly FrameCommand[]>([]);
  const blur = useRef<number | undefined>(undefined);

  useEffect(() => () => window.clearTimeout(blur.current), []);

  // Keyboard first: Ctrl+K and `/` reach the field before the page's own handlers (capture phase); Esc leaves it.
  useEffect(() => {
    const onKey = (e: globalThis.KeyboardEvent) => {
      const field = fieldRef.current;
      if (!field) return;
      const plain = !e.ctrlKey && !e.metaKey && !e.altKey;
      if (
        ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') ||
        (plain && e.key === '/' && !isTyping(e.target))
      ) {
        e.preventDefault();
        e.stopImmediatePropagation();
        field.focus();
        field.select();
      }
    };
    document.addEventListener('keydown', onKey, true);
    return () => document.removeEventListener('keydown', onKey, true);
  }, [fieldRef]);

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
    fieldRef.current?.blur();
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
      fieldRef.current?.blur();
    }
  };

  const open = focus && hits.length > 0;
  const current = open ? hits[active] : undefined;
  return (
    <div className="radar-cmd">
      <span aria-hidden="true" className="radar-sign">
        ❯
      </span>
      <input
        ref={fieldRef}
        type="text"
        role="combobox"
        className="radar-cmd__field"
        aria-label="Search areas, items and commands"
        aria-expanded={open}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={current ? `${listId}-${active}` : undefined}
        aria-keyshortcuts="Control+K Meta+K /"
        placeholder="machine build-linux-01"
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
      <kbd className="ds-kbd" aria-hidden="true">
        /
      </kbd>
      {focus ? (
        <ul
          id={listId}
          role="listbox"
          className="radar-hits"
          aria-label="Commands"
          hidden={hits.length === 0 && q === ''}
        >
          {hits.length === 0 ? (
            <li className="radar-hits__none" role="presentation">
              Nothing matches. Clear the search to see every area.
            </li>
          ) : (
            hits.map((h, i) => (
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
                <span aria-hidden="true">❯</span> {h.label}
                {h.hint ? <small> {h.hint}</small> : null}
              </li>
            ))
          )}
        </ul>
      ) : null}
    </div>
  );
}

function Top({
  header,
  head,
  areas,
  commands,
}: {
  header: ReactNode;
  head: HeaderProps;
  areas: readonly NavItem[];
  commands: FrameProps['commands'];
}) {
  const { pathname } = useLocation();
  const phone = usePhone();
  const field = useRef<HTMLInputElement>(null);
  const { area, page } = placeOf(areas, pathname);
  const words = placeWords(area?.label, page?.label);
  const sub = (area?.pages ?? []).map((p) => ({
    to: p.to,
    label: p.label,
    ...(p.end ? { end: true } : {}),
  }));
  const extras = useFrameExtras();
  const logo = useMemo(() => ({ ...extras, logo: <RadarLogo /> }), [extras]);
  // The page's own shared header is the topbar (CRSP792); its Commands button goes to the field when there is one.
  const bar = isValidElement(header)
    ? cloneElement(header as ReactElement<HeaderProps>, {
        onPalette: () => (commands ? field.current?.focus() : head.onPalette()),
      })
    : header;
  return (
    <div className="radar-top">
      <FrameExtrasContext.Provider value={logo}>{bar}</FrameExtrasContext.Provider>
      <div className="radar-menu">
        {phone ? (
          <PhoneMenu items={areas} />
        ) : (
          <div className="radar-menu__panel">
            <TopMenu items={areas} />
            {sub.length > 0 ? (
              <div className="radar-submenu">
                <TopMenu items={sub} label={`${area?.label ?? ''} sections`} />
              </div>
            ) : null}
          </div>
        )}
      </div>
      {/* LOOK222 (D363): the prompt line names the place the menu and its section row already mark, so it is drawn only
          with its command field; a detail page's trail is the shared breadcrumb over the page. */}
      {commands ? (
        <div className="radar-prompt">
          <div className="radar-prompt__row ds-band" data-frame-band>
            <span className="radar-prompt__place">
              <span aria-hidden="true" className="radar-sign">
                ❯
              </span>{' '}
              <span>crsp</span> {words ? <b>{words}</b> : null}{' '}
              <code className="radar-dim">{pathname}</code>
            </span>
            <CommandLine commands={commands} fieldRef={field} />
          </div>
        </div>
      ) : null}
    </div>
  );
}

export function RadarFrame(props: FrameProps) {
  const { header, menu, areas, asOf, commands, hints, ...rest } = props;
  const head =
    isValidElement<HeaderProps>(header) && header.type === Header
      ? header.props
      : undefined;
  const foot =
    asOf || hints ? (
      <div className="radar-foot">
        {hints}
        {asOf ? <span className="radar-foot__asof">{asOf}</span> : null}
      </div>
    ) : undefined;
  if (!head || !areas || areas.length === 0)
    return <Frame {...rest} header={header} menu={menu} hints={foot} />;
  return (
    <Frame
      {...rest}
      header={<Top header={header} head={head} areas={areas} commands={commands} />}
      menu={null}
      hints={foot}
    />
  );
}

// The frame of every signed-in screen (web-console spec 4.0): header, top menu (component 2), banner slot,
// activity strip (component 27) and the page. Landmarks: header, nav, main (UX-17).
import {
  useEffect,
  useId,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { useMenuPlacement } from '../layouts/menuPlacement';
import { Button } from './Button';
import { Tabs } from './Controls';
import { Icon, type IconName } from './Icon';
import { useHeaderLive } from './FrameExtras';
import { useKeyHints } from './KeyHints';
import { isTextEntry } from './Navigation';
import { formatDateTime } from './format';
import { usePopoverDismiss } from './Popover';
import { PickerSheet } from './PickerSheet';
import { Progress } from './Progress';
import { Status } from './Status';

export interface NavItem {
  to: string;
  label: string;
  end?: boolean | undefined;
  /** A small mark before the label (a glyph; decoration, the label carries the meaning). */
  glyph?: string | undefined;
  /** The area's icon in the phone tab bar, from the shared set (LOOK224); an area without one shows a dot. */
  icon?: IconName | undefined;
  /** The sub-pages of this area. The rail menu shows them under the area while it is the current one. */
  pages?:
    | readonly {
        to: string;
        label: string;
        end?: boolean | undefined;
        /** Other addresses that belong to this page (a run or job page is under Timeline; LOOK350). */
        also?: readonly string[] | undefined;
      }[]
    | undefined;
}

export interface TopMenuProps {
  items: readonly NavItem[];
  label?: string;
  /** `top` (default): one row of areas. `rail`: a column at the left (tabs on a tablet, a toggle on a phone). */
  placement?: 'top' | 'rail' | undefined;
  /** The keys 1 to 9 open the first nine areas. On for `rail`, off for `top` unless asked. */
  numberKeys?: boolean | undefined;
  /** The words of the rail's phone toggle and its key hint. */
  words?: Partial<RailWords> | undefined;
}

export interface RailWords {
  /** `{here}` is the open area. */
  open: string;
  close: string;
  keyHint: string;
}

export const DEFAULT_RAIL_WORDS: RailWords = {
  open: 'Menu: {here}',
  close: 'Close the menu',
  keyHint: 'Go to an area',
};

function isHere(pathname: string, to: string, end?: boolean): boolean {
  if (end || to === '/') return pathname === to;
  return pathname === to || pathname.startsWith(to.endsWith('/') ? to : `${to}/`);
}

/** A page is open at its own address or at one of its `also` addresses. */
function pageIsHere(
  pathname: string,
  p: { to: string; end?: boolean | undefined; also?: readonly string[] | undefined },
): boolean {
  return isHere(pathname, p.to, p.end) || (p.also ?? []).some((a) => isHere(pathname, a));
}

/** An area is current at its own address or at any of its pages (LOOK210: Pool opens Runs, and Jobs and States are Pool too). */
function areaHere(pathname: string, i: NavItem): boolean {
  return (
    isHere(pathname, i.to, i.end) || (i.pages ?? []).some((p) => pageIsHere(pathname, p))
  );
}

/** The area's link. An area with pages is marked by `aria-current` here, because the address of the link alone does not say it. */
function AreaLink({
  item,
  all,
  children,
  ...rest
}: {
  item: NavItem;
  /** The areas of the menu: one area is current, the first whose pages the address is in (LOOK352: /pool/board is Pool,
   * not Setup, although Setup's own address /pool starts it). */
  all: readonly NavItem[];
  children: ReactNode;
  'aria-keyshortcuts'?: string;
}) {
  const { pathname } = useLocation();
  if (!item.pages || item.pages.length === 0) {
    return (
      <NavLink
        to={item.to}
        {...(item.end ? { end: true } : {})}
        className={() => 'ds-topmenu__link'}
        {...rest}
      >
        {children}
      </NavLink>
    );
  }
  return (
    <Link
      to={item.to}
      className="ds-topmenu__link"
      {...(all.find((a) => areaHere(pathname, a)) === item
        ? { 'aria-current': 'page' as const }
        : {})}
      {...rest}
    >
      {children}
    </Link>
  );
}

/** Digits 1 to 9 open the area with that number, unless the user is typing or holds a modifier. */
function useNumberKeys(items: readonly NavItem[], on: boolean): void {
  const navigate = useNavigate();
  useEffect(() => {
    if (!on) return;
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || e.shiftKey) return;
      if (!/^[1-9]$/.test(e.key) || isTextEntry(e.target)) return;
      const item = items[Number(e.key) - 1];
      if (!item) return;
      e.preventDefault();
      void navigate(item.to);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [items, on, navigate]);
}

export function TopMenu({
  items,
  label = 'Areas',
  placement,
  numberKeys,
  words,
}: TopMenuProps) {
  // A layout may ask for the rail (CRSP509, `MenuPlacementContext`); the page's own choice wins when it makes one.
  const asked = useMenuPlacement();
  if ((placement ?? asked ?? 'top') === 'rail')
    return <RailMenu items={items} label={label} numberKeys={numberKeys} words={words} />;
  return <FlatMenu items={items} label={label} numberKeys={numberKeys === true} />;
}

function FlatMenu({
  items,
  label,
  numberKeys,
}: {
  items: readonly NavItem[];
  label: string;
  numberKeys: boolean;
}) {
  useNumberKeys(items, numberKeys);
  return (
    <nav className="ds-topmenu" aria-label={label}>
      <ul className="ds-topmenu__list ds-band" data-frame-band>
        {items.map((i, at) => (
          <li key={i.to}>
            <AreaLink
              item={i}
              all={items}
              {...(numberKeys && at < 9 ? { 'aria-keyshortcuts': String(at + 1) } : {})}
            >
              {i.glyph ? (
                <span className="ds-topmenu__glyph" aria-hidden="true">
                  {i.glyph}
                </span>
              ) : null}
              {numberKeys && at < 9 ? (
                <span className="ds-topmenu__num" aria-hidden="true">
                  {at + 1}
                </span>
              ) : null}
              {i.label}
            </AreaLink>
          </li>
        ))}
      </ul>
    </nav>
  );
}

/**
 * The rail menu (component 2, `placement: rail`; D161). A column of areas at the left on a wide view, the sub-pages of
 * the current area under it; one row of tabs on a tablet; one Menu button that opens the list on a phone. The width
 * breaks are in the stylesheet. Arrow keys move along it, Home and End jump, 1 to 9 open an area, Esc closes the
 * phone menu and puts the focus back on its button. The open area is marked by `aria-current` only.
 */
function RailMenu({
  items,
  label,
  numberKeys = true,
  words,
}: {
  items: readonly NavItem[];
  label: string;
  numberKeys?: boolean | undefined;
  words?: Partial<RailWords> | undefined;
}) {
  const w = { ...DEFAULT_RAIL_WORDS, ...words };
  const { pathname } = useLocation();
  const [open, setOpen] = useState(false);
  const nav = useRef<HTMLElement>(null);
  useEffect(() => setOpen(false), [pathname]);
  useNumberKeys(items, numberKeys);
  useKeyHints(numberKeys ? [{ keys: '1-9', does: w.keyHint }] : []);
  const here = items.find((i) => areaHere(pathname, i));

  const onKeyDown = (e: KeyboardEvent<HTMLElement>) => {
    if (e.key === 'Escape' && open) {
      e.preventDefault();
      e.stopPropagation();
      setOpen(false);
      nav.current?.querySelector<HTMLElement>('[data-menu-toggle] button')?.focus();
      return;
    }
    const keys = ['ArrowDown', 'ArrowUp', 'ArrowRight', 'ArrowLeft', 'Home', 'End'];
    if (!keys.includes(e.key) || e.ctrlKey || e.metaKey || e.altKey || e.shiftKey) return;
    const links = Array.from(
      nav.current?.querySelectorAll<HTMLElement>(
        'a.ds-topmenu__link, a.ds-topmenu__sublink',
      ) ?? [],
    );
    const at = links.indexOf(e.target as HTMLElement);
    if (at < 0) return;
    const next =
      e.key === 'Home'
        ? 0
        : e.key === 'End'
          ? links.length - 1
          : e.key === 'ArrowDown' || e.key === 'ArrowRight'
            ? Math.min(links.length - 1, at + 1)
            : Math.max(0, at - 1);
    e.preventDefault();
    // The page-wide arrow movement must not move the focus a second time.
    e.stopPropagation();
    links[next]?.focus();
  };

  return (
    <nav
      ref={nav}
      className="ds-topmenu ds-topmenu--rail"
      aria-label={label}
      data-placement="rail"
      data-open={open || undefined}
      onKeyDown={onKeyDown}
    >
      <TopMenuButton
        open={open}
        here={here?.label ?? label}
        onToggle={() => setOpen((o) => !o)}
        words={{ open: w.open, close: w.close }}
      />
      <ul className="ds-topmenu__list ds-topmenu__rail">
        {items.map((i, at) => {
          const current = i === here;
          return (
            <li key={i.to} data-current={current || undefined}>
              <AreaLink
                item={i}
                all={items}
                {...(numberKeys && at < 9 ? { 'aria-keyshortcuts': String(at + 1) } : {})}
              >
                {numberKeys && at < 9 ? (
                  <span className="ds-topmenu__num" aria-hidden="true">
                    {at + 1}
                  </span>
                ) : null}
                {i.glyph ? (
                  <span className="ds-topmenu__glyph" aria-hidden="true">
                    {i.glyph}
                  </span>
                ) : null}
                {i.label}
              </AreaLink>
              {current && i.pages && i.pages.length > 0 ? (
                <ul className="ds-topmenu__pages" aria-label={i.label}>
                  {i.pages.map((p) => (
                    <li key={p.to}>
                      <NavLink
                        to={p.to}
                        {...(p.end ? { end: true } : {})}
                        className={() => 'ds-topmenu__sublink'}
                      >
                        {p.label}
                      </NavLink>
                    </li>
                  ))}
                </ul>
              ) : null}
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

/** The width under which a frame draws the phone menu (`PhoneMenu`, the bottom tab bar). The same break the layouts' phone rules use. */
export const PHONE_QUERY = '(max-width: 699px)';

/** True while the window is phone-wide. A window with no `matchMedia` (a test, a server) is never a phone. */
export function usePhone(): boolean {
  const read = () =>
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia(PHONE_QUERY).matches;
  const [phone, setPhone] = useState(read);
  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return;
    const m = window.matchMedia(PHONE_QUERY);
    const on = () => setPhone(m.matches);
    on();
    m.addEventListener('change', on);
    return () => m.removeEventListener('change', on);
  }, []);
  return phone;
}

export interface PhoneMenuWords {
  /** The last slot of the tab bar, which opens the sheet of the other areas. */
  more: string;
  /** The title of that sheet. */
  title: string;
  /** The sheet's own close button (the title bar has a cross as well). */
  close: string;
  /** The Commands button in the sheet. */
  commands: string;
  /** The label of the page row at the top of the page; `{area}` is the open area. */
  pages: string;
}

export const DEFAULT_PHONE_MENU_WORDS: PhoneMenuWords = {
  more: 'More',
  title: 'More',
  close: 'Close',
  commands: 'Commands',
  pages: '{area} sections',
};

/** How many areas the phone tab bar shows before its More slot: four areas and More are five slots (LOOK224, D367). */
export const PHONE_TAB_SLOTS = 4;

/** The page of an area that the address is in: the longest matching address wins; a page the menu does not list (a run, a job) belongs to the first. */
function pageHere(pathname: string, area: NavItem | undefined): string {
  const pages = area?.pages ?? [];
  const hit = [...pages]
    .filter((p) => pageIsHere(pathname, p))
    .sort((a, b) => b.to.length - a.to.length)[0];
  return hit?.to ?? pages[0]?.to ?? '';
}

/**
 * The menu of a phone (LOOK224, owner decision D367; component 2). The areas are a tab bar fixed to the foot of the
 * window, always on screen as in a phone app: each slot an icon from the shared set and a short label, 44 px at least,
 * the open area marked by `aria-current`. The first `slots` areas have a slot each; the rest are behind a last More
 * slot that opens the shared `PickerSheet` (a bottom sheet: focus goes in and stays in, Escape closes, focus returns to
 * More) listing them, with Commands and a `footer` (the app version) under them. While the open page is one of those,
 * More is marked. The open area's pages are one row of tabs at the top of the page that scrolls sideways (LOOK219), so
 * switching Runs and Jobs needs no menu. The page leaves room at its foot for the bar (`--ds-tabbar-space`), and the
 * action bar, the key-hint bar and the bottom panels sit above it. The data is `NavItem[]` (`icon`, `pages`); the page
 * passes data only.
 */
export function PhoneMenu({
  items,
  label = 'Areas',
  words,
  onCommands,
  footer,
  slots = PHONE_TAB_SLOTS,
  pagesScroll = true,
}: {
  items: readonly NavItem[];
  label?: string;
  words?: Partial<PhoneMenuWords> | undefined;
  /** Shown as a Commands button in the More sheet; pressed, the sheet closes first. */
  onCommands?: (() => void) | undefined;
  /** What else stays in the More sheet, for example the version of the app. */
  footer?: ReactNode;
  /** How many areas get a slot of their own before More. With no Commands, no footer and one area more at most, there is no More. */
  slots?: number | undefined;
  /** True (LOOK219): the page row stays one line and scrolls sideways. False: it wraps onto more rows, as UX-68 says of every tab row. */
  pagesScroll?: boolean | undefined;
}) {
  const w = { ...DEFAULT_PHONE_MENU_WORDS, ...words };
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const here = items.find((i) => areaHere(pathname, i));
  const [open, setOpen] = useState(false);
  const sheet = useId();
  useEffect(() => setOpen(false), [pathname]);
  // Commands and the footer live in the More sheet, so with them More is always there; without them, five areas or
  // fewer fill the bar and there is no More.
  const extras = onCommands !== undefined || (footer !== undefined && footer !== null);
  const fits = !extras && items.length <= slots + 1;
  const shown = fits ? items : items.slice(0, slots);
  const rest = fits ? [] : items.slice(slots);
  const moreHere = here !== undefined && rest.includes(here);
  const close = () => setOpen(false);
  return (
    <>
      {here?.pages && here.pages.length > 0 ? (
        <div className="ds-band" data-frame-band>
          <Tabs
            label={w.pages.replace('{area}', here.label)}
            scroll={pagesScroll}
            tabs={here.pages.map((p) => ({ id: p.to, label: p.label }))}
            current={pageHere(pathname, here)}
            onChange={(to) => void navigate(to)}
          />
        </div>
      ) : null}
      <nav className="ds-tabbar" aria-label={label} data-tabbar>
        <ul className="ds-tabbar__list">
          {shown.map((i) => (
            <li key={i.to}>
              <Link
                to={i.to}
                className="ds-tabbar__tab"
                {...(i === here ? { 'aria-current': 'page' as const } : {})}
              >
                <Icon name={i.icon ?? 'dot'} size="nav" />
                <span className="ds-tabbar__label">{i.label}</span>
              </Link>
            </li>
          ))}
          {!fits ? (
            <li>
              <button
                type="button"
                className="ds-tabbar__tab"
                aria-haspopup="dialog"
                aria-expanded={open}
                aria-controls={open ? sheet : undefined}
                {...(moreHere ? { 'aria-current': true } : {})}
                onClick={() => setOpen(true)}
              >
                <Icon name="more" size="nav" />
                <span className="ds-tabbar__label">{w.more}</span>
              </button>
            </li>
          ) : null}
        </ul>
      </nav>
      {open ? (
        <PickerSheet title={w.title} onCancel={close} cancelLabel={w.close}>
          <nav
            id={sheet}
            className="ds-phonemenu"
            aria-label={w.more}
            onClick={(e) => {
              // A link to the page you are on changes no address, so the sheet is closed by the press itself.
              if ((e.target as HTMLElement).closest('a')) close();
            }}
          >
            <ul className="ds-phonemenu__list">
              {rest.map((i) => (
                <li
                  key={i.to}
                  className="ds-phonemenu__area"
                  data-current={i === here || undefined}
                >
                  <AreaLink item={i} all={items}>
                    {i.label}
                  </AreaLink>
                </li>
              ))}
            </ul>
            {onCommands || footer ? (
              <div className="ds-phonemenu__foot">
                {onCommands ? (
                  <Button
                    onPress={() => {
                      close();
                      window.setTimeout(onCommands, 0);
                    }}
                  >
                    {w.commands}
                  </Button>
                ) : null}
                {footer}
              </div>
            ) : null}
          </nav>
        </PickerSheet>
      ) : null}
    </>
  );
}

/** The phone's one Menu button, on the frame edge like the top menu it opens (UX-69, UX-15). */
export function TopMenuButton({
  open,
  here,
  onToggle,
  words,
}: {
  open: boolean;
  /** The label of the open area. */
  here: string;
  onToggle: () => void;
  /** Other words for the two states; `{here}` is the open area. */
  words?: { open: string; close: string } | undefined;
}) {
  return (
    <div className="ds-topmenu__toggle ds-band" data-frame-band data-menu-toggle>
      <Button onPress={onToggle}>
        {open
          ? (words?.close ?? 'Close the menu')
          : (words?.open ?? 'Menu: {here}').replace('{here}', here)}
      </Button>
    </div>
  );
}

/** Component 2 (amended by 112, UX-112): where you are. A sub-page also shows one Back link to its parent, the last
 * step of the trail that has an address; `back` is its sentence, `{name}` the parent's name (`Back to {name}`). */
export function Breadcrumbs({
  trail,
  back,
}: {
  trail: readonly { to?: string; label: string }[];
  back?: string | undefined;
}) {
  const parent = [...trail.slice(0, -1)].reverse().find((t) => t.to);
  return (
    <nav className="ds-breadcrumbs" aria-label="You are here">
      <ol className="ds-breadcrumbs__list">
        {trail.map((t, i) => (
          <li key={`${t.label}-${i}`}>
            {t.to && i < trail.length - 1 ? (
              <Link to={t.to} className="ds-link">
                {t.label}
              </Link>
            ) : (
              <span aria-current={i === trail.length - 1 ? 'page' : undefined}>
                {t.label}
              </span>
            )}
          </li>
        ))}
        {back && parent?.to ? (
          <li className="ds-breadcrumbs__back" data-back>
            <Link to={parent.to} className="ds-link">
              {back.replace('{name}', parent.label)}
            </Link>
          </li>
        ) : null}
      </ol>
    </nav>
  );
}

export interface GitHubSignInState {
  state: 'active' | 'ended';
  /** When an active sign-in ends (an ISO time), if known. */
  expiresAt?: string | undefined;
}

/** The account button and its menu: who you are, your GitHub sign-in, sign-in again, sign out (LOOK15). */
export function UserMenu({
  login,
  role,
  onSignOut,
  busy,
  githubSignIn,
  onSignInAgain,
  signInAgainBusy = false,
}: {
  login: string;
  role: string;
  onSignOut: () => void;
  busy: boolean;
  githubSignIn?: GitHubSignInState | undefined;
  onSignInAgain?: (() => void) | undefined;
  signInAgainBusy?: boolean | undefined;
}) {
  const [open, setOpen] = useState(false);
  const { buttonRef, panelRef } = usePopoverDismiss(open, () => setOpen(false));
  const ended = githubSignIn?.state === 'ended';
  return (
    <div className="ds-usermenu">
      <button
        ref={buttonRef}
        type="button"
        className="ds-button"
        aria-expanded={open}
        aria-controls="ds-usermenu-panel"
        onClick={() => setOpen((o) => !o)}
      >
        <Icon name="person" />
        {login}
        {githubSignIn ? (
          <span
            className="ds-usermenu__dot"
            data-github={githubSignIn.state}
            role="img"
            aria-label={ended ? 'GitHub sign-in ended' : 'Signed in to GitHub'}
          />
        ) : null}
      </button>
      {open ? (
        <div
          ref={panelRef}
          id="ds-usermenu-panel"
          className="ds-popover"
          role="group"
          aria-label="Account"
        >
          <p className="ds-text">
            Signed in as <strong className="ds-strong">{login}</strong>, role {role}.
          </p>
          {githubSignIn ? (
            ended ? (
              <Status kind="waiting" word="GitHub sign-in: ended" />
            ) : (
              <p className="ds-text">
                {githubSignIn.expiresAt
                  ? `GitHub sign-in: active until ${formatDateTime(githubSignIn.expiresAt)}`
                  : 'GitHub sign-in: active'}
              </p>
            )
          ) : null}
          {ended && onSignInAgain ? (
            <Button
              onPress={onSignInAgain}
              busy={signInAgainBusy}
              busyLabel="Opening GitHub"
            >
              Sign in with GitHub again
            </Button>
          ) : null}
          <Button onPress={onSignOut} busy={busy} busyLabel="Signing out">
            Sign out
          </Button>
        </div>
      ) : null}
    </div>
  );
}

/** The product's short name: the only product name the topbar shows (CRSP792, owner rule A). */
export const PRODUCT_SHORT = 'CRSP';

export function Header({
  product,
  status,
  needs,
  paletteHint,
  onPalette,
  menu,
  asOf,
}: {
  product: string;
  status?: ReactNode | undefined;
  /** The Needs-you count (component 100, `count`), after the live mark. */
  needs?: ReactNode | undefined;
  paletteHint: string;
  onPalette: () => void;
  menu?: ReactNode | undefined;
  /** When the data on screen is from ("Data as of 2026-11-29 14:32"). */
  asOf?: ReactNode | undefined;
}) {
  const { live } = useHeaderLive();
  // D442, D466 (LOOK258): the one top bar of every layout. The product is the CRSP mark the layout's CSS draws
  // (`topbar-logos.css`); its long name is the accessible name, never visible text. Left: the version, then the page's
  // live mark (`HeaderLive`). Right, in one box: Commands, then the account last. No role text.
  return (
    <header className="ds-header">
      <div className="ds-header__frame ds-band" data-frame-band>
        <div className="ds-header__group" data-layout-group>
          <span className="ds-header__product" role="img" aria-label={product}>
            <span className="ds-header__wordmark">{PRODUCT_SHORT}</span>
          </span>
          <span className="ds-header__state">
            <span className="ds-header__status">{status}</span>
            <span className="ds-header__live">{live}</span>
            {needs ? <span className="ds-header__needs">{needs}</span> : null}
            {asOf ? <span className="ds-header__asof">{asOf}</span> : null}
          </span>
        </div>
        <div className="ds-header__group" data-layout-group>
          <button
            type="button"
            className="ds-button ds-header__commands"
            onClick={onPalette}
            aria-keyshortcuts="Control+K Meta+K"
          >
            Commands <kbd className="ds-kbd">{paletteHint}</kbd>
          </button>
          <span className="ds-header__login">{menu}</span>
        </div>
      </div>
    </header>
  );
}

export interface ActivityJob {
  id: string;
  label: string;
  value?: number | undefined;
  max?: number | undefined;
  left?: string | undefined;
}

/** Component 27: running work in one strip. Closed it is one line with the lead job and a bar. */
export function ActivityStrip({ jobs }: { jobs: readonly ActivityJob[] }) {
  const [open, setOpen] = useState(false);
  const lead = jobs[0];
  if (!lead) return null;
  return (
    <section className="ds-strip" aria-label="Running work" data-layout-group>
      <button
        type="button"
        className="ds-button"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
      >
        {open ? 'Hide' : 'Show'}
      </button>
      <span className="ds-strip__lead">
        {lead.label}
        {lead.left ? `, ${lead.left}` : ''}
      </span>
      <Progress label={lead.label} value={lead.value} max={lead.max} />
      {open ? (
        <ul className="ds-list">
          {jobs.map((j) => (
            <li key={j.id}>{j.label}</li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}

/** What a layout's `Frame` takes: the slots of the window. The page passes data and nodes only. */
export interface FrameProps {
  header: ReactNode;
  menu: ReactNode;
  banner?: ReactNode | undefined;
  strip?: ReactNode | undefined;
  /** The key-hint bar at the window foot (`KeyHints`). */
  hints?: ReactNode | undefined;
  /** The status line (component 101, `StatusLine`), at the foot above the key-hint bar. */
  status?: ReactNode | undefined;
  /** Where the menu sits: `top` (default) above the page, `rail` in a column at its left. */
  menuPlacement?: 'top' | 'rail' | undefined;
  /**
   * The areas with the sub-pages of each (`NavItem.pages`), for a layout that draws the menu and its second row itself
   * (Radar). Optional and additive: Terminal and the other layouts ignore it and draw `menu`.
   */
  areas?: readonly NavItem[] | undefined;
  /** When the data on screen is from, as a node that carries its own words ("Data as of 14:05"). Ignored by layouts that do not draw it. */
  asOf?: ReactNode | undefined;
  /**
   * Finds what a command line can open: areas, machines, runners, repositories and commands. Called when the field is
   * focused; a layout without a command line ignores it.
   */
  commands?: (() => Promise<readonly FrameCommand[]>) | undefined;
  /**
   * Where the page is, as data (CRSP511): the trail of places from the area down and the address. A layout that
   * draws its own place bar or breadcrumb reads it (Bulletin); the others leave it unused, so it changes nothing.
   */
  place?: FramePlace | undefined;
  /** The layout draws the place as its own band (Radar, Prompt, Bulletin): the frame then adds no breadcrumb over the page (CRSP715). */
  placeInBand?: boolean | undefined;
  /** What needs the owner, for a layout that draws its own status banner (CRSP509, Mission Control). The Terminal
   * frame ignores it. */
  attention?: FrameAttention | undefined;
  children: ReactNode;
}

/** One entry a layout's command line can open: a word, a group word for the right edge, and the route it goes to. */
export interface FrameCommand {
  id: string;
  label: string;
  hint?: string | undefined;
  to: string;
}

/** One step of the trail: its words, and its address when it is not the page itself. */
export interface FrameTrailStep {
  label: string;
  to?: string | undefined;
}

/** Where the page is: the trail (area first) and the address of the page. */
export interface FramePlace {
  trail: readonly FrameTrailStep[];
  path: string;
}

/** One thing that needs the owner: a sentence and the link that fixes it. */
export interface AttentionItem {
  id: string;
  text: string;
  action: string;
  to: string;
}

/** The banner's state word and tone (the worst state) and its items, the most urgent first. */
export interface FrameAttention {
  tone: 'problem' | 'needs-you';
  word: string;
  items: readonly AttentionItem[];
}

// The Terminal layout's frame (layout `current`) lives in `layouts/current/Frame.tsx`; this re-export keeps the old import path.
export { Frame } from '../layouts/current/Frame';

export interface StatusLineProps {
  /** Where you are, in words. */
  place?: ReactNode | undefined;
  /** The live mark (component 99). */
  live?: ReactNode | undefined;
  /** When the data is from (`DateTime`). */
  asOf?: ReactNode | undefined;
  /** The keys of the page, `<KeyHints variant="inline" />`. */
  hints?: ReactNode | undefined;
  /** The command that reads the same thing, `<CommandEcho />`. */
  cli?: ReactNode | undefined;
}

/**
 * Component 101: the line at the foot of the frame. One line in the mono font that wraps on a phone, each slot
 * optional; a slot with nothing is not drawn, and a line with no slot is not drawn at all. The action bar sits above it.
 */
export function StatusLine({ place, live, asOf, hints, cli }: StatusLineProps) {
  const slots: [string, ReactNode][] = [
    ['place', place],
    ['live', live],
    ['asof', asOf],
    ['hints', hints],
    ['cli', cli],
  ];
  const drawn = slots.filter(([, v]) => v !== undefined && v !== null && v !== false);
  if (drawn.length === 0) return null;
  return (
    <footer className="ds-statusline" aria-label="Status">
      <div className="ds-statusline__row ds-band" data-frame-band>
        {drawn.map(([k, v]) => (
          <span key={k} className="ds-statusline__slot" data-slot={k}>
            {v}
          </span>
        ))}
      </div>
    </footer>
  );
}

/** A table of shortcuts, for the `?` overlay. */
export function ShortcutTable({
  items,
}: {
  items: readonly { keys: string; does: string }[];
}) {
  return (
    <dl className="ds-facts">
      {items.map((s) => (
        <div className="ds-facts__row" key={s.keys}>
          <dt>
            <kbd className="ds-kbd">{s.keys}</kbd>
          </dt>
          <dd>{s.does}</dd>
        </div>
      ))}
    </dl>
  );
}

/** One row of a result list (palette): a button that goes or runs. */
export function ResultList({
  label,
  items,
  active,
  onPick,
}: {
  label: string;
  items: readonly { id: string; label: string; hint?: string }[];
  active: number;
  onPick: (id: string) => void;
}) {
  return (
    <ul className="ds-results" role="listbox" aria-label={label}>
      {items.map((it, i) => (
        <li key={it.id} role="option" aria-selected={i === active}>
          <button
            type="button"
            className="ds-results__item"
            data-active={i === active || undefined}
            tabIndex={-1}
            onClick={() => onPick(it.id)}
          >
            {it.label}
            {it.hint ? <span className="ds-results__hint"> {it.hint}</span> : null}
          </button>
        </li>
      ))}
    </ul>
  );
}

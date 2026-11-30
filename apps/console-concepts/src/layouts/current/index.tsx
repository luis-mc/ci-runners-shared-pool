// Terminal (LOOK82, was Current console): the console as it ships today, drawn from the prototype's demo data. The frame, the pages and
// the parts are the real ones of @crsp/ui (packages/ui) laid out the way apps/controller-console lays them out: the
// header, the area row, a title with its lead, one row of tabs for Setup and Pool, panes with the title in the border,
// count tiles, tables, the action bar and the key-hint bar. Every word comes from src/data.ts, every colour from the
// --t-* variables (theme.ts holds the console's own values).
import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowNavigation,
  Dialog,
  Frame,
  Header,
  KeyHints,
  Page,
  PageHeader,
  SearchList,
  Status,
  Tabs,
  TopMenuButton,
  UserMenu,
} from '@crsp/ui';
import './current.css';
import type { LayoutProps } from '../../screens.ts';
import { useMedia } from '../../parts/live.tsx';
import { BODIES } from './screens.tsx';

/** The areas: one row on a wide screen; on a phone one Menu button that opens the list. */
function AreaRow({ props }: { props: LayoutProps }) {
  const { nav, ui } = props;
  const narrow = useMedia('(max-width: 600px)');
  const [open, setOpen] = useState(false);
  useEffect(() => setOpen(false), [props.screen]);
  const row = (
    <nav className="ds-topmenu" aria-label={ui.shell.areas}>
      <ul className="ds-topmenu__list ds-band" data-frame-band>
        {nav.areas.map((a) => (
          <li key={a.id}>
            {a.href === null ? (
              <span className="ds-topmenu__link" aria-disabled="true">
                {a.label}
              </span>
            ) : (
              <Link
                className="ds-topmenu__link"
                to={a.href}
                aria-current={a.current ? 'page' : undefined}
              >
                {a.label}
              </Link>
            )}
          </li>
        ))}
      </ul>
    </nav>
  );
  if (!narrow) return row;
  return (
    <>
      <TopMenuButton
        open={open}
        here={nav.area.label}
        onToggle={() => setOpen((o) => !o)}
      />
      {open ? row : null}
    </>
  );
}

function Palette({ props, onClose }: { props: LayoutProps; onClose: () => void }) {
  const { nav, ui } = props;
  const to = useNavigate();
  return (
    <Dialog title={ui.shell.commandsTitle} onClose={onClose} initialFocus="first">
      <SearchList
        items={nav.commands.map((c) => ({
          id: c.id,
          label: c.label,
          hint: c.href ? c.hint : ui.shell.notBuilt,
        }))}
        onPick={(id) => {
          const hit = nav.commands.find((c) => c.id === id);
          if (hit?.href) {
            onClose();
            to(hit.href);
          }
        }}
        label={ui.shell.commandsSearch}
        empty={ui.shell.commandsEmpty}
        autoFocus
      />
    </Dialog>
  );
}

export default function CurrentConsole(props: LayoutProps) {
  const { data, ui, nav, screen } = props;
  const [palette, setPalette] = useState(false);
  const go = useNavigate();
  const head = data.pages[screen];
  const Body = BODIES[screen];
  const h = nav.header;
  const here = nav.sub.find((s) => s.current);
  // Ctrl+K and Cmd+K open the palette, as in the console.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPalette(true);
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);
  return (
    <>
      <ArrowNavigation>
        <Frame
          header={
            <Header
              product={h.product}
              status={<Status kind="ok" word={h.status} />}
              live={<Status kind="ok" word={h.live} />}
              paletteHint={ui.shell.paletteHint}
              onPalette={() => setPalette(true)}
              menu={
                <UserMenu
                  login={h.login}
                  role={h.role}
                  busy={false}
                  onSignOut={() => undefined}
                />
              }
            />
          }
          menu={<AreaRow props={props} />}
          hints={
            <KeyHints items={nav.keys.map((k) => ({ keys: k.key, does: k.label }))} />
          }
        >
          <Page>
            <PageHeader title={head.title} {...(head.lead ? { lead: head.lead } : {})} />
            {nav.sub.length > 0 ? (
              <Tabs
                label={nav.subLabel}
                tabs={nav.sub.map((s) => ({ id: s.id, label: s.label }))}
                current={here?.id ?? ''}
                onChange={(id) => {
                  const hit = nav.sub.find((s) => s.id === id);
                  if (hit?.href) go(hit.href);
                }}
              />
            ) : null}
            <Body {...props} />
          </Page>
        </Frame>
      </ArrowNavigation>
      {palette ? <Palette props={props} onClose={() => setPalette(false)} /> : null}
    </>
  );
}

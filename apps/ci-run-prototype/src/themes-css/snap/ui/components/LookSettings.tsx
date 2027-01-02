// Component 96 (Look settings, CRSP470): the whole of Settings, Look in every layout: Layout picker (94), Theme
// choice (42 with the swatch 95), Graphs, Text size (105) and Mode, in that order, each saved at once. The part holds
// no server call: the page gives it the look on screen and takes each change as one patch (`lookPreferences`). The
// words are the "Layout words" and "Theme words" of content.md.
import { useState, type ReactNode } from 'react';
import { ChoiceField } from './Fields';
import { LayoutPicker } from './LayoutPicker';
import { TextSizeChoice } from './TextSizeChoice';
import { Segmented, Tabs } from './Controls';
import { Section, Stack } from './layout';

import {
  EXTRA_SCHEME_CHOICES,
  LAYOUT_SCHEMES,
  MACHINE_SCHEMES,
  THEME_CHOICES,
  layoutSchemeOf,
  type ThemeInfo,
} from '../themes';

/** What a change may carry; a field left out keeps its value. */
export interface LookChange {
  layout?: string;
  theme?: string;
  mode?: 'system' | 'dark' | 'light';
  textSize?: number;
  graphs?: 'blocks' | 'dots';
}

/** The CRT layer (LOOK280); it lives in the theme root, not in the saved look, so the page passes it separately. */
export type LookCrt = 'off' | 'subtle' | 'full';

export interface LookValue {
  layout: string;
  theme: string;
  mode: 'system' | 'dark' | 'light';
  textSize: number;
  graphs: 'blocks' | 'dots';
}

/** A layout the console has registered: only these are offered. */
export interface LookLayout {
  slug: string;
  /** The theme id the layout paints in until the user picks another. */
  theme: string;
  /** The small picture of the layout. */
  preview: ReactNode;
}

/** Layout names and their one line (content.md, Layout words), by slug. */
export const LAYOUT_WORDS: Readonly<Record<string, { name: string; line: string }>> = {
  current: {
    name: 'Terminal',
    line: 'An 80s terminal: purple-blue, box frames, reverse-video rows and CRT lines.',
  },
  neon: {
    name: 'Neon',
    line: 'Deep purple-black with flat fills and a glow on live things only.',
  },
  gates: {
    name: 'Gate Board',
    line: 'The seven gates as columns: each waiting job sits where it is stopped.',
  },
  prompt: {
    name: 'Prompt',
    line: 'A shell session: the place is a prompt line, each section the output of a command.',
  },
  bulletin: {
    name: 'Bulletin',
    line: 'A dial-up board: ANSI blocks, a numbered menu, big banner titles.',
  },
  phosphor: {
    name: 'Phosphor',
    line: 'An old terminal: one glowing ink, a legend of function keys along the bottom.',
  },
  mission: {
    name: 'Mission Control',
    line: 'One status sentence, then a wall of telemetry in simple colours.',
  },
  pixel: {
    name: 'Pixel',
    line: '8-bit and playful: chunky pixels, game-like badges and bars.',
  },
  sheet: {
    name: 'Sheet',
    line: 'A keyboard-first spreadsheet: rows, cells, and a cursor.',
  },
  radar: {
    name: 'Radar',
    line: 'The pool as a radar: machines on a ring, waiting jobs falling inward.',
  },
};

/** The three tabs of Settings, Look (LOOK396); the page keeps the tab in the address (`?tab=`). */
export const LOOK_TABS = ['layout', 'scheme', 'display'] as const;
export type LookTab = (typeof LOOK_TABS)[number];
const TAB_LABEL: Record<LookTab, string> = {
  layout: 'Layout',
  scheme: 'Colour scheme',
  display: 'Display',
};

export interface LookSettingsProps {
  /** The tab on screen and how to change it; left out, the part keeps the tab itself (opens on Layout). */
  tab?: LookTab | undefined;
  onTab?: ((tab: LookTab) => void) | undefined;
  look: LookValue;
  /** The registered layouts only (a layout that is not built is not listed). */
  layouts: readonly LookLayout[];
  onChange: (change: LookChange) => void;
  /** A passing message while a change is saved (content.md: Saving the layout.). */
  status?: string | undefined;
  /** The machine name of the text size sample line. */
  sampleMachine?: string;
  /** The CRT strength on screen and how to change it; left out, the CRT setting is not drawn. */
  crt?: { value: LookCrt; onChange: (value: LookCrt) => void };
  /** LOOK415 (D793): the Motion choice on screen and how to change it; left out, the Motion setting is not drawn. */
  motion?: {
    value: 'on' | 'off' | 'follow';
    onChange: (value: 'on' | 'off' | 'follow') => void;
  };
}

/** Words of Settings, Look (content.md, Layout words and Theme words). */
const W = {
  title: 'Look',
  lead: 'The layout, the colours and the size of the text. Each choice is saved at once.',
  layout: 'Layout',
  layoutHelp: 'How the console is arranged. The choice is saved at once.',
  current: 'Current',
  theme: 'Colour scheme',
  tabs: 'Look sections',
  themeHelp: 'The colour scheme of the console. The choice is saved at once.',
  groupOwn: "This layout's scheme",
  groupLayouts: 'Layout schemes',
  groupMachines: '80s machines',
  groupClassic: 'Classic',
  dark: 'Dark',
  light: 'Light',
  display: 'Display',
  displayHelp: 'System follows your device. The choice is saved at once.',
  crt: 'CRT',
  motion: 'Motion',
  graphs: 'Graphs',
  textSize: 'Text size',
  mode: 'Mode',
};

const sample = (machine: string) => `Sample: ${machine} is running 8 jobs, 3 waiting.`;

export function LookSettings({
  look,
  layouts,
  onChange,
  status,
  sampleMachine = 'home-pc',
  crt,
  motion,
  tab: tabProp,
  onTab,
}: LookSettingsProps) {
  const [own, setOwn] = useState<LookTab>('layout');
  const tab = tabProp ?? own;
  const nameOf = (slug: string) => LAYOUT_WORDS[slug]?.name ?? slug;
  // LOOK398: every colour scheme, in four groups: the layout's own, the other layouts', the 80s machines, the classic ones.
  const ownId = layoutSchemeOf(look.layout);
  const everyExtra: readonly ThemeInfo[] = EXTRA_SCHEME_CHOICES;
  const ownInfo = everyExtra.find((t) => t.id === ownId);
  const layoutOnes = LAYOUT_SCHEMES.map((l) => `${l.slug}-default`).filter(
    (id) => id !== ownId,
  );
  const groups: { id: string; label: string; items: readonly ThemeInfo[] }[] = [
    { id: 'own', label: W.groupOwn, items: ownInfo ? [ownInfo] : [] },
    {
      id: 'layouts',
      label: W.groupLayouts,
      items: everyExtra.filter((t) => layoutOnes.includes(t.id)),
    },
    {
      id: 'machines',
      label: W.groupMachines,
      items: MACHINE_SCHEMES.filter((t) => t.id !== ownId),
    },
    { id: 'classic', label: W.groupClassic, items: THEME_CHOICES },
  ].filter((g) => g.items.length > 0);
  // The 80s machines are dark only: they show no made-up Light sample.
  const darkOnly = (id: string) => MACHINE_SCHEMES.some((m) => m.id === id);
  // One frame per section, none inside another (CRSP658): Layout, Theme and Display (LOOK360), each with its help line.
  return (
    <Stack gap="section">
      <Tabs
        label={W.tabs}
        tabs={LOOK_TABS.map((t) => ({ id: t, label: TAB_LABEL[t] }))}
        current={tab}
        onChange={(id) => {
          const t = LOOK_TABS.find((x) => x === id) ?? 'layout';
          if (onTab) onTab(t);
          else setOwn(t);
        }}
      />
      {/* LOOK398: one live region right under the tabs, always drawn so a screen reader hears each change; the page clears it after a few seconds. */}
      <p className="ds-field__help" role="status" aria-live="polite" data-look-status>
        {status}
      </p>
      {tab === 'layout' ? (
        <Section title={W.layout}>
          <div className="ds-field" data-width="full">
            <p className="ds-field__help">{W.layoutHelp}</p>
            <LayoutPicker
              label={W.layout}
              currentLabel={W.current}
              current={look.layout}
              onPick={(slug) => onChange({ layout: slug })}
              layouts={layouts.map((l) => ({
                slug: l.slug,
                name: nameOf(l.slug),
                description: LAYOUT_WORDS[l.slug]?.line ?? '',
                preview: l.preview,
              }))}
            />
          </div>
        </Section>
      ) : null}
      {tab === 'scheme' ? (
        <Section title={W.theme}>
          <p className="ds-field__help">{W.themeHelp}</p>
          <Stack gap="section">
            {groups.map((g) => (
              <div key={g.id} data-scheme-group={g.id}>
                <ChoiceField
                  label={g.label}
                  value={look.theme}
                  onChange={(v) => onChange({ theme: v })}
                  choices={g.items.map((t) => ({
                    value: t.id,
                    label: t.name,
                    swatches: {
                      theme: t.id,
                      dark: W.dark,
                      light: darkOnly(t.id) ? undefined : W.light,
                    },
                  }))}
                />
              </div>
            ))}
          </Stack>
        </Section>
      ) : null}
      {tab === 'display' ? (
        <Section title={W.display} hint={W.displayHelp}>
          <div className="ds-setting-grid">
            {crt ? (
              <div className="ds-setting">
                <span className="ds-setting__label">{W.crt}</span>
                <div className="ds-setting__control">
                  <Segmented<LookCrt>
                    label={W.crt}
                    allLabel={null}
                    options={[
                      { value: 'off', label: 'Off' },
                      { value: 'subtle', label: 'Subtle' },
                      { value: 'full', label: 'Full' },
                    ]}
                    value={crt.value}
                    onChange={(v) => v && crt.onChange(v)}
                  />
                </div>
              </div>
            ) : null}
            {motion ? (
              <div className="ds-setting">
                <span className="ds-setting__label">{W.motion}</span>
                <div className="ds-setting__control">
                  <Segmented<'on' | 'off' | 'follow'>
                    label={W.motion}
                    allLabel={null}
                    options={[
                      { value: 'on', label: 'On' },
                      { value: 'off', label: 'Off' },
                      { value: 'follow', label: 'Follow system' },
                    ]}
                    value={motion.value}
                    onChange={(v) => v && motion.onChange(v)}
                  />
                </div>
              </div>
            ) : null}
            <div className="ds-setting">
              <span className="ds-setting__label">{W.graphs}</span>
              <div className="ds-setting__control">
                <Segmented<'blocks' | 'dots'>
                  label={W.graphs}
                  allLabel={null}
                  options={[
                    { value: 'blocks', label: 'Blocks' },
                    { value: 'dots', label: 'Dots' },
                  ]}
                  value={look.graphs}
                  onChange={(v) => v && onChange({ graphs: v })}
                />
              </div>
            </div>
            <div className="ds-setting">
              <span className="ds-setting__label">{W.textSize}</span>
              <div className="ds-setting__control">
                <TextSizeChoice
                  label={W.textSize}
                  value={look.textSize}
                  onChange={(v) => onChange({ textSize: v })}
                  sample={sample(sampleMachine)}
                />
              </div>
            </div>
            <div className="ds-setting">
              <span className="ds-setting__label">{W.mode}</span>
              <div className="ds-setting__control">
                <Segmented<LookValue['mode']>
                  label={W.mode}
                  allLabel={null}
                  options={[
                    { value: 'system', label: 'System' },
                    { value: 'dark', label: 'Dark' },
                    { value: 'light', label: 'Light' },
                  ]}
                  value={look.mode}
                  onChange={(v) => v && onChange({ mode: v })}
                />
              </div>
            </div>
          </div>
        </Section>
      ) : null}
    </Stack>
  );
}

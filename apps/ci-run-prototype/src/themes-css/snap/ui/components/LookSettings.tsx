// Component 96 (Look settings, CRSP470, LOOK265): the whole of Settings, Look in every layout: the Layout picker (94),
// the one Colour scheme list (42 with the swatch 95, LOOK287) and one compact Display section (LOOK360: CRT, Graphs,
// Text size (105) and Mode as one-line segmented rows), in that order, each
// saved at once. A Theme is a layout plus a colour scheme and both are only root attributes (D442, D459), so a pick
// shows on the whole page at once. Picking a layout applies the layout's own scheme (LOOK286); a scheme picked after it
// stays. The part holds no server call: the page gives it the look on screen and takes each change as one patch
// (`lookPreferences`). The words are the "Layout words" and "Look picker words (LOOK259)" of content.md.
import { useState, type ReactNode } from 'react';
import { ChoiceField } from './Fields';
import { LayoutPicker } from './LayoutPicker';
import { TextSizeChoice } from './TextSizeChoice';
import { Segmented, Tabs } from './Controls';
import type { MotionChoice } from '../motion';
import { Section, Stack, Text } from './layout';

import { SCHEME_CHOICES, resolveSchemeId, type CrtStrength } from '../themes';

/** What a change may carry; a field left out keeps its value. */
export interface LookChange {
  layout?: string;
  theme?: string;
  mode?: 'system' | 'dark' | 'light';
  textSize?: number;
  graphs?: 'blocks' | 'dots';
  /** LOOK359, LOOK361: the CRT layer, saved with the look. */
  crt?: CrtStrength;
}

export interface LookValue {
  layout: string;
  theme: string;
  mode: 'system' | 'dark' | 'light';
  textSize: number;
  graphs: 'blocks' | 'dots';
  /** The CRT strength on screen; left out, the CRT setting is not drawn. */
  crt?: CrtStrength;
}

/** A layout the console has registered: only these are offered. */
export interface LookLayout {
  slug: string;
  /** The layout's own scheme (`<slug>-default`): picking the layout applies it (LOOK286). */
  theme: string;
  /** The small picture of the layout. */
  preview: ReactNode;
}

/** Layout names and their one line (content.md, Layout words), by slug. */
export const LAYOUT_WORDS: Readonly<Record<string, { name: string; line: string }>> = {
  current: { name: 'Terminal', line: 'The console as it ships today.' },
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
    name: 'Worksheet',
    line: 'A keyboard-first spreadsheet: rows, cells, and a cursor.',
  },
  radar: {
    name: 'Radar',
    line: 'The pool as a radar: machines on a ring, waiting jobs falling inward.',
  },
};

/** The three tabs of Settings, Look (LOOK396, compare 112); the page keeps the tab in the address (`?tab=`). */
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
  /** LOOK415 (D793): the Motion choice on screen and how to change it; left out, the Motion setting is not drawn. */
  motion?: { value: MotionChoice; onChange: (value: MotionChoice) => void };
}

/** Words of Settings, Look (content.md, Layout words and Theme words). */
const W = {
  title: 'Look',
  lead: 'The layout, the colours and the size of the text. Each choice is saved at once.',
  tabs: 'Look sections',
  layout: 'Layout',
  layoutHelp: 'How the console is drawn. Every layout shows the same pages.',
  current: 'Current',
  scheme: 'Colour scheme',
  schemeHelp: 'The colours. Any scheme works with any layout.',
  theme: 'Theme',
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
  tab: tabProp,
  onTab,
  look,
  layouts,
  onChange,
  status,
  sampleMachine = 'home-pc',
  motion,
}: LookSettingsProps) {
  const [own, setOwn] = useState<LookTab>('layout');
  const tab = tabProp ?? own;
  const nameOf = (slug: string) => LAYOUT_WORDS[slug]?.name ?? slug;
  // The one scheme list (LOOK287): no `default` entry; `default` and `current-default` show as the scheme they paint.
  const schemes = SCHEME_CHOICES.map((t) => ({
    value: t.id,
    label: t.name,
    swatches: { theme: t.id, dark: W.dark, light: W.light },
  }));
  const schemeId = resolveSchemeId(look.theme);
  const schemeName = SCHEME_CHOICES.find((t) => t.id === schemeId)?.name ?? schemeId;
  // One frame per section, none inside another (CRSP658): Layout, Colour scheme and Display (LOOK360), each with its help line.
  return (
    <Stack gap="section">
      <Stack gap="tight">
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
        {/* LOOK398: one live region right under the tabs, always drawn so a screen reader hears each change. */}
        <p className="ds-field__help" role="status" aria-live="polite" data-look-status>
          {status}
        </p>
      </Stack>
      {tab === 'layout' ? (
        <Section title={W.layout}>
          <div className="ds-field" data-width="full">
            <p className="ds-field__help">{W.layoutHelp}</p>
            <LayoutPicker
              label={W.layout}
              currentLabel={W.current}
              current={look.layout}
              onPick={(slug) => {
                // The layout brings its own scheme (LOOK286).
                const own = layouts.find((l) => l.slug === slug)?.theme;
                onChange(own ? { layout: slug, theme: own } : { layout: slug });
              }}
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
        <Section title={W.scheme} hint={W.schemeHelp}>
          <ChoiceField
            label={W.scheme}
            hideLabel
            value={schemeId}
            onChange={(v) => onChange({ theme: v })}
            choices={schemes}
          />
          <Text tone="muted">
            {W.theme}: {nameOf(look.layout)} · {schemeName}
          </Text>
        </Section>
      ) : null}
      {tab === 'display' ? (
        <Section title={W.display} hint={W.displayHelp}>
          <div className="ds-setting-grid">
            {look.crt ? (
              <div className="ds-setting">
                <span className="ds-setting__label">{W.crt}</span>
                <div className="ds-setting__control">
                  <Segmented<CrtStrength>
                    label={W.crt}
                    allLabel={null}
                    options={[
                      { value: 'off', label: 'Off' },
                      { value: 'subtle', label: 'Subtle' },
                      { value: 'full', label: 'Full' },
                    ]}
                    value={look.crt}
                    onChange={(v) => v && onChange({ crt: v })}
                  />
                </div>
              </div>
            ) : null}
            {motion ? (
              <div className="ds-setting">
                <span className="ds-setting__label">{W.motion}</span>
                <div className="ds-setting__control">
                  <Segmented<MotionChoice>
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

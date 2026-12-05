// Component 96 (Look settings, CRSP470): the whole of Settings, Look in every layout: Layout picker (94), Theme
// choice (42 with the swatch 95), Graphs, Text size (105) and Mode, in that order, each saved at once. The part holds
// no server call: the page gives it the look on screen and takes each change as one patch (`lookPreferences`). The
// words are the "Layout words" and "Theme words" of content.md.
import type { ReactNode } from 'react';
import { ChoiceField } from './Fields';
import { LayoutPicker } from './LayoutPicker';
import { TextSizeChoice } from './TextSizeChoice';
import { Section, Stack } from './layout';

import { THEME_CHOICES } from '../themes';

/** What a change may carry; a field left out keeps its value. */
export interface LookChange {
  layout?: string;
  theme?: string;
  mode?: 'system' | 'dark' | 'light';
  textSize?: number;
  graphs?: 'blocks' | 'dots';
}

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
  current: { name: 'Terminal', line: 'The console as it ships today.' },
  classic: {
    name: 'Frames',
    line: 'Every pane in a titled frame, a Needs-you strip on top and count tiles with coloured edges.',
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
  tree: {
    name: 'Tree',
    line: 'Two outlines side by side: the work that waits and the pool that runs it.',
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
  pulse: { name: 'Pulse', line: 'A live strip of pulses along the top, then the pool.' },
  pixel: {
    name: 'Pixel',
    line: '8-bit and playful: chunky pixels, game-like badges and bars.',
  },
  sheet: {
    name: 'Sheet',
    line: 'A keyboard-first spreadsheet: rows, cells, and a cursor.',
  },
  ledger: {
    name: 'Ledger',
    line: 'A thermal receipt roll: a narrow strip of lines, newest at the bottom.',
  },
  greenhouse: { name: 'Greenhouse', line: 'Machines as planters and runners as plants.' },
  radar: {
    name: 'Radar',
    line: 'The pool as a radar: machines on a ring, waiting jobs falling inward.',
  },
  poolmap: { name: 'Pool Map', line: 'The pool as a map of machines and their slots.' },
};

export interface LookSettingsProps {
  look: LookValue;
  /** The registered layouts only (a layout that is not built is not listed). */
  layouts: readonly LookLayout[];
  onChange: (change: LookChange) => void;
  /** A passing message while a change is saved (content.md: Saving the layout.). */
  status?: string | undefined;
  /** The machine name of the text size sample line. */
  sampleMachine?: string;
}

/** Words of Settings, Look (content.md, Layout words and Theme words). */
const W = {
  title: 'Look',
  lead: 'The layout, the colours and the size of the text. Each choice is saved at once.',
  layout: 'Layout',
  layoutHelp: 'How the console is arranged. The choice is saved at once.',
  current: 'Current',
  theme: 'Theme',
  themeHelp: 'The colours of the console. The choice is saved at once.',
  dark: 'Dark',
  light: 'Light',
  graphs: 'Graphs',
  graphsHelp:
    'How charts are drawn in every theme; bars keep their blocks. The choice is saved at once.',
  textSize: 'Text size',
  textSizeHelp:
    'How big the text is, in percent of the standard size. The choice is saved at once.',
  mode: 'Mode',
  modeHelp: 'System follows your device. The choice is saved at once.',
};

const sample = (machine: string) => `Sample: ${machine} is running 8 jobs, 3 waiting.`;

export function LookSettings({
  look,
  layouts,
  onChange,
  status,
  sampleMachine = 'home-pc',
}: LookSettingsProps) {
  const own = layouts.find((l) => l.slug === look.layout) ?? layouts[0];
  const nameOf = (slug: string) => LAYOUT_WORDS[slug]?.name ?? slug;
  // The layout's own theme comes first, as "{layout} (Default)"; the same theme is not listed twice.
  const themes = [
    ...(own ? [{ id: own.theme, name: `${nameOf(own.slug)} (Default)` }] : []),
    ...THEME_CHOICES.filter((t) => t.id !== own?.theme),
  ];
  // One frame per section, none inside another (CRSP658): Layout, Theme, Graphs, Text size and Mode, each with its help line.
  return (
    <Stack gap="section">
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
      <Section title={W.theme}>
        <ChoiceField
          label={W.theme}
          hideLabel
          help={W.themeHelp}
          value={look.theme}
          onChange={(v) => onChange({ theme: v })}
          choices={themes.map((t) => ({
            value: t.id,
            label: t.name,
            swatches: { theme: t.id, dark: W.dark, light: W.light },
          }))}
        />
      </Section>
      <Section title={W.graphs}>
        <ChoiceField
          label={W.graphs}
          hideLabel
          help={W.graphsHelp}
          value={look.graphs}
          onChange={(v) => onChange({ graphs: v === 'dots' ? 'dots' : 'blocks' })}
          choices={[
            { value: 'blocks', label: 'Blocks' },
            { value: 'dots', label: 'Dots' },
          ]}
        />
      </Section>
      <Section title={W.textSize}>
        <div className="ds-field" data-width="full">
          <p className="ds-field__help">{W.textSizeHelp}</p>
          <TextSizeChoice
            label={W.textSize}
            value={look.textSize}
            onChange={(v) => onChange({ textSize: v })}
            sample={sample(sampleMachine)}
          />
        </div>
      </Section>
      <Section title={W.mode}>
        <ChoiceField
          label={W.mode}
          hideLabel
          help={W.modeHelp}
          value={look.mode}
          onChange={(v) => onChange({ mode: v as LookValue['mode'] })}
          choices={[
            { value: 'system', label: 'System' },
            { value: 'dark', label: 'Dark' },
            { value: 'light', label: 'Light' },
          ]}
        />
      </Section>
      {status ? (
        <p className="ds-field__help" role="status">
          {status}
        </p>
      ) : null}
    </Stack>
  );
}

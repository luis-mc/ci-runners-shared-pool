// Component 96 (Look settings, CRSP470, LOOK265): the whole of Settings, Look in every layout: the Layout picker (94),
// the one Colour scheme list (42 with the swatch 95, LOOK287), Graphs, Text size (105) and Mode, in that order, each
// saved at once. A Theme is a layout plus a colour scheme and both are only root attributes (D442, D459), so a pick
// shows on the whole page at once. Picking a layout applies the layout's own scheme (LOOK286); a scheme picked after it
// stays. The part holds no server call: the page gives it the look on screen and takes each change as one patch
// (`lookPreferences`). The words are the "Layout words" and "Look picker words (LOOK259)" of content.md.
import type { ReactNode } from 'react';
import { ChoiceField } from './Fields';
import { LayoutPicker } from './LayoutPicker';
import { TextSizeChoice } from './TextSizeChoice';
import { Section, Stack, Text } from './layout';

import { SCHEME_CHOICES, resolveSchemeId } from '../themes';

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
  layoutHelp: 'How the console is drawn. Every layout shows the same pages.',
  current: 'Current',
  scheme: 'Colour scheme',
  schemeHelp: 'The colours. Any scheme works with any layout.',
  theme: 'Theme',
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
  const nameOf = (slug: string) => LAYOUT_WORDS[slug]?.name ?? slug;
  // The one scheme list (LOOK287): no `default` entry; `default` and `current-default` show as the scheme they paint.
  const schemes = SCHEME_CHOICES.map((t) => ({
    value: t.id,
    label: t.name,
    swatches: { theme: t.id, dark: W.dark, light: W.light },
  }));
  const schemeId = resolveSchemeId(look.theme);
  const schemeName = SCHEME_CHOICES.find((t) => t.id === schemeId)?.name ?? schemeId;
  // One frame per section, none inside another (CRSP658): Layout, Colour scheme, Graphs, Text size and Mode, each with its help line.
  return (
    <Stack gap="section">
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

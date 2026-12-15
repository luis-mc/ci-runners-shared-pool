// Runs before the first paint (a classic script in <head>): puts the saved look on the page root, so there is no
// flash of the default look and no JavaScript style is needed (UX: first paint, tokens.md). The look is the one key
// `crsp.look` (the resolved record the console mirrors: v, layout, theme, mode, textSize, graphs, crt; CRSP469, LOOK359). The ids match
// packages/ui/src/themes.ts and packages/ui/src/layouts/registry.ts. The mirror is read only when it holds `v: 2`
// (LOOK265, D461): a look saved before Themes as CSS was reset once, so an older mirror and the old keys are ignored.
// A value that is missing or not known falls back to its default: Terminal, the layout's own scheme (Micro (C64)
// for Terminal), dark, 100 %, Blocks, the layout's own CRT (owner decisions CRSP430, D461, LOOK286, LOOK359).
(function () {
  var root = document.documentElement;
  var LAYOUTS = [
    'current',
    'neon',
    'gates',
    'prompt',
    'bulletin',
    'phosphor',
    'mission',
    'pixel',
    'sheet',
    'radar',
  ];
  var COLOUR = ['phosphor', 'tokyo-night', 'catppuccin', 'gruvbox', 'solarized', 'nord'];
  // The nine layout palettes (`<slug>-default`): every layout but Terminal, whose palette is Terminal Dracula.
  var LAYOUT_PALETTES = LAYOUTS.filter(function (l) {
    return l !== 'current';
  }).map(function (l) {
    return l + '-default';
  });
  // LOOK359: the three 80s machine schemes (dark only) and the CRT strengths.
  var MACHINES = ['vt100-green', 'ibm-amber', 'micro-c64'];
  var CRTS = ['off', 'subtle', 'full'];
  var PALS = ['green', 'amber', 'ice', 'btop', 'dracula', 'mocha'];
  var SIZES = [70, 80, 90, 110, 120, 130];
  function get(key) {
    try {
      return window.localStorage.getItem(key);
    } catch (e) {
      return null;
    }
  }

  // The look the page paints: the mirrored record of version 2, else the defaults. A browser with no such mirror keeps
  // the mode, graphs and text size of its old keys (the reset covers layout and scheme only, D461, D473).
  var rec = {};
  var raw = get('crsp.look');
  var mirrored = false;
  if (raw) {
    try {
      var parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object' && parsed.v === 2) {
        rec = parsed;
        mirrored = true;
      }
    } catch (e) {
      rec = {};
    }
  }
  if (!mirrored) {
    rec.mode = get('crsp.theme-mode');
    rec.graphs = get('crsp.theme-graphs') === 'dotted' ? 'dots' : 'blocks';
    rec.textSize = Number(get('crsp.text-size'));
  }

  var layout = LAYOUTS.indexOf(rec.layout) >= 0 ? rec.layout : 'current';
  var theme = rec.theme;
  var known =
    COLOUR.indexOf(theme) >= 0 ||
    LAYOUT_PALETTES.indexOf(theme) >= 0 ||
    MACHINES.indexOf(theme) >= 0 ||
    (typeof theme === 'string' &&
      theme.indexOf('terminal-') === 0 &&
      PALS.indexOf(theme.slice(9)) >= 0);
  // No scheme or an unknown one: the layout's own (LOOK286), Micro (C64) for Terminal (LOOK359; was Terminal Dracula, D469).
  if (!known) theme = layout === 'current' ? 'micro-c64' : layout + '-default';
  // The CRT layer: the saved strength, else the layout's own (Terminal and Phosphor Full, every other layout Off).
  var crt =
    CRTS.indexOf(rec.crt) >= 0
      ? rec.crt
      : layout === 'current' || layout === 'phosphor'
        ? 'full'
        : 'off';
  // A new install is dark (owner decision D4, CRSP430). Only a saved "system" follows the device.
  var mode =
    rec.mode === 'dark' || rec.mode === 'light' || rec.mode === 'system'
      ? rec.mode
      : 'dark';
  var size = SIZES.indexOf(rec.textSize) >= 0 ? rec.textSize : 100;

  root.setAttribute('data-layout', layout);
  root.setAttribute('data-theme-id', theme);
  if (theme.indexOf('terminal-') === 0) {
    root.setAttribute('data-theme-name', 'terminal');
    if (theme !== 'terminal-green') root.setAttribute('data-pal', theme.slice(9));
  } else if (MACHINES.indexOf(theme) >= 0 || LAYOUT_PALETTES.indexOf(theme) >= 0) {
    // A machine scheme or a layout palette paints through `data-theme-id` alone, over Terminal's base.
    root.setAttribute('data-theme-name', 'terminal');
  } else {
    root.setAttribute('data-theme-name', theme);
  }
  root.setAttribute('data-mode', mode);
  if (mode !== 'system') root.setAttribute('data-theme', mode);
  root.setAttribute('data-crt', crt);
  if (size !== 100) root.setAttribute('data-text-size', String(size));
  if (rec.graphs === 'dots') root.setAttribute('data-graphs', 'dotted');
})();

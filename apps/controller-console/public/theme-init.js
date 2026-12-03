// Runs before the first paint (a classic script in <head>): puts the saved look on the page root, so there is no
// flash of the default look and no JavaScript style is needed (UX: first paint, tokens.md). The look is the one key
// `crsp.look` (the resolved record the console mirrors: layout, theme, mode, textSize, graphs; CRSP469). The ids match
// packages/ui/src/themes.ts and packages/ui/src/layouts/registry.ts. A value that is missing or not known falls back
// to its default: Bulletin, Terminal Dracula, dark, 100 %, Blocks (a new install, owner decision CRSP430).
(function () {
  var root = document.documentElement;
  var LAYOUTS = [
    'current',
    'classic',
    'neon',
    'gates',
    'prompt',
    'tree',
    'bulletin',
    'phosphor',
    'mission',
    'pulse',
    'pixel',
    'sheet',
    'ledger',
    'greenhouse',
    'radar',
    'poolmap',
  ];
  var COLOUR = ['phosphor', 'tokyo-night', 'catppuccin', 'gruvbox', 'solarized', 'nord'];
  var PALS = ['green', 'amber', 'ice', 'btop', 'dracula', 'mocha'];
  var SIZES = [70, 80, 90, 110, 120, 130];
  var OLD = [
    'crsp.theme-name',
    'crsp.theme-palette',
    'crsp.theme-mode',
    'crsp.theme-graphs',
    'crsp.text-size',
  ];

  function get(key) {
    try {
      return window.localStorage.getItem(key);
    } catch (e) {
      return null;
    }
  }

  // The look the page paints: the mirrored record, else the old keys of a browser that has not signed in since
  // CRSP469 (the console moves them to the server and removes them), else the defaults.
  var rec = {};
  var raw = get('crsp.look');
  if (raw) {
    try {
      var parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') rec = parsed;
    } catch (e) {
      rec = {};
    }
  } else if (
    OLD.some(function (k) {
      return get(k) !== null;
    })
  ) {
    var name = get('crsp.theme-name');
    var pal = get('crsp.theme-palette');
    if (COLOUR.indexOf(name) >= 0) rec.theme = name;
    else rec.theme = 'terminal-' + (PALS.indexOf(pal) >= 0 ? pal : 'dracula');
    rec.mode = get('crsp.theme-mode');
    rec.graphs = get('crsp.theme-graphs') === 'dotted' ? 'dots' : 'blocks';
    rec.textSize = Number(get('crsp.text-size'));
  }

  var layout = LAYOUTS.indexOf(rec.layout) >= 0 ? rec.layout : 'bulletin';
  var theme = rec.theme;
  var known =
    COLOUR.indexOf(theme) >= 0 ||
    (typeof theme === 'string' &&
      theme.indexOf('terminal-') === 0 &&
      PALS.indexOf(theme.slice(9)) >= 0);
  if (!known) theme = 'terminal-dracula';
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
  } else {
    root.setAttribute('data-theme-name', theme);
  }
  root.setAttribute('data-mode', mode);
  if (mode !== 'system') root.setAttribute('data-theme', mode);
  if (size !== 100) root.setAttribute('data-text-size', String(size));
  if (rec.graphs === 'dots') root.setAttribute('data-graphs', 'dotted');
})();

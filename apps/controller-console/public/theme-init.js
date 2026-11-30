// Runs before the first paint (a classic script in <head>): puts the saved theme name and mode on the page,
// so there is no flash of the default theme. The names match packages/ui/src/themes.ts.
(function () {
  try {
    var root = document.documentElement;
    var names = [
      'phosphor',
      'tokyo-night',
      'catppuccin',
      'gruvbox',
      'solarized',
      'nord',
      'terminal',
    ];
    var name = window.localStorage.getItem('crsp.theme-name');
    // A new install is Terminal Dracula, dark (owner decision 29 Nov 2026, CRSP430); a saved 'system' leaves the mode to the OS.
    var shown = names.indexOf(name) >= 0 ? name : 'terminal';
    root.setAttribute('data-theme-name', shown);
    var pal = window.localStorage.getItem('crsp.theme-palette');
    var pals = ['amber', 'ice', 'btop', 'dracula', 'mocha'];
    // Nothing saved: Dracula, but only for the Terminal theme (a colour theme has no palette).
    // A saved green sets no attribute (green is the base palette).
    if (pals.indexOf(pal) >= 0) root.setAttribute('data-pal', pal);
    else if (pal !== 'green' && shown === 'terminal')
      root.setAttribute('data-pal', 'dracula');
    if (window.localStorage.getItem('crsp.theme-graphs') === 'dotted')
      root.setAttribute('data-graphs', 'dotted');
    var size = window.localStorage.getItem('crsp.text-size');
    if (['80', '90', '110', '120', '130'].indexOf(size) >= 0)
      root.setAttribute('data-text-size', size);
    // The one id the theme CSS reads: a colour theme, or terminal-<palette> (CRSP465). The name and palette stay set.
    root.setAttribute(
      'data-theme-id',
      shown === 'terminal'
        ? 'terminal-' + (root.getAttribute('data-pal') || 'green')
        : shown,
    );
    var mode = window.localStorage.getItem('crsp.theme-mode');
    // Nothing saved yet: a new install is dark (owner decision D4). Only a saved "system" follows the device.
    if (mode === 'dark' || mode === 'light') root.setAttribute('data-theme', mode);
    else if (mode !== 'system') root.setAttribute('data-theme', 'dark');
  } catch (e) {
    // Storage is blocked: the page keeps the default theme.
    document.documentElement.setAttribute('data-theme-name', 'terminal');
    document.documentElement.setAttribute('data-pal', 'dracula');
    document.documentElement.setAttribute('data-theme-id', 'terminal-dracula');
    document.documentElement.setAttribute('data-theme', 'dark');
  }
})();

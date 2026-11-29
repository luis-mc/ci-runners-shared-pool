// Runs before the first paint (a classic script in <head>): it sets the look the visitor chose last (kept in this browser only,
// never sent anywhere), else Terminal Dracula, dark (owner, 29 Nov). It also marks the page `data-js`, which tells the styles
// that tabs, pickers and Copy work. The names match packages/ui/src/themes.ts (a unit test checks this).
(function () {
  var root = document.documentElement;
  function get(key) {
    try {
      return window.localStorage.getItem(key);
    } catch (e) {
      return null;
    }
  }
  var names = 'terminal phosphor tokyo-night catppuccin gruvbox solarized nord'.split(
    ' ',
  );
  var pals = 'green amber ice btop dracula mocha'.split(' ');
  var name = get('crsp.theme-name');
  var pal = get('crsp.theme-palette');
  var mode = get('crsp.site.mode');
  if (names.indexOf(name) < 0) name = 'terminal';
  if (pals.indexOf(pal) < 0) pal = 'dracula';
  root.setAttribute('data-theme-name', name);
  if (name === 'terminal' && pal !== 'green') root.setAttribute('data-pal', pal);
  else root.removeAttribute('data-pal');
  root.setAttribute('data-theme', mode === 'light' ? 'light' : 'dark');
  root.setAttribute('data-js', '');
})();

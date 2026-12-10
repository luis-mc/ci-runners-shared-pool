// LOOK272: the one entry of the Review app (`index.html`, served at `/`). The Prototype is the Themes as CSS console
// (`app.tsx`); a /research address opens the Research area (`../research/entry.tsx`) instead. The two load different
// stylesheets (the console's snapshot of main, @crsp/ui), so each is imported only when its address is opened.
export {};
const path = window.location.pathname;
if (path === '/research' || path.startsWith('/research/'))
  await import('../research/entry');
else await import('./app');

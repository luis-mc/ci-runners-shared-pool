// The names of the pool change wizards, in a module with no imports so the route table can name the page while the
// wizard code loads (CRSP738).
export type Dir = 'on' | 'off' | 'repair';

export const WIZARD_NAME: Record<Dir, string> = {
  on: 'Turn on the pool',
  off: 'Turn off the pool',
  repair: 'Repair the pool',
};

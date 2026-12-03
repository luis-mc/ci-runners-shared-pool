// LOOK101: the words the Prompt Overview adds to the console's own and to the Bulletin overview words it shares
// (the approved prototype's words, content.md "Prompt overview words"). Nothing else in the console reads this file.
export { GLYPH, OVERVIEW_WORDS } from '../../bulletin/overview/words';

export const PROMPT_OVERVIEW_WORDS = {
  pool: 'The pool',
  doctorCli: 'crsp doctor',
  saved: 'Saved so far today',
  none: 'none',
  exitOk: '✓ 0',
  exitBad: '✗ 1',
} as const;

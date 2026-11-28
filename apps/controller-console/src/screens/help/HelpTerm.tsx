// A term in the console that carries its own help (LOOK44, UX-93): the word is the trigger, drawn by the shared
// term-help part with the words of Help. `label` is the page's own words for it (`Slots in use`).
import { TermHelp } from '@crsp/ui';
import { TERMS, type TermKey } from './helpContent';

export function HelpTerm({ term, label }: { term: TermKey; label?: string }) {
  const t = TERMS[term];
  return (
    <TermHelp term={t.term} answer={t.answer} to={t.to}>
      {label ?? t.term}
    </TermHelp>
  );
}

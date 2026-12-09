// The words of the Audit log page, as the prototype has them (settings215.tsx, words.ts SETTINGS_WORDS) and
// docs/design-system/next-version/content.md "Audit log".
export const AUDIT_WORDS = {
  title: 'Audit log',
  lead: 'Who changed what, newest first.',
  when: 'When',
  who: 'Who',
  what: 'What',
  source: 'From',
  person: 'People',
  machine: 'crsp and machines',
  empty: 'No changes yet. A change somebody makes in the console shows up here.',
  noMatch: 'No change matches. Choose All or clear the search.',
  search: 'Search the audit log',
} as const;

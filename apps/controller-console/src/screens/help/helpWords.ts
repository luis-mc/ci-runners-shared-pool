// The words of the Help screen around the topics (CRSP740, port of the prototype `HELP_WORDS`). The topics' own words
// are in `topics.tsx`. content.md, Help topic words (CRSP740). English only.
export const HELP_WORDS = {
  title: 'Help',
  lead: 'How crsp works and how to do things with it.',
  menu: 'Help topics',
  search: 'Search topics',
  topics: 'Topics',
  onThisPage: 'On this page',
  previous: 'Previous',
  next: 'Next',
  nothing: 'Nothing matches. Clear the search to see every topic.',
  openIn: 'Open in the console',
  diagram: 'Diagram',
  loadingPage: 'Loading the page',
  loadingHelp: 'Loading Help',
  loadingSettings: 'Loading the settings',
  notFoundTitle: 'No such topic',
  notFoundText: 'There is no help topic at this address. Pick one from the list.',
  sections: {
    start: 'Getting started',
    concepts: 'Concepts',
    guides: 'Guides',
    reference: 'Reference',
  },
} as const;

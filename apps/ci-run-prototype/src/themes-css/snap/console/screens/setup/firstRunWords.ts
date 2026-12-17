// LOOK416 (F1, F2, F5, owner D802): the words of the First run page. Each one is in the design system's `next-version/content.md`,
// section "First run words, LOOK416".
export const FIRST_RUN_WORDS = {
  consentTitle: 'Before you connect',
  usePc: 'Use this PC for CI too',
  usePcHelp: 'crsp uses part of this PC for CI. You can change the share on its page.',
  scan: 'Look for other computers on my network',
  scanHelp: 'crsp only looks. Nothing is installed on a computer until you pick it.',
  pcReading: 'Reading this PC',
  pcJoined: (host: string) => `This PC, ${host}, is in the pool. Change its share on its page.`,
  pcOpen: 'Open this PC',
  pcNot: 'This PC is not in the pool. You chose that. Add it when you want.',
  pcUse: 'Use this PC for CI',
  pcJoining: 'Joining',
  machinesDone: 'That is all my computers',
  machinesLead: 'Pick the other computers you want in the pool. You can add more any time in Setup.',
  connectDone: 'GitHub is connected. Pick the repositories crsp may see on GitHub’s page. All is fine; you turn each one on here.',
  goOn: 'Go on',
} as const;

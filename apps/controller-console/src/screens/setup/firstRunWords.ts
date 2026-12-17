// LOOK416 (F1, F2, F5, owner D802): the words of the First run page. Each one is in the design system's `next-version/content.md`,
// section "First run words, LOOK416".
export const FIRST_RUN_WORDS = {
  consentTitle: 'Before you connect',
  usePc: 'Use this PC for CI too',
  usePcHelp: 'crsp uses part of this PC for CI. You can change the share on its page.',
  scan: 'Look for other computers on my network',
  scanHelp: 'crsp only looks. Nothing is installed on a computer until you pick it.',
  pcReading: 'Reading this PC',
  pcJoined: (host: string) =>
    `This PC, ${host}, is in the pool. Change its share on its page.`,
  pcOpen: 'Open this PC',
  pcNot: 'This PC is not in the pool. You chose that. Add it when you want.',
  pcUse: 'Use this PC for CI',
  pcJoining: 'Joining',
  machinesLead:
    'Pick the other computers you want in the pool. Each one goes on joining while you add the next. You can add more any time in Setup > Machines.',
  machinesIn: (host: string, others: readonly string[]) =>
    others.length === 0
      ? `This PC, ${host}, is in the pool.`
      : `In the pool: This PC, ${host}, and ${others.join(', ')}.`,
  // LOOK425 (R4-3): the step reads this until every machine of the table is Ready.
  machinesPending: (needYou: number, joining: number) =>
    [
      needYou > 0
        ? `${needYou} ${needYou === 1 ? 'machine needs' : 'machines need'} you.`
        : '',
      joining > 0
        ? `${joining} ${joining === 1 ? 'machine is' : 'machines are'} still joining.`
        : '',
    ]
      .filter(Boolean)
      .join(' '),
  machinesLater: 'You can add more machines later, in Setup > Machines.',
  repoDone: 'The pool is on for the repositories you picked.',
  allDone: (n: number) => `All ${n} steps are done. Your pool is ready.`,
  connectDone:
    'GitHub is connected. Pick the repositories crsp may see on GitHub’s page. All is fine; you turn each one on here.',
  goOn: 'Go on',
} as const;

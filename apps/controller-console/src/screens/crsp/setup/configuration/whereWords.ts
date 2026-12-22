// LOOK407 (owner D735 to D745): the words of the Where jobs run tab and of the GitHub-hosted runners and AWS tabs. They are
// listed in design system `next-version/content.md`, section "Where jobs run, LOOK407".
export const WHERE_WORDS = {
  lead: "Your machines first, for $0. When they can't take a job, crsp sends it on by itself to the cheapest place that is on and has money left.",
  missingTitle: 'A system no machine offers',
  missingLabel: 'A system no machine in the pool offers, for example macOS',
  missingFail: "Don't run: those jobs fail",
  missingFailHelp:
    'The job fails at once with a plain reason, and Doctor shows an issue that points here.',
  missingSend: 'Send them to the places at once',
  missingSendHelp: 'They do not wait. A place that does not run that system is skipped.',
  missingDefault: "Don't run: those jobs fail",
  placesTitle: 'Places, in order',
  placesCaption: 'Places, in order',
  placesLead:
    'Your machines are always first, then the cheapest place. crsp warns at 75 and 90 percent of a limit, and skips a place that has reached its limit.',
  hostedOff:
    'GitHub-hosted runners are off, and no money is spent there. Turn them on to let jobs that your machines cannot take run on GitHub; set the money limit on its tab.',
  colOrder: 'Order',
  colPlace: 'Place',
  colRuns: 'Runs',
  colMoney: 'Money this month',
  colMove: 'Move',
  orderLabel: 'Order of the places after your machines',
  machines: 'Your machines',
  machinesRuns: (n: number, slots: number) => `${n} machines, ${slots} job slots`,
  machinesMoney: '$0, always',
  alwaysFirst: 'Always first',
  off: 'Off',
  noLimit: (spent: string) => `${spent}, no limit`,
  ofLimit: (spent: string, limit: string, pct: number) =>
    `${spent} of ${limit} (${pct}%)`,
  setUp: 'Set up',
  change: 'Change',
  saveFirst: 'Save to set up',
  moveUp: (name: string) => `Move ${name} up`,
  moveDown: (name: string) => `Move ${name} down`,
  awsLead:
    'Runners crsp keeps on AWS, which carry one label in the workflow. The label is needed while AWS is on.',
  otherTitle: 'Other runners by label',
  otherLead:
    'Runners you run yourself, in any provider, that carry one label in the workflow.',
  otherLabel: 'Label',
  otherLabelHelp:
    'One label, for example linux-big. Spaces, commas and quotes are not allowed.',
  otherPrice: 'Price per minute (USD)',
  otherPriceHelp:
    'What a minute costs you. Without a price the money limit cannot be counted.',
  otherSystems: 'Runs',
  limitLabel: 'Most money a month',
  limitHelp:
    'In dollars. 0 means no limit. At the limit crsp skips this place and tries the next one, then waits.',
  nowTitle: 'Where jobs go now',
  nowEmpty: 'Every job runs on your machines now.',
  colRepo: 'Repository',
  colGoes: 'Jobs go to',
  colWhy: 'Why',
  saved: 'Where jobs run saved.',
  barLabel: 'Where jobs run',
  labelProblem:
    'The label of Other runners must be one label of up to 100 characters, without spaces, commas or quotes.',
  labelNeeded: 'Other runners by label need a label while they are on.',
  /** LOOK497: Save did not save; the page says so and goes to the field. */
  notSaved: 'Nothing was saved. Fix the field marked below.',
  /** LOOK497: a place is on, but a system no machine offers still fails, so it never reaches that place. */
  missingFailsNote:
    'Jobs for a system no machine offers still fail, so turning a place on changes nothing for them.',
  missingFailsButton: 'Send them to the places at once',
  /** LOOK497: why the On switch of AWS cannot be pressed (the same sentence as the Add a machine row). */
  awsUnavailable: 'This controller cannot start AWS machines.',
} as const;

export const HOSTED_WORDS = {
  lead: 'Jobs that leave your machines run on runners GitHub provides. GitHub bills the minutes to the account that owns the repository. Turn this place on or off, and put it in order, in Where jobs run.',
  systemsTitle: 'Systems it runs',
  systemsHelp:
    'A job for a system that is not ticked skips this place. A macOS minute costs about ten times a Linux minute.',
  labelsTitle: 'Runner labels',
  labelsLead:
    'The label a job takes on GitHub-hosted runners. Leave it empty for the default.',
  labelFor: (os: string) => `Label for ${os}`,
  labelDefault: (os: string) => (os === 'linux' ? 'ubuntu-latest' : `${os}-latest`),
  moneyTitle: 'Money this month',
  limitDefault: 'None set',
  limitNeeded:
    'No money limit is set. Set one, so GitHub-hosted minutes never cost more than you chose.',
  rates:
    "Prices are GitHub's published prices for the system of the job, at the standard size.",
  used: (minutes: number) => `${minutes} minutes used this month, for information.`,
  saved: 'GitHub-hosted runners saved.',
  barLabel: 'GitHub-hosted runners',
} as const;

/** LOOK-compare112 (prototype AWS tab): the words of the AWS tab. Listed in design system `next-version/content.md`, section "AWS tab words". */
export const AWS_WORDS = {
  lead: 'When a job leaves your machines and AWS is the next place, crsp starts one AWS machine for that job. The machine takes the job, then it is ended: nothing is kept and nothing runs while there is no job. You pay AWS for the minutes it ran.',
  awsTitle: 'AWS',
  status: 'Status',
  on: 'on',
  off: 'off',
  label: 'Label',
  noLabel: 'none yet',
  spent: 'Spent this month',
  limitsTitle: 'Limits',
  labelHelp:
    'The label the AWS machines carry in the workflow. One label, without spaces, commas or quotes. It is needed while AWS is on.',
  price: 'Price per minute (USD)',
  priceHelp:
    'What a minute of an AWS machine costs you. Without a price the money limit cannot be counted.',
  limit: 'Most money a month',
  limitHelp:
    'In dollars. 0 means no limit. At the limit crsp starts no new machine and tries the next place, then waits. It warns at 75 and 90 percent.',
  runs: 'Runs',
  repoMinutes: 'Minutes for one repository a month',
  repoMinutesHelp:
    '0 means no limit. When a repository has used them, the next place is tried.',
  totalMinutes: 'Minutes for all repositories a month',
  totalMinutesHelp:
    '0 means no limit. Counted over all repositories together. When they are used, the next place is tried.',
  nowTitle: 'AWS machines now',
  nowEmpty: 'No job runs on AWS now.',
  colRepo: 'Repository',
  colState: 'Jobs go to',
  colWhy: 'Why',
  labelProblem:
    'The label must be one label of up to 100 characters, without spaces, commas or quotes.',
  labelNeeded: 'AWS needs a label while it is on.',
  /** LOOK497: why the On switch of AWS cannot be pressed (the same sentence as the Add a machine row). */
  unavailable: 'This controller cannot start AWS machines.',
  saved: 'AWS saved.',
  barLabel: 'AWS settings',
} as const;

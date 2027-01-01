// CRSP884: the words of the Add an AWS machine wizard and of the AWS machine page. One source in the code; the rows are listed
// in design system `next-version/content.md`, section "AWS machine words, CRSP884". Rules: CORE-1 to CORE-7, UX-5, UX-30, UX-38,
// UX-54, UX-58, UX-62.
export const AWS_MACHINE_WORDS = {
  wizardName: 'Add an AWS machine',
  steps: ['System', 'Size', 'Review', 'Done'] as readonly string[],
  // The first-run screen.
  firstTitle: 'Start a machine in your AWS account',
  firstLines: [
    'crsp starts one machine, and it joins the pool when it is up.',
    'You pay AWS for the hours it runs. crsp ends it after it has had no job for the idle hours you chose.',
    'Nothing on its disk is kept when it ends.',
  ] as readonly string[],
  start: 'Start',
  notConnected: 'AWS is not connected. Connect it in Setup, on the AWS tab, first.',
  openSetup: 'Open the AWS tab',
  // Step 1, System.
  system: 'System',
  systemHelp: 'Only Linux runs on AWS machines.',
  systems: [
    { value: 'linux-x64', label: 'Linux x64' },
    { value: 'linux-arm64', label: 'Linux Arm64' },
  ] as readonly { value: string; label: string }[],
  next: 'Next',
  // Step 2, Size. The sizes are the ones the owner allowed when connecting AWS.
  size: 'Size',
  sizeHelp: 'The sizes you allowed when you connected AWS.',
  sizeLabel: (cpus: number, gb: number, usd: number): string =>
    `${cpus} CPUs, ${gb} GB, about ${usd.toFixed(2)} USD an hour`,
  noSize: 'You allowed no size for this system. Change the sizes on the AWS tab.',
  name: 'Name',
  nameHelp: 'Letters, digits and dashes. Empty gives a name made for you.',
  // Step 3, Review.
  reviewLines: (region: string, size: string, system: string): readonly string[] => [
    `One ${size} machine with ${system} in ${region}.`,
    'It joins the pool by itself, with a join code that works once.',
  ],
  costLine: (hour: number, month: number, limit: number): string =>
    `About ${hour.toFixed(2)} USD an hour. AWS machines cost ${month.toFixed(2)} of your ${limit.toFixed(0)} USD limit this month.`,
  costNote:
    'These prices are estimates at AWS list prices. Your AWS bill is the true cost.',
  make: 'Start the machine',
  makeBusy: 'Starting the machine',
  // Step 4, Done.
  doneLine: 'The machine is starting. It joins the pool in a few minutes.',
  openMachine: 'Open the machine',
  addAnother: 'Add another',
  // The AWS machines of the AWS tab.
  tableCaption: 'AWS machines',
  noMachines: 'No AWS machine yet.',
  addLink: 'Add an AWS machine',
  // The cloud machine page.
  pageNotFound: 'There is no such AWS machine.',
  state: {
    starting: 'Starting',
    running: 'Running',
    terminating: 'Ending',
    ended: 'Ended',
  } as Readonly<Record<string, string>>,
  endedBy: {
    owner: 'You ended it.',
    idle: 'It had no job for the idle hours.',
    limit: 'The monthly limit was reached.',
    lost: 'AWS no longer had the instance.',
    sweep: 'crsp found it was not wanted and ended it.',
    disconnect: 'AWS was disconnected.',
  } as Readonly<Record<string, string>>,
  facts: {
    state: 'State',
    size: 'Size',
    system: 'System',
    region: 'Region',
    instance: 'Instance',
    started: 'Started',
    ended: 'Ended',
    price: 'Price',
    month: 'AWS machines this month',
  },
  price: (usd: number): string => `About ${usd.toFixed(2)} USD an hour`,
  month: (spent: number, limit: number): string =>
    `${spent.toFixed(2)} of ${limit.toFixed(0)} USD`,
  terminate: 'Terminate',
  terminateTitle: 'Terminate this machine?',
  terminateIntro: 'The instance ends in AWS. This cannot be undone.',
  terminateItems: [
    'Nothing on its disk is kept.',
    'A machine with a job running is not ended; wait for the job.',
    'You can start a new machine with the same name afterwards.',
  ] as readonly string[],
  terminating: 'Ending the machine',
  startNew: 'Start a new machine',
  starting: 'Starting the machine',
  back: 'Back to the AWS tab',
  cost: 'The machine page costs are estimates at AWS list prices.',
} as const;

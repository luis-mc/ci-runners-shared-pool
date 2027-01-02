// CRSP882: the words of the Connect AWS wizard and of the connected AWS tab. One source in the code; the rows are listed in design
// system `next-version/content.md`, section "Connect AWS words, CRSP882". Rules: CORE-1 to CORE-7, UX-5, UX-30, UX-38, UX-54, UX-58.
export const AWS_CONNECT_WORDS = {
  wizardName: 'Connect AWS',
  steps: ['Limits', 'Review', 'Connecting', 'Done'] as readonly string[],
  // The first-run screen.
  firstTitle: 'Run jobs on AWS when your machines are busy',
  firstLines: [
    'You need an AWS account and permission to create a CloudFormation stack.',
    'crsp creates a role that can only start and end crsp machines, in one region.',
    'Connecting costs nothing; each job costs what AWS charges for its machine.',
  ] as readonly string[],
  start: 'Start',
  // Step 1, Limits.
  region: 'Region',
  regionHelp: 'The AWS region where crsp starts machines.',
  sizes: 'Sizes',
  sizesHelp: 'Pick up to 6. crsp starts a machine of one of these sizes.',
  sizeRows: [
    { id: 'c7a.large', label: '2 CPUs, 4 GB, Linux x64' },
    { id: 'c7a.xlarge', label: '4 CPUs, 8 GB, Linux x64' },
    { id: 'c7a.2xlarge', label: '8 CPUs, 16 GB, Linux x64' },
    { id: 'c7g.large', label: '2 CPUs, 4 GB, Linux Arm64' },
    { id: 'c7g.xlarge', label: '4 CPUs, 8 GB, Linux Arm64' },
    { id: 'c7g.2xlarge', label: '8 CPUs, 16 GB, Linux Arm64' },
  ] as readonly { id: string; label: string }[],
  maxRunners: 'Most machines at once',
  maxRunnersHelp: 'crsp never starts more than this many AWS machines together.',
  maxMinutes: 'Longest job in minutes',
  maxMinutesHelp: 'A machine that runs longer than this is ended. The most is 360.',
  monthly: 'Monthly limit',
  monthlyHelp:
    'In dollars. crsp stops starting machines at this amount. AWS also keeps a budget of the same size.',
  idleHours: 'Idle hours before an AWS machine is ended',
  idleHoursHelp:
    'A machine that joined the pool and has had no job for this long is terminated.',
  next: 'Next',
  needSize: 'Pick at least one size.',
  needRegion: 'Pick a region.',
  // Step 2, Review.
  onThisComputer: 'crsp will make on this computer',
  onThisComputerLine:
    'A private certificate authority and a certificate for this controller, kept in the key store of this computer.',
  inYourAccount: 'The AWS stack will make in your account',
  stackLines: (region: string, sizes: string, usd: number): readonly string[] => [
    `One role, one trust anchor, one profile, one network with no inbound access and one budget of ${usd} USD a month.`,
    `The role can start machines in ${region} of the sizes ${sizes}, only with the tag crsp-controller.`,
    'It can end only machines with that tag, and read machine and network facts in that region.',
    'It can make, read, write and delete one bucket, crsp-cache-{account}-' +
      region +
      ', for the S3 cache.',
    'It cannot read your other data, change IAM, or touch any other machine.',
  ],
  make: 'Make the key and the AWS file',
  makeReason: 'Opens no page and changes nothing in AWS.',
  // Step 3, Connecting.
  makingKey: 'Making the key',
  waitingAws: 'Waiting for you in AWS',
  guideTitle: 'Make the stack in AWS',
  download: 'Download the AWS file',
  openAws: 'Open AWS CloudFormation',
  fileLine: (name: string, sha: string): string => `${name}. SHA-256 ${sha}.`,
  awsSteps: [
    'Choose Upload a template file, then the file you downloaded.',
    'Press Next twice.',
    'Tick I acknowledge that AWS CloudFormation might create IAM resources.',
    'Press Submit and wait for CREATE_COMPLETE, about 3 minutes.',
    'Open Outputs and press the copy icon beside ConnectionString.',
  ] as readonly string[],
  paste: 'Paste the connection string',
  pasteHelp:
    'The value of ConnectionString in the stack\u2019s Outputs. It holds no secret.',
  test: 'Test connection',
  testAgain: 'Test again',
  testing: 'Testing',
  needString: 'Paste the connection string from the stack\u2019s Outputs.',
  wrongString:
    'That is not the connection string of this controller\u2019s stack. Copy ConnectionString from the stack\u2019s Outputs.',
  // Paused, stopped, failed.
  paused: 'Waiting for the connection string. The key made on this computer is kept.',
  goOn: 'Go on',
  stopped:
    'The key was made on this computer and is now deleted. If you created the stack, delete it in AWS.',
  failedNote: 'crsp could not go on.',
  // Done.
  doneLine: 'AWS is connected.',
  account: 'Account',
  accountEnds: (last4: string): string => `ending in ${last4}`,
  regionFact: 'Region',
  keysIn: 'Keys kept in',
  lastCheck: 'Last check',
  checkAgain: 'Check again',
  disconnect: 'Disconnect AWS',
  disconnecting: 'Disconnecting',
  disconnectTitle: 'Disconnect AWS?',
  disconnectIntro: 'crsp stops using AWS. Nothing is lost on your side.',
  disconnectItems: [
    'Every AWS machine crsp started ends now.',
    'The key on this computer is deleted.',
    'The stack stays in AWS until you delete it.',
  ] as readonly string[],
  disconnectCache:
    'The S3 cache bucket stays in your AWS account and you keep paying for it. Turn the cache off first to delete it.',
  disconnected:
    'AWS is disconnected. Delete the stack in AWS when you no longer need it.',
  expiring: 'The last check is more than a day old. Check again.',
  // The AWS tab switch.
  connectFirst: 'Connect AWS first.',
  unavailable: 'This controller cannot start AWS machines.',
} as const;

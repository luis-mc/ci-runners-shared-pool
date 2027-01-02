// CRSP929: the words of the Cache in S3 pane. One source in the code; the rows are listed in design system
// `next-version/content.md`, section "Cache in S3 words, CRSP929". Rules: CORE-1, CORE-3, CORE-4, UX-9, UX-38, UX-62.

/** S3 Standard, a GB kept for a month (about; the page says "about"). */
const USD_PER_GB_MONTH = 0.023;
const usd = (capGb: number): string => `$${(capGb * USD_PER_GB_MONTH).toFixed(2)}`;

export const AWS_CACHE_WORDS = {
  title: 'Cache in S3',
  lead: 'Off: each AWS machine starts with no caches and downloads and builds everything again. On: crsp keeps the caches in a bucket in your AWS account. A new machine copies them in when it starts, and copies changes back when its job ends.',
  switchLabel: 'Keep caches in an S3 bucket',
  switchHelp: 'Off until you turn it on.',
  keeps:
    'It keeps git copies of your repositories, downloaded dependencies and build caches. It keeps no job logs, no secrets and no artifacts.',
  bucket: 'Bucket',
  region: 'Region',
  bucketNote:
    'crsp makes it in your account and the region above, private and encrypted, with the tag crsp-controller.',
  cap: 'Size limit',
  capHelp:
    'When the bucket is bigger, crsp deletes the oldest files first. 0 is not allowed.',
  expire: 'Delete files older than',
  expireHelp: 'Files this many days old are deleted by S3.',
  cost: (cap: number): string =>
    `About $${USD_PER_GB_MONTH.toFixed(3)} for each GB kept for a month. At the size limit of ${cap} GB that is about ${usd(cap)} a month. Copying between the bucket and a machine in the same region costs nothing; requests cost a few cents a month.`,
  turnOnTitle: 'Turn on the S3 cache?',
  turnOnItems: (bucket: string, region: string, cap: number): string[] => [
    `crsp makes the bucket ${bucket} in ${region} in your AWS account, private and encrypted.`,
    'The AWS role crsp uses may read and write this one bucket and no other.',
    `It costs about ${usd(cap)} a month at most. You can turn it off any time; that deletes the bucket and its files.`,
  ],
  turnOn: 'Turn on',
  turningOn: 'Turning on',
  turnOffTitle: 'Turn off the S3 cache?',
  turnOffItems: (bucket: string): string[] => [
    `crsp deletes the bucket ${bucket} and all its files. This cannot be undone.`,
    'AWS machines start with no caches again, so jobs on them take longer.',
  ],
  turnOff: 'Turn off and delete',
  turningOff: 'Deleting',
  status: 'Status',
  making: 'Making the bucket',
  ready: 'Ready',
  emptying: 'Emptying the cache',
  removing: 'Deleting the bucket',
  used: 'Size',
  usedText: (size: string, cap: number): string => `${size} of ${cap} GB`,
  partsTitle: 'What is in it',
  parts: {
    git: 'Git copies',
    deps: 'Downloaded dependencies',
    build: 'Build caches',
  } as Record<string, string>,
  lastBack: 'Last copied back',
  lastIn: 'Last copied in',
  none: 'Not yet',
  noneHelp: 'The first AWS machine that ends a job copies its caches into the bucket.',
  empty: 'Empty the cache',
  emptyTitle: 'Empty the S3 cache?',
  emptyItems: (size: string): string[] => [
    `Deletes every file in the bucket. About ${size} is freed.`,
    'The next AWS machine starts with no caches and copies them back when its job ends.',
  ],
  emptyBusy: 'Emptying',
  cancel: 'Cancel',
  save: 'Save',
  saving: 'Saving',
  unsaved: 'Unsaved change',
  saved: 'Cache in S3 saved.',
  saveFailed: (why: string): string => `Could not save. ${why}`,
  what: 'the S3 cache',
} as const;

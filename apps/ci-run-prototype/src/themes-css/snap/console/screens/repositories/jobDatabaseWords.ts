// CRSP964: the words of the database a job gets. Listed in the CRSP964 report; they go to content.md before the port.
const VARS = 'DATABASE_URL, PGHOST, PGPORT, PGUSER, PGPASSWORD and PGDATABASE';

export const DB_WORDS = {
  pane: 'Database for jobs',
  word: { found: 'needed', on: 'on', wrong: 'off', none: 'not needed' },
  title: {
    found: 'These jobs need Postgres',
    on: 'Each job gets its own Postgres 16',
    wrong: 'You said these jobs need no database',
    none: 'No job asks for a database',
  },
  evidence: (file: string, job: string, text: string) => `${file}, job ${job}: ${text}`,
  detail: {
    found: (seen: string) => `Seen in ${seen}`,
    detected: (seen: string) =>
      `Seen in ${seen}. One press gives each job its own Postgres.`,
    on: `${VARS} are in the job. No step is needed. The database goes when the job ends.`,
    onLater: `From the first job, ${VARS} are in the job. No step is needed.`,
    wrong: (seen: string) => `crsp had seen ${seen}`,
  },
  give: 'Give jobs a database',
  wrong: 'Not needed',
  turnOff: 'Turn off',
  saving: 'Saving',
};

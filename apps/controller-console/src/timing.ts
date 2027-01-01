// Poll intervals of the wizards' work steps and of a wipe that is running. A test shortens them; the console
// never changes them.
export const TIMING = {
  joinPollMs: 2000,
  planPollMs: 1000,
  /** How often an open Review or Check looks whether its plan is older than 10 minutes (CRSP514). */
  planFreshCheckMs: 30_000,
  dependencyPollMs: 1000,
  /** How long the machine check waits for an answer before the page says the engine does not answer (CRSP665). */
  dependencyCheckMs: 60_000,
  cachePollMs: 3000,
  layerPollMs: 3000,
  /** How often the needs of a repository's page are read again, so a rescan the server did on its own shows (CRSP709). */
  needsReadMs: 30_000,
  /** How often the repository list reads again while its first GitHub sync runs (CRSP657). */
  repoSyncPollMs: 3000,
  restartLimitMs: 5 * 60_000,
  /** How often an AWS machine's page reads its state again while the instance starts or runs (CRSP884). */
  cloudPollMs: 10_000,
};

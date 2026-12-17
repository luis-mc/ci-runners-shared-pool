// The console addresses the Help topics point to (CRSP740). Every one is a route that exists today; the prototype's
// addresses that have no console page yet are not here (the report lists them). CRSP742: they come from the one table
// of addresses (`screens/crsp/common/paths.ts`), so Help follows the pages when they move.
export {
  GITHUB_PATH,
  MACHINE_ADD_PATH as ADD_MACHINE,
  OVERVIEW_PATH,
  POOL_PATH,
  REPOSITORIES_PATH,
  REPOSITORY_ADD_PATH,
  RUNNERS_PATH,
  SIZES_PATH,
  UPDATES_PATH,
} from '../crsp/common/paths';
import { REPOSITORY_ADD_PATH } from '../crsp/common/paths';

export const repoAddPath = (): string => REPOSITORY_ADD_PATH;

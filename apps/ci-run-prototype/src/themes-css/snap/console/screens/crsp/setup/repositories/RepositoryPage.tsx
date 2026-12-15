// CRSP734 (prototype `setup6.RepoSetupScreen`), LOOK397 (owner D726): Setup > Repositories > one repository, as one tab per topic
// like the machine page (D725): Overview, Setup steps, Jobs, Image, Policy. The head (title, Turn off, the problem) stays above
// the tabs. `RepositoryTabs` lays the parts out; `RepositoryDetail` keeps every value, so a tab switch loses nothing.
import { RepositoryDetail } from '../../../repositories/Repositories';
import { RepositoryTabs } from './RepositoryTabs';

export function RepositoryPage() {
  return <RepositoryDetail compose={(p) => <RepositoryTabs p={p} />} />;
}

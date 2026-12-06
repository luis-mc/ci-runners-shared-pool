// Analytics > Tests, the page of its own More row (LOOK184): the same pane as the landing, opened. The tables live in
// `analytics/TestsPane`; this page only places it.
import { TestsPane } from '../analytics/TestsPane';

export function Tests() {
  return <TestsPane open />;
}

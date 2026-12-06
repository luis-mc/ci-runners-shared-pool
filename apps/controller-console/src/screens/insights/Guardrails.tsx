// Analytics > Guardrails, the page of its own More row (LOOK184): the same pane as the landing, opened. The rows live
// in `analytics/GuardrailsPane`; this page only places it.
import { GuardrailsPane } from '../analytics/GuardrailsPane';

export function Guardrails() {
  return <GuardrailsPane open />;
}

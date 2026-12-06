// Analytics > Tests and > Guardrails (LOOK191): the page of each More row is its pane with the fold open.
import { GuardrailsPane } from './GuardrailsPane';
import { TestsPane } from './TestsPane';

export const TestsPage = () => <TestsPane open />;
export const GuardrailsPage = () => <GuardrailsPane open />;

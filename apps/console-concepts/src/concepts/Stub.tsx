// The one stub every slot shows until its agent builds the concept: the plain baseline in the real shell.
import { Baseline } from '../baseline/Baseline.tsx';
import type { ConceptProps } from '../screens.ts';

export default function Stub(props: ConceptProps) {
  return <Baseline {...props} />;
}

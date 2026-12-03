// Terminal's own page bodies (LOOK94) arrive on demand, so the first JavaScript keeps its size: while the chunk loads
// the console's own page is drawn (`children`), as for a lazy layout.
import { Suspense, lazy } from 'react';
import type { RunTemplateProps } from '../../registry';

const Run = lazy(() => import('./Run'));

export function CurrentRun(p: RunTemplateProps) {
  return (
    <Suspense fallback={p.children}>
      <Run {...p} />
    </Suspense>
  );
}

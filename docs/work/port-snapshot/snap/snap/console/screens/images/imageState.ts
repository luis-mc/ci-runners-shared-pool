// The word and glyph of one machine image (UX-58): the word is always there (LOOK187 words).
import type { StatusKind } from '@snap/ui';
import type { Schemas } from '../../api/api';

export function imageState(i: Schemas['Image']): { kind: StatusKind; word: string } {
  switch (i.state) {
    case 'failed':
      return { kind: 'failed', word: 'build failed' };
    case 'rebuilding':
      return { kind: 'running', word: 'rebuilding' };
    case 'not_built':
      return { kind: 'waiting', word: 'not built yet' };
    default:
      return i.needs_rebuild
        ? { kind: 'waiting', word: 'needs a rebuild' }
        : { kind: 'ok', word: 'up to date' };
  }
}

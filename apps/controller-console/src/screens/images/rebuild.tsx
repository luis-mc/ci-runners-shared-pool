// Rebuild one machine image: ask the server what it touches first (UX-62), then do it. Used by the failed-build
// message of the Images page and the Rebuild now and Build again buttons of the Builds tab. One question card serves
// a whole table: the row pressed is the target.
import { useRef, useState } from 'react';
import { unwrap, useClient, type Schemas } from '../../api/api';
import { Ask } from '../common';
import { useAskFirst } from './askFirst';
import { imageTitle } from './labels';

type Image = Schemas['Image'];
export type RebuildWord = 'Rebuild now' | 'Build again';

export const busyWordOf = (action: RebuildWord): string =>
  action === 'Build again' ? 'Building' : 'Rebuilding';

/** The rebuild of any image of a list: `start(image, word)` asks the server, then the card asks the owner. */
export function useRebuilds(
  nameOf: (machineId: string) => string,
  onChanged: () => void,
) {
  const client = useClient();
  const target = useRef<Image | undefined>(undefined);
  const [now, setNow] = useState<{ id: string; action: RebuildWord } | undefined>(
    undefined,
  );
  const title = () =>
    target.current ? imageTitle(nameOf(target.current.machine_id), target.current) : '';
  const call = (confirm: boolean) => {
    const id = target.current?.id ?? '';
    return unwrap(
      client.POST('/api/v1/images/{imageId}/rebuild', {
        params: {
          path: { imageId: id },
          ...(confirm ? { query: { confirm: true } } : {}),
        },
      }),
    );
  };
  const { ask, probe } = useAskFirst({
    probe: () => call(false),
    commit: () => call(true),
    fallback: () => [`Image of ${title()}`],
    onDone: onChanged,
  });
  const action = now?.action ?? 'Rebuild now';
  return {
    start: (image: Image, word: RebuildWord) => {
      target.current = image;
      setNow({ id: image.id, action: word });
      void probe.run();
    },
    busyFor: (id: string) => probe.busy && now?.id === id,
    errorFor: (id: string) => (now?.id === id ? probe.error : undefined),
    dialog: (
      <Ask
        title={`Rebuild the image of ${title()}?`}
        action={action}
        busyLabel={busyWordOf(action)}
        q={ask.question}
        busy={ask.busy}
        error={ask.error}
        onCancel={ask.cancel}
        onConfirm={() => void ask.confirm()}
      />
    ),
  };
}

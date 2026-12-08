// The Mirror tab of the Images page (CRSP768, prototype `MirrorTab` and `DownloadsTab`, D346): the pull-through
// mirror of upstream images (on or off, its upstreams, folder, budget), then the downloads for a machine without
// internet; both are what crsp fetches from outside.
import { Pane } from '@crsp/ui';
import { DownloadsTab } from '../../dependencies/Downloads';
import { MirrorPanel } from '../../registry/RegistryMirrorPage';

export function MirrorTab() {
  return (
    <>
      <MirrorPanel />
      <Pane title="Downloads">
        <DownloadsTab />
      </Pane>
    </>
  );
}

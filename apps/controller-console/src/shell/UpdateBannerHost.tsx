// The update banner, app-wide (UX-27, one banner slot): it reads the update status and shows the UpdateBanner part
// when an update is ready to start, running, done or failed. Not now hides it until the status changes.
import { ReleaseNotes } from '@crsp/ui/lifecycle';
import { lazy, Suspense, useEffect, useState, type ReactNode } from 'react';
import { useCommand, useLoad } from '../api/hooks';
import { useLifecycle, type UpdateStatusV2 } from '../api/lifecycle';
import { useRefreshTick } from '../api/machines';
import { bannerFor, stepOf } from '../screens/settings/lifecycleView';

const UpdateBannerView = lazy(() => import('./UpdateBannerView'));

const REFRESH_MS = 10_000;

/**
 * The update, app-wide: the banner element (null when nothing is worth showing, the slot then stays empty) and the
 * status the header line reads (Q-N8, LOOK176). The banner is for a version that waits for a yes and for a failed update;
 * a running update shows on the header line and in its own pane on Settings > Updates, a finished one as release notes.
 */
export function useUpdate(): { banner: ReactNode; status: UpdateStatusV2 | undefined } {
  const api = useLifecycle();
  const tick = useRefreshTick(REFRESH_MS);
  const { result, reload } = useLoad(() => api.status(), [tick]);
  // The state the person hid; a different state or version brings the banner back.
  const [hidden, setHidden] = useState<string | undefined>(undefined);
  const install = useCommand(async (version: string) => {
    await api.install(version);
    reload();
  });
  const data =
    result.state === 'ready' || result.state === 'failed' ? result.data : undefined;
  const key = data ? `${data.state}|${data.available ?? data.current}` : '';
  useEffect(() => {
    if (hidden !== undefined && hidden !== key) setHidden(undefined);
  }, [hidden, key]);
  if (!data) return { banner: null, status: undefined };
  const state = bannerFor(data, false);
  // Nothing else needs the slot: the note of the version that now runs shows once (a release without one shows nothing).
  if (!state && data.updated) {
    return {
      status: data,
      banner: (
        <ReleaseNotes
          key="notes"
          after
          version={data.updated.version}
          notes={data.updated.notes}
        />
      ),
    };
  }
  if (!state || hidden === key || state === 'running' || state === 'done')
    return { status: data, banner: null };
  const version = data.available ?? data.current;
  const banner = (
    <Suspense key="update" fallback={null}>
      <UpdateBannerView
        state={state}
        data={data}
        version={version}
        step={stepOf(data)}
        error={install.error}
        onUpdate={() => void install.run(version)}
        onHide={() => setHidden(key)}
      />
    </Suspense>
  );
  return { status: data, banner };
}

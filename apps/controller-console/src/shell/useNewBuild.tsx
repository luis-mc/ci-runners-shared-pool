// The page is older than the service (CRSP723): one line over the page, and a reload on the next move so no old file is asked for.
import { Button, Message } from '@crsp/ui';
import { useEffect, useRef, type ReactNode } from 'react';
import { NavigationType, useLocation, useNavigationType } from 'react-router-dom';
import {
  BUILD_VERSION,
  UPDATED_WORDS,
  reloadForVersionOnce,
  versionChanged,
} from './buildVersion';

/**
 * The notice for the banner slot (null while the page and the service agree) and the reload on the next route change.
 * `running` is the version the service reports; `built` is the version of this page (a test passes its own).
 */
export function useNewBuild(
  running: string | undefined,
  built: string = BUILD_VERSION,
): ReactNode {
  const location = useLocation();
  const navType = useNavigationType();
  const changed = versionChanged(running, built);
  const last = useRef(location.pathname);
  useEffect(() => {
    // A replace is a redirect the app made (an old alias such as /settings/console), not a move by the user.
    const moved =
      last.current !== location.pathname && navType !== NavigationType.Replace;
    last.current = location.pathname;
    if (moved && changed && running && reloadForVersionOnce(running)) {
      window.location.assign(location.pathname + location.search + location.hash);
    }
  }, [changed, running, navType, location.pathname, location.search, location.hash]);
  if (!changed || !running) return null;
  return (
    <Message
      key="new-build"
      tone="note"
      dismissible={false}
      action={
        <Button onPress={() => window.location.reload()}>{UPDATED_WORDS.button}</Button>
      }
    >
      {UPDATED_WORDS.notice(running)}
    </Message>
  );
}

// A screen that loads with its route, so the first JavaScript stays within its budget (R6.12).
// While its chunk loads the page still has its one heading (the words the loaded screen shows) and the shared loading part.
import { Loading, Page, PageHeader } from '@crsp/ui';
import { lazy, Suspense, type ComponentType } from 'react';
import { useSearchParams } from 'react-router-dom';

export interface LaterOptions {
  /** The h1 of the screen once loaded; a function when the query decides it. */
  heading: string | ((params: URLSearchParams) => string);
  /** The small window with no shell around it (TRAY4). */
  compact?: boolean;
}

function Waiting({ heading, compact = false }: LaterOptions) {
  const [params] = useSearchParams();
  const title = typeof heading === 'function' ? heading(params) : heading;
  const page = (
    <Page {...(compact ? { frame: 'compact' as const } : {})}>
      <PageHeader title={title} />
      <Loading what="Loading" />
    </Page>
  );
  return compact ? <main>{page}</main> : page;
}

/**
 * A screen that starts loading when the module is read, not when its route first renders (R6.15).
 * The console is one script (R6.14), so the load is a module already in memory and settles in a microtask.
 * Once it has settled the screen renders at once: no Suspense, no loading frame, and so no reveal throttle (React
 * holds a revealed screen back about 300 ms after a fallback was committed) and the screen's own data request
 * starts in the first commit. Only a load that is still running shows the fallback.
 */
export function later<P extends object>(
  load: () => Promise<ComponentType<P>>,
  options?:
    | LaterOptions
    | { /** The words of the loading part while the load runs. */ loading: string },
) {
  let loaded: ComponentType<P> | null = null;
  const ready = load().then((component) => {
    loaded = component;
    return component;
  });
  ready.catch(() => undefined); // the lazy screen below shows the failure; nothing is left unhandled here
  const Screen = lazy(() => ready.then((component) => ({ default: component })));
  return function Later(props: P) {
    if (loaded) {
      const Loaded = loaded;
      return <Loaded {...props} />;
    }
    return (
      <Suspense
        fallback={
          options && 'heading' in options ? (
            <Waiting {...options} />
          ) : (
            <Loading what={options?.loading ?? 'Loading'} />
          )
        }
      >
        <Screen {...props} />
      </Suspense>
    );
  };
}

/**
 * A screen whose code is fetched the first time its route renders (web-console R6.14): Analytics, Insights and Settings.
 * It shows the same heading and the shared loading part as `later` while the chunk loads. Several routes of one
 * screen name the same `load` function, so the browser fetches one chunk.
 */
export function onDemand<P extends object>(
  load: () => Promise<ComponentType<P>>,
  options:
    | LaterOptions
    | {
        /** A part nested in a page that has its heading: the loading part alone. */ loading: string;
      },
) {
  const Screen = lazy(() => load().then((component) => ({ default: component })));
  return function OnDemand(props: P) {
    return (
      <Suspense
        fallback={
          'heading' in options ? (
            <Waiting {...options} />
          ) : (
            <Loading what={options.loading} />
          )
        }
      >
        <Screen {...props} />
      </Suspense>
    );
  };
}
